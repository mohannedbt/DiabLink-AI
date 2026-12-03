import {Sparkles} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {api} from '../lib/api';
import {fmtDateTime} from '../lib/format';
import type {AiSummary} from '../types/diablink';
import {Badge, Btn, Card, Empty, ErrorLine} from './ui';

/** AI/descriptive summary of recorded data. Used by patient (own data) and doctor (linked patient). */
export function AiSummaryPanel({patientId, mode, aiEnabled}: {patientId: string; mode: 'patient' | 'doctor'; aiEnabled: boolean}) {
  const [list, setList] = useState<AiSummary[]>([]);
  const [days, setDays] = useState(14);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => api.summaries(patientId).then((r) => setList(r.summaries)).catch((e) => setError(e.message)), [patientId]);
  useEffect(() => { load(); }, [load]);

  const generate = async () => {
    setBusy(true); setError('');
    try { const r = await api.generateSummary(patientId, days); setList((l) => [r.summary, ...l]); }
    catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
    finally { setBusy(false); }
  };

  const cur = list[0];
  return (
    <div className="space-y-4">
      <Card title="Résumé intelligent" action={
        <div className="flex items-center gap-2">
          <select value={days} onChange={(e) => setDays(+e.target.value)} className="text-sm border border-slate-300 rounded-lg px-2 py-1">
            {[7, 14, 30, 90].map((d) => <option key={d} value={d}>{d} jours</option>)}
          </select>
          <Btn onClick={generate} loading={busy}><Sparkles className="w-4 h-4" /> Générer</Btn>
        </div>}>
        <ErrorLine msg={error} />
        {!cur ? <Empty>{mode === 'patient' ? 'Générez un résumé de vos données pour préparer votre échange avec votre médecin.' : 'Aucun résumé généré pour ce patient.'}</Empty> : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Badge tone={cur.engine === 'gemini' ? 'blue' : 'slate'}>{cur.engine === 'gemini' ? 'IA Gemini' : 'Calcul local'}</Badge>
              {cur.periodDays} jours · {fmtDateTime(cur.createdAt)}
            </div>
            <p className="text-sm leading-relaxed text-slate-800">{cur.summary}</p>
            {!aiEnabled && cur.engine === 'local' && <p className="text-xs text-amber-700">Rédaction IA non configurée : résumé produit par calcul local.</p>}
            {cur.observations.length > 0 && (
              <div><h4 className="font-semibold text-sm mb-1">Observations à examiner</h4>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">{cur.observations.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
            )}
            {cur.questionsForDoctor.length > 0 && (
              <div><h4 className="font-semibold text-sm mb-1">{mode === 'patient' ? 'Questions possibles pour votre médecin' : 'Questions que le patient pourrait poser'}</h4>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">{cur.questionsForDoctor.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
            )}
            {cur.stats.mealResponses.length > 0 && (
              <div><h4 className="font-semibold text-sm mb-1">Glycémie avant/après repas</h4>
                <table className="text-sm w-full"><thead><tr className="text-left text-xs text-slate-500"><th>Repas</th><th>Glucides</th><th>Avant</th><th>Après</th><th>Écart</th></tr></thead>
                  <tbody>{cur.stats.mealResponses.slice(-8).map((m) => (
                    <tr key={m.mealId} className="border-t border-slate-100"><td>{fmtDateTime(m.mealAt)}</td><td>{m.carbsG} g</td><td>{m.before}</td><td>{m.after}</td><td className={m.delta > 60 ? 'text-amber-600 font-semibold' : ''}>{m.delta > 0 ? '+' : ''}{m.delta}</td></tr>
                  ))}</tbody></table></div>
            )}
            <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">{cur.disclaimer}</p>
          </div>
        )}
      </Card>
      {list.length > 1 && (
        <Card title="Historique des résumés">
          <ul className="text-sm divide-y divide-slate-100">
            {list.slice(1).map((s) => <li key={s.id} className="py-2"><span className="text-xs text-slate-500">{fmtDateTime(s.createdAt)} · {s.periodDays} j</span><p className="line-clamp-2">{s.summary}</p></li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
