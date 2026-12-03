import {Camera, Plus, Sparkles, Trash2} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {api, uploadFile} from '../lib/api';
import {pendingCount, saveReading, syncPending} from '../lib/offlineQueue';
import {fmtDateTime, glucoseTone, toLocalInput} from '../lib/format';
import {
  GLUCOSE_CONTEXT_LABEL,
  MEAL_TYPE_LABEL,
  type AuthUser,
  type CareLink,
  type GlucoseContext,
  type GlucoseReading,
  type GlucoseStats,
  type Meal,
  type MealAnalysisDraft,
  type MealType,
  type Notification,
} from '../types/diablink';
import {AiSummaryPanel} from './AiSummaryPanel';
import {GlucoseChart} from './GlucoseChart';
import {TodayCard} from './TodayCard';
import {FindCare} from './FindCare';
import {ProfilePanel} from './ProfilePanel';
import {GuideTab, LowGlucoseCard} from './GuideTab';
import {MealGuidelines} from './MealGuidelines';
import {LabRequestsPatient} from './LabRequestsPatient';
import {Messaging} from './Messaging';
import {Badge, Btn, Card, Empty, ErrorLine, Field, Stat, inputCls} from './ui';

export type PatientTab = 'suivi' | 'repas' | 'resume' | 'medecin' | 'analyses' | 'guide' | 'profil' | 'messages';
const SYMPTOMS = ['soif', 'fatigue', 'sueurs', 'vertiges', 'vision floue', 'faim intense'];

export function PatientWorkspace({user, tab, lastEvent, aiEnabled, onUserChange, onNavigate}: {user: AuthUser; tab: PatientTab; lastEvent: Notification | null; aiEnabled: boolean; onUserChange: (u: AuthUser) => void; onNavigate: (t: PatientTab) => void}) {
  if (tab === 'suivi') return <Tracking user={user} onUserChange={onUserChange} lastEvent={lastEvent} onNavigate={onNavigate} />;
  if (tab === 'repas') return <Meals user={user} aiEnabled={aiEnabled} />;
  if (tab === 'resume') return <AiSummaryPanel patientId={user.id} mode="patient" aiEnabled={aiEnabled} />;
  if (tab === 'medecin') return <MyDoctors lastEvent={lastEvent} />;
  if (tab === 'guide') return <GuideTab />;
  if (tab === 'profil') return <ProfilePanel user={user} onUserChange={onUserChange} />;
  if (tab === 'analyses') return <LabRequestsPatient lastEvent={lastEvent} />;
  return <Messaging meId={user.id} lastEvent={lastEvent} />;
}

