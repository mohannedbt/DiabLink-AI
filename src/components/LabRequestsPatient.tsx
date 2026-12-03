import {useCallback, useEffect, useState} from 'react';
import {inputCls} from './ui';
import {api} from '../lib/api';
import {fmtDateTime, fmtDayLong, fmtTime} from '../lib/format';
import type {LabRequest, LabRequestStatus, Notification} from '../types/diablink';
import {Badge, Btn, Card, Empty, ErrorLine} from './ui';

export const STATUS_LABEL: Record<LabRequestStatus, {label: string; tone: 'slate' | 'green' | 'amber' | 'red' | 'blue'}> = {
  demandee: {label: 'Envoyée au laboratoire', tone: 'slate'},
  creneaux_proposes: {label: 'Créneaux proposés', tone: 'amber'},
  rdv_demande: {label: 'Créneau choisi — en attente de confirmation', tone: 'blue'},
  rdv_confirme: {label: 'Rendez-vous confirmé', tone: 'green'},
  resultats_disponibles: {label: 'Résultats disponibles', tone: 'green'},
  annulee: {label: 'Annulée', tone: 'red'},
};

export function ResultsTable({r}: {r: LabRequest}) {
  return (
    <div className="mt-2">
      <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th>Analyse</th><th>Résultat</th><th>Référence</th></tr></thead>
        <tbody>{r.results.map((l, i) => (
          <tr key={i} className="border-t border-slate-100">
            <td className="py-1">{l.test}</td>
            <td className={`font-semibold ${l.flag === 'eleve' || l.flag === 'bas' ? 'text-amber-600' : ''}`}>{l.value} {l.unit}{l.flag === 'eleve' ? ' ↑' : l.flag === 'bas' ? ' ↓' : ''}</td>
            <td className="text-slate-500">{l.refRange}</td>
          </tr>))}</tbody></table>
      {r.resultsNote && <p className="text-sm mt-2 text-slate-700">{r.resultsNote}</p>}
    </div>
  );
}

/** Patient view: prescribed analyses → choose a slot → see results. */
export function LabRequestsPatient({lastEvent}: {lastEvent: Notification | null}) {
  const [reqs, setReqs] = useState<LabRequest[]>([]);
  const [error, setError] = useState('');
  const [home, setHome] = useState<Record<string, string | undefined>>({}); // request id → address (checkbox on when defined)
  const load = useCallback(() => api.labRequests().then((r) => setReqs(r.requests)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load, lastEvent]);
  const act = (fn: () => Promise<unknown>) => fn().then(() => { setError(''); return load(); }).catch((e) => { setError(e.message); load(); });

  if (!reqs.length) return <Card title="Mes analyses"><ErrorLine msg={error} /><Empty>Aucune analyse prescrite pour le moment.</Empty></Card>;
  return (
    <div className="space-y-4">
      <ErrorLine msg={error} />
      {reqs.map((r) => (
        <Card key={r.id} title={<span>{r.tests.join(' · ')} <span className="text-xs font-normal text-slate-400">{r.referenceCode}</span></span>} action={<Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge>}>
          <p className="text-sm text-slate-600">Prescrit par {r.doctorName} · Laboratoire : <b>{r.labName}</b>{r.fasting && ' · à jeun requis'}</p>
          {r.notes && <p className="text-sm text-slate-500 mt-1">Note du médecin : {r.notes}</p>}

          {r.status === 'creneaux_proposes' && (
            <div className="mt-3">
              {r.labHomeSampling && (
                <div className="mb-3 rounded-xl bg-teal-50 border border-teal-200 p-3 text-sm">
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={home[r.id] !== undefined} onChange={(e) => setHome({...home, [r.id]: e.target.checked ? '' : undefined})} /> Prélèvement à mon domicile (évite le déplacement)</label>
                  {home[r.id] !== undefined && <input className={`${inputCls} mt-2`} placeholder="Adresse complète et repère" value={home[r.id]} onChange={(e) => setHome({...home, [r.id]: e.target.value})} />}
                </div>
              )}
              <p className="text-sm font-semibold mb-2">Choisissez un créneau :</p>
              <div className="flex flex-wrap gap-2">
                {r.proposedSlots.map((s) => (
                  <Btn key={s.start} variant="ghost" onClick={() => act(() => api.bookSlot(r.id, s.start, home[r.id] !== undefined ? {address: home[r.id]!} : undefined))}>{fmtDayLong(s.start)} · {fmtTime(s.start)}</Btn>
                ))}
              </div>
            </div>
          )}
          {(r.status === 'rdv_demande' || r.status === 'rdv_confirme') && r.chosenSlot && (
            <p className="mt-3 text-sm">📅 <b>{fmtDayLong(r.chosenSlot.start)} à {fmtTime(r.chosenSlot.start)}</b> — {r.homeVisit ? `à domicile : ${r.homeVisit.address}` : r.labName}</p>
          )}
          {r.status === 'resultats_disponibles' && <ResultsTable r={r} />}
          {r.resultsAt && <p className="text-xs text-slate-400 mt-1">Publiés le {fmtDateTime(r.resultsAt)}</p>}

          {!['resultats_disponibles', 'annulee'].includes(r.status) && (
            <Btn variant="danger" className="mt-3" onClick={() => act(() => api.cancelLabRequest(r.id))}>Annuler</Btn>
          )}
        </Card>
      ))}
    </div>
  );
}
