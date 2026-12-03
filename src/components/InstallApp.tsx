import {Download, Share} from 'lucide-react';
import {useEffect, useState} from 'react';
import {Modal} from './ui';

interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{outcome: string}> }

/** "Installer l'application" — native PWA prompt on Android/Chrome, instructions on iOS. Hidden once installed. */
export function InstallApp({className = ''}: {className?: string}) {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [help, setHelp] = useState(false);
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as {standalone?: boolean}).standalone === true);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    const done = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', on);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', on); window.removeEventListener('appinstalled', done); };
  }, []);
  if (installed) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const click = () => (evt ? evt.prompt().then(() => evt.userChoice).then((c) => c.outcome === 'accepted' && setInstalled(true)) : setHelp(true));
  return (
    <>
      <button onClick={click} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-600 text-teal-700 text-sm font-semibold hover:bg-teal-50 cursor-pointer whitespace-nowrap ${className}`}><Download className="w-4 h-4" /> Installer l’app</button>
      <Modal open={help} title="Installer DiabLink AI" onClose={() => setHelp(false)}>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-700">
          {ios
            ? <><li>Ouvrez ce site dans <b>Safari</b>.</li><li>Touchez <Share className="inline w-4 h-4" /> <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>.</li><li>Validez : l’icône DiabLink apparaît comme une application.</li></>
            : <><li>Ouvrez ce site dans <b>Chrome</b> (Android).</li><li>Menu <b>⋮</b> → <b>Installer l’application</b> (ou « Ajouter à l’écran d’accueil »).</li><li>L’application s’ouvre en plein écran, et les mesures saisies sans réseau sont envoyées au retour de la connexion.</li></>}
        </ol>
      </Modal>
    </>
  );
}
