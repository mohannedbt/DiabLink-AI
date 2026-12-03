import {Activity, AlertTriangle, BookOpen, Bell, UserCog, FlaskConical, LogOut, MessageSquare, Salad, Settings, Sparkles, Stethoscope, Users} from 'lucide-react';
import {useCallback, useEffect, useState, type ReactNode} from 'react';
import {AdminWorkspace} from './components/AdminWorkspace';
import {AuthModal} from './components/AuthModal';
import {DoctorWorkspace, type DoctorTab} from './components/DoctorWorkspace';
import {LabWorkspace, type LabTab} from './components/LabWorkspace';
import {PatientWorkspace, type PatientTab} from './components/PatientWorkspace';
import {Btn} from './components/ui';
import {UrgencyModal} from './components/UrgencyModal';
import {api, getStoredToken, setStoredToken, subscribeNotifications} from './lib/api';
import {fmtDateTime} from './lib/format';
import type {AuthUser, Notification} from './types/diablink';

type Nav<T extends string> = Array<{id: T; label: string; icon: ReactNode}>;
const ic = 'w-4 h-4';
const PATIENT_NAV: Nav<PatientTab> = [
  {id: 'suivi', label: 'Suivi', icon: <Activity className={ic} />},
  {id: 'repas', label: 'Repas', icon: <Salad className={ic} />},
  {id: 'resume', label: 'Résumé IA', icon: <Sparkles className={ic} />},
  {id: 'analyses', label: 'Analyses', icon: <FlaskConical className={ic} />},
  {id: 'guide', label: 'Guide', icon: <BookOpen className={ic} />},
  {id: 'profil', label: 'Profil', icon: <UserCog className={ic} />},
  {id: 'medecin', label: 'Mon médecin', icon: <Stethoscope className={ic} />},
  {id: 'messages', label: 'Messages', icon: <MessageSquare className={ic} />},
];
const DOCTOR_NAV: Nav<DoctorTab> = [
  {id: 'patients', label: 'Patients', icon: <Users className={ic} />},
  {id: 'demandes', label: 'Analyses', icon: <FlaskConical className={ic} />},
  {id: 'cabinet', label: 'Cabinet', icon: <Settings className={ic} />},
  {id: 'messages', label: 'Messages', icon: <MessageSquare className={ic} />},
];
const LAB_NAV: Nav<LabTab> = [
  {id: 'demandes', label: 'Demandes', icon: <FlaskConical className={ic} />},
  {id: 'horaires', label: 'Horaires', icon: <Settings className={ic} />},
];

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [booting, setBooting] = useState(!!getStoredToken());
  const [authOpen, setAuthOpen] = useState<null | 'login' | 'register'>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [tab, setTab] = useState<string>('');
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [lastEvent, setLastEvent] = useState<Notification | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [urgentOpen, setUrgentOpen] = useState(false);

  useEffect(() => {
    api.health().then((h) => setAiEnabled(h.ai)).catch(() => {});
    if (!getStoredToken()) return;
    api.me().then((r) => setUser(r.user)).catch(() => setStoredToken(null)).finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    setTab(user.role === 'patient' ? 'suivi' : user.role === 'doctor' ? 'patients' : user.role === 'lab' ? 'demandes' : 'admin');
    api.notifications().then((r) => setNotifs(r.notifications)).catch(() => {});
    return subscribeNotifications((n) => {
      setNotifs((x) => [n, ...x]);
      setLastEvent(n);
    });
  }, [user?.id]);

  const logout = useCallback(() => { setStoredToken(null); setUser(null); setNotifs([]); }, []);
  const unread = notifs.filter((n) => !n.read).length;

  if (booting) return <div className="min-h-screen grid place-items-center text-slate-500">Chargement…</div>;

  if (!user)
    return (
      <div className="min-h-screen bg-gradient-to-b from-teal-50 to-white">
        <header className="max-w-5xl mx-auto flex items-center justify-between px-5 py-5">
          <Logo />
          <div className="flex gap-2"><Btn variant="ghost" onClick={() => setAuthOpen('login')}>Connexion</Btn><Btn onClick={() => setAuthOpen('register')}>Créer un compte</Btn></div>
        </header>
        <main className="max-w-5xl mx-auto px-5 pt-16 pb-24 text-center">
          <h1 className="font-display text-4xl md:text-5xl font-extrabold text-slate-900 leading-tight">Le suivi du diabète,<br />enfin au même endroit.</h1>
          <p className="mt-5 text-lg text-slate-600 max-w-2xl mx-auto">Mesures, repas, échanges avec votre médecin et analyses de laboratoire : une seule plateforme reliant patient, médecin et laboratoire.</p>
          <div className="mt-8"><Btn className="px-6 py-3 text-base" onClick={() => setAuthOpen('register')}>Commencer</Btn></div>
          <div className="mt-16 grid md:grid-cols-3 gap-5 text-left">
            {[['Patient', 'Saisissez vos glycémies et repas (photo analysée par IA), visualisez vos tendances, réservez vos analyses.'],
              ['Médecin', 'Consultez les données partagées avec accord, lisez un résumé synthétique, prescrivez une analyse.'],
              ['Laboratoire', 'Recevez les demandes, proposez des créneaux réels, confirmez et publiez les résultats.']].map(([t, d]) => (
              <div key={t} className="bg-white rounded-2xl border border-slate-200 p-5"><h3 className="font-display font-bold">{t}</h3><p className="text-sm text-slate-600 mt-1">{d}</p></div>))}
          </div>
          <p className="mt-10 text-xs text-slate-500 max-w-xl mx-auto">L'IA fournit des observations descriptives : elle ne pose aucun diagnostic et ne recommande ni ne modifie aucun traitement. Prototype — données fictives.</p>
        </main>
        <AuthModal open={authOpen !== null} initialTab={authOpen ?? 'login'} onClose={() => setAuthOpen(null)} onSuccess={setUser} key={authOpen ?? 'x'} />
      </div>
    );

  const nav = user.role === 'patient' ? PATIENT_NAV : user.role === 'doctor' ? DOCTOR_NAV : user.role === 'lab' ? LAB_NAV : [];
  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <Logo />
          <nav className="flex gap-1 overflow-x-auto">
            {(nav as Nav<string>).map((n) => (
              <button key={n.id} onClick={() => setTab(n.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${tab === n.id ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:bg-slate-100'}`}>{n.icon}{n.label}</button>))}
          </nav>
          <div className="ml-auto flex items-center gap-3 relative">
            {user.role === 'patient' && <button onClick={() => setUrgentOpen(true)} className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-3 py-1.5 rounded-lg cursor-pointer"><AlertTriangle className="w-4 h-4" />Urgence</button>}
            <button aria-label="Notifications" className="relative p-2 rounded-lg hover:bg-slate-100 cursor-pointer" onClick={() => { setBellOpen((o) => !o); if (unread) api.markNotificationsRead().then(() => setNotifs((x) => x.map((n) => ({...n, read: true})))); }}>
              <Bell className="w-5 h-5" />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-[10px] rounded-full w-4 h-4 grid place-items-center">{unread}</span>}
            </button>
            {bellOpen && (
              <div className="absolute right-0 top-11 w-80 max-h-96 overflow-auto bg-white border border-slate-200 rounded-xl shadow-lg z-40">
                {notifs.length === 0 ? <p className="p-4 text-sm text-slate-500">Aucune notification.</p> : notifs.slice(0, 20).map((n) => (
                  <div key={n.id} className="px-4 py-2 border-b border-slate-100 text-sm"><b>{n.title}</b><div className="text-slate-600">{n.body}</div><div className="text-[10px] text-slate-400">{fmtDateTime(n.createdAt)}</div></div>))}
              </div>
            )}
            <span className="hidden sm:block text-sm text-slate-600">{user.name}</span>
            <button aria-label="Déconnexion" onClick={logout} className="p-2 rounded-lg hover:bg-slate-100 cursor-pointer"><LogOut className="w-5 h-5" /></button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        {user.role === 'patient' && <PatientWorkspace user={user} tab={tab as PatientTab} lastEvent={lastEvent} aiEnabled={aiEnabled} onUserChange={setUser} />}
        {user.role === 'doctor' && <DoctorWorkspace user={user} tab={tab as DoctorTab} lastEvent={lastEvent} aiEnabled={aiEnabled} onUserChange={setUser} />}
        {user.role === 'lab' && <LabWorkspace user={user} tab={tab as LabTab} lastEvent={lastEvent} />}
        {user.role === 'admin' && <AdminWorkspace user={user} />}
      </main>
      {user.role === 'patient' && <UrgencyModal open={urgentOpen} user={user} onClose={() => setUrgentOpen(false)} />}
    </div>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <div className="w-8 h-8 rounded-lg bg-teal-600 text-white grid place-items-center font-display font-bold text-sm">DL</div>
      <span className="font-display font-bold text-slate-900">DiabLink <span className="text-teal-600">AI</span></span>
    </div>
  );
}
