import {Download, Upload} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {api} from '../lib/api';
import {fmtDate} from '../lib/format';
import {GOVERNORATES, type AdminOverview, type AuthUser} from '../types/diablink';
import {Badge, Btn, Card, Empty, ErrorLine, Field, inputCls, Stat} from './ui';

type Section = 'apercu' | 'comptes' | 'donnees';

/** Admin: aggregate counts (never clinical content), staff accounts, and the expert-data import tool. */
export function AdminWorkspace(_props: {user: AuthUser}) {
  const [sec, setSec] = useState<Section>('apercu');
  const S: Array<[Section, string]> = [['apercu', 'Aperçu'], ['comptes', 'Comptes'], ['donnees', 'Données médicales']];
  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">{S.map(([id, l]) => <button key={id} onClick={() => setSec(id)} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${sec === id ? 'bg-teal-600 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}>{l}</button>)}</div>
      {sec === 'apercu' && <Overview />}
      {sec === 'comptes' && <Accounts />}
      {sec === 'donnees' && <DataImport />}
    </div>
  );
}

function Overview() {
  const [o, setO] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api.adminOverview().then(setO).catch((e) => setError(e.message)); }, []);
  return (
    <Card title="Vue d’ensemble">
      <ErrorLine msg={error} />
      {o && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Patients" value={o.patients} /><Stat label="Médecins" value={o.doctors} /><Stat label="Laboratoires" value={o.labs} /><Stat label="Liens actifs" value={o.activeLinks} />
        <Stat label="Mesures" value={o.readings} /><Stat label="Repas" value={o.meals} /><Stat label="Demandes d’analyses" value={o.labRequests} />
      </div>}
      <p className="text-xs text-slate-500 mt-4">L’administrateur ne voit que des compteurs : jamais les mesures, repas ou résultats d’un patient.</p>
    </Card>
  );
}

const EMPTY = {role: 'doctor' as 'doctor' | 'lab', name: '', email: '', password: '', phone: '', governorate: '', specialty: '', clinic: '', address: '', city: '', lat: '', lng: '', teleconsult: false, homeSampling: false};

