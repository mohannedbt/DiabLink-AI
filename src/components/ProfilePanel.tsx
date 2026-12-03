import {MapPin} from 'lucide-react';
import {useState} from 'react';
import {api} from '../lib/api';
import {locate} from '../lib/geo';
import {GOVERNORATES, type AuthUser} from '../types/diablink';
import {Btn, Card, ErrorLine, Field, inputCls} from './ui';

/**
 * Role-aware settings. Patient: governorate + emergency contact.
 * Doctor / lab: public location (so patients can find them), phone, teleconsult / home sampling.
 */
export function ProfilePanel({user, onUserChange}: {user: AuthUser; onUserChange: (u: AuthUser) => void}) {
  const [gov, setGov] = useState(user.governorate ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [ecName, setEcName] = useState(user.emergencyContact?.name ?? '');
  const [ecPhone, setEcPhone] = useState(user.emergencyContact?.phone ?? '');
  const [tele, setTele] = useState(!!user.teleconsult);
  const [home, setHome] = useState(!!user.homeSampling);
  const [coords, setCoords] = useState<{lat?: number; lng?: number}>({lat: user.lat, lng: user.lng});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const isPro = user.role === 'doctor' || user.role === 'lab';

  const save = async () => {
    setError(''); setMsg('');
    try {
      const body: Parameters<typeof api.updateMe>[0] = {governorate: gov, phone};
      if (user.role === 'patient') body.emergencyContact = ecPhone ? {name: ecName, phone: ecPhone} : null;
      if (isPro && coords.lat !== undefined && coords.lng !== undefined) { body.lat = coords.lat; body.lng = coords.lng; }
      if (user.role === 'doctor') body.teleconsult = tele;
      if (user.role === 'lab') body.homeSampling = home;
      onUserChange((await api.updateMe(body)).user);
      setMsg('Enregistré.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
  };

  return (
    <Card title={user.role === 'patient' ? 'Mon profil' : 'Mon cabinet / laboratoire'}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Gouvernorat"><select className={inputCls} value={gov} onChange={(e) => setGov(e.target.value)}><option value="">—</option>{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="Téléphone"><input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        {user.role === 'patient' && (<>
          <Field label="Contact d'urgence — nom"><input className={inputCls} value={ecName} onChange={(e) => setEcName(e.target.value)} /></Field>
          <Field label="Contact d'urgence — téléphone"><input className={inputCls} value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} placeholder="+216 …" /></Field>
        </>)}
        {isPro && (
          <div className="sm:col-span-2 space-y-2">
            <Btn variant="ghost" onClick={async () => { try { const p = await locate(); setCoords(p); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); } }}><MapPin className="w-4 h-4" /> Utiliser ma position actuelle pour mon cabinet</Btn>
            <p className="text-xs text-slate-500">{coords.lat !== undefined ? `Position enregistrée : ${coords.lat?.toFixed(4)}, ${coords.lng?.toFixed(4)} (visible des patients pour le calcul de distance).` : 'Aucune position : vous n’apparaîtrez pas dans les recherches « près de moi ».'}</p>
            {user.role === 'doctor' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tele} onChange={(e) => setTele(e.target.checked)} /> Je propose la téléconsultation</label>}
            {user.role === 'lab' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} /> Je propose le prélèvement à domicile</label>}
          </div>
        )}
      </div>
      <ErrorLine msg={error} />
      {msg && <p className="text-sm text-emerald-700 mt-2">{msg}</p>}
      <Btn className="mt-3" onClick={save}>Enregistrer</Btn>
    </Card>
  );
}
