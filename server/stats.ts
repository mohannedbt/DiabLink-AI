import type {
  GlucoseContext,
  GlucoseReading,
  GlucoseStats,
  Meal,
} from '../src/types/diablink.ts';

import {reference} from './reference.ts';

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function computeStats(
  readings: GlucoseReading[],
  meals: Meal[],
  periodDays: number,
  targetMin = 70,
  targetMax = 180,
): GlucoseStats {
  const since = Date.now() - periodDays * 86400000;
  const rs = readings
    .filter((r) => new Date(r.measuredAt).getTime() >= since)
    .sort((a, b) => +new Date(a.measuredAt) - +new Date(b.measuredAt));
  const vals = rs.map((r) => r.value);
  const n = vals.length;

  const base: GlucoseStats = {
    periodDays,
    count: n,
    mean: null,
    sd: null,
    cv: null,
    min: null,
    max: null,
    targetMin,
    targetMax,
    timeInRangePct: null,
    belowPct: null,
    abovePct: null,
    below54Count: 0,
    below70Count: 0,
    above250Count: 0,
    gmi: null,
    byContext: [],
    trendDelta: null,
    mealResponses: [],
    flags: [],
  };
  if (n === 0) {
    base.flags.push('Aucune mesure enregistrée sur la période.');
    return base;
  }

  const mean = avg(vals);
  const sd = n > 1 ? Math.sqrt(avg(vals.map((v) => (v - mean) ** 2)) * (n / (n - 1))) : 0;
  const inRange = vals.filter((v) => v >= targetMin && v <= targetMax).length;
  const below = vals.filter((v) => v < targetMin).length;
  const above = vals.filter((v) => v > targetMax).length;

  base.mean = round(mean);
  base.sd = round(sd);
  base.cv = round((sd / mean) * 100);
  base.min = Math.min(...vals);
  base.max = Math.max(...vals);
  base.timeInRangePct = round((inRange / n) * 100);
  base.belowPct = round((below / n) * 100);
  base.abovePct = round((above / n) * 100);
  const th = reference<{other?: {level2Hypo?: number | null; hyperAlert?: number | null; cvTargetPct?: number | null}}>('glucose-thresholds.json')?.other;
  const lvl2 = th?.level2Hypo ?? 54;
  const hyper = th?.hyperAlert ?? 250;
  const cvMax = th?.cvTargetPct ?? 36;
  base.below54Count = vals.filter((v) => v < lvl2).length;
  base.below70Count = vals.filter((v) => v < 70).length;
  base.above250Count = vals.filter((v) => v > hyper).length;
  // GMI (%) = 3.31 + 0.02392 × mean glucose (mg/dL)  — Bergenstal et al., Diabetes Care 2018
  base.gmi = round(3.31 + 0.02392 * mean, 1);

  const ctxs = new Map<GlucoseContext, number[]>();
  for (const r of rs) ctxs.set(r.context, [...(ctxs.get(r.context) ?? []), r.value]);
  base.byContext = [...ctxs.entries()].map(([context, v]) => ({
    context,
    count: v.length,
    mean: round(avg(v)),
  }));

  if (n >= 6) {
    const mid = Math.floor(n / 2);
    base.trendDelta = round(avg(vals.slice(mid)) - avg(vals.slice(0, mid)));
  }

  // Meal response: closest "avant repas" ≤60 min before and "après repas" 60–180 min after the meal.
  for (const m of meals) {
    const t = new Date(m.mealAt).getTime();
    if (t < since) continue;
    const before = rs
      .filter((r) => {
        const d = t - new Date(r.measuredAt).getTime();
        return d >= 0 && d <= 60 * 60000;
      })
      .at(-1);
    const after = rs.find((r) => {
      const d = new Date(r.measuredAt).getTime() - t;
      return d >= 60 * 60000 && d <= 180 * 60000;
    });
    if (before && after) {
      base.mealResponses.push({
        mealId: m.id,
        mealAt: m.mealAt,
        carbsG: m.totals.carbsG,
        before: before.value,
        after: after.value,
        delta: after.value - before.value,
      });
    }
  }

  // Descriptive flags only — no diagnosis, no treatment advice.
  if (base.below54Count > 0)
    base.flags.push(`${base.below54Count} mesure(s) < ${lvl2} mg/dL enregistrée(s) — à signaler à votre médecin.`);
  else if (base.below70Count > 0)
    base.flags.push(`${base.below70Count} mesure(s) < 70 mg/dL sur la période.`);
  if (base.above250Count > 0)
    base.flags.push(`${base.above250Count} mesure(s) > ${hyper} mg/dL sur la période.`);
  const fasting = base.byContext.find((c) => c.context === 'a_jeun');
  if (fasting && fasting.count >= 3 && fasting.mean > targetMax)
    base.flags.push(`Glycémie à jeun moyenne de ${fasting.mean} mg/dL, au-dessus de la cible.`);
  if (base.cv !== null && base.cv > cvMax)
    base.flags.push(`Variabilité glycémique élevée (CV ${base.cv} %, repère ≤ ${cvMax} %).`);
  if (base.trendDelta !== null && Math.abs(base.trendDelta) >= 20)
    base.flags.push(
      `Tendance ${base.trendDelta > 0 ? 'à la hausse' : 'à la baisse'} : ${base.trendDelta > 0 ? '+' : ''}${base.trendDelta} mg/dL entre la 1re et la 2e moitié de la période.`,
    );
  if (n < 10) base.flags.push('Peu de mesures : les indicateurs sont à interpréter avec prudence.');

  return base;
}
