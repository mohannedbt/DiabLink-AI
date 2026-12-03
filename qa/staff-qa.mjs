/**
 * Browser QA for the lab and admin screens (real Chrome). Needs a SEEDED server with an admin:
 *   DATA_DIR=/tmp/qa REFERENCE_DIR=/tmp/qaref npm run seed -- --reset
 *   ADMIN_EMAIL=admin@qa.local ADMIN_PASSWORD=AdminQa12345 PORT=3151 NODE_ENV=production DATA_DIR=… REFERENCE_DIR=… npm start
 *   BASE=http://localhost:3151 npm run qa:staff
 * Use a temporary REFERENCE_DIR: the import test writes foods/meal data.
 */
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3151';
const S = process.env.OUT || new URL('./out', import.meta.url).pathname;
fs.mkdirSync(S, {recursive: true});
const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu']});
const errors = [], res = [];
const ok = (n, c, x = '') => res.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  → ' + x : ''}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function newPage(w = 1200, h = 900) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({width: w, height: h});
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); p.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  p.on('dialog', (d) => d.accept('NouveauMotDePasse1')); return p;
}
const click = async (p, text, tag = 'button', nth = 0) => {
  const f = await p.evaluate((t, tag, nth) => { const els = [...document.querySelectorAll(tag)].filter((e) => e.innerText.trim().includes(t) || (e.getAttribute('aria-label') || '').includes(t)); const el = els[nth]; if (el) { el.scrollIntoView({block: 'center'}); el.click(); return true; } return false; }, text, tag, nth);
  if (!f) throw new Error(`click: not found "${text}"`); await wait(400);
};
const body = (p) => p.evaluate(() => document.body.innerText);
async function login(p, email, pw) {
  await p.goto(BASE, {waitUntil: 'domcontentloaded'}); await wait(700); await click(p, 'Connexion'); await wait(300);
  await p.type('input[type=email]', email); await p.type('input[type=password]', pw);
  await p.evaluate(() => [...document.querySelectorAll('form button[type=submit]')].find((e) => /connecter/i.test(e.innerText))?.click()); await wait(1200);
}
const raw = (p, method, url, token, o) => p.evaluate(async (method, url, token, o) => { const r = await fetch(url, {method, headers: {'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {})}, body: o ? JSON.stringify(o) : undefined}); return r.json(); }, method, url, token, o);
try {
  // seed a prescription through the API (doctor → lab)
  const api = await newPage(); await api.goto(BASE, {waitUntil: 'domcontentloaded'});
  const tk = async (email) => (await raw(api, 'POST', '/api/auth/login', null, {email, password: 'Demo12345!'})).token;
  const [dt, pt, lt] = [await tk('doctor@demo.diablink'), await tk('patient@demo.diablink'), await tk('lab@demo.diablink')];
  const labId = (await raw(api, 'GET', '/api/auth/me', lt)).user.id, patientId = (await raw(api, 'GET', '/api/auth/me', pt)).user.id;
  const created = await raw(api, 'POST', '/api/lab-requests', dt, {patientId, labId, tests: ['HbA1c', 'Glycémie à jeun'], fasting: true});
  const rid = created.request?.id; ok('setup: doctor prescribed analyses', !!rid);

  // ===== LAB (UI) =====
  const lab = await newPage(); await login(lab, 'lab@demo.diablink', 'Demo12345!');
  let t = await body(lab);
  ok('lab: sees the incoming request with patient and tests', /Amine Gharbi/.test(t) && /HbA1c/.test(t) && /patient à jeun/.test(t));
  await lab.screenshot({path: `${S}/shot-lab-demandes.png`, fullPage: true});
  // choose 2 slots then send
  const n = await lab.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter((x) => /^\d\d:\d\d$/.test(x.innerText.trim())); bs.slice(0, 2).forEach((x) => x.click()); return bs.length; });
  await wait(300); await click(lab, 'Envoyer la proposition'); await wait(900); t = await body(lab);
  ok('lab: proposed 2 free slots', n > 2 && /Créneaux proposés/.test(t), `${n} free slot buttons`);
  // patient books via API → lab confirms in UI
  const slots = (await raw(api, 'GET', `/api/lab-requests`, pt)).requests.find((r) => r.id === rid).proposedSlots;
  await raw(api, 'POST', `/api/lab-requests/${rid}/book`, pt, {start: slots[0].start});
  await wait(1500); t = await body(lab);
  ok('lab: live update shows chosen slot to confirm', /Confirmer le rendez-vous/.test(t));
  await click(lab, 'Confirmer le rendez-vous'); await wait(700); t = await body(lab);
  ok('lab: appointment confirmed → results form available', /Rendez-vous confirmé/.test(t) && /Saisir les résultats/.test(t));
  await click(lab, 'Saisir les résultats'); await wait(300);
  const vals = await lab.$$('input[aria-label="Valeur"]'); await vals[0].type('7.4'); await vals[1].type('1.12');
  await lab.screenshot({path: `${S}/shot-lab-results.png`, fullPage: true});
  await click(lab, 'Publier les résultats'); await wait(900);
  const mine = (await raw(api, 'GET', '/api/lab-requests', pt)).requests.find((r) => r.id === rid);
  ok('lab: published results reach the patient', mine.status === 'resultats_disponibles' && mine.results.length === 2 && mine.results[0].value === '7.4');
  // schedule
  await click(lab, 'Horaires'); await wait(500);
  await lab.$eval('input[type=number][min="5"]', (e) => e.scrollIntoView());
  await lab.click('input[type=number][min="5"]', {clickCount: 3}); await lab.type('input[type=number][min="5"]', '20');
  await click(lab, 'Enregistrer'); await wait(700);
  const me = await raw(api, 'GET', '/api/auth/me', lt);
  ok('lab: schedule saved (20 min slots)', me.user.schedule.slotMinutes === 20 && /Enregistré/.test(await body(lab)));
  await lab.screenshot({path: `${S}/shot-lab-horaires.png`, fullPage: true});

  // ===== ADMIN (UI) =====
  const ad = await newPage(); await login(ad, 'admin@qa.local', 'AdminQa12345');
  t = await body(ad);
  ok('admin: overview shows aggregate counts only', /Patients/.test(t) && /Liens actifs/.test(t) && !/glycémie/i.test(t));
  await click(ad, 'Comptes'); await wait(500);
  const inputs = await ad.$$('form input');
  await ad.type('form input:not([type=checkbox])', 'Dr Test Kasserine');
  const em = await ad.$$('form input[type=email]'); await em[0].type('dr.kasserine.qa@x.tn');
  await ad.type('form input[minlength="8"]', 'MotDePasse123');
  await click(ad, 'Créer le compte'); await wait(900); t = await body(ad);
  ok('admin: created a doctor account', /Compte créé : dr\.kasserine\.qa@x\.tn/.test(t) && /Dr Test Kasserine/.test(t), `${inputs.length} inputs`);
  const lg = await raw(api, 'POST', '/api/auth/login', null, {email: 'dr.kasserine.qa@x.tn', password: 'MotDePasse123'});
  ok('admin: new doctor can log in', !!lg.token);
  await click(ad, 'Suspendre', 'button', 0); await wait(600);
  await click(ad, 'Données médicales'); await wait(600);
  t = await body(ad);
  ok('admin: data tab lists the 6 datasets, empty ones flagged', /Aliments et plats/.test(t) && /Pharmacies de garde/.test(t) && /vide/.test(t));
  await ad.screenshot({path: `${S}/shot-admin-data.png`, fullPage: true});
  // CSV import with one bad row: preview, then fix & import
  const csvBad = 'name,carbsG,kcal,source\nCouscous cuit,23,112,CIQUAL\nPain,500,250,CIQUAL';
  await ad.type('textarea', csvBad); await click(ad, 'Vérifier'); await wait(700); t = await body(ad);
  ok('admin: preview flags the invalid row, no write', /1 ligne\(s\) valide/.test(t) && /ligne 3 : carbsG/.test(t));
  await ad.$eval('textarea', (e) => { e.value = ''; }); 
  await ad.click('textarea', {clickCount: 3}); await ad.keyboard.press('Backspace');
  await ad.type('textarea', 'name,carbsG,kcal,source\nCouscous cuit,23,112,CIQUAL\nDattes,75,280,CIQUAL');
  await click(ad, 'Importer'); await wait(900); t = await body(ad);
  const ref = await raw(api, 'GET', '/api/reference', pt);
  ok('admin: valid CSV imported and served to patients', /Import appliqué : 2/.test(t) && ref.foods.length === 2, `foods=${ref.foods.length}`);
  await ad.screenshot({path: `${S}/shot-admin-import.png`, fullPage: true});
  // thresholds
  const ths = await ad.$$('input[inputmode=decimal]'); await ths[0].type('50');
  await click(ad, 'Enregistrer les seuils'); await wait(700);
  const refs = await raw(api, 'GET', '/api/reference', pt);
  ok('admin: thresholds saved and served', refs.glucoseThresholds.other.level2Hypo === 50);

  // ===== mobile =====
  for (const [who, email, pw] of [['lab', 'lab@demo.diablink', 'Demo12345!'], ['admin', 'admin@qa.local', 'AdminQa12345']]) {
    const m = await newPage(390, 800); await login(m, email, pw);
    if (who === 'admin') { await click(m, 'Données médicales'); await wait(400); }
    await m.screenshot({path: `${S}/shot-${who}-mobile.png`});
    ok(`mobile ${who}: no horizontal overflow`, !(await m.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
  }
} catch (e) { res.push('CRASH  ' + e.message); }
console.log(res.join('\n'));
process.exitCode = res.some((r) => !r.startsWith('PASS')) ? 1 : 0; console.log('\nconsole errors:', errors.length ? '\n' + [...new Set(errors)].join('\n') : 'none');
await b.close();
