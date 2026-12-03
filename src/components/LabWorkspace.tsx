import {Home, Send} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {api, request} from '../lib/api';
import {fmtDateTime, fmtDayLong, fmtTime} from '../lib/format';
import {DEFAULT_LAB_SCHEDULE, type AuthUser, type LabRequest, type LabResultLine, type LabSchedule, type LabSlot, type Notification} from '../types/diablink';
import {STATUS_LABEL, ResultsTable} from './LabRequestsPatient';
import {Badge, Btn, Card, Empty, ErrorLine, Field, inputCls, Stat} from './ui';

export type LabTab = 'demandes' | 'horaires';
interface RefTest {name: string; unit?: string; refRange?: string}
const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

/** Lab space: incoming prescriptions → propose real free slots → confirm → release results; weekly schedule. */
export function LabWorkspace({user, tab, lastEvent}: {user: AuthUser; tab: LabTab; lastEvent: Notification | null}) {
  return tab === 'demandes' ? <Requests user={user} lastEvent={lastEvent} /> : <Schedule user={user} />;
}

function Requests({user, lastEvent}: {user: AuthUser; lastEvent: Notification | null}) {
  const [reqs, setReqs] = useState<LabRequest[]>([]);
  const [tests, setTests] = useState<RefTest[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => api.labRequests().then((r) => { setReqs(r.requests); setError(''); }).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load, lastEvent]);
  useEffect(() => { request<{labTests: {tests?: RefTest[]} | null}>('/api/reference').then((r) => setTests(r.labTests?.tests ?? [])).catch(() => {}); }, []);
  const act = (fn: () => Promise<unknown>) => fn().then(load).catch((e) => { setError(e.message); load(); });
  const count = (s: LabRequest['status']) => reqs.filter((r) => r.status === s).length;
  const active = reqs.filter((r) => r.status !== 'annulee' && r.status !== 'resultats_disponibles');
  const done = reqs.filter((r) => r.status === 'annulee' || r.status === 'resultats_disponibles');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Nouvelles demandes" value={count('demandee')} />
        <Stat label="À confirmer" value={count('rdv_demande')} />
        <Stat label="Rendez-vous confirmés" value={count('rdv_confirme')} />
        <Stat label="Résultats publiés" value={count('resultats_disponibles')} />
      </div>
      <ErrorLine msg={error} />
      {!active.length && <Card><Empty>Aucune demande en cours.</Empty></Card>}
      {active.map((r) => (
        <Card key={r.id} title={<span>{r.patientName} <span className="text-xs font-normal text-slate-400">{r.referenceCode}</span></span>} action={<Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge>}>
          <p className="text-sm"><b>{r.tests.join(' · ')}</b>{r.fasting && <span className="text-amber-700"> · patient à jeun</span>}</p>
          <p className="text-xs text-slate-500">Prescrit par {r.doctorName} le {fmtDateTime(r.createdAt)}</p>
          {r.notes && <p className="text-sm text-slate-600 mt-1">Note : {r.notes}</p>}
          {r.chosenSlot && <p className="text-sm mt-2">Rendez-vous : <b>{fmtDayLong(r.chosenSlot.start)} à {fmtTime(r.chosenSlot.start)}</b></p>}
          {r.homeVisit && <p className="text-sm mt-1 rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 flex gap-2"><Home className="w-4 h-4 mt-0.5 shrink-0 text-teal-700" /> Prélèvement à domicile : {r.homeVisit.address}</p>}

          {(r.status === 'demandee' || r.status === 'creneaux_proposes') && <SlotPicker user={user} r={r} onDone={load} onError={setError} />}
          {r.status === 'rdv_demande' && <div className="mt-3 flex gap-2"><Btn onClick={() => act(() => api.confirmAppointment(r.id))}>Confirmer le rendez-vous</Btn></div>}
          {open === r.id
            ? <ResultsForm r={r} refTests={tests} onCancel={() => setOpen(null)} onSubmit={(lines, note) => act(() => api.publishResults(r.id, lines, note).then(() => setOpen(null)))} />
            : <div className="mt-3 flex flex-wrap gap-2">
                {r.status === 'rdv_confirme' && <Btn variant="ghost" onClick={() => setOpen(r.id)}>Saisir les résultats</Btn>}
                {(r.status === 'demandee' || r.status === 'creneaux_proposes' || r.status === 'rdv_demande' || r.status === 'rdv_confirme') && <Btn variant="danger" onClick={() => { if (confirm('Annuler cette demande ?')) act(() => api.cancelLabRequest(r.id)); }}>Annuler</Btn>}
              </div>}
        </Card>
      ))}
      {!!done.length && (
        <Card title="Historique">
          <ul className="divide-y divide-slate-100">
            {done.map((r) => (
              <li key={r.id} className="py-2 text-sm">
                <div className="flex justify-between gap-2"><span>{r.patientName} — {r.tests.join(', ')}</span><Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge></div>
                {r.status === 'resultats_disponibles' && <ResultsTable r={r} />}
              </li>))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function SlotPicker({user, r, onDone, onError}: {user: AuthUser; r: LabRequest; onDone: () => void; onError: (m: string) => void}) {
  const [slots, setSlots] = useState<LabSlot[]>([]);
  const [sel, setSel] = useState<string[]>(r.proposedSlots.map((s) => s.start));
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.labSlots(user.id, 14).then((x) => setSlots(x.slots)).catch((e) => onError(e.message)); }, [user.id, onError]);
  const byDay = useMemo(() => {
    const m = new Map<string, LabSlot[]>();
    for (const s of slots) { const k = s.start.slice(0, 10) + fmtDayLong(s.start); (m.get(k) ?? m.set(k, []).get(k)!).push(s); }
    return [...m.values()];
  }, [slots]);
  const toggle = (s: string) => setSel((x) => (x.includes(s) ? x.filter((y) => y !== s) : x.length < 10 ? [...x, s] : x));
  const send = () => { setBusy(true); api.proposeSlots(r.id, sel).then(onDone).catch((e) => { onError(e.message); onDone(); }).finally(() => setBusy(false)); };
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold mb-2">Proposer des créneaux libres (10 max) — {sel.length} sélectionné(s)</p>
      {!byDay.length && <p className="text-sm text-slate-500">Aucun créneau libre sur 14 jours : vérifiez vos horaires.</p>}
      <div className="max-h-60 overflow-auto space-y-2 pr-1">
        {byDay.slice(0, 7).map((d) => (
          <div key={d[0].start}>
            <div className="text-xs text-slate-500 capitalize mb-1">{fmtDayLong(d[0].start)}</div>
            <div className="flex flex-wrap gap-1.5">
              {d.map((s) => <button key={s.start} onClick={() => toggle(s.start)} className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${sel.includes(s.start) ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-300 hover:border-teal-500'}`}>{fmtTime(s.start)}</button>)}
            </div>
          </div>))}
      </div>
      <Btn className="mt-3" loading={busy} disabled={!sel.length} onClick={send}><Send className="w-4 h-4" /> {r.status === 'creneaux_proposes' ? 'Mettre à jour la proposition' : 'Envoyer la proposition'}</Btn>
    </div>
  );
}

function ResultsForm({r, refTests, onSubmit, onCancel}: {r: LabRequest; refTests: RefTest[]; onSubmit: (l: LabResultLine[], note: string) => void; onCancel: () => void}) {
  const prefill = (name: string) => refTests.find((t) => t.name.toLowerCase() === name.toLowerCase());
  const [lines, setLines] = useState<LabResultLine[]>(r.tests.map((t) => ({test: t, value: '', unit: prefill(t)?.unit ?? '', refRange: prefill(t)?.refRange ?? '', flag: null})));
  const [note, setNote] = useState('');
  const set = (i: number, patch: Partial<LabResultLine>) => setLines(lines.map((l, j) => (j === i ? {...l, ...patch} : l)));
  const valid = lines.every((l) => l.test.trim() && l.value.trim());
  return (
    <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
      <p className="text-sm font-semibold">Résultats validés par le laboratoire</p>
      {lines.map((l, i) => (
        <div key={i} className="grid grid-cols-2 sm:grid-cols-[1.4fr_1fr_.8fr_1fr_.9fr] gap-2">
          <input className={`${inputCls} col-span-2 sm:col-span-1`} aria-label="Analyse" value={l.test} onChange={(e) => set(i, {test: e.target.value})} />
          <input className={inputCls} aria-label="Valeur" placeholder="Valeur" value={l.value} onChange={(e) => set(i, {value: e.target.value})} />
          <input className={inputCls} aria-label="Unité" placeholder="Unité" value={l.unit} onChange={(e) => set(i, {unit: e.target.value})} />
          <input className={inputCls} aria-label="Référence" placeholder="Référence" value={l.refRange} onChange={(e) => set(i, {refRange: e.target.value})} />
          <select className={inputCls} aria-label="Indicateur" value={l.flag ?? ''} onChange={(e) => set(i, {flag: (e.target.value || null) as LabResultLine['flag']})}>
            <option value="">—</option><option value="normal">Normal</option><option value="bas">Bas ↓</option><option value="eleve">Élevé ↑</option>
          </select>
        </div>))}
      <Btn variant="ghost" onClick={() => setLines([...lines, {test: '', value: '', unit: '', refRange: '', flag: null}])}>+ Ligne</Btn>
      <Field label="Commentaire du biologiste (optionnel)"><textarea className={inputCls} rows={2} maxLength={800} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <p className="text-xs text-slate-500">La publication envoie les résultats au patient et au médecin prescripteur.</p>
      <div className="flex gap-2"><Btn disabled={!valid} onClick={() => onSubmit(lines, note)}>Publier les résultats</Btn><Btn variant="ghost" onClick={onCancel}>Annuler</Btn></div>
    </div>
  );
}

function Schedule({user}: {user: AuthUser}) {
  const [s, setS] = useState<LabSchedule>(user.schedule ?? DEFAULT_LAB_SCHEDULE);
  const [home, setHome] = useState(!!user.homeSampling);
  const [info, setInfo] = useState({address: user.address ?? '', city: user.city ?? '', phone: user.phone ?? ''});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const save = () => api.updateMe({schedule: s, homeSampling: home, ...info}).then(() => { setError(''); setMsg('Enregistré. Les nouveaux créneaux sont proposés aux patients.'); }).catch((e) => { setMsg(''); setError(e.message); });
  const day = (d: number) => setS({...s, openDays: s.openDays.includes(d) ? s.openDays.filter((x) => x !== d) : [...s.openDays, d].sort()});
  return (
    <Card title="Horaires et services du laboratoire">
      <div className="space-y-4 max-w-xl">
        <div><p className="text-xs font-semibold text-slate-600 mb-1">Jours d’ouverture</p>
          <div className="flex flex-wrap gap-1.5">{DAYS.map((n, d) => <button key={d} onClick={() => day(d)} className={`px-3 py-1.5 rounded-lg text-sm font-semibold border cursor-pointer ${s.openDays.includes(d) ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-300'}`}>{n}</button>)}</div></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Ouverture"><input type="time" className={inputCls} value={s.opensAt} onChange={(e) => setS({...s, opensAt: e.target.value})} /></Field>
          <Field label="Fermeture"><input type="time" className={inputCls} value={s.closesAt} onChange={(e) => setS({...s, closesAt: e.target.value})} /></Field>
          <Field label="Durée d’un créneau (min)"><input type="number" min={5} max={120} className={inputCls} value={s.slotMinutes} onChange={(e) => setS({...s, slotMinutes: Number(e.target.value)})} /></Field>
          <Field label="Patients par créneau"><input type="number" min={1} max={20} className={inputCls} value={s.capacity} onChange={(e) => setS({...s, capacity: Number(e.target.value)})} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} /> Je propose le prélèvement à domicile (utile en zone rurale)</label>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Adresse"><input className={inputCls} value={info.address} onChange={(e) => setInfo({...info, address: e.target.value})} /></Field>
          <Field label="Ville"><input className={inputCls} value={info.city} onChange={(e) => setInfo({...info, city: e.target.value})} /></Field>
          <Field label="Téléphone"><input className={inputCls} inputMode="tel" value={info.phone} onChange={(e) => setInfo({...info, phone: e.target.value})} /></Field>
        </div>
        <ErrorLine msg={error} />
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        <Btn onClick={save}>Enregistrer</Btn>
      </div>
    </Card>
  );
}
