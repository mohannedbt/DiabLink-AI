import {Send} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {api} from '../lib/api';
import {fmtDateTime} from '../lib/format';
import type {Message, Notification, Thread} from '../types/diablink';
import {Btn, Card, Empty, ErrorLine, inputCls} from './ui';

/** Patient ↔ doctor chat. `lastEvent` (from SSE) triggers an instant refresh. */
export function Messaging({meId, initialOtherId, lastEvent}: {meId: string; initialOtherId?: string; lastEvent: Notification | null}) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<string | undefined>(initialOtherId);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  const loadThreads = useCallback(() => api.threads().then((r) => {
    setThreads(r.threads);
    setActive((a) => a ?? r.threads[0]?.counterpartId);
  }).catch((e) => setError(e.message)), []);
  const loadMsgs = useCallback((id: string) => api.messages(id).then((r) => setMsgs(r.messages)).catch((e) => setError(e.message)), []);

  useEffect(() => { loadThreads(); }, [loadThreads, lastEvent]);
  useEffect(() => { if (active) loadMsgs(active); }, [active, loadMsgs, lastEvent]);
  useEffect(() => { bottom.current?.scrollIntoView({block: 'end'}); }, [msgs]);

  const send = async () => {
    if (!active || !text.trim()) return;
    try {
      const r = await api.sendMessage(active, text);
      setMsgs((m) => [...m, r.message]);
      setText('');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Envoi impossible.');
    }
  };

  if (!threads.length) return <Card title="Messagerie"><Empty>Aucune conversation : un suivi accepté entre patient et médecin est nécessaire.</Empty></Card>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[240px_minmax(0,1fr)] gap-4">
      <Card title="Conversations" className="h-fit">
        <ul className="space-y-1">
          {threads.map((t) => (
            <li key={t.counterpartId}>
              <button onClick={() => setActive(t.counterpartId)} className={`w-full text-left px-3 py-2 rounded-lg text-sm cursor-pointer ${active === t.counterpartId ? 'bg-teal-50 text-teal-800' : 'hover:bg-slate-50'}`}>
                <span className="font-semibold">{t.counterpartName}</span>
                {t.unread > 0 && <span className="ml-2 text-xs bg-teal-600 text-white rounded-full px-1.5">{t.unread}</span>}
                <div className="text-xs text-slate-500 truncate">{t.lastMessage?.text ?? 'Nouvelle conversation'}</div>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={threads.find((t) => t.counterpartId === active)?.counterpartName ?? ''}>
        <div className="h-80 overflow-auto space-y-2 pr-1">
          {msgs.length === 0 && <Empty>Écrivez le premier message.</Empty>}
          {msgs.map((m) => (
            <div key={m.id} className={`flex ${m.fromId === meId ? 'justify-end' : ''}`}>
              <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.fromId === meId ? 'bg-teal-600 text-white' : 'bg-slate-100'}`}>
                <div className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</div>
                <div className={`text-[10px] mt-1 ${m.fromId === meId ? 'text-teal-100' : 'text-slate-400'}`}>{fmtDateTime(m.createdAt)}</div>
              </div>
            </div>
          ))}
          <div ref={bottom} />
        </div>
        <ErrorLine msg={error} />
        <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Votre message…" maxLength={2000} />
          <Btn type="submit" aria-label="Envoyer"><Send className="w-4 h-4" /></Btn>
        </form>
        <p className="text-xs text-slate-400 mt-2">Ne l'utilisez pas pour une urgence médicale : contactez les services d'urgence.</p>
      </Card>
    </div>
  );
}
