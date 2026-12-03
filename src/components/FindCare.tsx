import {MapPin, Phone, Video} from 'lucide-react';
import {useCallback, useState} from 'react';
import {api} from '../lib/api';
import {locate, mapsLink, telHref, type Position} from '../lib/geo';
import {GOVERNORATES, type DirectoryEntry} from '../types/diablink';
import {Badge, Btn, Card, Empty, ErrorLine, Field, inputCls} from './ui';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const search = useCallback(async (p: Position | null = pos) => {
    setBusy(true); setError('');
    try {
      const r = await api.directory({role, q, governorate: p ? '' : gov, teleconsult: role === 'doctor' && tele, homeSampling: role === 'lab' && home, lat: p?.lat, lng: p?.lng, maxKm: p && maxKm ? maxKm : undefined});
      setResults(r.entries);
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
        <Field label="Gouvernorat"><select className={inputCls} value={gov} onChange={(e) => { setGov(e.target.value); setPos(null); }}>
          <option value="">— Tous —</option>{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="Rayon"><select className={inputCls} value={maxKm} onChange={(e) => setMaxKm(+e.target.value)} disabled={!pos}>
          <option value={0}>Illimité</option>{[10, 25, 50, 100].map((k) => <option key={k} value={k}>{k} km</option>)}</select></Field>
        <Field label="Nom / ville"><input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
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

      {results && (results.length === 0 ? <Empty>Aucun résultat. Élargissez le rayon ou choisissez « Téléconsultation » pour consulter à distance.</Empty> : (
        <ul className="divide-y divide-slate-100 mt-3">
          {results.map((d) => (
            <li key={d.id} className="py-3 flex flex-wrap items-center gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{d.name} {d.distanceKm !== undefined && <Badge tone="blue">{d.distanceKm} km</Badge>} {d.teleconsult && <Badge tone="green"><Video className="inline w-3 h-3" /> téléconsultation</Badge>} {d.homeSampling && <Badge tone="green">domicile</Badge>}</div>
                <div className="text-xs text-slate-500">{[d.specialty, d.clinic, d.address, d.city, d.governorate].filter(Boolean).join(' · ')}</div>
              </div>
              {d.phone && <a href={telHref(d.phone)} className="inline-flex items-center gap-1 text-teal-700 underline"><Phone className="w-4 h-4" />{d.phone}</a>}
              {d.lat !== undefined && d.lng !== undefined && <a href={mapsLink(d.lat, d.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-teal-700 underline"><MapPin className="w-4 h-4" />Carte</a>}
              {role === 'doctor' && (excludeDoctorIds.includes(d.id) ? <Badge>Déjà demandé</Badge> : <Btn onClick={() => onRequest(d.id)}>Demander le suivi</Btn>)}
            </li>
          ))}
        </ul>
      ))}
    </Card>
  );
}
