import {Activity, AlertTriangle, BookOpen, CloudOff, FlaskConical, HeartPulse, Home, MapPin, MessageSquare, Phone, ShieldCheck, Sparkles, Stethoscope, Truck, Video} from 'lucide-react';
import {useCallback, useEffect, useState, type ReactNode} from 'react';
import {api} from '../lib/api';
import {locate, telHref, type Position} from '../lib/geo';
import {GOVERNORATES, type DirectoryEntry} from '../types/diablink';
import {GuideTab, useGuide} from './GuideTab';
import {InstallApp} from './InstallApp';
import {Logo} from './Logo';
import {ProviderCard} from './ProviderCard';
import {Btn, Card, Empty, ErrorLine, inputCls} from './ui';

type Page = 'home' | 'guide' | 'labs' | 'urgence';
const NAV: Array<{id: Page; label: string; icon: ReactNode}> = [
  {id: 'home', label: 'Accueil', icon: <Home className="w-4 h-4" />},
  {id: 'guide', label: 'Guide', icon: <BookOpen className="w-4 h-4" />},
  {id: 'labs', label: 'Laboratoires', icon: <FlaskConical className="w-4 h-4" />},
  {id: 'urgence', label: 'Urgence', icon: <AlertTriangle className="w-4 h-4" />},
];

/** Everything reachable without an account: landing, sourced guide, lab directory, emergency numbers. */
export function PublicSite({onLogin, onRegister}: {onLogin: () => void; onRegister: () => void}) {
  const [page, setPage] = useState<Page>('home');
  useEffect(() => { window.scrollTo({top: 0}); }, [page]);
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/70 via-white to-white">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => setPage('home')} aria-label="Accueil" className="cursor-pointer"><Logo size={34} /></button>
          <nav className="hidden md:flex gap-1 ml-4">
            {NAV.map((n) => (
              <button key={n.id} onClick={() => setPage(n.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${page === n.id ? 'bg-teal-50 text-teal-700' : n.id === 'urgence' ? 'text-red-700 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-100'}`}>{n.icon}{n.label}</button>
            ))}
          </nav>
          <div className="ml-auto flex gap-2"><Btn variant="ghost" onClick={onLogin}>Connexion</Btn><Btn onClick={onRegister} className="max-sm:hidden">Créer un compte</Btn></div>
        </div>
        <nav className="md:hidden flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => setPage(n.id)} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap cursor-pointer ${page === n.id ? 'bg-teal-50 text-teal-700' : n.id === 'urgence' ? 'text-red-700' : 'text-slate-600'}`}>{n.icon}{n.label}</button>
          ))}
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {page === 'home' && <Landing onRegister={onRegister} go={setPage} />}
        {page === 'guide' && <div className="space-y-4"><PageTitle icon={<BookOpen />} title="Guide pratique du diabète" sub="Chaque conseil renvoie à sa source : OMS, ADA, CDC, NHS, FDA, IWGDF." /><GuideTab /></div>}
        {page === 'labs' && <PublicLabs />}
        {page === 'urgence' && <PublicEmergency />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-8 grid md:grid-cols-[1fr_auto] gap-6 text-xs text-slate-500">
          <div className="space-y-2">
            <Logo size={28} />
            <p className="max-w-xl">DiabLink AI relie patient, médecin et laboratoire. L'IA fournit des observations descriptives : elle ne pose aucun diagnostic, ne décide d'aucune urgence et ne recommande ni ne modifie aucun traitement ou dose. Prototype Hack'n'Heal 2026 — données de démonstration fictives.</p>
          </div>
          <p className="md:text-right">En cas de malaise grave :<br /><a href={telHref('190')} className="text-red-700 font-bold text-base">Appelez le 190</a></p>
        </div>
      </footer>
    </div>
  );
}

function PageTitle({icon, title, sub}: {icon: ReactNode; title: string; sub?: string}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-xl bg-teal-600 text-white grid place-items-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
      <div><h1 className="font-display font-extrabold text-2xl text-slate-900">{title}</h1>{sub && <p className="text-sm text-slate-600">{sub}</p>}</div>
    </div>
  );
}

