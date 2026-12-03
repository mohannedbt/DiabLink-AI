/**
 * Demo seed — SYNTHETIC data only (the Annexe states the prototype uses fictional data).
 *   npm run seed            → adds demo accounts if missing
 *   npm run seed -- --reset → wipes data/db.json first
 * All demo accounts use the password from DEMO_PASSWORD (default "Demo12345!").
 */
import crypto from 'crypto';
import fs from 'fs';
import {DEFAULT_LAB_SCHEDULE, type GlucoseContext, type GlucoseReading, type Meal} from '../src/types/diablink.ts';
import {hashPassword} from './auth.ts';
import {DATA_DIR, db, flushSync, type StoredUser} from './db.ts';

if (process.argv.includes('--reset')) fs.rmSync(`${DATA_DIR}/db.json`, {force: true});

const PASSWORD = process.env.DEMO_PASSWORD || 'Demo12345!';
const id = () => crypto.randomUUID();
const iso = (d: Date) => d.toISOString();

function user(p: Partial<StoredUser> & Pick<StoredUser, 'role' | 'name' | 'email'>): StoredUser {
  const ex = db().users.find((u) => u.normalizedEmail === p.email);
  if (ex) return ex;
  const u: StoredUser = {
    id: id(),
    normalizedEmail: p.email,
    passwordHash: hashPassword(PASSWORD),
    status: 'active',
    createdAt: iso(new Date()),
    ...p,
  };
  db().users.push(u);
  return u;
}

const doctor = user({role: 'doctor', name: 'Dr Salma Ben Ammar', email: 'doctor@demo.diablink', phone: '+216 71 000 001', governorate: 'Tunis', lat: 36.8335, lng: 10.2297, teleconsult: true, specialty: 'Endocrinologie – Diabétologie', clinic: 'Cabinet Les Berges du Lac, Tunis'});
user({role: 'doctor', name: 'Dr Karim Trabelsi', email: 'doctor2@demo.diablink', phone: '+216 71 000 002', governorate: 'Ariana', lat: 36.8625, lng: 10.1956, teleconsult: false, specialty: 'Médecine générale', clinic: 'Cabinet Ennasr, Ariana'});
// Synthetic rural-area providers (to demo distance search and teleconsultation)
user({role: 'doctor', name: 'Dr Hedi Mansouri', email: 'doctor.kasserine@demo.diablink', phone: '+216 77 000 003', governorate: 'Kasserine', lat: 35.1676, lng: 8.8365, teleconsult: true, specialty: 'Médecine générale', clinic: 'Cabinet Centre-ville, Kasserine'});
user({role: 'doctor', name: 'Dr Rim Jlassi', email: 'doctor.sidibouzid@demo.diablink', phone: '+216 76 000 004', governorate: 'Sidi Bouzid', lat: 35.0382, lng: 9.4849, teleconsult: true, specialty: 'Endocrinologie – Diabétologie', clinic: 'Polyclinique, Sidi Bouzid'});
user({role: 'lab', name: 'Laboratoire Sidi Bouzid Centre', email: 'lab.sidibouzid@demo.diablink', phone: '+216 76 000 005', address: 'Avenue Habib Bourguiba', city: 'Sidi Bouzid', governorate: 'Sidi Bouzid', lat: 35.0382, lng: 9.4849, homeSampling: true, schedule: DEFAULT_LAB_SCHEDULE});
const lab = user({role: 'lab', name: 'Laboratoire Pasteur Lac', email: 'lab@demo.diablink', address: 'Rue du Lac Turkana', city: 'Tunis', governorate: 'Tunis', lat: 36.8335, lng: 10.2297, phone: '+216 71 000 006', schedule: DEFAULT_LAB_SCHEDULE});
const patient = user({role: 'patient', name: 'Amine Gharbi', email: 'patient@demo.diablink', phone: '+216 20 000 000', governorate: 'Kasserine', emergencyContact: {name: 'Sami (fils)', phone: '+216 20 000 111'}, profile: {diabetesType: 'type2', birthYear: 1976, targetMin: 70, targetMax: 180}});

if (!db().links.some((l) => l.patientId === patient.id)) {
  db().links.push({id: id(), patientId: patient.id, doctorId: doctor.id, status: 'accepted', shareMeals: true, createdAt: iso(new Date()), updatedAt: iso(new Date())});
}

if (!db().readings.some((r) => r.patientId === patient.id)) {
  // Deterministic PRNG so the demo is reproducible.
  let s = 42;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const plan: Array<[number, GlucoseContext, number]> = [
    [7.0, 'a_jeun', 122],
    [11.8, 'avant_repas', 112],
    [14.0, 'apres_repas', 168],
    [19.0, 'avant_repas', 118],
    [21.0, 'apres_repas', 172],
  ];
  const readings: GlucoseReading[] = [];
  const meals: Meal[] = [];
  for (let d = 30; d >= 0; d--) {
    const drift = (30 - d) * -0.4; // slight improvement over the month
    for (const [hour, context, base] of plan) {
      if (rnd() < 0.12) continue; // missed measurement
      const t = new Date();
      t.setDate(t.getDate() - d);
      t.setHours(Math.floor(hour), Math.round((hour % 1) * 60) + Math.floor(rnd() * 12), 0, 0);
      if (t.getTime() > Date.now()) continue;
      let v = Math.round(base + drift + gauss() * 18);
      if (d === 9 && context === 'apres_repas' && hour === 14) v = 262;
      if (d === 4 && context === 'a_jeun') v = 66;
      readings.push({id: id(), patientId: patient.id, value: Math.max(40, v), context, measuredAt: iso(t), note: d === 4 && context === 'a_jeun' ? 'Sueurs et fatigue au réveil' : '', symptoms: d === 4 && context === 'a_jeun' ? ['sueurs', 'fatigue'] : [], createdAt: iso(t)});
    }
    if (d <= 10) {
      const t = new Date();
      t.setDate(t.getDate() - d);
      t.setHours(12, 30, 0, 0);
      if (t.getTime() < Date.now()) {
        const carbs = Math.round(55 + rnd() * 50);
        meals.push({id: id(), patientId: patient.id, mealType: 'dejeuner', mealAt: iso(t), photoUrl: null, description: d % 2 ? 'Couscous au poulet et légumes' : 'Riz, poisson grillé, salade', items: [{name: d % 2 ? 'Couscous' : 'Riz', grams: 180, carbsG: carbs, kcal: carbs * 4 + 120}], totals: {carbsG: carbs, kcal: carbs * 4 + 220, proteinG: 28, fatG: 14}, uncertainty: 'moyenne', source: 'manuel', aiNotes: '', createdAt: iso(t)});
      }
    }
  }
  db().readings.push(...readings);
  db().meals.push(...meals);
}

flushSync();
console.log('Seed done (synthetic data). Demo logins (password: %s):', PASSWORD);
console.log('  rural demo: doctor.kasserine@ · doctor.sidibouzid@ · lab.sidibouzid@ (…demo.diablink)');
console.log('  patient@demo.diablink · doctor@demo.diablink · doctor2@demo.diablink · lab@demo.diablink');
