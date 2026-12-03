import {useEffect, useState} from 'react';
import {request} from '../lib/api';
import {Card} from './ui';

interface Guideline {
  id: string;
  mealsPerDay: number;
  snacksPerDay: number;
  maxHoursBetweenMeals: number;
  carbsPerMealG: {min: number; max: number};
  suggestedTimes: Record<string, string>;
  source?: string;
}
const LABEL: Record<string, string> = {petit_dejeuner: 'Petit-déj.', dejeuner: 'Déjeuner', collation: 'Collation', diner: 'Dîner'};

/** "Quand et combien manger" — rendered from reference-data/meal-guidelines.json (medical expert). */
export function MealGuidelines() {
  const [g, setG] = useState<Guideline[]>([]);
  useEffect(() => {
    request<{mealGuidelines: {profiles: Guideline[]} | null}>('/api/reference').then((r) => setG(r.mealGuidelines?.profiles ?? [])).catch(() => {});
  }, []);
  const p = g[0];
  if (!p) return null;
  return (
    <Card title="Repères : quand et combien manger">
      <p className="text-sm text-slate-700">{p.mealsPerDay} repas + {p.snacksPerDay} collation(s) · pas plus de {p.maxHoursBetweenMeals} h entre deux repas · environ {p.carbsPerMealG.min}–{p.carbsPerMealG.max} g de glucides par repas.</p>
      <div className="flex flex-wrap gap-2 mt-2">{Object.entries(p.suggestedTimes).map(([k, v]) => <span key={k} className="px-2.5 py-1 rounded-full bg-slate-100 text-xs">{LABEL[k] ?? k} · {v}</span>)}</div>
      <p className="text-xs text-slate-400 mt-2">Repères généraux{p.source ? ` (${p.source})` : ''} — à adapter avec votre médecin.</p>
    </Card>
  );
}
