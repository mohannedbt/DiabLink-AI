import {GoogleGenAI, Type} from '@google/genai';
import {referenceFoods} from './reference.ts';
import type {
  GlucoseStats,
  Meal,
  MealAnalysisDraft,
  MealItem,
  Uncertainty,
} from '../src/types/diablink.ts';

export const DISCLAIMER =
  "Observations descriptives générées automatiquement. Elles ne constituent ni un diagnostic, ni un avis d'urgence, ni une recommandation de traitement ou de dose. Seul votre médecin peut interpréter ces données.";

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

let client: GoogleGenAI | null = null;
function gemini(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key.startsWith('MY_')) return null;
  client ??= new GoogleGenAI({apiKey: key});
  return client;
}
export const aiAvailable = () => gemini() !== null;

// Phrases the AI must never output (diagnosis / dosing / emergency calls).
const FORBIDDEN = [
  /\b(augment|diminu|réduis|reduis|baiss|modifi|ajust|arrêt|arret|stopp)\w*\s+(votre |la |ta |ton |l[’'])?(dose|insuline|traitement|metformine|médicament)/i,
  /\b(unités?|ui)\s+d[’']insuline/i,
  /\bvous (êtes|etes|avez) (diabétique|en hypoglyc|en hyperglyc|en acidocétose)/i,
  /\bappelez (le )?(15|18|190|samu)/i,
  /\bdiagnostic de\b/i,
  /\b(risque|risquez|vous risquez)\b[^.]{0,40}\b(complication|rétinopathie|néphropathie|neuropathie|amputation)/i,
];
export const violatesSafety = (text: string) => FORBIDDEN.some((re) => re.test(text));

const SUMMARY_SYSTEM = `Tu es l'assistant de synthèse de DiabLink AI, une plateforme de suivi du diabète.
Tu rédiges en français un compte rendu DESCRIPTIF des données fournies, destiné au patient et à son médecin.
RÈGLES ABSOLUES :
- Ne pose JAMAIS de diagnostic, ne qualifie pas une situation d'urgence, ne recommande ni ne modifie aucun traitement, dose ou médicament.
- Ne prédis aucune complication et ne qualifie aucun risque futur (rétinopathie, néphropathie, etc.).
- N'invente aucun chiffre : utilise uniquement les statistiques fournies.
- Reste factuel (« la moyenne est de… », « on observe… ») et signale les variations à examiner avec le médecin.
- Dans "questionsForDoctor", formule des questions que le patient pourrait poser, pas des conseils.
- Si les données sont insuffisantes, dis-le.`;

export interface SummaryOutput {
  summary: string;
  observations: string[];
  questionsForDoctor: string[];
  engine: 'gemini' | 'local';
}

export function localSummary(stats: GlucoseStats, patientName: string): SummaryOutput {
  if (stats.count === 0) {
    return {
      summary: `Aucune mesure n'a été enregistrée par ${patientName} sur les ${stats.periodDays} derniers jours.`,
      observations: [],
      questionsForDoctor: [],
      engine: 'local',
    };
  }
  const ctx = stats.byContext
    .map((c) => `${c.context.replace('_', ' ')} : ${c.mean} mg/dL (${c.count})`)
    .join(' ; ');
  return {
    summary:
      `Sur les ${stats.periodDays} derniers jours, ${stats.count} mesure(s) ont été enregistrées. ` +
      `Moyenne ${stats.mean} mg/dL (min ${stats.min}, max ${stats.max}), ` +
      `${stats.timeInRangePct} % du temps dans la cible ${stats.targetMin}–${stats.targetMax} mg/dL, ` +
      `${stats.belowPct} % en dessous et ${stats.abovePct} % au-dessus. ` +
      `Indicateur estimé (GMI) : ${stats.gmi} % — estimation indicative, distincte de l'HbA1c de laboratoire.`,
    observations: [...stats.flags, ...(ctx ? [`Moyennes par contexte — ${ctx}.`] : [])],
    questionsForDoctor: [
      ...(stats.below70Count > 0 ? ['Que penser des mesures basses enregistrées récemment ?'] : []),
      ...(stats.above250Count > 0 ? ['Que penser des valeurs élevées enregistrées ?'] : []),
      'Ces données sont-elles cohérentes avec mes derniers résultats de laboratoire ?',
    ],
    engine: 'local',
  };
}

export async function aiSummary(
  stats: GlucoseStats,
  patientName: string,
  meals: Meal[],
  notes: string[],
): Promise<SummaryOutput> {
  const ai = gemini();
  const fallback = localSummary(stats, patientName);
  if (!ai || stats.count === 0) return fallback;
  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: JSON.stringify({
        statistiques: stats,
        repasRecents: meals.slice(0, 15).map((m) => ({
          date: m.mealAt,
          type: m.mealType,
          description: m.description,
          glucidesG: m.totals.carbsG,
          incertitude: m.uncertainty,
        })),
        notesEtSymptomesDuPatient: notes.slice(0, 20),
      }),
      config: {
        systemInstruction: SUMMARY_SYSTEM,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {type: Type.STRING},
            observations: {type: Type.ARRAY, items: {type: Type.STRING}},
            questionsForDoctor: {type: Type.ARRAY, items: {type: Type.STRING}},
          },
          required: ['summary', 'observations', 'questionsForDoctor'],
        },
      },
    });
    const parsed = JSON.parse(res.text ?? '{}') as Partial<SummaryOutput>;
    const out: SummaryOutput = {
      summary: String(parsed.summary ?? ''),
      observations: (parsed.observations ?? []).map(String),
      questionsForDoctor: (parsed.questionsForDoctor ?? []).map(String),
      engine: 'gemini',
    };
    const all = [out.summary, ...out.observations, ...out.questionsForDoctor].join('\n');
    if (!out.summary || violatesSafety(all)) return fallback; // guardrail
    return out;
  } catch (err) {
    console.error('Gemini summary failed, using local fallback:', err);
    return fallback;
  }
}

