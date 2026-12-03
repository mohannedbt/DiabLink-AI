import {Phone} from 'lucide-react';
import {useEffect, useState} from 'react';
import {api} from '../lib/api';
import {locate, telHref} from '../lib/geo';
import type {AuthUser} from '../types/diablink';
import {Btn, ErrorLine, Modal} from './ui';
import {useGuide} from './GuideTab';

interface Emergency {verified: boolean; numbers: Array<{label: string; number: string; primary?: boolean}>}

/**
 * Urgency screen: works with one thumb, shows call buttons first, lists the guide's red-flag signs verbatim,
 * and can alert the linked doctors. It never judges severity itself.
 */
export function UrgencyModal({open, user, onClose}: {open: boolean; user: AuthUser; onClose: () => void}) {
  const guide = useGuide();
  const [emergency, setEmergency] = useState<Emergency | null>(null);
  const [message, setMessage] = useState('');
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { if (open) { api.reference().then((r) => setEmergency(r.emergency)).catch(() => {}); setSent(null); setError(''); } }, [open]);

  const alertDoctors = async () => {
    setBusy(true); setError('');
    try {
      let pos: {lat?: number; lng?: number} = {};
      if (share) pos = await locate().catch(() => ({}));
      const r = await api.urgentAlert({message, ...pos});
      setSent(r.notifiedDoctors ? `Alerte envoyée à ${r.notifiedDoctors} médecin(s).` : "Aucun médecin n'est relié à votre compte : appelez les secours.");
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); }
    finally { setBusy(false); }
  };

  const ec = user.emergencyContact;
  const red = guide?.sections.filter((s) => s.id === 'signes' || s.id === 'hyperglycemie' || s.id === 'hypoglycemie') ?? [];
  return (
    <Modal open={open} title="Urgence" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm font-semibold text-red-700">En cas de malaise grave, de perte de connaissance ou de signe d'alerte : appelez les secours tout de suite. N'attendez pas l'application.</p>
        <div className="grid gap-2">
          {(emergency?.numbers ?? [{label: 'SAMU (urgence médicale)', number: '190', primary: true}]).map((n) => (
            <a key={n.number} href={telHref(n.number)} className={`flex items-center justify-between rounded-xl px-4 py-3 font-bold ${n.primary ? 'bg-red-600 text-white text-lg' : 'bg-red-50 text-red-800 border border-red-200'}`}>
              <span>{n.label}</span><span className="inline-flex items-center gap-2"><Phone className="w-5 h-5" />{n.number}</span>
            </a>
          ))}
          {ec && <a href={telHref(ec.phone)} className="flex items-center justify-between rounded-xl px-4 py-3 bg-slate-900 text-white font-bold"><span>Mon contact : {ec.name}</span><span className="inline-flex items-center gap-2"><Phone className="w-5 h-5" />{ec.phone}</span></a>}
          {!ec && <p className="text-xs text-slate-500">Ajoutez un contact d'urgence dans l'onglet Profil pour l'appeler ici en un geste.</p>}
        </div>
        {emergency && !emergency.verified && <p className="text-[11px] text-amber-700">Numéros usuels, en attente de vérification par l'équipe médicale.</p>}

        <div className="border-t border-slate-200 pt-4 space-y-2">
          <h4 className="font-semibold text-sm">Prévenir mon médecin</h4>
          <input className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" placeholder="Message (facultatif)" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Joindre ma position actuelle</label>
          <Btn variant="danger" onClick={alertDoctors} loading={busy}>Envoyer l'alerte à mon médecin</Btn>
          {sent && <p className="text-sm text-emerald-700">{sent} Cela ne remplace pas l'appel aux secours.</p>}
          <ErrorLine msg={error} />
        </div>

        {red.length > 0 && (
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <h4 className="font-semibold text-sm">Repères du guide</h4>
            {red.map((s) => (
              <div key={s.id}><div className="text-sm font-semibold">{s.title}</div>
                <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1 mt-1">{s.items.map((it, i) => <li key={i}>{it.text}</li>)}</ul></div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
