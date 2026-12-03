import {ArrowLeft, FlaskConical} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {api} from '../lib/api';
import {fmtDateTime, glucoseTone} from '../lib/format';
import {
  GLUCOSE_CONTEXT_LABEL,
  LAB_TESTS,
  MEAL_TYPE_LABEL,
  type AuthUser,
  type CareLink,
  type DirectoryEntry,
  type GlucoseReading,
  type GlucoseStats,
  type LabRequest,
  type Meal,
  type Notification,
  type PatientSummaryRow,
} from '../types/diablink';
import {AiSummaryPanel} from './AiSummaryPanel';
import {GlucoseChart} from './GlucoseChart';
import {ResultsTable, STATUS_LABEL} from './LabRequestsPatient';
import {ProfilePanel} from './ProfilePanel';
import {Messaging} from './Messaging';
import {Badge, Btn, Card, Empty, ErrorLine, Field, Stat, inputCls} from './ui';

export type DoctorTab = 'patients' | 'demandes' | 'cabinet' | 'messages';

export function DoctorWorkspace({user, tab, lastEvent, aiEnabled, onUserChange}: {user: AuthUser; tab: DoctorTab; lastEvent: Notification | null; aiEnabled: boolean; onUserChange: (u: AuthUser) => void}) {
  const [openPatient, setOpenPatient] = useState<PatientSummaryRow | null>(null);
  if (tab === 'messages') return <Messaging meId={user.id} lastEvent={lastEvent} />;
  if (tab === 'cabinet') return <ProfilePanel user={user} onUserChange={onUserChange} />;
  if (tab === 'demandes') return <Requests lastEvent={lastEvent} />;
  return openPatient
    ? <PatientDetail row={openPatient} aiEnabled={aiEnabled} lastEvent={lastEvent} onBack={() => setOpenPatient(null)} />
    : <PatientList lastEvent={lastEvent} onOpen={setOpenPatient} />;
}

// ---------------------------------------------------------------- list + incoming link requests
function PatientList({onOpen, lastEvent}: {onOpen: (p: PatientSummaryRow) => void; lastEvent: Notification | null}) {
  const [rows, setRows] = useState<PatientSummaryRow[]>([]);
  const [pending, setPending] = useState<CareLink[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api.doctorPatients().then((r) => setRows(r.patients)).catch((e) => setError(e.message));
    api.links().then((r) => setPending(r.links.filter((l) => l.status === 'pending'))).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load, lastEvent]);
  const respond = (id: string, accept: boolean) => api.respondLink(id, accept).then(load).catch((e) => setError(e.message));

  return (
    <div className="space-y-4">
      <ErrorLine msg={error} />
      {pending.length > 0 && (
        <Card title="Demandes de suivi">
          <ul className="divide-y divide-slate-100">{pending.map((l) => (
            <li key={l.id} className="py-2 flex items-center gap-3 text-sm">
              <span className="font-semibold">{l.patientName}</span><span className="text-slate-500">souhaite être suivi(e) par vous</span>
              <Btn className="ml-auto" onClick={() => respond(l.id, true)}>Accepter</Btn><Btn variant="ghost" onClick={() => respond(l.id, false)}>Refuser</Btn>
            </li>))}</ul>
        </Card>
      )}
      <Card title="Mes patients">
        {rows.length === 0 ? <Empty>Aucun patient relié pour le moment.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Patient</th><th>Dernière mesure</th><th>Moy. 7 j</th><th>Dans cible</th><th>&lt; 70</th><th>Analyses en cours</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.linkId} onClick={() => onOpen(r)} className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer">
                <td className="py-2 font-semibold">{r.patient.name}</td>
                <td>{r.lastReading ? <span><b className={glucoseTone(r.lastReading.value)}>{r.lastReading.value}</b> <span className="text-xs text-slate-500">{fmtDateTime(r.lastReading.measuredAt)}</span></span> : '—'}</td>
                <td>{r.stats7d.mean ?? '—'}</td>
                <td>{r.stats7d.timeInRangePct != null ? `${r.stats7d.timeInRangePct} %` : '—'}</td>
                <td>{r.stats7d.below70Count ? <Badge tone="amber">{r.stats7d.below70Count}</Badge> : 0}</td>
                <td>{r.pendingLabRequests || '—'}</td>
              </tr>))}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- patient detail