// ------------------------------------------------------------------ landing
function Landing({onRegister, go}: {onRegister: () => void; go: (p: Page) => void}) {
  const [labTotal, setLabTotal] = useState<number | null>(null);
  const [govCount, setGovCount] = useState<number | null>(null);
  const guide = useGuide();
  useEffect(() => {
    api.publicLabs().then((r) => { setLabTotal(r.total); setGovCount(new Set(r.entries.map((e) => e.governorate)).size); }).catch(() => {});
  }, []);

  return (
    <div className="space-y-16">
      <section className="text-center pt-6">
        <span className="inline-block text-xs font-bold tracking-wider uppercase text-teal-700 bg-teal-100 rounded-full px-3 py-1">Hack'n'Heal 2026 · Track 02 · Diabète</span>
        <h1 className="font-display text-4xl md:text-6xl font-extrabold text-slate-900 leading-[1.05] mt-5">Le suivi du diabète,<br /><span className="text-teal-600">enfin au même endroit.</span></h1>
        <p className="mt-5 text-lg text-slate-600 max-w-2xl mx-auto">Vos mesures, vos repas, votre médecin et votre laboratoire dans une seule plateforme — pensée pour limiter les déplacements, même loin de la ville.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Btn className="px-6 py-3 text-base" onClick={onRegister}>Créer mon compte patient</Btn>
          <Btn variant="ghost" className="px-6 py-3 text-base" onClick={() => go('labs')}><MapPin className="w-4 h-4" /> Trouver un laboratoire</Btn>
          <InstallApp className="!px-6 !py-3 !text-base" />
        </div>
        <div className="mt-10 grid grid-cols-3 max-w-xl mx-auto gap-3 text-center">
          <Stat n={labTotal ?? '…'} l="laboratoires référencés" />
          <Stat n={govCount ?? '…'} l="gouvernorats couverts" />
          <Stat n={guide ? Object.keys(guide.refs).length : '…'} l="sources citées" />
        </div>
      </section>

      <Section title="Un parcours de soins éparpillé" sub="Ce que vivent les patients, les médecins et les laboratoires aujourd'hui.">
        <div className="grid md:grid-cols-3 gap-4">
          <Feature icon={<Activity />} title="Données dispersées" text="Carnets, ordonnances papier, photos, messages : le médecin n'a pas toujours l'historique complet." />
          <Feature icon={<FlaskConical />} title="Démarches séparées" text="Obtenir une prescription, trouver un créneau au laboratoire, récupérer les résultats : trois démarches distinctes." />
          <Feature icon={<Truck />} title="Déplacements évitables" text="Chaque information manquante ou rendez-vous mal organisé peut coûter un trajet — surtout loin des centres." />
        </div>
      </Section>

      <Section title="Comment ça marche" sub="Le patient garde la main : rien n'est partagé sans son accord.">
        <ol className="grid md:grid-cols-4 gap-4">
          {[['1', 'Je me relie à mon médecin', 'Je demande le suivi ; le médecin accepte ; je peux couper le partage à tout moment.'],
            ['2', 'Je saisis mes données', 'Glycémies (mg/dL, g/L, mmol/L), symptômes, photo de repas analysée par IA.'],
            ['3', 'Je comprends mes tendances', 'Graphiques et résumé descriptif à partager ou à apporter en consultation.'],
            ['4', 'J\'organise mes analyses', 'Prescription → créneau réel → rendez-vous (même à domicile) → résultats.']].map(([n, t, d]) => (
            <li key={n} className="bg-white rounded-2xl border border-slate-200 p-5"><span className="w-8 h-8 grid place-items-center rounded-full bg-teal-600 text-white font-bold text-sm">{n}</span><h3 className="font-display font-bold mt-3">{t}</h3><p className="text-sm text-slate-600 mt-1">{d}</p></li>
          ))}
        </ol>
      </Section>

      <Section title="Trois espaces, une seule plateforme">
        <div className="grid md:grid-cols-3 gap-4">
          <Role icon={<HeartPulse />} title="Patient" items={['Suivi glycémique et repas', 'Résumé intelligent', 'Écran Urgence en un geste', 'Réservation des analyses']} />
          <Role icon={<Stethoscope />} title="Médecin" items={['Données partagées avec accord', 'Indicateurs et tendances', 'Prescription d’analyses', 'Messagerie et alertes']} />
          <Role icon={<FlaskConical />} title="Laboratoire" items={['Demandes d’analyses', 'Créneaux réels et capacité', 'Prélèvement à domicile', 'Publication des résultats']} />
        </div>
      </Section>

      <Section title="Pensé pour la campagne" sub="Là où le médecin ou le laboratoire est loin, chaque trajet compte.">
        <div className="grid sm:grid-cols-2 gap-4">
          <Feature icon={<MapPin />} title="Près de moi" text="Médecins et laboratoires triés par distance (GPS ou gouvernorat). Votre position n'est jamais enregistrée." />
          <Feature icon={<Video />} title="Téléconsultation et domicile" text="Filtrez les médecins qui consultent à distance et les laboratoires qui se déplacent." />
          <Feature icon={<CloudOff />} title="Fonctionne sans réseau" text="Les mesures saisies hors ligne sont envoyées automatiquement au retour du signal. Installable sur le téléphone." />
          <Feature icon={<AlertTriangle />} title="Urgence en un geste" text="Appel du 190, de votre contact, alerte à votre médecin avec votre dernière mesure." />
        </div>
      </Section>

      <section className="rounded-3xl bg-slate-900 text-white p-8 md:p-10 grid md:grid-cols-[auto_1fr] gap-6 items-center">
        <ShieldCheck className="w-12 h-12 text-teal-300" />
        <div>
          <h2 className="font-display font-extrabold text-2xl">Une IA qui aide, sans jamais décider à votre place</h2>
          <p className="text-slate-300 mt-2 text-sm md:text-base">Elle organise vos données, décrit les tendances et indique son incertitude sur l'analyse d'un repas. <b className="text-white">Elle ne pose aucun diagnostic, ne juge aucune urgence et ne recommande ni ne modifie aucun traitement ou dose.</b> Les décisions restent celles de votre médecin.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Btn onClick={() => go('guide')} className="bg-white !text-slate-900 hover:bg-slate-100"><BookOpen className="w-4 h-4" /> Lire le guide sourcé</Btn><Btn onClick={() => go('urgence')} variant="ghost" className="!bg-transparent !text-white !border-white/40 hover:!bg-white/10">Numéros d'urgence</Btn></div>
        </div>
      </section>
    </div>
  );
}