const MEAL_SYSTEM = `Tu analyses la photo d'un repas pour un patient diabétique (cuisine tunisienne/méditerranéenne possible).
Identifie les aliments visibles, estime les portions en grammes et les glucides. Sois honnête sur l'incertitude :
une photo ne permet qu'une estimation approximative (portions, sauces, huiles cachées).
"uncertainty" vaut "faible" uniquement si les aliments et portions sont clairs, "elevee" si plats mélangés/sauces/portions illisibles.
Ne donne AUCUN conseil de traitement ni de dose d'insuline. Si l'image n'est pas un repas, renvoie items=[] et uncertainty="elevee".`;

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v) * 10) / 10) : 0);

export async function analyzeMealPhoto(
  image: Buffer,
  mimeType: string,
  hint: string,
): Promise<MealAnalysisDraft> {
  const ai = gemini();
  if (!ai) throw new Error('AI_UNAVAILABLE');
  const foods = referenceFoods();
  const grounding = foods.length
    ? `\n\nTable de référence (pour 100 g ; valeurs moyennes, certaines non encore validées : garde une incertitude au moins « moyenne » et rappelle que la recette change tout) — utilise ces valeurs quand l'aliment correspond :\n${JSON.stringify(foods.map((f) => ({n: f.name, c: f.carbsG, k: f.kcal, portion: f.portionG})))}`
    : '';
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {inlineData: {mimeType, data: image.toString('base64')}},
          {text: hint ? `Indication du patient : ${hint}` : 'Analyse ce repas.'},
        ],
      },
    ],
    config: {
      systemInstruction: MEAL_SYSTEM + grounding,
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          description: {type: Type.STRING},
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: {type: Type.STRING},
                grams: {type: Type.NUMBER},
                carbsG: {type: Type.NUMBER},
                kcal: {type: Type.NUMBER},
              },
              required: ['name', 'carbsG', 'kcal'],
            },
          },
          proteinG: {type: Type.NUMBER},
          fatG: {type: Type.NUMBER},
          uncertainty: {type: Type.STRING, enum: ['faible', 'moyenne', 'elevee']},
          notes: {type: Type.STRING},
        },
        required: ['description', 'items', 'proteinG', 'fatG', 'uncertainty', 'notes'],
      },
    },
  });
  const p = JSON.parse(res.text ?? '{}') as {
    description?: string;
    items?: Array<Partial<MealItem>>;
    proteinG?: number;
    fatG?: number;
    uncertainty?: Uncertainty;
    notes?: string;
  };
  const items: MealItem[] = (p.items ?? []).map((i) => ({
    name: String(i.name ?? 'Aliment'),
    grams: i.grams == null ? null : num(i.grams),
    carbsG: num(i.carbsG),
    kcal: num(i.kcal),
  }));
  const unc: Uncertainty = ['faible', 'moyenne', 'elevee'].includes(p.uncertainty as string)
    ? (p.uncertainty as Uncertainty)
    : 'elevee';
  return {
    description: String(p.description ?? ''),
    items,
    totals: {
      carbsG: num(items.reduce((s, i) => s + i.carbsG, 0)),
      kcal: num(items.reduce((s, i) => s + i.kcal, 0)),
      proteinG: num(p.proteinG),
      fatG: num(p.fatG),
    },
    uncertainty: unc,
    notes: String(p.notes ?? ''),
  };
}