function PatientDetail({row, onBack, aiEnabled, lastEvent}: {row: PatientSummaryRow; onBack: () => void; aiEnabled: boolean; lastEvent: Notification | null}) {
  const p = row.patient;
  const [days, setDays] = useState(30);
  const [readings, setReadings] = useState<GlucoseReading[]>([]);
  const [stats, setStats] = useState<GlucoseStats | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [restricted, setRestricted] = useState(false);
  const [reqs, setReqs] = useState<LabRequest[]>([]);
  const [showPrescribe, setShowPrescribe] = useState(false);
  const [error, setError] = useState('');
  const lo = p.profile?.targetMin ?? 70, hi = p.profile?.targetMax ?? 180;

  const load = useCallback(async () => {
    try {
      const [r, s, m, l] = await Promise.all([api.readings(p.id, days), api.stats(p.id, days), api.meals(p.id, days), api.labRequests(p.id)]);
      setReadings(r.readings); setStats(s.stats); setMeals(m.meals); setRestricted(m.restricted); setReqs(l.requests);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
  }, [p.id, days]);
  useEffect(() => { load(); }, [load, lastEvent]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Btn variant="ghost" onClick={onBack}><ArrowLeft className="w-4 h-4" /> Patients</Btn>
        <h2 className="font-display font-bold text-xl">{p.name}</h2>
        {p.profile?.diabetesType && <Badge tone="blue">{p.profile.diabetesType}</Badge>}
        <div className="ml-auto flex gap-1">{[7, 14, 30, 90].map((d) => (
          <button key={d} onClick={() => setDays(d)} className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${days === d ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{d} j</button>))}</div>
      </div>
      <ErrorLine msg={error} />
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Stat label="Mesures" value={stats.count} />
          <Stat label="Moyenne" value={stats.mean ?? '—'} hint="mg/dL" />
          <Stat label="Dans la cible" value={stats.timeInRangePct != null ? `${stats.timeInRangePct} %` : '—'} />
          <Stat label="Variabilité (CV)" value={stats.cv != null ? `${stats.cv} %` : '—'} />
          <Stat label="GMI estimé" value={stats.gmi != null ? `${stats.gmi} %` : '—'} hint="≠ HbA1c labo" />
        </div>
      )}
      <Card title="Glycémie"><GlucoseChart readings={readings} targetMin={lo} targetMax={hi} days={days} />
        {stats?.flags.length ? <ul className="list-disc pl-5 text-sm text-slate-700 mt-3 space-y-1">{stats.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}</Card>

      <Card title="Repas">
        {restricted ? <Empty>Le patient n'a pas autorisé le partage de ses repas.</Empty> : meals.length === 0 ? <Empty>Aucun repas sur la période.</Empty> : (
          <ul className="grid sm:grid-cols-2 gap-3">{meals.slice(0, 8).map((m) => (
            <li key={m.id} className="flex gap-3 border border-slate-200 rounded-xl p-3 text-sm">
              {m.photoUrl ? <img src={m.photoUrl} alt="" className="w-14 h-14 rounded-lg object-cover" /> : <div className="w-14 h-14 rounded-lg bg-slate-100" />}
              <div><div className="font-semibold">{m.description || MEAL_TYPE_LABEL[m.mealType]}</div>
                <div className="text-xs text-slate-500">{fmtDateTime(m.mealAt)} · {m.totals.carbsG} g gluc. · incertitude {m.uncertainty === 'elevee' ? 'élevée' : m.uncertainty}</div></div>
            </li>))}</ul>)}
      </Card>

      <Card title="Mesures détaillées">
        <div className="max-h-64 overflow-auto"><table className="w-full text-sm"><tbody>
          {[...readings].reverse().slice(0, 40).map((r) => (
            <tr key={r.id} className="border-t border-slate-100"><td className={`py-1 font-bold w-16 ${glucoseTone(r.value, lo, hi)}`}>{r.value}</td><td className="text-slate-500">{fmtDateTime(r.measuredAt)}</td><td><Badge>{GLUCOSE_CONTEXT_LABEL[r.context]}</Badge></td><td className="text-slate-500">{[...r.symptoms, r.note].filter(Boolean).join(' · ')}</td></tr>))}
        </tbody></table></div>
      </Card>

      <AiSummaryPanel patientId={p.id} mode="doctor" aiEnabled={aiEnabled} />

      <Card title="Analyses" action={<Btn onClick={() => setShowPrescribe((s) => !s)}><FlaskConical className="w-4 h-4" /> Prescrire une analyse</Btn>}>
        {showPrescribe && <PrescribeForm patientId={p.id} onDone={() => { setShowPrescribe(false); load(); }} />}
        {reqs.length === 0 ? <Empty>Aucune analyse prescrite.</Empty> : (
          <ul className="divide-y divide-slate-100">{reqs.map((r) => (
            <li key={r.id} className="py-3 text-sm">
              <div className="flex items-center gap-2 flex-wrap"><b>{r.tests.join(' · ')}</b><span className="text-xs text-slate-400">{r.referenceCode}</span><Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge>
                <span className="text-slate-500 ml-auto">{r.labName}{r.chosenSlot && ` · ${fmtDateTime(r.chosenSlot.start)}`}</span></div>
              {r.status === 'resultats_disponibles' && <ResultsTable r={r} />}
            </li>))}</ul>)}
      </Card>
    </div>
  );
}