function Accounts() {
  const [role, setRole] = useState<'doctor' | 'lab' | 'patient'>('doctor');
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [error, setError] = useState('');
  const [f, setF] = useState(EMPTY);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => api.adminUsers(role).then((r) => setUsers(r.users)).catch((e) => setError(e.message)), [role]);
  useEffect(() => { load(); }, [load]);
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const coords = f.lat && f.lng ? {lat: Number(f.lat.replace(',', '.')), lng: Number(f.lng.replace(',', '.'))} : {};
    api.adminCreateUser({role: f.role, name: f.name, email: f.email, password: f.password, phone: f.phone, governorate: f.governorate || undefined, ...coords, teleconsult: f.teleconsult, homeSampling: f.homeSampling, specialty: f.specialty || undefined, clinic: f.clinic, address: f.address, city: f.city})
      .then(() => { setMsg(`Compte créé : ${f.email}. Transmettez-lui le mot de passe de façon sûre.`); setError(''); setF(EMPTY); setRole(f.role); load(); })
      .catch((er) => { setMsg(''); setError(er.message); });
  };
  const patch = (u: AuthUser, b: {status?: 'active' | 'suspended'; password?: string}) => api.adminUpdateUser(u.id, b).then(load).catch((er) => setError(er.message));
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value});
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="Créer un médecin ou un laboratoire">
        <form onSubmit={create} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type"><select className={inputCls} value={f.role} onChange={set('role')}><option value="doctor">Médecin</option><option value="lab">Laboratoire</option></select></Field>
            <Field label="Nom"><input required className={inputCls} value={f.name} onChange={set('name')} /></Field>
            <Field label="Email"><input required type="email" className={inputCls} value={f.email} onChange={set('email')} /></Field>
            <Field label="Mot de passe provisoire"><input required minLength={8} className={inputCls} value={f.password} onChange={set('password')} /></Field>
            <Field label="Téléphone"><input className={inputCls} inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
            <Field label="Gouvernorat"><select className={inputCls} value={f.governorate} onChange={set('governorate')}><option value="">—</option>{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</select></Field>
            {f.role === 'doctor' ? <>
              <Field label="Spécialité"><input className={inputCls} placeholder="Endocrinologie – Diabétologie" value={f.specialty} onChange={set('specialty')} /></Field>
              <Field label="Cabinet / établissement"><input className={inputCls} value={f.clinic} onChange={set('clinic')} /></Field>
              <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.teleconsult} onChange={set('teleconsult')} /> Téléconsultation</label>
            </> : <>
              <Field label="Adresse"><input className={inputCls} value={f.address} onChange={set('address')} /></Field>
              <Field label="Ville"><input className={inputCls} value={f.city} onChange={set('city')} /></Field>
              <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.homeSampling} onChange={set('homeSampling')} /> Prélèvement à domicile</label>
            </>}
            <Field label="Latitude (optionnel)"><input className={inputCls} inputMode="decimal" value={f.lat} onChange={set('lat')} /></Field>
            <Field label="Longitude (optionnel)"><input className={inputCls} inputMode="decimal" value={f.lng} onChange={set('lng')} /></Field>
          </div>
          <p className="text-xs text-slate-500">Les coordonnées permettent la recherche « près de moi ». Vérifier l’identité professionnelle avant de créer le compte.</p>
          <ErrorLine msg={error} />
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
          <Btn type="submit">Créer le compte</Btn>
        </form>
      </Card>
      <Card title="Comptes" action={<select aria-label="Filtrer" className={`${inputCls} !w-auto`} value={role} onChange={(e) => setRole(e.target.value as typeof role)}><option value="doctor">Médecins</option><option value="lab">Laboratoires</option><option value="patient">Patients</option></select>}>
        {!users.length ? <Empty>Aucun compte.</Empty> : <ul className="divide-y divide-slate-100">
          {users.map((u) => (
            <li key={u.id} className="py-2 flex items-center justify-between gap-2 text-sm">
              <div className="min-w-0"><div className="font-semibold truncate">{u.name}</div><div className="text-xs text-slate-500 truncate">{u.email} · {u.governorate ?? '—'} · {fmtDate(u.createdAt)}</div></div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge tone={u.status === 'active' ? 'green' : 'red'}>{u.status === 'active' ? 'Actif' : 'Suspendu'}</Badge>
                <Btn variant="ghost" onClick={() => patch(u, {status: u.status === 'active' ? 'suspended' : 'active'})}>{u.status === 'active' ? 'Suspendre' : 'Réactiver'}</Btn>
                <Btn variant="ghost" onClick={() => { const p = prompt('Nouveau mot de passe (8 caractères min.)'); if (p) patch(u, {password: p}); }}>Mot de passe</Btn>
              </div>
            </li>))}
        </ul>}
      </Card>
    </div>
  );
}

type Ds = Awaited<ReturnType<typeof api.adminReference>>['datasets'][number];

