import fs from 'fs';
import path from 'path';
import {GOVERNORATES} from '../src/types/diablink.ts';
import {REF_DIR, clearReferenceCache, reference} from './reference.ts';

type Row = Record<string, unknown>;
export interface Dataset {
  key: string;
  label: string;
  file: string;
  arrayKey: string;
  /** Columns for the CSV template (and JSON keys). */
  columns: string[];
  numeric: string[];
  /** Columns holding several values separated by " | " in CSV. */
  lists?: string[];
  required: string[];
  validate?: (r: Row) => string | null;
  hint: string;
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const GOV = GOVERNORATES as readonly string[];

export const DATASETS: Dataset[] = [
  {key: 'foods', label: 'Aliments et plats (glucides, kcal)', file: 'foods.tn.json', arrayKey: 'foods',
    columns: ['name', 'carbsG', 'kcal', 'proteinG', 'fatG', 'fiberG', 'gi', 'portionG', 'household', 'source', 'status'],
    numeric: ['carbsG', 'kcal', 'proteinG', 'fatG', 'fiberG', 'gi', 'portionG'], required: ['name', 'carbsG', 'kcal', 'source'],
    validate: (r) => (r.carbsG as number) < 0 || (r.carbsG as number) > 100 ? 'carbsG doit être entre 0 et 100 (pour 100 g)' : (r.kcal as number) < 0 || (r.kcal as number) > 900 ? 'kcal hors limites (0–900 pour 100 g)' : null,
    hint: 'Valeurs pour 100 g, avec la source (ex. table CIQUAL). Utilisé pour guider l’analyse IA des repas.'},
  {key: 'labTests', label: 'Analyses de laboratoire (unités, valeurs de référence)', file: 'lab-tests.json', arrayKey: 'tests',
    columns: ['name', 'unit', 'refRange', 'fasting', 'frequency', 'turnaround', 'source'], numeric: [], required: ['name', 'unit', 'refRange', 'source'],
    hint: 'Préremplit l’unité et la valeur de référence quand le laboratoire saisit des résultats. « fasting » : oui/non.'},
  {key: 'mealProfiles', label: 'Repères repas (quand et combien manger)', file: 'meal-guidelines.json', arrayKey: 'profiles',
    columns: ['id', 'mealsPerDay', 'snacksPerDay', 'maxHoursBetweenMeals', 'carbsMinG', 'carbsMaxG', 'timePetitDejeuner', 'timeDejeuner', 'timeCollation', 'timeDiner', 'source'],
    numeric: ['mealsPerDay', 'snacksPerDay', 'maxHoursBetweenMeals', 'carbsMinG', 'carbsMaxG'], required: ['id', 'mealsPerDay', 'carbsMinG', 'carbsMaxG', 'source'],
    validate: (r) => (r.carbsMinG as number) > (r.carbsMaxG as number) ? 'carbsMinG > carbsMaxG' : null,
    hint: 'Un profil par ligne ; le premier est affiché aux patients dans l’onglet Repas. Heures au format HH:MM.'},
  {key: 'labs', label: 'Annuaire des laboratoires', file: 'labs.tn.json', arrayKey: 'labs',
    columns: ['id', 'name', 'nameLatin', 'address', 'city', 'governorate', 'phones', 'lat', 'lng', 'approxLocation', 'homeSampling', 'verified'],
    numeric: ['lat', 'lng'], lists: ['phones'], required: ['id', 'name', 'address', 'city', 'governorate', 'phones', 'lat', 'lng'],
    validate: (r) => !GOV.includes(r.governorate as string) ? `gouvernorat inconnu : ${r.governorate}` : (r.lat as number) < 29 || (r.lat as number) > 38 || (r.lng as number) < 7 || (r.lng as number) > 12 ? 'coordonnées hors de la Tunisie' : null,
    hint: 'Plusieurs téléphones séparés par « | ». « verified » = oui seulement si le laboratoire a été appelé et confirmé.'},
  {key: 'thresholds', label: 'Seuils glycémiques (cibles par contexte)', file: 'glucose-thresholds.json', arrayKey: 'targets',
    columns: ['context', 'minMgdl', 'maxMgdl', 'population', 'source'], numeric: ['minMgdl', 'maxMgdl'], required: ['context', 'minMgdl', 'maxMgdl', 'source'],
    validate: (r) => (r.minMgdl as number) >= (r.maxMgdl as number) ? 'minMgdl doit être < maxMgdl' : null,
    hint: 'Cibles par contexte (a_jeun, avant_repas, apres_repas, coucher) et population. Les seuils 54 / 250 / CV se règlent dans le fichier (section other).'},
  {key: 'pharmacies', label: 'Pharmacies de garde (optionnel)', file: 'pharmacies-garde.json', arrayKey: 'pharmacies',
    columns: ['governorate', 'name', 'address', 'phone', 'lat', 'lng', 'dutyDates', 'source'], numeric: ['lat', 'lng'], lists: ['dutyDates'], required: ['governorate', 'name', 'phone', 'source'],
    validate: (r) => !GOV.includes(r.governorate as string) ? `gouvernorat inconnu : ${r.governorate}` : null,
    hint: 'Dates de garde au format AAAA-MM-JJ séparées par « | ».'},
];

export const datasetByKey = (k: string) => DATASETS.find((d) => d.key === k);

const fileOf = (d: Dataset) => path.join(REF_DIR, d.file);
export function currentRows(d: Dataset): Row[] {
  clearReferenceCache();
  const v = reference<Record<string, unknown>>(d.file)?.[d.arrayKey];
  return Array.isArray(v) ? (v as Row[]) : [];
}

/** Minimal RFC-4180 CSV parser (quotes, commas, newlines; auto-detects ; separator). */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const first = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const toBool = (v: string) => /^(oui|yes|true|1|vrai)$/i.test(v.trim());
const BOOLS = ['fasting', 'approxLocation', 'homeSampling', 'verified'];

function fromCsv(d: Dataset, text: string): {rows: Row[]; errors: Array<{row: number; error: string}>} {
  const table = parseCsv(text);
  const errors: Array<{row: number; error: string}> = [];
  if (table.length < 2) return {rows: [], errors: [{row: 0, error: 'Fichier vide (en-tête + au moins une ligne).'}]};
  const head = table[0].map((h) => h.trim());
  const unknown = head.filter((h) => !d.columns.includes(h));
  if (unknown.length) errors.push({row: 1, error: `Colonne(s) inconnue(s) : ${unknown.join(', ')}. Attendu : ${d.columns.join(', ')}`});
  const rows = table.slice(1).map((cells) => {
    const r: Row = {};
    head.forEach((h, i) => {
      const v = (cells[i] ?? '').trim();
      if (v === '' || !d.columns.includes(h)) return;
      if (d.numeric.includes(h)) r[h] = Number(v.replace(',', '.'));
      else if (BOOLS.includes(h)) r[h] = toBool(v);
      else if (d.lists?.includes(h)) r[h] = v.split('|').map((x) => x.trim()).filter(Boolean);
      else r[h] = v;
    });
    return r;
  });
  return {rows, errors};
}

/** Reshape flat meal-profile CSV columns into the nested structure the app uses. */
function shape(d: Dataset, r: Row): Row {
  if (d.key === 'mealProfiles' && ('carbsMinG' in r || 'carbsMaxG' in r)) {
    const out: Row = {...r};
    out.carbsPerMealG = {min: r.carbsMinG, max: r.carbsMaxG};
    out.suggestedTimes = Object.fromEntries(([['petit_dejeuner', 'timePetitDejeuner'], ['dejeuner', 'timeDejeuner'], ['collation', 'timeCollation'], ['diner', 'timeDiner']] as const).filter(([, k]) => r[k]).map(([m, k]) => [m, r[k]]));
    for (const k of ['carbsMinG', 'carbsMaxG', 'timePetitDejeuner', 'timeDejeuner', 'timeCollation', 'timeDiner']) delete out[k];
    return out;
  }
  if (d.key === 'thresholds') return {...r};
  return r;
}

export interface ImportResult {
  accepted: Row[];
  rejected: Array<{row: number; error: string}>;
}

export function parseImport(d: Dataset, format: 'json' | 'csv', text: string): ImportResult {
  let raw: Row[] = [];
  const rejected: ImportResult['rejected'] = [];
  if (format === 'csv') {
    const c = fromCsv(d, text);
    raw = c.rows;
    rejected.push(...c.errors);
    if (c.errors.length) return {accepted: [], rejected};
  } else {
    let v: unknown;
    try { v = JSON.parse(text); } catch { return {accepted: [], rejected: [{row: 0, error: 'JSON invalide.'}]}; }
    const arr = Array.isArray(v) ? v : (v as Record<string, unknown>)?.[d.arrayKey];
    if (!Array.isArray(arr)) return {accepted: [], rejected: [{row: 0, error: `Attendu : un tableau, ou un objet avec la clé « ${d.arrayKey} ».`}]};
    raw = arr as Row[];
  }
  if (raw.length > 5000) return {accepted: [], rejected: [{row: 0, error: '5000 lignes maximum par import.'}]};
  const accepted: Row[] = [];
  raw.forEach((r0, i) => {
    const n = i + (format === 'csv' ? 2 : 1);
    if (!r0 || typeof r0 !== 'object') return void rejected.push({row: n, error: 'Ligne invalide.'});
    const r = shape(d, r0);
    const flat = d.key === 'mealProfiles' ? {...r, carbsMinG: (r.carbsPerMealG as Row | undefined)?.min, carbsMaxG: (r.carbsPerMealG as Row | undefined)?.max} : r;
    const missing = d.required.filter((k) => flat[k] === undefined || flat[k] === '' || (Array.isArray(flat[k]) && !(flat[k] as unknown[]).length));
    if (missing.length) return void rejected.push({row: n, error: `champ(s) manquant(s) : ${missing.join(', ')}`});
    const badNum = d.numeric.find((k) => flat[k] !== undefined && !num(flat[k]));
    if (badNum) return void rejected.push({row: n, error: `${badNum} doit être un nombre`});
    const err = d.validate?.(flat) ?? null;
    if (err) return void rejected.push({row: n, error: err});
    accepted.push(r);
  });
  return {accepted, rejected};
}

/** Merge on a natural key (name/id) when appending. */
const keyOf = (d: Dataset, r: Row) => String(r.id ?? r.name ?? `${r.context}|${r.population ?? ''}`).toLowerCase();

export function applyImport(d: Dataset, rows: Row[], mode: 'replace' | 'append'): number {
  let out = rows;
  if (mode === 'append') {
    const map = new Map(currentRows(d).map((r) => [keyOf(d, r), r]));
    for (const r of rows) map.set(keyOf(d, r), r);
    out = [...map.values()];
  }
  let doc: Record<string, unknown> = {};
  try { doc = JSON.parse(fs.readFileSync(fileOf(d), 'utf-8')); } catch { /* new file */ }
  doc[d.arrayKey] = out;
  const tmp = fileOf(d) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(doc, null, 2) + '\n');
  fs.renameSync(tmp, fileOf(d));
  clearReferenceCache();
  return out.length;
}
