import {Activity, AlertTriangle, BookOpen, Bell, UserCog, FlaskConical, LogOut, MessageSquare, Salad, Settings, Sparkles, Stethoscope, Users} from 'lucide-react';
import {useCallback, useEffect, useState, type ReactNode} from 'react';
import {AdminWorkspace} from './components/AdminWorkspace';
import {AuthModal} from './components/AuthModal';
import {DoctorWorkspace, type DoctorTab} from './components/DoctorWorkspace';
import {LabWorkspace, type LabTab} from './components/LabWorkspace';
import {PatientWorkspace, type PatientTab} from './components/PatientWorkspace';
import {InstallApp} from './components/InstallApp';
import {Logo} from './components/Logo';
import {PublicSite} from './components/PublicSite';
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
      <>
        <PublicSite onLogin={() => setAuthOpen('login')} onRegister={() => setAuthOpen('register')} />
        <AuthModal open={authOpen !== null} initialTab={authOpen ?? 'login'} onClose={() => setAuthOpen(null)} onSuccess={setUser} key={authOpen ?? 'x'} />
      </>
    );

  const nav = user.role === 'patient' ? PATIENT_NAV : user.role === 'doctor' ? DOCTOR_NAV : user.role === 'lab' ? LAB_NAV : [];
  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-2 md:py-0 md:h-14 flex flex-wrap md:flex-nowrap items-center gap-x-4 gap-y-1">
          <Logo size={30} />
          <nav className="order-last md:order-none w-full md:w-auto md:flex-1 min-w-0 flex gap-1 overflow-x-auto">
            {(nav as Nav<string>).map((n) => (
              <button key={n.id} title={n.label} aria-label={n.label} onClick={() => setTab(n.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${tab === n.id ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:bg-slate-100'}`}><span className="shrink-0">{n.icon}</span><span className="md:max-2xl:hidden">{n.label}</span></button>))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-3 relative">
            <InstallApp className="max-lg:hidden" />
            {user.role === 'patient' && <button onClick={() => setUrgentOpen(true)} className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-2.5 sm:px-3 py-1.5 rounded-lg cursor-pointer"><AlertTriangle className="w-4 h-4" />Urgence</button>}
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
        {user.role === 'patient' && <PatientWorkspace user={user} tab={tab as PatientTab} lastEvent={lastEvent} aiEnabled={aiEnabled} onUserChange={setUser} onNavigate={(t) => setTab(t)} />}
        {user.role === 'doctor' && <DoctorWorkspace user={user} tab={tab as DoctorTab} lastEvent={lastEvent} aiEnabled={aiEnabled} onUserChange={setUser} />}
        {user.role === 'lab' && <LabWorkspace user={user} tab={tab as LabTab} lastEvent={lastEvent} />}
        {user.role === 'admin' && <AdminWorkspace user={user} />}
      </main>
      {user.role === 'patient' && <UrgencyModal open={urgentOpen} user={user} onClose={() => setUrgentOpen(false)} />}
    </div>
  );
}
