import {CalendarCheck, ChevronRight, FlaskConical, MessageSquare, Stethoscope} from 'lucide-react';
import {useEffect, useState, type ReactNode} from 'react';
import {api} from '../lib/api';
import {fmtDayLong, fmtTime, glucoseTone} from '../lib/format';
import {GLUCOSE_CONTEXT_LABEL, type AuthUser, type GlucoseReading, type Notification} from '../types/diablink';
import type {PatientTab} from './PatientWorkspace';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 2 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
};

interface Todo {key: string; icon: ReactNode; text: string; tab: PatientTab; tone?: 'amber'}

/** Patient home: last reading + what needs attention next. */
export function TodayCard({user, readings, lastEvent, onNavigate}: {user: AuthUser; readings: GlucoseReading[]; lastEvent: Notification | null; onNavigate: (t: PatientTab) => void}) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const last = readings.at(-1);
  const lo = user.profile?.targetMin ?? 70, hi = user.profile?.targetMax ?? 180;

  useEffect(() => {
    let live = true;
    Promise.all([api.links(), api.labRequests(), api.threads()]).then(([l, r, t]) => {
      if (!live) return;
      const out: Todo[] = [];
      const active = l.links.filter((x) => x.status === 'accepted');
      const pending = l.links.filter((x) => x.status === 'pending');
      if (!active.length && !pending.length) out.push({key: 'nodoc', icon: <Stethoscope className="w-4 h-4" />, text: 'Reliez-vous à un médecin pour partager vos mesures.', tab: 'medecin', tone: 'amber'});
      for (const p of pending) out.push({key: p.id, icon: <Stethoscope className="w-4 h-4" />, text: `En attente de la réponse de ${p.doctorName}.`, tab: 'medecin'});
      for (const q of r.requests) {
        const what = q.tests.join(', ');
        if (q.status === 'creneaux_proposes') out.push({key: q.id, icon: <FlaskConical className="w-4 h-4" />, text: `Choisissez un créneau pour ${what} (${q.labName}).`, tab: 'analyses', tone: 'amber'});
        if (q.status === 'rdv_confirme' && q.chosenSlot && new Date(q.chosenSlot.start) > new Date())
          out.push({key: q.id, icon: <CalendarCheck className="w-4 h-4" />, text: `Rendez-vous ${fmtDayLong(q.chosenSlot.start)} à ${fmtTime(q.chosenSlot.start)} — ${q.homeVisit ? 'à domicile' : q.labName}${q.fasting ? ' · à jeun' : ''}.`, tab: 'analyses'});
        if (q.status === 'resultats_disponibles' && q.resultsAt && Date.now() - new Date(q.resultsAt).getTime() < 7 * 86400000)
          out.push({key: q.id, icon: <FlaskConical className="w-4 h-4" />, text: `Résultats disponibles : ${what}.`, tab: 'analyses'});
      }
      const unread = t.threads.reduce((n, x) => n + x.unread, 0);
      if (unread) out.push({key: 'msg', icon: <MessageSquare className="w-4 h-4" />, text: `${unread} message(s) non lu(s).`, tab: 'messages'});
      setTodos(out);
    }).catch(() => {});
    return () => { live = false; };
  }, [lastEvent]);

  return (
    <div className="grid md:grid-cols-[minmax(0,260px)_1fr] gap-4">
      <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-teal-800 text-white p-5">
        <div className="text-xs uppercase tracking-wider text-teal-100">Dernière mesure</div>
        {last ? (
          <>
            <div className="flex items-baseline gap-2 mt-1"><span className={`font-display font-extrabold text-5xl bg-white rounded-xl px-3 py-1 ${glucoseTone(last.value, lo, hi)}`}>{last.value}</span><span className="text-teal-100 text-sm">mg/dL</span></div>
            <div className="text-sm text-teal-50 mt-2">{GLUCOSE_CONTEXT_LABEL[last.context]} · {ago(last.measuredAt)}</div>
          </>
        ) : <p className="mt-2 text-sm text-teal-50">Aucune mesure pour le moment. Saisissez votre première glycémie ci-dessous.</p>}
        <div className="text-[11px] text-teal-100/80 mt-3">Cible {lo}–{hi} mg/dL</div>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="text-xs uppercase tracking-wider text-slate-500 mb-2">À faire</div>
        {todos.length === 0 ? <p className="text-sm text-slate-600">Rien d'urgent côté organisation. 👍</p> : (
          <ul className="space-y-2">
            {todos.map((t) => (
              <li key={t.key + t.text}><button onClick={() => onNavigate(t.tab)} className={`w-full flex items-center gap-3 text-left text-sm rounded-xl px-3 py-2 cursor-pointer border ${t.tone === 'amber' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}>
                <span className="shrink-0">{t.icon}</span><span className="flex-1">{t.text}</span><ChevronRight className="w-4 h-4 shrink-0 opacity-50" /></button></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
