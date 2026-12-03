import crypto from 'crypto';
import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_LAB_SCHEDULE,
  GOVERNORATES,
  type AdminOverview,
  type AuthUser,
  type CareLink,
  type DirectoryEntry,
  type GlucoseContext,
  type GlucoseReading,
  type LabRequest,
  type LabResultLine,
  type LabSchedule,
  type Meal,
  type MealItem,
  type MealType,
  type Message,
  type Notification,
  type PatientSummaryRow,
  type Thread,
  type Uncertainty,
  type UserRole,
} from '../src/types/diablink.ts';
import {DISCLAIMER, aiAvailable, aiSummary, analyzeMealPhoto} from './ai.ts';
import {
  clearFailures,
  hashPassword,
  recordFailure,
  signToken,
  throttled,
  verifyPassword,
  verifyToken,
} from './auth.ts';
import {UPLOADS_DIR, db, save, type StoredLink, type StoredUser} from './db.ts';
import {distanceKm, validCoords} from './geo.ts';
import {freeSlots, hhmmValid, slotLoad} from './labSlots.ts';
import {labsNote, reference, referenceFoods, referenceLabs, clearReferenceCache, REF_DIR} from './reference.ts';
import {DATASETS, applyImport, currentRows, datasetByKey, parseImport} from './referenceImport.ts';
import {computeStats} from './stats.ts';