const Stat = ({n, l}: {n: ReactNode; l: string}) => <div className="bg-white rounded-2xl border border-slate-200 py-3"><div className="font-display font-extrabold text-3xl text-teal-700">{n}</div><div className="text-[11px] text-slate-500 leading-tight px-1">{l}</div></div>;
const Section = ({title, sub, children}: {title: string; sub?: string; children: ReactNode}) => <section><h2 className="font-display font-extrabold text-2xl md:text-3xl text-slate-900">{title}</h2>{sub && <p className="text-slate-600 mt-1 mb-5">{sub}</p>}<div className={sub ? '' : 'mt-5'}>{children}</div></section>;
const Feature = ({icon, title, text}: {icon: ReactNode; title: string; text: string}) => <div className="bg-white rounded-2xl border border-slate-200 p-5 flex gap-4"><div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 grid place-items-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</div><div><h3 className="font-display font-bold">{title}</h3><p className="text-sm text-slate-600 mt-1">{text}</p></div></div>;
const Role = ({icon, title, items}: {icon: ReactNode; title: string; items: string[]}) => <div className="bg-white rounded-2xl border border-slate-200 p-5"><div className="flex items-center gap-2 font-display font-bold text-lg text-teal-800 [&>svg]:w-5 [&>svg]:h-5">{icon}{title}</div><ul className="mt-3 space-y-1.5 text-sm text-slate-700">{items.map((i) => <li key={i} className="flex gap-2"><span className="text-teal-600">✓</span>{i}</li>)}</ul></div>;

