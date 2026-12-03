import {Loader2, X} from 'lucide-react';
import type {ButtonHTMLAttributes, ReactNode} from 'react';

export function Card({title, action, children, className = ''}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={`bg-white rounded-2xl border border-slate-200 shadow-sm ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h3 className="font-display font-bold text-slate-900">{title}</h3>
          {action}
        </header>
      )}
      <div className="p-5 pt-3">{children}</div>
    </section>
  );
}

export function Btn({variant = 'primary', loading, className = '', children, ...p}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: 'primary' | 'ghost' | 'danger'; loading?: boolean}) {
  const v = {
    primary: 'bg-teal-600 text-white hover:bg-teal-700',
    ghost: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
    danger: 'bg-white text-red-600 border border-red-200 hover:bg-red-50',
  }[variant];
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition disabled:opacity-50 cursor-pointer ${v} ${className}`}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

export const inputCls = 'w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';

export function Field({label, children}: {label: string; children: ReactNode}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

export function Badge({tone = 'slate', children}: {tone?: 'slate' | 'green' | 'amber' | 'red' | 'blue'; children: ReactNode}) {
  const t = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-700',
    blue: 'bg-sky-100 text-sky-700',
  }[tone];
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${t}`}>{children}</span>;
}

export function Stat({label, value, hint, tone}: {label: string; value: ReactNode; hint?: string; tone?: string}) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-display font-bold ${tone ?? 'text-slate-900'}`}>{value}</div>
      {hint && <div className="text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export function Empty({children}: {children: ReactNode}) {
  return <p className="text-sm text-slate-500 py-6 text-center">{children}</p>;
}

export function ErrorLine({msg}: {msg: string}) {
  return msg ? <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{msg}</p> : null;
}

export function Modal({open, title, onClose, children}: {open: boolean; title: string; onClose: () => void; children: ReactNode}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-auto bg-white rounded-2xl shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-display font-bold text-lg">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export const AI_DISCLAIMER =
  "Observations descriptives générées automatiquement : ni diagnostic, ni avis d'urgence, ni recommandation de traitement ou de dose.";