function DataImport() {
  const [ds, setDs] = useState<Ds[]>([]);
  const [th, setTh] = useState<Record<string, string>>({});
  const [sel, setSel] = useState('foods');
  const [text, setText] = useState('');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [mode, setMode] = useState<'replace' | 'append'>('append');
  const [res, setRes] = useState<{accepted: number; rejected: Array<{row: number; error: string}>; applied: boolean; total?: number} | null>(null);
  const [error, setError] = useState('');
  const [thMsg, setThMsg] = useState('');
  const load = useCallback(() => api.adminReference().then((r) => { setDs(r.datasets); setTh(Object.fromEntries(Object.entries(r.thresholds).map(([k, v]) => [k, v === null ? '' : String(v)]))); }).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const d = ds.find((x) => x.key === sel);
  const run = (dryRun: boolean) => api.adminImport(sel, {format, text, mode, dryRun}).then((r) => { setRes(r); setError(''); if (r.applied) { setText(''); load(); } }).catch((e) => { setRes(null); setError(e.message); });
  const readFile = (file: File) => { setFormat(file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv'); file.text().then((t) => { setText(t); setRes(null); }); };
  const template = () => {
    if (!d) return;
    const blob = new Blob(['﻿' + d.columns.join(',') + '\n'], {type: 'text/csv;charset=utf-8'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `modele-${d.key}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const saveTh = () => {
    const n = (k: string) => (th[k] === undefined || th[k] === '' ? null : Number(th[k].replace(',', '.')));
    api.adminThresholds({level2Hypo: n('level2Hypo'), hyperAlert: n('hyperAlert'), tirTargetPct: n('tirTargetPct'), cvTargetPct: n('cvTargetPct')}).then(() => { setThMsg('Seuils enregistrés : appliqués aux prochains calculs.'); setError(''); load(); }).catch((e) => { setThMsg(''); setError(e.message); });
  };
  return (
    <div className="space-y-4">
      <Card title="Insérer les données de la référente médicale">
        <p className="text-sm text-slate-600 mb-3">Chargez un fichier CSV (Excel : « Enregistrer sous → CSV ») ou JSON. L’import est validé ligne par ligne avant d’être appliqué ; les données sont utilisées immédiatement par l’application.</p>
        <div className="grid sm:grid-cols-2 gap-2 mb-4">
          {ds.map((x) => (
            <button key={x.key} onClick={() => { setSel(x.key); setRes(null); setText(''); }} className={`text-left rounded-xl border p-3 cursor-pointer ${sel === x.key ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white'}`}>
              <div className="flex justify-between gap-2 text-sm font-semibold"><span>{x.label}</span><Badge tone={x.count ? 'green' : 'amber'}>{x.count ? `${x.count} lignes` : 'vide'}</Badge></div>
            </button>))}
        </div>
        {d && <div className="space-y-3">
          <p className="text-sm">{d.hint}</p>
          <p className="text-xs text-slate-500">Colonnes : <code>{d.columns.join(', ')}</code> — obligatoires : <b>{d.required.join(', ')}</b></p>
          <div className="flex flex-wrap gap-2 items-center">
            <Btn variant="ghost" onClick={template}><Download className="w-4 h-4" /> Modèle CSV</Btn>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer hover:bg-slate-50"><Upload className="w-4 h-4" /> Choisir un fichier<input type="file" accept=".csv,.json,text/csv,application/json" className="sr-only" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} /></label>
            <select aria-label="Format" className={`${inputCls} !w-auto`} value={format} onChange={(e) => setFormat(e.target.value as 'csv' | 'json')}><option value="csv">CSV</option><option value="json">JSON</option></select>
            <select aria-label="Mode" className={`${inputCls} !w-auto`} value={mode} onChange={(e) => setMode(e.target.value as 'replace' | 'append')}><option value="append">Ajouter / mettre à jour</option><option value="replace">Remplacer tout</option></select>
          </div>
          <textarea className={`${inputCls} font-mono text-xs`} rows={7} placeholder="…ou collez ici le contenu (première ligne = en-têtes)" value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} />
          <ErrorLine msg={error} />
          {res && <div className={`rounded-xl border p-3 text-sm ${res.rejected.length ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
            {res.applied ? <b>Import appliqué : {res.accepted} ligne(s) ajoutée(s), {res.total} au total.</b> : <b>Aperçu : {res.accepted} ligne(s) valide(s), {res.rejected.length} rejetée(s).</b>}
            {!!res.rejected.length && <ul className="mt-1 list-disc pl-5 max-h-40 overflow-auto">{res.rejected.slice(0, 50).map((r, i) => <li key={i}>ligne {r.row} : {r.error}</li>)}</ul>}
          </div>}
          <div className="flex gap-2"><Btn variant="ghost" disabled={!text.trim()} onClick={() => run(true)}>Vérifier (aperçu)</Btn><Btn disabled={!text.trim()} onClick={() => { if (mode === 'replace' && !confirm('Remplacer toutes les lignes existantes ?')) return; run(false); }}>Importer</Btn></div>
        </div>}
      </Card>
      <Card title="Seuils des alertes descriptives">
        <p className="text-sm text-slate-600 mb-3">Valeurs fournies et sourcées par la référente. Vide = valeur par défaut (hypo niveau 2 : 54 · hyper : 250 mg/dL · CV : 36 %).</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([['level2Hypo', 'Hypoglycémie niveau 2 (mg/dL)'], ['hyperAlert', 'Hyperglycémie, alerte (mg/dL)'], ['tirTargetPct', 'Objectif temps dans la cible (%)'], ['cvTargetPct', 'CV cible (%)']] as const).map(([k, l]) => (
            <Field key={k} label={l}><input inputMode="decimal" className={inputCls} value={th[k] ?? ''} onChange={(e) => setTh({...th, [k]: e.target.value})} /></Field>))}
        </div>
        {thMsg && <p className="text-sm text-emerald-700 mt-2">{thMsg}</p>}
        <Btn className="mt-3" onClick={saveTh}>Enregistrer les seuils</Btn>
      </Card>
    </div>
  );
}