function PrescribeForm({patientId, onDone}: {patientId: string; onDone: () => void}) {
  const [labs, setLabs] = useState<DirectoryEntry[]>([]);
  const [labId, setLabId] = useState('');
  const [tests, setTests] = useState<string[]>(['HbA1c']);
  const [notes, setNotes] = useState('');
  const [fasting, setFasting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { api.directory({role: 'lab'}).then((r) => { const l = r.entries.filter((e) => e.role === 'lab' && e.bookable); setLabs(l); setLabId(l[0]?.id ?? ''); }); }, []);

  return (
    <form className="border border-slate-200 rounded-xl p-4 mb-4 space-y-3 bg-slate-50" onSubmit={async (e) => {
      e.preventDefault();
      try { await api.createLabRequest({patientId, labId, tests, notes, fasting}); onDone(); } catch (err) { setError(err instanceof Error ? err.message : 'Erreur'); }
    }}>
      <Field label="Laboratoire"><select className={inputCls} value={labId} onChange={(e) => setLabId(e.target.value)} required>
        {labs.map((l) => <option key={l.id} value={l.id}>{l.name}{l.city ? ` — ${l.city}` : ''}</option>)}</select></Field>
      <div className="flex flex-wrap gap-2">{LAB_TESTS.map((t) => (
        <button type="button" key={t} onClick={() => setTests((x) => x.includes(t) ? x.filter((y) => y !== t) : [...x, t])}
          className={`px-3 py-1 rounded-full text-xs cursor-pointer border ${tests.includes(t) ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-300'}`}>{t}</button>))}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fasting} onChange={(e) => setFasting(e.target.checked)} /> Prélèvement à jeun</label>
      <Field label="Note pour le laboratoire / le patient"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
      <ErrorLine msg={error} />
      <Btn type="submit" disabled={!labId || !tests.length}>Envoyer la demande</Btn>
    </form>
  );
}

// ---------------------------------------------------------------- all requests
function Requests({lastEvent}: {lastEvent: Notification | null}) {
  const [reqs, setReqs] = useState<LabRequest[]>([]);
  useEffect(() => { api.labRequests().then((r) => setReqs(r.requests)); }, [lastEvent]);
  return (
    <Card title="Demandes d'analyses">
      {reqs.length === 0 ? <Empty>Aucune demande. Prescrivez depuis la fiche d'un patient.</Empty> : (
        <ul className="divide-y divide-slate-100">{reqs.map((r) => (
          <li key={r.id} className="py-3 text-sm">
            <div className="flex items-center gap-2 flex-wrap"><b>{r.patientName}</b><span>{r.tests.join(' · ')}</span><Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge><span className="ml-auto text-slate-500">{r.labName}</span></div>
            {r.status === 'resultats_disponibles' && <ResultsTable r={r} />}
          </li>))}</ul>)}
    </Card>
  );
}
