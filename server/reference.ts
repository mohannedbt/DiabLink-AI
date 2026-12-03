import fs from 'fs';
import path from 'path';

const DIR = path.join(process.cwd(), 'reference-data');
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
