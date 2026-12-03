import fs from 'fs';
import path from 'path';

export const REF_DIR = process.env.REFERENCE_DIR || path.join(process.cwd(), 'reference-data');
const DIR = REF_DIR;
export const clearReferenceCache = () => cache.clear();
const cache = new Map<string, unknown>();

/** Loads a JSON file filled in by the medical expert. Returns null if missing/invalid. */
export function reference<T = unknown>(file: string): T | null {
  if (cache.has(file)) return cache.get(file) as T;
  try {
    const v = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf-8')) as T;
    cache.set(file, v);
    return v;
  } catch {
    return null;
  }
}

export interface RefFood {
  name: string;
  carbsG: number;
  kcal: number;
  proteinG?: number;
  fatG?: number;
  gi?: number;
  portionG?: number;
  household?: string;
}
export const referenceFoods = (): RefFood[] => reference<{foods: RefFood[]}>('foods.tn.json')?.foods ?? [];

/** Third-party lab listings (annuaire): informational, call-only — not accounts on the platform. */
export interface RefLab {
  id: string;
  name: string;
  nameLatin?: string;
  address: string;
  city: string;
  governorate: string;
  phones: string[];
  lat: number;
  lng: number;
  approxLocation: boolean;
  homeSampling?: boolean;
  verified: boolean;
}
export const referenceLabs = (): RefLab[] => reference<{labs: RefLab[]}>('labs.tn.json')?.labs ?? [];
export const labsNote = (): string => reference<{note?: string}>('labs.tn.json')?.note ?? '';
