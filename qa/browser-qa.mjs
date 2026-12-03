/**
 * Browser QA (real Chrome via puppeteer-core): public pages, patient, doctor and lab flows, offline queue,
 * GPS search, mobile overflow. Needs a running, SEEDED server:
 *   npm run seed && npm run build && NODE_ENV=production PORT=3150 npm start    (other terminal)
 *   npm run qa            # BASE=http://localhost:3150  OUT=./qa/out  CHROME=/usr/bin/google-chrome
 * Re-running within 2 minutes makes the urgent-alert step hit its rate limit (accepted). Screenshots go to OUT.
 */
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3150';
const S = process.env.OUT || new URL('./out', import.meta.url).pathname;
fs.mkdirSync(S, {recursive: true});
const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu']});
const errors = []; const res = [];
const ok = (name, cond, extra = '') => { res.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  → ' + extra : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function newPage(w = 1200, h = 900) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
  await ctx.overridePermissions(BASE, ['geolocation']);
  await p.setGeolocation({latitude: 35.1676, longitude: 8.8365}); // Kasserine
  await p.setViewport({width: w, height: h});
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[console.error] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  p.on('dialog', (d) => d.dismiss());
  return p;
}
const clickText = async (p, text, tag = 'button', nth = 0) => {
  const ok = await p.evaluate((t, tag, nth) => { const els = [...document.querySelectorAll(tag)].filter((e) => e.innerText.trim().includes(t) || (e.getAttribute('aria-label') || '').includes(t)); const el = els[nth]; if (el) { el.scrollIntoView({block: 'center'}); el.click(); return true; } return false; }, text, tag, nth);
  if (!ok) throw new Error(`click: not found "${text}"`); await wait(350);
};
const body = (p) => p.evaluate(() => document.body.innerText);
async function login(p, email, pw = 'Demo12345!') {
  await p.goto(BASE, {waitUntil: 'domcontentloaded'}); await wait(800);
  await clickText(p, 'Connexion'); await wait(300);
  await p.type('input[type=email]', email); await p.type('input[type=password]', pw);
  await p.evaluate(() => [...document.querySelectorAll('form button[type=submit]')].find((e) => /connecter/i.test(e.innerText))?.click());
  await wait(1200);
}
const api = (p, method, url, token, bodyObj) => p.evaluate(async (method, url, token, bodyObj) => {
  const r = await fetch(url, {method, headers: {'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {})}, body: bodyObj ? JSON.stringify(bodyObj) : undefined});
  return r.json();
}, method, url, token, bodyObj);

try {
  // ================= PATIENT =================
  const p = await newPage();
  await login(p, 'patient@demo.diablink');
  let t = await body(p);
  ok('patient: logged in, header shows Urgence + name', t.includes('Urgence') && t.includes('Amine Gharbi'));
  ok('patient: Today card shows last reading + À faire', /dernière mesure/i.test(t) && /à faire/i.test(t));
  await p.screenshot({path: `${S}/shot-patient-suivi.png`, fullPage: true});

  // g/L → mg/dL conversion + low glucose card
  await p.select('select[aria-label="Unité"]', 'g/L');
  await p.type('input[type=number][step=any]', '0.62');
  await clickText(p, 'Enregistrer');
  await wait(900); t = await body(p);
  ok('patient: 0.62 g/L saved → low-glucose card (62 mg/dL, rule 15-15)', t.includes('Mesure basse enregistrée : 62 mg/dL') && /15 g de glucides/.test(t));
  await p.screenshot({path: `${S}/shot-low-card.png`});

  // offline queue
  await p.setOfflineMode(true);
  await p.type('input[type=number][step=any]', '1');
  await p.select('select[aria-label="Unité"]', 'g/L');
  await clickText(p, 'Enregistrer'); await wait(800); t = await body(p);
  ok('offline: reading queued, banner shown', /Hors ligne : 1 mesure/.test(t));
  const q1 = await p.evaluate(() => JSON.parse(localStorage.getItem('diablink_pending_readings') || '[]').length);
  await p.setOfflineMode(false);
  await p.evaluate(() => window.dispatchEvent(new Event('online'))); await wait(1500); t = await body(p);
  const q2 = await p.evaluate(() => JSON.parse(localStorage.getItem('diablink_pending_readings') || '[]').length);
  ok('offline: queue synced after reconnect', q1 === 1 && q2 === 0 && !/Hors ligne : /.test(t), `queue ${q1}→${q2}`);

  // Urgency modal
  await clickText(p, 'Urgence'); await wait(500); t = await body(p);
  ok('urgency modal: SAMU 190 + emergency contact', t.includes('190') && t.includes('Sami (fils)'));
  ok('urgency modal: guide red-flags listed', t.includes('Repères du guide') && /acidocétose/.test(t));
  await p.screenshot({path: `${S}/shot-urgence.png`});
  await clickText(p, "Envoyer l'alerte"); await wait(800); t = await body(p);
  ok('urgency: alert → "notifié" (no linked doctor in demo? sent to doctor)', /Alerte envoyée à 1 médecin/.test(t) || /Aucun médecin/.test(t) || /vient déjà d.être envoyée/.test(t), (t.match(/Alerte envoyée[^.]*\.|Aucun médecin[^.]*\./) || [''])[0]);
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('[aria-label="Fermer"]')?.click()); await wait(300);

  // Mon médecin / find care with GPS
  await clickText(p, 'Mon médecin'); await wait(500);
  await clickText(p, 'Autour de ma position'); await wait(1500); t = await body(p);
  ok('find care (GPS Kasserine): nearest doctor first is Dr Hedi Mansouri', t.indexOf('Dr Hedi Mansouri') > -1 && t.indexOf('Dr Hedi Mansouri') < t.indexOf('Dr Rim Jlassi'));
  ok('find care: distance + teleconsultation badges', /0 km/.test(t) && /Téléconsultation/.test(t));
  await p.screenshot({path: `${S}/shot-findcare.png`, fullPage: true});
  await clickText(p, 'Laboratoires', 'button'); await wait(300);
  await clickText(p, 'Autour de ma position'); await wait(1500); t = await body(p);
  ok('labs near Kasserine: Sidi Bouzid lab (platform) listed with domicile', /Laboratoire Sidi Bouzid Centre/.test(t) && /Prélèvement à domicile/.test(t));
  ok('labs: annuaire entries shown as "à appeler" + unverified warning', /Annuaire · à appeler/.test(t) && /non vérifiée/.test(t));
  const arabic = await p.evaluate(() => !![...document.querySelectorAll('[dir=auto]')].find((e) => /[\u0600-\u06FF]/.test(e.innerText)));
  ok('labs: Arabic names rendered', arabic);
  await clickText(p, 'Demander le suivi', 'button').catch(() => {});

  // Profil
  await clickText(p, 'Profil'); await wait(400);
  await clickText(p, 'Enregistrer'); await wait(600); t = await body(p);
  ok('profile: save works', /Enregistré\./.test(t));

  // Guide
  await clickText(p, 'Guide'); await wait(500); t = await body(p);
  ok('guide tab: sections + sources', /Hypoglycémie : reconnaître et agir/.test(t) && /\[15\]/.test(t));

  // Repas (manual, no AI key)
  await clickText(p, 'Repas'); await wait(400); t = await body(p);
  ok('meals: AI disabled message (no key) and manual entry offered', /GEMINI_API_KEY/.test(t));
  await clickText(p, 'Saisir manuellement'); await wait(300);
  const inputs = await p.$$('input[type=text], input:not([type])');
  await p.evaluate(() => { const el = [...document.querySelectorAll('input')].find((i) => i.closest('label')?.innerText.includes('Description')); el && el.focus(); });
  await p.keyboard.type('Couscous aux légumes');
  await p.evaluate(() => { const els = [...document.querySelectorAll('label')].filter((l) => /Aliment/.test(l.innerText)); els[0]?.querySelector('input')?.focus(); });
  await p.keyboard.type('Couscous');
  await p.evaluate(() => { const l = [...document.querySelectorAll('label')].find((l) => /Gluc\. g/.test(l.innerText)); const i = l?.querySelector('input'); i?.focus(); i?.select(); });
  await p.keyboard.type('60');
  await clickText(p, 'Enregistrer ce repas'); await wait(900); t = await body(p);
  ok('meals: manual meal saved and listed', /Couscous aux légumes/.test(t) && /60 g glucides/.test(t));

  // AI summary (local engine)
  await clickText(p, 'Résumé IA'); await wait(400);
  await clickText(p, 'Générer'); await wait(1200); t = await body(p);
  ok('ai summary: local engine produces descriptive summary + disclaimer', /Calcul local/.test(t) && /ni un diagnostic/i.test(t));
  await p.screenshot({path: `${S}/shot-summary.png`, fullPage: true});

  // ================= DOCTOR: prescribe to platform lab =================
  const d = await newPage();
  await login(d, 'doctor@demo.diablink');
  t = await body(d);
  ok('doctor: patient list shows Amine Gharbi', /Amine Gharbi/.test(t));
  await d.screenshot({path: `${S}/shot-doctor-list.png`});
  await clickText(d, 'Amine Gharbi', 'td'); await wait(1500); t = await body(d);
  ok('doctor: patient detail (stats, meals, chart)', /Glycémie/.test(t) && /Repas/.test(t) && /Variabilité/.test(t));
  const alertMsg = /ALERTE du patient Amine Gharbi/.test(await d.evaluate(async () => { const tok = localStorage.getItem('diablink_token'); const th = await (await fetch('/api/threads', {headers: {Authorization: 'Bearer ' + tok}})).json(); const m = await (await fetch('/api/messages/' + th.threads[0].counterpartId, {headers: {Authorization: 'Bearer ' + tok}})).json(); return m.messages.map((x) => x.text).join('\n'); }));
  ok('doctor: received the urgent alert as a message', alertMsg);
  await d.screenshot({path: `${S}/shot-doctor-patient.png`, fullPage: true});
  await clickText(d, 'Prescrire une analyse'); await wait(500);
  const labOpts = await d.$$eval('select option', (o) => o.map((x) => x.innerText));
  ok('doctor prescribe: only platform labs offered (no annuaire)', labOpts.some((x) => /Sidi Bouzid/.test(x)) && !labOpts.some((x) => /[\u0600-\u06FF]/.test(x)), labOpts.filter((x) => /Labo/.test(x)).join(' | '));
  await d.evaluate(() => { const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => /Sidi Bouzid/.test(o.innerText))); s.value = [...s.options].find((o) => /Sidi Bouzid/.test(o.innerText)).value; s.dispatchEvent(new Event('change', {bubbles: true})); });
  await clickText(d, 'Envoyer la demande'); await wait(1000); t = await body(d);
  ok('doctor: lab request created', /Envoyée au laboratoire/.test(t));

  // ================= LAB (UI is a stub → use API as the lab) =================
  const lab = await newPage();
  await lab.goto(BASE, {waitUntil: 'domcontentloaded'});
  const lg = await api(lab, 'POST', '/api/auth/login', null, {email: 'lab.sidibouzid@demo.diablink', password: 'Demo12345!'});
  const reqs = await api(lab, 'GET', '/api/lab-requests', lg.token);
  const rid = reqs.requests[0].id;
  const slots = await api(lab, 'GET', `/api/labs/${lg.user.id}/slots`, lg.token);
  const pr = await api(lab, 'POST', `/api/lab-requests/${rid}/propose`, lg.token, {slots: slots.slots.slice(0, 3).map((s) => s.start)});
  ok('lab (API): slots proposed', pr.request?.status === 'creneaux_proposes');

  // ================= PATIENT books with home visit =================
  await p.goto(BASE, {waitUntil: 'domcontentloaded'}); await wait(1800);
  t = await body(p);
  ok('patient: "À faire" shows slot to choose', /Choisissez un créneau/.test(t));
  await clickText(p, 'Choisissez un créneau', 'button'); await wait(700);
  await clickText(p, 'à mon domicile', 'label'); await wait(200);
  await p.type('input[placeholder^="Adresse complète"]', 'Douar Essaada, près de la mosquée, Sidi Bouzid');
  const slotBtn = await p.$$eval('button', (bs) => bs.filter((x) => /à \d\d:\d\d|\d\d:\d\d/.test(x.innerText) && /·/.test(x.innerText)).length);
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /·\s*\d\d:\d\d/.test(x.innerText))?.click()); await wait(900); t = await body(p);
  ok('patient: booked home visit, shown as pending lab confirmation', /à domicile : Douar Essaada/.test(t) && /en attente de confirmation/.test(t), `${slotBtn} slot buttons`);
  await p.screenshot({path: `${S}/shot-booking.png`, fullPage: true});
  // lab confirms + publishes (API), patient sees results live (SSE)
  await api(lab, 'POST', `/api/lab-requests/${rid}/confirm`, lg.token);
  await api(lab, 'POST', `/api/lab-requests/${rid}/results`, lg.token, {results: [{test: 'HbA1c', value: '7.1', unit: '%', refRange: '—', flag: 'normal'}], note: 'ok'});
  await wait(1500); t = await body(p);
  ok('patient: results visible after lab publishes', /Résultats disponibles/.test(t) && /7\.1/.test(t));
  const bell = await p.evaluate(() => document.querySelector('[aria-label=Notifications]')?.innerText);
  ok('patient: live notifications badge (SSE)', Number(bell) >= 1, `badge=${bell}`);

  // ================= mobile patient =================
  const m = await newPage(390, 800);
  await login(m, 'patient@demo.diablink');
  await m.screenshot({path: `${S}/shot-patient-mobile.png`, fullPage: false});
  const ov = await m.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  ok('mobile patient: no horizontal page overflow', !ov);
} catch (e) { res.push('CRASH  ' + e.message); }
console.log(res.join('\n'));
process.exitCode = res.some((r) => !r.startsWith('PASS')) ? 1 : 0; console.log('\nconsole/page errors:', errors.length ? '\n' + [...new Set(errors)].join('\n') : 'none');
await b.close();
