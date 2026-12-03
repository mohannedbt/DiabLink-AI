import {useState, type FormEvent} from 'react';
import {api, setStoredToken} from '../lib/api';
import type {AuthUser} from '../types/diablink';
import {Btn, ErrorLine, Field, Modal, inputCls} from './ui';

export function AuthModal({open, initialTab = 'login', onClose, onSuccess}: {open: boolean; initialTab?: 'login' | 'register'; onClose: () => void; onSuccess: (u: AuthUser) => void}) {
  const [tab, setTab] = useState(initialTab);
  const [f, setF] = useState({name: '', email: '', phone: '', password: '', diabetesType: 'type2'});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: {target: {value: string}}) => setF({...f, [k]: e.target.value});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = tab === 'login' ? await api.login({email: f.email, password: f.password}) : await api.register(f);
      setStoredToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} title={tab === 'login' ? 'Connexion' : 'Créer un compte patient'} onClose={onClose}>
      <div className="grid grid-cols-2 mb-4 border-b border-slate-200 text-sm font-semibold">
        {(['login', 'register'] as const).map((t) => (
          <button key={t} type="button" onClick={() => { setTab(t); setError(''); }} className={`pb-2 cursor-pointer ${tab === t ? 'text-teal-700 border-b-2 border-teal-600' : 'text-slate-500'}`}>
            {t === 'login' ? 'Se connecter' : "S'inscrire (patient)"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        {tab === 'register' && (
          <>
            <Field label="Nom complet"><input className={inputCls} value={f.name} onChange={set('name')} required minLength={2} /></Field>
            <Field label="Téléphone (optionnel)"><input className={inputCls} value={f.phone} onChange={set('phone')} /></Field>
            <Field label="Type de diabète">
              <select className={inputCls} value={f.diabetesType} onChange={set('diabetesType')}>
                <option value="type1">Type 1</option><option value="type2">Type 2</option><option value="gestationnel">Gestationnel</option><option value="autre">Autre</option>
              </select>
            </Field>
          </>
        )}
        <Field label="Email"><input type="email" className={inputCls} value={f.email} onChange={set('email')} required autoComplete="email" /></Field>
        <Field label="Mot de passe"><input type="password" className={inputCls} value={f.password} onChange={set('password')} required minLength={tab === 'register' ? 8 : 1} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} /></Field>
        <ErrorLine msg={error} />
        <Btn type="submit" loading={loading} className="w-full">{tab === 'login' ? 'Se connecter' : 'Créer mon compte'}</Btn>
        <p className="text-xs text-slate-500">Les comptes médecin et laboratoire sont créés par l'administrateur de la plateforme.</p>
      </form>
    </Modal>
  );
}