const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const normEmail = (e: string) => e.trim().toLowerCase();
const refCode = (p: string) =>
  `${p}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const bad = (m: string) => new HttpError(400, m);
const forbidden = (m = 'Accès non autorisé.') => new HttpError(403, m);
const notFound = (m = 'Introuvable.') => new HttpError(404, m);

function publicUser(u: StoredUser): AuthUser {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    email: u.email,
    phone: u.phone,
    status: u.status,
    createdAt: u.createdAt,
    specialty: u.specialty,
    clinic: u.clinic,
    address: u.address,
    city: u.city,
    schedule: u.schedule,
    profile: u.profile,
    governorate: u.governorate,
    lat: u.lat,
    lng: u.lng,
    teleconsult: u.teleconsult,
    homeSampling: u.homeSampling,
    emergencyContact: u.emergencyContact,
  };
}

// ---------- realtime (SSE) + notifications ----------
const sse = new Map<string, {userId: string; res: express.Response}>();

function notify(userId: string, type: Notification['type'], title: string, body: string, refId: string | null = null) {
  const n: Notification = {id: id(), userId, type, title, body, refId, read: false, createdAt: now()};
  db().notifications.push(n);
  save();
  const data = `event: notify\ndata: ${JSON.stringify(n)}\n\n`;
  for (const [cid, c] of sse) {
    if (c.userId !== userId) continue;
    try {
      c.res.write(data);
    } catch {
      sse.delete(cid);
    }
  }
}

// ---------- data access helpers ----------
const userById = (uid: string) => db().users.find((u) => u.id === uid);

function acceptedLink(patientId: string, doctorId: string): StoredLink | undefined {
  return db().links.find((l) => l.patientId === patientId && l.doctorId === doctorId && l.status === 'accepted');
}

/** Patient themself, or a doctor with an accepted link. Returns the effective meal-sharing consent. */
function authorizePatientData(user: StoredUser, patientId: string): {patient: StoredUser; shareMeals: boolean} {
  const patient = userById(patientId);
  if (!patient || patient.role !== 'patient') throw notFound('Patient introuvable.');
  if (user.id === patientId) return {patient, shareMeals: true};
  if (user.role === 'doctor') {
    const link = acceptedLink(patientId, user.id);
    if (link) return {patient, shareMeals: link.shareMeals};
  }
  throw forbidden("Ce patient n'a pas autorisé l'accès à ses données.");
}

function linkView(l: StoredLink): CareLink {
  return {
    ...l,
    patientName: userById(l.patientId)?.name ?? '—',
    doctorName: userById(l.doctorId)?.name ?? '—',
  };
}

const targets = (p: StoredUser) => [p.profile?.targetMin ?? 70, p.profile?.targetMax ?? 180] as const;

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1); // behind the host's HTTPS proxy: real client IP for login throttling
    app.use((req, res, next) => {
      if (req.headers['x-forwarded-proto'] === 'http' && req.path !== '/api/health') return void res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      res.setHeader('Strict-Transport-Security', 'max-age=15552000');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'same-origin');
      res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self)');
      next();
    });
  }
  app.use(express.json({limit: '2mb'}));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const ALLOWED_UPLOAD = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
  const upload = multer({
    storage: multer.diskStorage({
      destination: UPLOADS_DIR,
      filename: (_q, f, cb) => {
        const ext = path.extname(f.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 8) || '.bin';
        cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
      },
    }),
    limits: {fileSize: 10 * 1024 * 1024},
    fileFilter: (_q, f, cb) => cb(null, ALLOWED_UPLOAD.test(f.mimetype)),
  });
  const memUpload = multer({storage: multer.memoryStorage(), limits: {fileSize: 8 * 1024 * 1024}});
  // Unguessable filenames; images only render in <img>, never executed.
  app.use('/uploads', express.static(UPLOADS_DIR, {setHeaders: (r) => r.setHeader('X-Content-Type-Options', 'nosniff')}));

  type Req = express.Request & {user: StoredUser};

  function authenticate(req: express.Request): StoredUser | null {
    const h = req.headers.authorization;
    const token = h?.startsWith('Bearer ') ? h.slice(7).trim() : typeof req.query.token === 'string' ? req.query.token : null;
    const t = token && verifyToken(token);
    if (!t) return null;
    const u = userById(t.id);
    return u && u.status === 'active' ? u : null;
  }

  const guard =
    (...roles: UserRole[]): express.RequestHandler =>
    (req, res, next) => {
      const u = authenticate(req);
      if (!u) return void res.status(401).json({error: 'Authentification requise.'});
      if (roles.length && !roles.includes(u.role)) return void res.status(403).json({error: 'Accès non autorisé pour ce profil.'});
      (req as Req).user = u;
      next();
    };

  // Wrap async handlers so thrown HttpErrors become JSON responses.
  const h =
    (fn: (req: Req, res: express.Response) => unknown | Promise<unknown>): express.RequestHandler =>
    (req, res, next) => {
      Promise.resolve(fn(req as Req, res)).catch(next);
    };

  // ---------- health ----------
  app.get('/api/health', (_req, res) => res.json({ok: true, ai: aiAvailable()}));

  app.get('/api/events', guard(), (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    const cid = id();
    sse.set(cid, {userId: (req as Req).user.id, res});
    res.write('event: connected\ndata: {}\n\n');
    const ka = setInterval(() => res.write(': ka\n\n'), 20000);
    req.on('close', () => {
      clearInterval(ka);
      sse.delete(cid);
    });
  });

  // ---------- auth ----------
  app.post('/api/auth/register', h((req, res) => {
    const name = str(req.body.name, 80);
    const email = normEmail(str(req.body.email, 120));
    const password = String(req.body.password ?? '');
    const phone = str(req.body.phone, 30);
    if (name.length < 2) throw bad('Nom requis.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad('Email invalide.');
    if (password.length < 8) throw bad('Mot de passe : 8 caractères minimum.');
    if (db().users.some((u) => u.normalizedEmail === email)) throw new HttpError(409, 'Un compte existe déjà avec cet email.');
    const dt = req.body.diabetesType;
    const user: StoredUser = {
      id: id(),
      role: 'patient', // public sign-up is patient-only; doctors/labs are created by an admin
      name,
      email,
      normalizedEmail: email,
      phone,
      passwordHash: hashPassword(password),
      status: 'active',
      createdAt: now(),
      profile: {
        diabetesType: ['type1', 'type2', 'gestationnel', 'autre'].includes(dt) ? dt : undefined,
        targetMin: 70,
        targetMax: 180,
      },
    };
    db().users.push(user);
    save();
    res.status(201).json({token: signToken(user.id, user.role), user: publicUser(user)});
  }));

  app.post('/api/auth/login', h((req, res) => {
    const email = normEmail(str(req.body.email, 120));
    const key = `${req.ip}|${email}`;
    if (throttled(key)) throw new HttpError(429, 'Trop de tentatives. Réessayez dans quelques minutes.');
    const u = db().users.find((x) => x.normalizedEmail === email);
    if (!u || !verifyPassword(String(req.body.password ?? ''), u.passwordHash)) {
      recordFailure(key);
      throw new HttpError(401, 'Email ou mot de passe incorrect.');
    }
    if (u.status !== 'active') throw forbidden('Compte suspendu.');
    clearFailures(key);
    res.json({token: signToken(u.id, u.role), user: publicUser(u)});
  }));

  app.get('/api/auth/me', guard(), h((req, res) => res.json({user: publicUser(req.user)})));

  app.patch('/api/auth/me', guard(), h((req, res) => {
    const u = req.user;
    const b = req.body;
    if (b.name !== undefined) u.name = str(b.name, 80) || u.name;
    if (b.phone !== undefined) u.phone = str(b.phone, 30);
    if (u.role === 'patient') {
      const p = (u.profile ??= {targetMin: 70, targetMax: 180});
      if (b.targetMin !== undefined || b.targetMax !== undefined) {
        const lo = Number(b.targetMin ?? p.targetMin);
        const hi = Number(b.targetMax ?? p.targetMax);
        if (!(lo >= 50 && hi <= 300 && lo < hi)) throw bad('Cible invalide (50–300 mg/dL, min < max).');
        p.targetMin = lo;
        p.targetMax = hi;
      }
      if (['type1', 'type2', 'gestationnel', 'autre'].includes(b.diabetesType)) p.diabetesType = b.diabetesType;
      if (b.birthYear !== undefined) {
        const y = Number(b.birthYear);
        if (y >= 1900 && y <= new Date().getFullYear()) p.birthYear = y;
      }
    }
    if (b.governorate !== undefined) {
      if (b.governorate !== '' && !GOVERNORATES.includes(b.governorate)) throw bad('Gouvernorat inconnu.');
      u.governorate = b.governorate || undefined;
    }
    if (b.lat !== undefined || b.lng !== undefined) {
      if (u.role === 'patient') throw bad('La position du patient n’est jamais enregistrée.');
      if (b.lat === null && b.lng === null) (u.lat = undefined), (u.lng = undefined);
      else if (validCoords(b.lat, b.lng)) (u.lat = b.lat), (u.lng = b.lng);
      else throw bad('Coordonnées invalides.');
    }
    if (u.role === 'doctor' && typeof b.teleconsult === 'boolean') u.teleconsult = b.teleconsult;
    if (u.role === 'lab' && typeof b.homeSampling === 'boolean') u.homeSampling = b.homeSampling;
    if (u.role === 'patient' && b.emergencyContact !== undefined) {
      const ec = b.emergencyContact;
      if (ec === null) u.emergencyContact = undefined;
      else {
        const phone = str(ec.phone, 30);
        if (!/^[+\d][\d\s().-]{5,}$/.test(phone)) throw bad('Numéro du contact invalide.');
        u.emergencyContact = {name: str(ec.name, 80) || 'Contact', phone};
      }
    }
    if (u.role === 'lab' && b.schedule) u.schedule = parseSchedule(b.schedule);
    if (u.role === 'lab') {
      if (b.address !== undefined) u.address = str(b.address, 200);
      if (b.city !== undefined) u.city = str(b.city, 80);
    }
    if (u.role === 'doctor') {
      if (b.clinic !== undefined) u.clinic = str(b.clinic, 200);
      if (b.specialty !== undefined) u.specialty = str(b.specialty, 80);
    }
    save();
    res.json({user: publicUser(u)});
  }));

  app.post('/api/auth/password', guard(), h((req, res) => {
    const u = req.user;
    if (!verifyPassword(String(req.body.current ?? ''), u.passwordHash)) throw bad('Mot de passe actuel incorrect.');
    const next = String(req.body.next ?? '');
    if (next.length < 8) throw bad('Mot de passe : 8 caractères minimum.');
    u.passwordHash = hashPassword(next);
    save();
    res.json({ok: true});
  }));

  app.post('/api/upload', guard(), upload.single('file'), h((req, res) => {
    const f = (req as unknown as {file?: Express.Multer.File}).file;
    if (!f) throw bad('Fichier manquant ou type non autorisé (images ou PDF, 10 Mo max).');
    res.json({url: `/uploads/${f.filename}`, name: f.originalname, mimeType: f.mimetype});
  }));

  // ---------- reference data (filled by the medical expert) ----------
  app.get('/api/reference', guard(), h((_req, res) => {
    res.json({
      guide: reference('guide.json'),
      emergency: reference('emergency.json'),
      foods: referenceFoods(),
      mealGuidelines: reference('meal-guidelines.json'),
      glucoseThresholds: reference('glucose-thresholds.json'),
      labTests: reference('lab-tests.json'),
    });
  }));

  // ---------- directory ----------
  /**
   * Provider search over registered accounts and (for labs) the call-only annuaire.
   * Optional query: role, q, specialty, governorate, teleconsult=1, homeSampling=1, lat+lng (+maxKm).
   * The caller's position is used for this request only and is never stored.
   */
  function searchDirectory(query: express.Request['query'], includeRegistered: boolean): DirectoryEntry[] {
    const role = query.role === 'doctor' || query.role === 'lab' ? query.role : null;
    const q = str(query.q, 60).toLowerCase();
    const spec = str(query.specialty, 60).toLowerCase();
    const gov = str(query.governorate, 40);
    const here = {lat: Number(query.lat), lng: Number(query.lng)};
    const hasPos = query.lat !== undefined && validCoords(here.lat, here.lng);
    if (query.lat !== undefined && !hasPos) throw bad('Position invalide.');
    const maxKm = Number(query.maxKm) > 0 ? Number(query.maxKm) : Infinity;
    const dist = (lat?: number, lng?: number) =>
      hasPos && validCoords(lat, lng) ? Math.round(distanceKm(here, {lat: lat!, lng: lng!}) * 10) / 10 : undefined;

    const registered: DirectoryEntry[] = includeRegistered
      ? db()
          .users.filter((u) => (u.role === 'doctor' || u.role === 'lab') && u.status === 'active')
          .filter((u) => !role || u.role === role)
          .filter((u) => !q || `${u.name} ${u.clinic ?? ''} ${u.city ?? ''}`.toLowerCase().includes(q))
          .filter((u) => !spec || (u.specialty ?? '').toLowerCase().includes(spec))
          .filter((u) => !gov || u.governorate === gov)
          .filter((u) => query.teleconsult !== '1' || u.teleconsult)
          .filter((u) => query.homeSampling !== '1' || u.homeSampling)
          .map((u) => ({
            id: u.id, name: u.name, role: u.role as 'doctor' | 'lab', specialty: u.specialty, clinic: u.clinic,
            address: u.address, city: u.city, governorate: u.governorate, phone: u.phone,
            phones: u.phone ? [u.phone] : undefined, lat: u.lat, lng: u.lng, teleconsult: u.teleconsult,
            homeSampling: u.homeSampling, bookable: true, demo: u.normalizedEmail.endsWith('@demo.diablink'),
            distanceKm: dist(u.lat, u.lng),
          }))
      : [];

    // Annuaire listings are labs only, and cannot match doctor-specific filters.
    const listings: DirectoryEntry[] =
      role === 'doctor' || spec || query.teleconsult === '1'
        ? []
        : referenceLabs()
            .filter((l) => !q || `${l.name} ${l.nameLatin ?? ''} ${l.address} ${l.city}`.toLowerCase().includes(q))
            .filter((l) => !gov || l.governorate === gov)
            .filter((l) => query.homeSampling !== '1' || l.homeSampling)
            .map((l) => ({
              id: l.id, name: l.name, nameLatin: l.nameLatin, role: 'lab' as const, address: l.address, city: l.city,
              governorate: l.governorate, phone: l.phones[0], phones: l.phones, lat: l.lat, lng: l.lng,
              approxLocation: l.approxLocation, homeSampling: l.homeSampling, verified: l.verified, bookable: false,
              distanceKm: dist(l.lat, l.lng),
            }));

    let entries = [...registered, ...listings];
    if (hasPos) {
      entries = entries.filter((e) => e.distanceKm === undefined || e.distanceKm <= maxKm);
      // nearest first; platform accounts win ties; entries without coordinates go last
      entries.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || Number(!!b.bookable) - Number(!!a.bookable));
    } else {
      entries.sort((a, b) => Number(!!b.bookable) - Number(!!a.bookable) || a.name.localeCompare(b.name, 'fr'));
    }
    return entries;
  }

  app.get('/api/directory', guard(), h((req, res) => {
    res.json({entries: searchDirectory(req.query, true), note: labsNote()});
  }));

  // ---------- public, no login (non-personal, sourced or informational content) ----------
  app.get('/api/public/labs', h((req, res) => {
    res.json({entries: searchDirectory({...req.query, role: 'lab'}, false), note: labsNote(), total: referenceLabs().length});
  }));
  app.get('/api/public/guide', h((_req, res) => {
    res.json({guide: reference('guide.json'), emergency: reference('emergency.json')});
  }));

  // ---------- care links (consent) ----------
  app.get('/api/links', guard('patient', 'doctor'), h((req, res) => {
    const mine = db().links.filter((l) => (req.user.role === 'patient' ? l.patientId : l.doctorId) === req.user.id);
    res.json({links: mine.map(linkView).sort((a, b) => b.createdAt.localeCompare(a.createdAt))});
  }));

  app.post('/api/links', guard('patient'), h((req, res) => {
    const doctor = userById(str(req.body.doctorId, 60));
    if (!doctor || doctor.role !== 'doctor' || doctor.status !== 'active') throw notFound('Médecin introuvable.');
    const existing = db().links.find(
      (l) => l.patientId === req.user.id && l.doctorId === doctor.id && (l.status === 'pending' || l.status === 'accepted'),
    );
    if (existing) throw new HttpError(409, existing.status === 'accepted' ? 'Déjà relié à ce médecin.' : 'Demande déjà en attente.');
    const link: StoredLink = {
      id: id(),
      patientId: req.user.id,
      doctorId: doctor.id,
      status: 'pending',
      shareMeals: req.body.shareMeals !== false,
      createdAt: now(),
      updatedAt: now(),
    };
    db().links.push(link);
    save();
    notify(doctor.id, 'link_request', 'Nouvelle demande de suivi', `${req.user.name} souhaite être suivi(e) par vous.`, link.id);
    res.status(201).json({link: linkView(link)});
  }));

  app.post('/api/links/:id/respond', guard('doctor'), h((req, res) => {
    const l = db().links.find((x) => x.id === req.params.id && x.doctorId === req.user.id);
    if (!l) throw notFound();
    if (l.status !== 'pending') throw bad('Demande déjà traitée.');
    l.status = req.body.accept ? 'accepted' : 'rejected';
    l.updatedAt = now();
    save();
    notify(l.patientId, 'link_update', req.body.accept ? 'Demande acceptée' : 'Demande refusée', `${req.user.name} a ${req.body.accept ? 'accepté' : 'refusé'} votre demande de suivi.`, l.id);
    res.json({link: linkView(l)});
  }));

  app.post('/api/links/:id/revoke', guard('patient', 'doctor'), h((req, res) => {
    const l = db().links.find((x) => x.id === req.params.id && (x.patientId === req.user.id || x.doctorId === req.user.id));
    if (!l) throw notFound();
    if (l.status !== 'accepted' && l.status !== 'pending') throw bad('Lien déjà inactif.');
    l.status = 'revoked';
    l.updatedAt = now();
    save();
    const other = req.user.id === l.patientId ? l.doctorId : l.patientId;
    notify(other, 'link_update', 'Suivi interrompu', `${req.user.name} a mis fin au partage de données.`, l.id);
    res.json({link: linkView(l)});
  }));

  app.patch('/api/links/:id/consent', guard('patient'), h((req, res) => {
    const l = db().links.find((x) => x.id === req.params.id && x.patientId === req.user.id);
    if (!l) throw notFound();
    if (typeof req.body.shareMeals !== 'boolean') throw bad('shareMeals booléen requis.');
    l.shareMeals = req.body.shareMeals;
    l.updatedAt = now();
    save();
    res.json({link: linkView(l)});
  }));

  // ---------- glucose ----------
  const CONTEXTS: GlucoseContext[] = ['a_jeun', 'avant_repas', 'apres_repas', 'coucher', 'autre'];

  function parseDate(v: unknown, fallback = new Date()): string {
    if (v === undefined || v === null || v === '') return fallback.toISOString();
    const d = new Date(String(v));
    if (isNaN(d.getTime())) throw bad('Date invalide.');
    if (d.getTime() > Date.now() + 5 * 60000) throw bad('La date ne peut pas être dans le futur.');
    return d.toISOString();
  }

  app.post('/api/glucose', guard('patient'), h((req, res) => {
    const clientId = str(req.body.clientId, 64) || undefined;
    if (clientId) {
      const dup = db().readings.find((r) => r.patientId === req.user.id && r.clientId === clientId);
      if (dup) return void res.status(200).json({reading: dup}); // offline queue retry: already saved
    }
    const unit: 'mg/dL' | 'g/L' | 'mmol/L' = ['g/L', 'mmol/L'].includes(req.body.unit) ? req.body.unit : 'mg/dL';
    const typed = Number(req.body.value);
    const value = unit === 'g/L' ? typed * 100 : unit === 'mmol/L' ? typed * 18.016 : typed; // stored in mg/dL
    if (!Number.isFinite(value) || value < 10 || value > 800) throw bad('Glycémie invalide (10–800 mg/dL).');
    const context: GlucoseContext = CONTEXTS.includes(req.body.context) ? req.body.context : 'autre';
    const reading: GlucoseReading = {
      id: id(),
      patientId: req.user.id,
      value: Math.round(value),
      enteredValue: typed,
      enteredUnit: unit,
      clientId,
      context,
      measuredAt: parseDate(req.body.measuredAt),
      note: str(req.body.note, 500),
      symptoms: Array.isArray(req.body.symptoms) ? req.body.symptoms.map((s: unknown) => str(s, 60)).filter(Boolean).slice(0, 10) : [],
      createdAt: now(),
    };
    db().readings.push(reading);
    save();
    // Neutral, non-diagnostic heads-up to the doctor for very low values.
    if (reading.value < 54) {
      for (const l of db().links.filter((x) => x.patientId === req.user.id && x.status === 'accepted')) {
        notify(l.doctorId, 'message', 'Mesure basse enregistrée', `${req.user.name} a enregistré ${reading.value} mg/dL.`, req.user.id);
      }
    }
    res.status(201).json({reading});
  }));

  app.get('/api/patients/:pid/glucose', guard('patient', 'doctor'), h((req, res) => {
    const {patient} = authorizePatientData(req.user, req.params.pid);
    const days = Math.min(Number(req.query.days) || 30, 365);
    const since = Date.now() - days * 86400000;
    const readings = db()
      .readings.filter((r) => r.patientId === patient.id && new Date(r.measuredAt).getTime() >= since)
      .sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
    res.json({readings});
  }));

  app.delete('/api/glucose/:rid', guard('patient'), h((req, res) => {
    const i = db().readings.findIndex((r) => r.id === req.params.rid && r.patientId === req.user.id);
    if (i < 0) throw notFound();
    db().readings.splice(i, 1);
    save();
    res.json({ok: true});
  }));

  app.get('/api/patients/:pid/stats', guard('patient', 'doctor'), h((req, res) => {
    const {patient, shareMeals} = authorizePatientData(req.user, req.params.pid);
    const days = Math.min(Number(req.query.days) || 30, 365);
    const [lo, hi] = targets(patient);
    const meals = shareMeals ? db().meals.filter((m) => m.patientId === patient.id) : [];
    res.json({stats: computeStats(db().readings.filter((r) => r.patientId === patient.id), meals, days, lo, hi)});
  }));

  // ---------- meals ----------
  const MEAL_TYPES: MealType[] = ['petit_dejeuner', 'dejeuner', 'diner', 'collation'];
  const UNC: Uncertainty[] = ['faible', 'moyenne', 'elevee'];
  const nn = (v: unknown, max = 5000) => Math.min(max, Math.max(0, Math.round(Number(v) * 10) / 10 || 0));

  app.post('/api/ai/meal-analysis', guard('patient'), memUpload.single('image'), h(async (req, res) => {
    const f = (req as unknown as {file?: Express.Multer.File}).file;
    if (!f || !/^image\//.test(f.mimetype)) throw bad('Image requise.');
    try {
      const draft = await analyzeMealPhoto(f.buffer, f.mimetype, str(req.body.hint, 200));
      res.json({draft, disclaimer: "Estimation indicative issue d'une photo — vérifiez et corrigez avant d'enregistrer."});
    } catch (err) {
      if (err instanceof Error && err.message === 'AI_UNAVAILABLE')
        throw new HttpError(503, "Analyse IA indisponible (GEMINI_API_KEY non configurée). Saisissez le repas manuellement.");
      console.error('meal analysis failed', err);
      throw new HttpError(502, "L'analyse a échoué. Réessayez ou saisissez le repas manuellement.");
    }
  }));

  app.post('/api/meals', guard('patient'), h((req, res) => {
    const items: MealItem[] = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 30).map((i: Record<string, unknown>) => ({
      name: str(i.name, 80) || 'Aliment',
      grams: i.grams == null || i.grams === '' ? null : nn(i.grams),
      carbsG: nn(i.carbsG),
      kcal: nn(i.kcal),
    }));
    const t = req.body.totals ?? {};
    const sum = (k: 'carbsG' | 'kcal') => items.reduce((s, i) => s + i[k], 0);
    const photoUrl = str(req.body.photoUrl, 200);
    if (photoUrl && !photoUrl.startsWith('/uploads/')) throw bad('photoUrl invalide.');
    const meal: Meal = {
      id: id(),
      patientId: req.user.id,
      mealType: MEAL_TYPES.includes(req.body.mealType) ? req.body.mealType : 'collation',
      mealAt: parseDate(req.body.mealAt),
      photoUrl: photoUrl || null,
      description: str(req.body.description, 300),
      items,
      totals: {
        carbsG: nn(t.carbsG ?? sum('carbsG')),
        kcal: nn(t.kcal ?? sum('kcal')),
        proteinG: nn(t.proteinG),
        fatG: nn(t.fatG),
      },
      uncertainty: UNC.includes(req.body.uncertainty) ? req.body.uncertainty : 'elevee',
      source: req.body.source === 'ia' ? 'ia' : 'manuel',
      aiNotes: str(req.body.aiNotes, 600),
      createdAt: now(),
    };
    db().meals.push(meal);
    save();
    res.status(201).json({meal});
  }));

  app.get('/api/patients/:pid/meals', guard('patient', 'doctor'), h((req, res) => {
    const {patient, shareMeals} = authorizePatientData(req.user, req.params.pid);
    if (!shareMeals) return res.json({meals: [], restricted: true});
    const days = Math.min(Number(req.query.days) || 30, 365);
    const since = Date.now() - days * 86400000;
    const meals = db()
      .meals.filter((m) => m.patientId === patient.id && new Date(m.mealAt).getTime() >= since)
      .sort((a, b) => b.mealAt.localeCompare(a.mealAt));
    res.json({meals, restricted: false});
  }));

  app.delete('/api/meals/:mid', guard('patient'), h((req, res) => {
    const i = db().meals.findIndex((m) => m.id === req.params.mid && m.patientId === req.user.id);
    if (i < 0) throw notFound();
    db().meals.splice(i, 1);
    save();
    res.json({ok: true});
  }));

  // ---------- AI summary ----------
  app.post('/api/patients/:pid/ai-summary', guard('patient', 'doctor'), h(async (req, res) => {
    const {patient, shareMeals} = authorizePatientData(req.user, req.params.pid);
    const days = [7, 14, 30, 90].includes(Number(req.body.days)) ? Number(req.body.days) : 14;
    const [lo, hi] = targets(patient);
    const readings = db().readings.filter((r) => r.patientId === patient.id);
    const meals = shareMeals ? db().meals.filter((m) => m.patientId === patient.id).sort((a, b) => b.mealAt.localeCompare(a.mealAt)) : [];
    const stats = computeStats(readings, meals, days, lo, hi);
    const since = Date.now() - days * 86400000;
    const notes = readings
      .filter((r) => new Date(r.measuredAt).getTime() >= since && (r.note || r.symptoms.length))
      .map((r) => `${r.measuredAt.slice(0, 10)} (${r.value} mg/dL) ${[...r.symptoms, r.note].filter(Boolean).join(' — ')}`);
    const out = await aiSummary(stats, patient.name, meals, notes);
    const summary = {
      id: id(),
      patientId: patient.id,
      generatedById: req.user.id,
      periodDays: days,
      summary: out.summary,
      observations: out.observations,
      questionsForDoctor: out.questionsForDoctor,
      stats,
      engine: out.engine,
      disclaimer: DISCLAIMER,
      createdAt: now(),
    };
    db().aiSummaries.push(summary);
    save();
    res.status(201).json({summary});
  }));

  app.get('/api/patients/:pid/ai-summaries', guard('patient', 'doctor'), h((req, res) => {
    const {patient} = authorizePatientData(req.user, req.params.pid);
    const summaries = db()
      .aiSummaries.filter((s) => s.patientId === patient.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);
    res.json({summaries});
  }));

  // ---------- urgency ----------
  const lastAlert = new Map<string, number>();
  /**
   * Patient taps "Alerter mon médecin". Informs linked doctors (message + notification) with the last
   * reading and, only if the patient chooses, their current position. It does NOT replace emergency
   * services: the response always returns the emergency numbers to call.
   */
  app.post('/api/urgent-alert', guard('patient'), h((req, res) => {
    const last = lastAlert.get(req.user.id) ?? 0;
    if (Date.now() - last < 2 * 60000) throw new HttpError(429, 'Une alerte vient déjà d’être envoyée. Appelez les secours si nécessaire.');
    lastAlert.set(req.user.id, Date.now());
    const lat = Number(req.body.lat), lng = Number(req.body.lng);
    const withPos = req.body.lat !== undefined && validCoords(lat, lng);
    const lastReading = db().readings.filter((r) => r.patientId === req.user.id).sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];
    const text =
      `⚠️ ALERTE du patient ${req.user.name}. ` + (str(req.body.message, 300) ? `Message : ${str(req.body.message, 300)}. ` : '') +
      (lastReading ? `Dernière mesure : ${lastReading.value} mg/dL (${new Date(lastReading.measuredAt).toLocaleString('fr-FR')}). ` : 'Aucune mesure enregistrée. ') +
      (withPos ? `Position partagée : https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng} ` : '') +
      (req.user.phone ? `Tél : ${req.user.phone}.` : '');
    const links = db().links.filter((l) => l.patientId === req.user.id && l.status === 'accepted');
    for (const l of links) {
      db().messages.push({id: id(), patientId: l.patientId, doctorId: l.doctorId, fromId: req.user.id, text, createdAt: now(), readAt: null});
      notify(l.doctorId, 'urgent_alert', `ALERTE — ${req.user.name}`, text.slice(0, 160), req.user.id);
    }
    save();
    res.json({notifiedDoctors: links.length, emergencyContact: req.user.emergencyContact ?? null});
  }));

  // ---------- doctor: patient list ----------
  app.get('/api/doctor/patients', guard('doctor'), h((req, res) => {
    const rows: PatientSummaryRow[] = [];
    for (const l of db().links.filter((x) => x.doctorId === req.user.id && x.status === 'accepted')) {
      const p = userById(l.patientId);
      if (!p) continue;
      const rs = db().readings.filter((r) => r.patientId === p.id);
      const [lo, hi] = targets(p);
      const s = computeStats(rs, [], 7, lo, hi);
      rows.push({
        patient: {id: p.id, name: p.name, email: p.email, phone: p.phone, profile: p.profile},
        linkId: l.id,
        shareMeals: l.shareMeals,
        lastReading: rs.sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0] ?? null,
        stats7d: {count: s.count, mean: s.mean, timeInRangePct: s.timeInRangePct, below70Count: s.below70Count, gmi: s.gmi},
        pendingLabRequests: db().labRequests.filter(
          (r) => r.patientId === p.id && r.doctorId === req.user.id && !['resultats_disponibles', 'annulee'].includes(r.status),
        ).length,
      });
    }
    res.json({patients: rows});
  }));

  // ---------- messaging ----------
  const threadMessages = (pid: string, did: string) =>
    db().messages.filter((m) => m.patientId === pid && m.doctorId === did).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  app.get('/api/threads', guard('patient', 'doctor'), h((req, res) => {
    const isP = req.user.role === 'patient';
    const threads: Thread[] = db()
      .links.filter((l) => (isP ? l.patientId : l.doctorId) === req.user.id && l.status === 'accepted')
      .map((l) => {
        const msgs = threadMessages(l.patientId, l.doctorId);
        const other = isP ? l.doctorId : l.patientId;
        return {
          patientId: l.patientId,
          doctorId: l.doctorId,
          counterpartId: other,
          counterpartName: userById(other)?.name ?? '—',
          lastMessage: msgs.at(-1) ?? null,
          unread: msgs.filter((m) => m.fromId !== req.user.id && !m.readAt).length,
        };
      });
    res.json({threads});
  }));

  app.get('/api/messages/:otherId', guard('patient', 'doctor'), h((req, res) => {
    const [pid, did] = req.user.role === 'patient' ? [req.user.id, req.params.otherId] : [req.params.otherId, req.user.id];
    if (!acceptedLink(pid, did)) throw forbidden('Aucun suivi actif avec cet utilisateur.');
    const msgs = threadMessages(pid, did);
    let changed = false;
    for (const m of msgs) if (m.fromId !== req.user.id && !m.readAt) ((m.readAt = now()), (changed = true));
    if (changed) save();
    res.json({messages: msgs});
  }));

  app.post('/api/messages/:otherId', guard('patient', 'doctor'), h((req, res) => {
    const [pid, did] = req.user.role === 'patient' ? [req.user.id, req.params.otherId] : [req.params.otherId, req.user.id];
    if (!acceptedLink(pid, did)) throw forbidden('Aucun suivi actif avec cet utilisateur.');
    const text = str(req.body.text, 2000);
    if (!text) throw bad('Message vide.');
    const m: Message = {id: id(), patientId: pid, doctorId: did, fromId: req.user.id, text, createdAt: now(), readAt: null};
    db().messages.push(m);
    save();
    notify(req.user.id === pid ? did : pid, 'message', `Message de ${req.user.name}`, text.slice(0, 120), req.user.id);
    res.status(201).json({message: m});
  }));

  // ---------- notifications ----------
  app.get('/api/notifications', guard(), h((req, res) => {
    const list = db()
      .notifications.filter((n) => n.userId === req.user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
    res.json({notifications: list});
  }));

  app.post('/api/notifications/read', guard(), h((req, res) => {
    for (const n of db().notifications) if (n.userId === req.user.id) n.read = true;
    save();
    res.json({ok: true});
  }));

  // ---------- lab: schedule, requests, appointments, results ----------
  function parseSchedule(s: Partial<LabSchedule>): LabSchedule {
    const d = DEFAULT_LAB_SCHEDULE;
    const out: LabSchedule = {
      openDays: Array.isArray(s.openDays) ? [...new Set(s.openDays.map(Number).filter((x) => x >= 0 && x <= 6))] : d.openDays,
      opensAt: str(s.opensAt, 5) || d.opensAt,
      closesAt: str(s.closesAt, 5) || d.closesAt,
      slotMinutes: Number(s.slotMinutes) || d.slotMinutes,
      capacity: Number(s.capacity) || d.capacity,
    };
    if (!hhmmValid(out.opensAt) || !hhmmValid(out.closesAt) || out.opensAt >= out.closesAt) throw bad('Horaires invalides.');
    if (![5, 10, 15, 20, 30, 60].includes(out.slotMinutes)) throw bad('Durée de créneau invalide.');
    if (out.capacity < 1 || out.capacity > 20) throw bad('Capacité invalide (1–20).');
    return out;
  }

  const labSchedule = (lab: StoredUser) => lab.schedule ?? DEFAULT_LAB_SCHEDULE;

  /** Free slots of a lab (computed from its weekly schedule minus real bookings). */
  app.get('/api/labs/:labId/slots', guard(), h((req, res) => {
    const lab = userById(req.params.labId);
    if (!lab || lab.role !== 'lab' || lab.status !== 'active') throw notFound('Laboratoire introuvable.');
    const days = Math.min(Number(req.query.days) || 14, 30);
    res.json({slots: freeSlots(lab.id, labSchedule(lab), days), schedule: labSchedule(lab), simulated: !lab.schedule});
  }));

  function reqView(r: LabRequest): LabRequest {
    return {...r, labHomeSampling: !!userById(r.labId)?.homeSampling};
  }
  const canSeeRequest = (u: StoredUser, r: LabRequest) =>
    r.patientId === u.id || r.doctorId === u.id || r.labId === u.id;

  app.get('/api/lab-requests', guard('patient', 'doctor', 'lab'), h((req, res) => {
    const list = db()
      .labRequests.filter((r) => canSeeRequest(req.user, r))
      .filter((r) => (req.query.patientId ? r.patientId === req.query.patientId : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({requests: list.map(reqView)});
  }));

  // Doctor prescribes an analysis → sent to the chosen lab.
  app.post('/api/lab-requests', guard('doctor'), h((req, res) => {
    const patientId = str(req.body.patientId, 60);
    const patient = userById(patientId);
    if (!patient || !acceptedLink(patientId, req.user.id)) throw forbidden('Patient non relié.');
    const lab = userById(str(req.body.labId, 60));
    if (!lab || lab.role !== 'lab' || lab.status !== 'active') throw notFound('Laboratoire introuvable.');
    const tests = (Array.isArray(req.body.tests) ? req.body.tests : []).map((t: unknown) => str(t, 80)).filter(Boolean).slice(0, 15);
    if (!tests.length) throw bad('Choisissez au moins une analyse.');
    const r: LabRequest = {
      id: id(),
      referenceCode: refCode('AN'),
      patientId,
      patientName: patient.name,
      doctorId: req.user.id,
      doctorName: req.user.name,
      labId: lab.id,
      labName: lab.name,
      tests,
      notes: str(req.body.notes, 500),
      fasting: req.body.fasting === true,
      homeVisit: null,
      status: 'demandee',
      proposedSlots: [],
      chosenSlot: null,
      results: [],
      resultsNote: '',
      resultsAt: null,
      createdAt: now(),
      updatedAt: now(),
    };
    db().labRequests.push(r);
    save();
    notify(lab.id, 'lab_request', 'Nouvelle demande d’analyse', `${patient.name} — ${tests.join(', ')}`, r.id);
    notify(patientId, 'lab_request', 'Analyse prescrite', `Dr ${req.user.name} a adressé une demande d'analyse à ${lab.name}.`, r.id);
    res.status(201).json({request: r});
  }));

  const loadRequestFor = (u: StoredUser, rid: string) => {
    const r = db().labRequests.find((x) => x.id === rid);
    if (!r || !canSeeRequest(u, r)) throw notFound();
    return r;
  };

  // Lab proposes slots (must be currently-free slots from its own schedule).
  app.post('/api/lab-requests/:rid/propose', guard('lab'), h((req, res) => {
    const r = loadRequestFor(req.user, req.params.rid);
    if (!['demandee', 'creneaux_proposes'].includes(r.status)) throw bad('Statut incompatible.');
    const free = new Map(freeSlots(req.user.id, labSchedule(req.user), 21).map((s) => [new Date(s.start).getTime(), s]));
    const asked: string[] = Array.isArray(req.body.slots) ? req.body.slots : [];
    const slots = asked.map((s) => free.get(new Date(s).getTime())).filter((s): s is NonNullable<typeof s> => !!s);
    if (!slots.length || slots.length !== asked.length) throw bad("Un ou plusieurs créneaux ne sont plus disponibles.");
    if (slots.length > 10) throw bad('10 créneaux maximum.');
    r.proposedSlots = slots;
    r.status = 'creneaux_proposes';
    r.updatedAt = now();
    save();
    notify(r.patientId, 'lab_slots', 'Créneaux disponibles', `${r.labName} vous propose ${slots.length} créneau(x). Choisissez celui qui vous convient.`, r.id);
    res.json({request: r});
  }));

  // Patient picks one of the proposed slots (capacity re-checked).
  app.post('/api/lab-requests/:rid/book', guard('patient'), h((req, res) => {
    const r = loadRequestFor(req.user, req.params.rid);
    if (!['creneaux_proposes', 'rdv_demande'].includes(r.status)) throw bad("Aucun créneau n'est proposé pour cette demande.");
    const wanted = new Date(String(req.body.start)).getTime();
    const slot = r.proposedSlots.find((s) => new Date(s.start).getTime() === wanted);
    if (!slot) throw bad("Ce créneau ne fait pas partie des propositions du laboratoire.");
    const lab = userById(r.labId);
    if (!lab) throw notFound();
    if (slotLoad(lab.id, slot.start, r.id) >= labSchedule(lab).capacity) throw new HttpError(409, "Ce créneau vient d'être pris. Choisissez-en un autre.");
    if (req.body.homeVisit) {
      if (!lab.homeSampling) throw bad("Ce laboratoire ne propose pas le prélèvement à domicile.");
      const address = str(req.body.homeAddress, 200);
      if (address.length < 8) throw bad('Adresse complète requise pour le prélèvement à domicile.');
      r.homeVisit = {address};
    } else r.homeVisit = null;
    r.chosenSlot = slot;
    r.status = 'rdv_demande';
    r.updatedAt = now();
    save();
    notify(r.labId, 'lab_booked', 'Créneau choisi', `${r.patientName} a choisi le ${new Date(slot.start).toLocaleString('fr-FR')}.`, r.id);
    res.json({request: reqView(r)});
  }));

  app.post('/api/lab-requests/:rid/confirm', guard('lab'), h((req, res) => {
    const r = loadRequestFor(req.user, req.params.rid);
    if (r.status !== 'rdv_demande' || !r.chosenSlot) throw bad('Aucun rendez-vous à confirmer.');
    r.status = 'rdv_confirme';
    r.updatedAt = now();
    save();
    const when = new Date(r.chosenSlot.start).toLocaleString('fr-FR');
    notify(r.patientId, 'lab_confirmed', 'Rendez-vous confirmé', `${r.labName} — ${when}${r.fasting ? ' (à jeun)' : ''}`, r.id);
    notify(r.doctorId, 'lab_confirmed', 'Rendez-vous labo confirmé', `${r.patientName} — ${when}`, r.id);
    res.json({request: r});
  }));

  // Lab releases validated results → patient & doctor.
  app.post('/api/lab-requests/:rid/results', guard('lab'), h((req, res) => {
    const r = loadRequestFor(req.user, req.params.rid);
    if (!['rdv_confirme', 'rdv_demande', 'demandee', 'creneaux_proposes', 'resultats_disponibles'].includes(r.status)) throw bad('Statut incompatible.');
    const lines: LabResultLine[] = (Array.isArray(req.body.results) ? req.body.results : []).slice(0, 40).map((l: Record<string, unknown>) => ({
      test: str(l.test, 80),
      value: str(l.value, 40),
      unit: str(l.unit, 20),
      refRange: str(l.refRange, 40),
      flag: l.flag === 'bas' || l.flag === 'eleve' || l.flag === 'normal' ? l.flag : null,
    }));
    if (!lines.length || lines.some((l) => !l.test || !l.value)) throw bad('Chaque ligne doit avoir un test et une valeur.');
    r.results = lines;
    r.resultsNote = str(req.body.note, 800);
    r.resultsAt = now();
    r.status = 'resultats_disponibles';
    r.updatedAt = now();
    save();
    notify(r.patientId, 'lab_results', 'Résultats disponibles', `${r.labName} — ${r.referenceCode}`, r.id);
    notify(r.doctorId, 'lab_results', 'Résultats disponibles', `${r.patientName} — ${r.referenceCode}`, r.id);
    res.json({request: r});
  }));

  app.post('/api/lab-requests/:rid/cancel', guard('patient', 'doctor', 'lab'), h((req, res) => {
    const r = loadRequestFor(req.user, req.params.rid);
    if (r.status === 'resultats_disponibles' || r.status === 'annulee') throw bad('Impossible d’annuler.');
    r.status = 'annulee';
    r.updatedAt = now();
    save();
    for (const uid of [r.patientId, r.doctorId, r.labId].filter((x) => x !== req.user.id))
      notify(uid, 'lab_cancelled', 'Demande annulée', `${r.referenceCode} annulée par ${req.user.name}.`, r.id);
    res.json({request: r});
  }));

  // ---------- admin ----------
  app.get('/api/admin/users', guard('admin'), h((req, res) => {
    const role = str(req.query.role, 10);
    res.json({users: db().users.filter((u) => u.role !== 'admin' && (!role || u.role === role)).map(publicUser)});
  }));

  app.post('/api/admin/users', guard('admin'), h((req, res) => {
    const role = req.body.role as UserRole;
    if (role !== 'doctor' && role !== 'lab') throw bad("Rôle : 'doctor' ou 'lab'.");
    const name = str(req.body.name, 80);
    const email = normEmail(str(req.body.email, 120));
    const password = String(req.body.password ?? '');
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad('Nom et email valides requis.');
    if (password.length < 8) throw bad('Mot de passe : 8 caractères minimum.');
    if (db().users.some((u) => u.normalizedEmail === email)) throw new HttpError(409, 'Email déjà utilisé.');
    const u: StoredUser = {
      id: id(),
      role,
      name,
      email,
      normalizedEmail: email,
      phone: str(req.body.phone, 30),
      passwordHash: hashPassword(password),
      status: 'active',
      createdAt: now(),
      governorate: GOVERNORATES.includes(req.body.governorate) ? req.body.governorate : undefined,
      ...(validCoords(req.body.lat, req.body.lng) ? {lat: req.body.lat, lng: req.body.lng} : {}),
      teleconsult: role === 'doctor' ? req.body.teleconsult === true : undefined,
      homeSampling: role === 'lab' ? req.body.homeSampling === true : undefined,
      ...(role === 'doctor'
        ? {specialty: str(req.body.specialty, 80) || 'Endocrinologie – Diabétologie', clinic: str(req.body.clinic, 200)}
        : {address: str(req.body.address, 200), city: str(req.body.city, 80), schedule: DEFAULT_LAB_SCHEDULE}),
    };
    db().users.push(u);
    save();
    res.status(201).json({user: publicUser(u)});
  }));

  app.patch('/api/admin/users/:uid', guard('admin'), h((req, res) => {
    const u = userById(req.params.uid);
    if (!u || u.role === 'admin') throw notFound();
    if (req.body.status === 'active' || req.body.status === 'suspended') u.status = req.body.status;
    if (req.body.password) {
      if (String(req.body.password).length < 8) throw bad('Mot de passe : 8 caractères minimum.');
      u.passwordHash = hashPassword(String(req.body.password));
    }
    save();
    res.json({user: publicUser(u)});
  }));

  // Aggregate counts only — admins never see clinical content.
  app.get('/api/admin/overview', guard('admin'), h((_req, res) => {
    const d = db();
    const o: AdminOverview = {
      patients: d.users.filter((u) => u.role === 'patient').length,
      doctors: d.users.filter((u) => u.role === 'doctor').length,
      labs: d.users.filter((u) => u.role === 'lab').length,
      readings: d.readings.length,
      meals: d.meals.length,
      labRequests: d.labRequests.length,
      activeLinks: d.links.filter((l) => l.status === 'accepted').length,
    };
    res.json(o);
  }));

  // ---------- admin: insert the medical expert's data (no code change needed) ----------
  app.get('/api/admin/reference', guard('admin'), h((_req, res) => {
    res.json({
      datasets: DATASETS.map((d) => ({key: d.key, label: d.label, hint: d.hint, columns: d.columns, required: d.required, count: currentRows(d).length})),
      thresholds: reference<{other?: Record<string, number | null>}>('glucose-thresholds.json')?.other ?? {},
    });
  }));

  // Validate (dryRun) or apply an import. format: json|csv, mode: replace|append.
  app.post('/api/admin/reference/:key', guard('admin'), h((req, res) => {
    const d = datasetByKey(req.params.key);
    if (!d) throw notFound('Jeu de données inconnu.');
    const format = req.body.format === 'csv' ? 'csv' : 'json';
    const mode = req.body.mode === 'append' ? 'append' : 'replace';
    const text = String(req.body.text ?? '');
    if (!text.trim()) throw bad('Contenu vide.');
    const {accepted, rejected} = parseImport(d, format, text);
    if (req.body.dryRun === true) return void res.json({accepted: accepted.length, rejected, applied: false});
    if (rejected.length) throw bad(`Import refusé : ${rejected.length} ligne(s) invalide(s). Corrigez puis réessayez (aperçu disponible).`);
    if (!accepted.length) throw bad('Aucune ligne à importer.');
    const total = applyImport(d, accepted, mode);
    res.json({accepted: accepted.length, rejected: [], applied: true, total});
  }));

  // Single thresholds (level-2 hypo, hyper alert, CV and TIR targets) used by the descriptive flags.
  app.post('/api/admin/thresholds', guard('admin'), h((req, res) => {
    const fields: Array<[string, number, number]> = [['level2Hypo', 30, 69], ['hyperAlert', 181, 600], ['tirTargetPct', 1, 100], ['cvTargetPct', 10, 100]];
    const other: Record<string, number | null> = {};
    for (const [k, lo, hi] of fields) {
      const v = req.body[k];
      if (v === null || v === undefined || v === '') other[k] = null;
      else if (typeof v === 'number' && v >= lo && v <= hi) other[k] = v;
      else throw bad(`${k} : nombre entre ${lo} et ${hi} (ou vide pour la valeur par défaut).`);
    }
    const file = path.join(REF_DIR, 'glucose-thresholds.json');
    const doc = JSON.parse(fs.readFileSync(file, 'utf-8'));
    doc.other = {...doc.other, ...other};
    fs.writeFileSync(file + '.tmp', JSON.stringify(doc, null, 2) + '\n');
    fs.renameSync(file + '.tmp', file);
    clearReferenceCache();
    res.json({thresholds: doc.other});
  }));

  // ---------- errors ----------
  app.use('/api', (_req, res) => res.status(404).json({error: 'Route inconnue.'}));
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof HttpError) return void res.status(err.status).json({error: err.message});
    if (err instanceof multer.MulterError) return void res.status(400).json({error: `Fichier refusé : ${err.message}`});
    if (err instanceof SyntaxError) return void res.status(400).json({error: 'JSON invalide.'});
    console.error(err);
    res.status(500).json({error: 'Erreur serveur.'});
  });

  return app;
}
