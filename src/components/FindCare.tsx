import {MapPin} from 'lucide-react';
import {useCallback, useState} from 'react';
import {api} from '../lib/api';
import {locate, type Position} from '../lib/geo';
import {GOVERNORATES, type DirectoryEntry} from '../types/diablink';
import {Badge, Btn, Card, Empty, ErrorLine, Field, inputCls} from './ui';
import {ProviderCard} from './ProviderCard';

/** Doctor / lab search sorted by distance. Position is used for the query only, never stored. */
export function FindCare({excludeDoctorIds, onRequest}: {excludeDoctorIds: string[]; onRequest: (doctorId: string) => void}) {
  const [role, setRole] = useState<'doctor' | 'lab'>('doctor');
  const [pos, setPos] = useState<Position | null>(null);
  const [gov, setGov] = useState('');
  const [maxKm, setMaxKm] = useState(0);
  const [tele, setTele] = useState(false);
  const [home, setHome] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<DirectoryEntry[] | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const search = useCallback(async (p: Position | null = pos, r = role) => {
    setBusy(true); setError('');
    try {
      const res = await api.directory({role: r, q, governorate: gov, teleconsult: r === 'doctor' && tele, homeSampling: r === 'lab' && home, lat: p?.lat, lng: p?.lng, maxKm: p && maxKm ? maxKm : undefined});
      setResults(res.entries); setNote(res.note);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
    finally { setBusy(false); }
  }, [pos, role, q, gov, tele, home, maxKm]);

  const useMyPosition = async () => {
    setError('');
    try { const p = await locate(); setPos(p); await search(p); }
    catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
  };

  return (
    <Card title="Trouver un médecin ou un laboratoire près de moi">
      <div className="flex gap-2 mb-3">
        {(['doctor', 'lab'] as const).map((r) => (
          <button key={r} onClick={() => { setRole(r); setResults(null); }} className={`px-3 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${role === r ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{r === 'doctor' ? 'Médecins' : 'Laboratoires'}</button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
        <Field label="Gouvernorat"><select className={inputCls} value={gov} onChange={(e) => setGov(e.target.value)}>
          <option value="">— Tous —</option>{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="Rayon"><select className={inputCls} value={maxKm} onChange={(e) => setMaxKm(+e.target.value)} disabled={!pos}>
          <option value={0}>Illimité</option>{[10, 25, 50, 100].map((k) => <option key={k} value={k}>{k} km</option>)}</select></Field>
        <Field label="Nom / ville / adresse"><input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm pb-2">
          {role === 'doctor'
            ? <><input type="checkbox" checked={tele} onChange={(e) => setTele(e.target.checked)} /> Téléconsultation</>
            : <><input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} /> Prélèvement à domicile</>}
        </label>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <Btn onClick={useMyPosition} loading={busy}><MapPin className="w-4 h-4" /> Autour de ma position</Btn>
        <Btn variant="ghost" onClick={() => { setPos(null); search(null); }}>Rechercher sans position</Btn>
      </div>
      <p className="text-xs text-slate-500 mt-2">Votre position sert uniquement à calculer les distances ; elle n'est pas enregistrée.</p>
      <ErrorLine msg={error} />

      {results && (results.length === 0 ? <Empty>Aucun résultat. Élargissez le rayon{role === 'doctor' ? ' ou choisissez « Téléconsultation » pour consulter à distance' : ''}.</Empty> : (
        <>
          <p className="text-xs text-slate-500 mt-4">{results.length} résultat(s)</p>
          <ul className="divide-y divide-slate-100">
            {results.map((d) => (
              <ProviderCard key={d.id} d={d} action={role === 'doctor' ? (excludeDoctorIds.includes(d.id) ? <Badge>Déjà demandé</Badge> : <Btn onClick={() => onRequest(d.id)}>Demander le suivi</Btn>) : undefined} />
            ))}
          </ul>
          {role === 'lab' && note && <p className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 mt-3 text-slate-600">{note} Seuls les laboratoires « Sur DiabLink » peuvent recevoir une prescription et proposer des créneaux ; les autres sont à appeler directement.</p>}
        </>
      ))}
    </Card>
  );
}