// ------------------------------------------------------------------ public lab directory
export function PublicLabs() {
  const [q, setQ] = useState('');
  const [gov, setGov] = useState('');
  const [home, setHome] = useState(false);
  const [pos, setPos] = useState<Position | null>(null);
  const [entries, setEntries] = useState<DirectoryEntry[]>([]);
  const [note, setNote] = useState('');
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback((p: Position | null = pos) => {
    api.publicLabs({q, governorate: gov, homeSampling: home, lat: p?.lat, lng: p?.lng}).then((r) => { setEntries(r.entries); setNote(r.note); setTotal(r.total); setError(''); }).catch((e) => setError(e.message));
  }, [pos, q, gov, home]);
  useEffect(() => { load(); }, [gov, home]); // eslint-disable-line react-hooks/exhaustive-deps

  const near = async () => { try { const p = await locate(); setPos(p); load(p); } catch (e) { setError(e instanceof Error ? e.message : 'Erreur'); } };
  const govs = [...new Set(GOVERNORATES)];
  return (
    <div className="space-y-4">
      <PageTitle icon={<FlaskConical />} title="Annuaire des laboratoires d'analyses" sub={`${total} laboratoires référencés dans 8 gouvernorats — informations à confirmer par téléphone.`} />
      <Card>
        <form className="grid sm:grid-cols-[1fr_200px_auto] gap-3 items-end" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <label className="block"><span className="block text-xs font-semibold text-slate-600 mb-1">Nom, ville ou adresse</span><input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ex : Sousse, النصر…" /></label>
          <label className="block"><span className="block text-xs font-semibold text-slate-600 mb-1">Gouvernorat</span><select className={inputCls} value={gov} onChange={(e) => setGov(e.target.value)}><option value="">— Tous —</option>{govs.map((g) => <option key={g}>{g}</option>)}</select></label>
          <Btn type="submit">Rechercher</Btn>
        </form>
        <div className="flex flex-wrap items-center gap-4 mt-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} /> Prélèvement à domicile</label>
          <Btn variant="ghost" onClick={near}><MapPin className="w-4 h-4" /> Les plus proches de moi</Btn>
          <span className="text-xs text-slate-500">Distances approximatives (centre du quartier) ; position non enregistrée.</span>
        </div>
        <ErrorLine msg={error} />
      </Card>
      <Card>
        {entries.length === 0 ? <Empty>Aucun laboratoire ne correspond. Essayez un autre gouvernorat.</Empty> : (
          <><p className="text-xs text-slate-500 mb-1">{entries.length} résultat(s)</p><ul className="divide-y divide-slate-100">{entries.map((d) => <ProviderCard key={d.id} d={d} />)}</ul></>
        )}
      </Card>
      <p className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900">{note || 'Contactez le laboratoire pour confirmer horaires et services.'} Cet annuaire provient d'un document non vérifié : appelez avant de vous déplacer. Les régions rurales (Kasserine, Sidi Bouzid, Kairouan, Jendouba…) ne sont pas encore couvertes.</p>
    </div>
  );
}

// ------------------------------------------------------------------ public emergency page
function PublicEmergency() {
  const guide = useGuide();
  const [numbers, setNumbers] = useState<Array<{label: string; number: string; primary?: boolean}>>([]);
  const [verified, setVerified] = useState(true);
  useEffect(() => { api.publicGuide().then((r) => { setNumbers(r.emergency?.numbers ?? []); setVerified(!!r.emergency?.verified); }).catch(() => {}); }, []);
  const red = guide?.sections.filter((s) => s.urgent) ?? [];
  return (
    <div className="space-y-4">
      <PageTitle icon={<AlertTriangle />} title="Urgence" sub="Pas besoin de compte. En cas de doute : appelez." />
      <div className="grid gap-2 max-w-xl">
        {(numbers.length ? numbers : [{label: 'SAMU (urgence médicale)', number: '190', primary: true}]).map((n) => (
          <a key={n.number} href={telHref(n.number)} className={`flex items-center justify-between rounded-xl px-5 py-4 font-bold ${n.primary ? 'bg-red-600 text-white text-xl' : 'bg-red-50 text-red-800 border border-red-200'}`}><span>{n.label}</span><span className="inline-flex items-center gap-2"><Phone className="w-5 h-5" />{n.number}</span></a>
        ))}
        {!verified && <p className="text-[11px] text-amber-700">Numéros usuels, en attente de vérification par l'équipe médicale.</p>}
      </div>
      <p className="text-sm font-semibold text-red-700">Malaise grave, perte de connaissance, douleur thoracique, trouble de la parole : appelez les secours tout de suite. Ne comptez pas sur une application.</p>
      {red.map((s) => (
        <Card key={s.id} title={s.title} className="border-red-200"><ul className="space-y-2 text-sm text-slate-800">{s.items.map((it, i) => <li key={i}>{it.text} <span className="text-xs text-teal-700">{it.refs.map((n) => `[${n}]`).join(' ')}</span></li>)}</ul></Card>
      ))}
    </div>
  );
}