// ---------------------------------------------------------------- Tracking
function Tracking({user, onUserChange, lastEvent, onNavigate}: {user: AuthUser; onUserChange: (u: AuthUser) => void; lastEvent: Notification | null; onNavigate: (t: PatientTab) => void}) {
  const [days, setDays] = useState(14);
  const [readings, setReadings] = useState<GlucoseReading[]>([]);
  const [stats, setStats] = useState<GlucoseStats | null>(null);
  const [error, setError] = useState('');
  const lo = user.profile?.targetMin ?? 70, hi = user.profile?.targetMax ?? 180;

  const load = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([api.readings(user.id, days), api.stats(user.id, days)]);
      setReadings(r.readings);
      setStats(s.stats);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
  }, [user.id, days]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <TodayCard user={user} readings={readings} lastEvent={lastEvent} onNavigate={onNavigate} />
      <ReadingForm onSaved={load} />
      <Card title="Évolution de la glycémie" action={
        <div className="flex gap-1">{[7, 14, 30, 90].map((d) => (
          <button key={d} onClick={() => setDays(d)} className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${days === d ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{d} j</button>
        ))}</div>}>
        <ErrorLine msg={error} />
        <GlucoseChart readings={readings} targetMin={lo} targetMax={hi} days={days} />
        <p className="text-xs text-slate-500 mt-1">Zone verte : cible {lo}–{hi} mg/dL. <TargetEditor user={user} onUserChange={onUserChange} /></p>
      </Card>
      {stats && stats.count > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Moyenne" value={`${stats.mean}`} hint="mg/dL" />
          <Stat label="Dans la cible" value={`${stats.timeInRangePct} %`} tone={stats.timeInRangePct! >= 70 ? 'text-emerald-600' : 'text-amber-600'} />
          <Stat label="Mesures < 70" value={stats.below70Count} tone={stats.below70Count ? 'text-amber-600' : undefined} />
          <Stat label="GMI estimé" value={`${stats.gmi} %`} hint="indicatif, ≠ HbA1c labo" />
        </div>
      )}
      {stats && stats.flags.length > 0 && (
        <Card title="À noter">
          <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">{stats.flags.map((f) => <li key={f}>{f}</li>)}</ul>
        </Card>
      )}
      <Card title="Dernières mesures">
        {readings.length === 0 ? <Empty>Aucune mesure. Ajoutez votre première glycémie ci-dessus.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {[...readings].reverse().slice(0, 15).map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <span className={`w-16 font-bold ${glucoseTone(r.value, lo, hi)}`}>{r.value}</span>
                <span className="text-slate-500 w-36">{fmtDateTime(r.measuredAt)}</span>
                <Badge>{GLUCOSE_CONTEXT_LABEL[r.context]}</Badge>
                <span className="text-slate-500 truncate flex-1">{[...r.symptoms, r.note].filter(Boolean).join(' · ')}</span>
                <button aria-label="Supprimer" onClick={async () => { await api.deleteReading(r.id); load(); }} className="text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function TargetEditor({user, onUserChange}: {user: AuthUser; onUserChange: (u: AuthUser) => void}) {
  const [open, setOpen] = useState(false);
  const [lo, setLo] = useState(user.profile?.targetMin ?? 70);
  const [hi, setHi] = useState(user.profile?.targetMax ?? 180);
  const [err, setErr] = useState('');
  if (!open) return <button className="underline cursor-pointer" onClick={() => setOpen(true)}>Modifier (avec votre médecin)</button>;
  return (
    <span className="inline-flex items-center gap-1">
      <input type="number" className="w-16 border rounded px-1" value={lo} onChange={(e) => setLo(+e.target.value)} />–
      <input type="number" className="w-16 border rounded px-1" value={hi} onChange={(e) => setHi(+e.target.value)} />
      <button className="underline cursor-pointer" onClick={async () => {
        try { const r = await api.updateMe({targetMin: lo, targetMax: hi}); onUserChange(r.user); setOpen(false); } catch (e) { setErr(e instanceof Error ? e.message : ''); }
      }}>OK</button>
      {err && <span className="text-red-600">{err}</span>}
    </span>
  );
}

function ReadingForm({onSaved}: {onSaved: () => void}) {
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState<'mg/dL' | 'g/L' | 'mmol/L'>('mg/dL');
  const [low, setLow] = useState<number | null>(null);
  const [queued, setQueued] = useState(pendingCount());
  useEffect(() => {
    const sync = () => syncPending().then((n) => { setQueued(pendingCount()); if (n) onSaved(); });
    sync();
    window.addEventListener('online', sync);
    return () => window.removeEventListener('online', sync);
  }, [onSaved]);
  const [context, setContext] = useState<GlucoseContext>('a_jeun');
  const [at, setAt] = useState(toLocalInput());
  const [note, setNote] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await saveReading({value: Number(value), unit, context, measuredAt: new Date(at).toISOString(), note, symptoms});
      setQueued(r.queued ? pendingCount() : 0);
      setValue(''); setNote(''); setSymptoms([]); setAt(toLocalInput());
      const mg = unit === 'g/L' ? Number(value) * 100 : unit === 'mmol/L' ? Number(value) * 18.016 : Number(value);
      setLow(Math.round(mg) < 70 ? Math.round(mg) : null);
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : 'Erreur'); }
    finally { setBusy(false); }
  };

  return (<>
    {low !== null && <LowGlucoseCard value={low} onClose={() => setLow(null)} />}
    {queued > 0 && <p role="status" className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2">Hors ligne : {queued} mesure(s) enregistrée(s) sur votre téléphone, envoi automatique dès le retour du réseau.</p>}
    <Card title="Nouvelle mesure">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field label="Glycémie"><div className="flex gap-1"><input type="number" step="any" inputMode="decimal" required className={inputCls} value={value} onChange={(e) => setValue(e.target.value)} /><select aria-label="Unité" className="border border-slate-300 rounded-xl text-sm px-1" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)}><option>mg/dL</option><option>g/L</option><option>mmol/L</option></select></div></Field>
          <Field label="Contexte"><select className={inputCls} value={context} onChange={(e) => setContext(e.target.value as GlucoseContext)}>
            {Object.entries(GLUCOSE_CONTEXT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Date et heure"><input type="datetime-local" className={inputCls} value={at} max={toLocalInput()} onChange={(e) => setAt(e.target.value)} required /></Field>
          <Field label="Commentaire"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-slate-500">Symptômes :</span>
          {SYMPTOMS.map((s) => (
            <button type="button" key={s} onClick={() => setSymptoms((x) => x.includes(s) ? x.filter((y) => y !== s) : [...x, s])}
              className={`px-2.5 py-1 rounded-full text-xs cursor-pointer border ${symptoms.includes(s) ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-300 text-slate-600'}`}>{s}</button>
          ))}
        </div>
        <ErrorLine msg={error} />
        <Btn type="submit" loading={busy}><Plus className="w-4 h-4" /> Enregistrer</Btn>
      </form>
    </Card></>
  );
}

