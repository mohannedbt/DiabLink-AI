import {AlertTriangle} from 'lucide-react';
import {useEffect, useState} from 'react';
import {request} from '../lib/api';
import {Card, Empty} from './ui';

interface Guide {
  disclaimer: string;
  sections: Array<{id: string; title: string; urgent?: boolean; items: Array<{text: string; refs: number[]}>}>;
  refs: Record<string, {label: string; url: string}>;
}

export function useGuide() {
  const [guide, setGuide] = useState<Guide | null>(null);
  useEffect(() => { request<{guide: Guide | null}>('/api/reference').then((r) => setGuide(r.guide)).catch(() => {}); }, []);
  return guide;
}

const Refs = ({refs, guide}: {refs: number[]; guide: Guide}) => (
  <span className="text-xs text-teal-700">
    {refs.map((n) => <span key={n} title={guide.refs[n]?.label} className="mr-0.5">[{n}]</span>)}
  </span>
);

/** Patient education, rendered from reference-data/guide.json — every statement carries its source. */
export function GuideTab() {
  const guide = useGuide();
  if (!guide) return <Card title="Guide"><Empty>Guide indisponible.</Empty></Card>;
  return (
    <div className="space-y-4">
      <p className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{guide.disclaimer}</p>
      {guide.sections.map((s) => (
        <Card key={s.id} title={s.title} className={s.urgent ? 'border-red-200' : ''}>
          <ul className="space-y-2 text-sm text-slate-800">
            {s.items.map((it, i) => <li key={i} className="leading-relaxed">{it.text} <Refs refs={it.refs} guide={guide} /></li>)}
          </ul>
        </Card>
      ))}
      <Card title="Sources">
        <ol className="text-xs text-slate-600 space-y-1">
          {Object.entries(guide.refs).map(([n, r]) => (
            <li key={n}>[{n}] {r.url ? <a className="underline text-teal-700" href={r.url} target="_blank" rel="noreferrer">{r.label}</a> : r.label}</li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

/** Shown right after saving a reading < 70 mg/dL: the documented 15-15 rule, verbatim from the guide. */
export function LowGlucoseCard({value, onClose}: {value: number; onClose: () => void}) {
  const guide = useGuide();
  const sec = guide?.sections.find((s) => s.id === 'hypoglycemie');
  if (!sec || !guide) return null;
  return (
    <div role="alert" className="rounded-2xl border-2 border-red-300 bg-red-50 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display font-bold text-red-800">Mesure basse enregistrée : {value} mg/dL</h3>
        <button onClick={onClose} className="text-sm underline text-red-800 cursor-pointer">Fermer</button>
      </div>
      <ul className="mt-2 space-y-2 text-sm text-red-950">{sec.items.slice(1).map((it, i) => <li key={i}>{it.text} <Refs refs={it.refs} guide={guide} /></li>)}</ul>
      <p className="text-xs text-red-900 mt-3">Information issue du guide DiabLink, non personnalisée. Suivez le plan de votre médecin. En cas de doute ou de malaise, appelez les secours : ne comptez pas sur l'application.</p>
    </div>
  );
}