// ---------------------------------------------------------------- Meals
function Meals({user, aiEnabled}: {user: AuthUser; aiEnabled: boolean}) {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [draft, setDraft] = useState<MealAnalysisDraft | null>(null);
  const [mealType, setMealType] = useState<MealType>('dejeuner');
  const [at, setAt] = useState(toLocalInput());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api.meals(user.id, 30).then((r) => setMeals(r.meals)).catch((e) => setError(e.message)), [user.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f: File | null) => {
    setFile(f); setDraft(null); setError('');
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  const analyze = async () => {
    if (!file) return;
    setBusy(true); setError('');
    try { setDraft((await api.analyzeMeal(file, hint)).draft); }
    catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
      setDraft({description: hint, items: [], totals: {carbsG: 0, kcal: 0, proteinG: 0, fatG: 0}, uncertainty: 'elevee', notes: ''}); // manual fallback
    }
    finally { setBusy(false); }
  };

  const manual = () => { setDraft({description: '', items: [{name: '', grams: null, carbsG: 0, kcal: 0}], totals: {carbsG: 0, kcal: 0, proteinG: 0, fatG: 0}, uncertainty: 'elevee', notes: ''}); setFile(null); setPreview(null); };

  const updateItem = (i: number, patch: Partial<MealAnalysisDraft['items'][number]>) => {
    if (!draft) return;
    const items = draft.items.map((it, k) => (k === i ? {...it, ...patch} : it));
    setDraft({...draft, items, totals: {...draft.totals, carbsG: round(items.reduce((s, x) => s + (+x.carbsG || 0), 0)), kcal: round(items.reduce((s, x) => s + (+x.kcal || 0), 0))}});
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true); setError('');
    try {
      const photoUrl = file ? (await uploadFile(file)).url : null;
      await api.addMeal({mealType, mealAt: new Date(at).toISOString(), photoUrl, description: draft.description, items: draft.items.filter((i) => i.name.trim()), totals: draft.totals, uncertainty: draft.uncertainty, source: file && aiEnabled && !error ? 'ia' : 'manuel', aiNotes: draft.notes});
      pick(null); setDraft(null); setHint(''); load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <MealGuidelines />
      <Card title="Analyser un repas">
        <div className="grid md:grid-cols-[220px_1fr] gap-4">
          <div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
            <button onClick={() => fileRef.current?.click()} className="w-full aspect-square rounded-2xl border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden text-slate-500 hover:border-teal-500 cursor-pointer">
              {preview ? <img src={preview} alt="Repas" className="w-full h-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-sm"><Camera className="w-6 h-6" />Photo du repas</span>}
            </button>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Repas"><select className={inputCls} value={mealType} onChange={(e) => setMealType(e.target.value as MealType)}>{Object.entries(MEAL_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Date et heure"><input type="datetime-local" className={inputCls} value={at} max={toLocalInput()} onChange={(e) => setAt(e.target.value)} /></Field>
            </div>
            <Field label="Précision (optionnel)"><input className={inputCls} placeholder="ex : couscous au poulet, 1 portion" value={hint} onChange={(e) => setHint(e.target.value)} maxLength={200} /></Field>
            <div className="flex gap-2 flex-wrap">
              <Btn onClick={analyze} disabled={!file || !aiEnabled} loading={busy && !draft}><Sparkles className="w-4 h-4" /> Analyser avec l'IA</Btn>
              <Btn variant="ghost" onClick={manual}>Saisir manuellement</Btn>
            </div>
            {!aiEnabled && <p className="text-xs text-amber-700">Analyse IA non configurée sur ce serveur (GEMINI_API_KEY). Saisie manuelle disponible.</p>}
            <ErrorLine msg={error} />
          </div>
        </div>

        {draft && (
          <div className="mt-5 border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-display font-bold">Estimation à vérifier</h4>
              <Badge tone={draft.uncertainty === 'faible' ? 'green' : draft.uncertainty === 'moyenne' ? 'amber' : 'red'}>Incertitude {draft.uncertainty === 'elevee' ? 'élevée' : draft.uncertainty}</Badge>
            </div>
            <Field label="Description"><input className={inputCls} value={draft.description} onChange={(e) => setDraft({...draft, description: e.target.value})} /></Field>
            <div className="space-y-2">
              {draft.items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_70px_70px_70px_auto] gap-2 items-end">
                  <Field label={i === 0 ? 'Aliment' : ''}><input className={inputCls} value={it.name} onChange={(e) => updateItem(i, {name: e.target.value})} /></Field>
                  <Field label={i === 0 ? 'g' : ''}><input type="number" className={inputCls} value={it.grams ?? ''} onChange={(e) => updateItem(i, {grams: e.target.value === '' ? null : +e.target.value})} /></Field>
                  <Field label={i === 0 ? 'Gluc. g' : ''}><input type="number" className={inputCls} value={it.carbsG} onChange={(e) => updateItem(i, {carbsG: +e.target.value})} /></Field>
                  <Field label={i === 0 ? 'kcal' : ''}><input type="number" className={inputCls} value={it.kcal} onChange={(e) => updateItem(i, {kcal: +e.target.value})} /></Field>
                  <button aria-label="Retirer" className="pb-2 text-slate-400 hover:text-red-600 cursor-pointer" onClick={() => setDraft({...draft, items: draft.items.filter((_, k) => k !== i)})}><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              <Btn variant="ghost" onClick={() => setDraft({...draft, items: [...draft.items, {name: '', grams: null, carbsG: 0, kcal: 0}]})}><Plus className="w-4 h-4" /> Ajouter un aliment</Btn>
            </div>
            <div className="flex gap-4 text-sm"><b>Total :</b><span>{draft.totals.carbsG} g glucides</span><span>{draft.totals.kcal} kcal</span><span>{draft.totals.proteinG} g protéines</span><span>{draft.totals.fatG} g lipides</span></div>
            {draft.notes && <p className="text-xs text-slate-500">Note IA : {draft.notes}</p>}
            <p className="text-xs text-slate-500">Estimation indicative issue d'une photo ; elle ne remplace pas un avis diététique ni une décision de traitement.</p>
            <Btn onClick={save} loading={busy}>Enregistrer ce repas</Btn>
          </div>
        )}
      </Card>

      <Card title="Repas récents">
        {meals.length === 0 ? <Empty>Aucun repas enregistré.</Empty> : (
          <ul className="grid sm:grid-cols-2 gap-3">
            {meals.slice(0, 12).map((m) => (
              <li key={m.id} className="flex gap-3 border border-slate-200 rounded-xl p-3">
                {m.photoUrl ? <img src={m.photoUrl} alt="" className="w-16 h-16 rounded-lg object-cover" /> : <div className="w-16 h-16 rounded-lg bg-slate-100" />}
                <div className="flex-1 min-w-0 text-sm">
                  <div className="font-semibold truncate">{m.description || MEAL_TYPE_LABEL[m.mealType]}</div>
                  <div className="text-slate-500 text-xs">{MEAL_TYPE_LABEL[m.mealType]} · {fmtDateTime(m.mealAt)}</div>
                  <div className="text-xs mt-1">{m.totals.carbsG} g glucides · {m.totals.kcal} kcal · <Badge tone={m.source === 'ia' ? 'blue' : 'slate'}>{m.source === 'ia' ? 'IA' : 'manuel'}</Badge></div>
                </div>
                <button aria-label="Supprimer" className="text-slate-400 hover:text-red-600 self-start cursor-pointer" onClick={async () => { await api.deleteMeal(m.id); load(); }}><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
const round = (n: number) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- Doctors (consent)
function MyDoctors({lastEvent}: {lastEvent: Notification | null}) {
  const [links, setLinks] = useState<CareLink[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api.links().then((r) => setLinks(r.links)).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load, lastEvent]);
  const act = (fn: () => Promise<unknown>) => fn().then(load).catch((e) => setError(e.message));
  const active = links.filter((l) => l.status === 'accepted' || l.status === 'pending');
  const label = {pending: 'En attente', accepted: 'Actif', rejected: 'Refusé', revoked: 'Interrompu'} as const;

  return (
    <div className="space-y-4">
      <ErrorLine msg={error} />
      <Card title="Mes médecins">
        {active.length === 0 ? <Empty>Vous n'êtes relié à aucun médecin.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {active.map((l) => (
              <li key={l.id} className="py-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-semibold">{l.doctorName}</span>
                <Badge tone={l.status === 'accepted' ? 'green' : 'amber'}>{label[l.status]}</Badge>
                {l.status === 'accepted' && (
                  <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer">
                    <input type="checkbox" checked={l.shareMeals} onChange={(e) => act(() => api.setMealConsent(l.id, e.target.checked))} />
                    Partager photos et nutrition des repas
                  </label>
                )}
                <Btn variant="danger" className="ml-auto" onClick={() => act(() => api.revokeLink(l.id))}>{l.status === 'pending' ? 'Annuler' : 'Mettre fin au partage'}</Btn>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500 mt-2">Vos mesures ne sont visibles que par les médecins dont vous avez accepté la liaison. Vous pouvez la révoquer à tout moment.</p>
      </Card>
      <FindCare excludeDoctorIds={active.map((l) => l.doctorId)} onRequest={(id) => act(() => api.requestLink(id))} />
    </div>
  );
}
