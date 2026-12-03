import {MapPin, Phone, ShieldAlert, Video} from 'lucide-react';
import type {ReactNode} from 'react';
import {mapsLink, osmSearch, telHref} from '../lib/geo';
import type {DirectoryEntry} from '../types/diablink';
import {Badge} from './ui';

/** One doctor / lab row. Names & addresses in Arabic render right-to-left via dir="auto". */
export function ProviderCard({d, action}: {d: DirectoryEntry; action?: ReactNode}) {
  const phones = d.phones?.length ? d.phones : d.phone ? [d.phone] : [];
  const addr = [d.address, d.city, d.governorate].filter(Boolean).join(' · ');
  const map = d.lat !== undefined && d.lng !== undefined && !d.approxLocation ? mapsLink(d.lat, d.lng) : d.address ? osmSearch(`${d.address} ${d.governorate ?? ''} Tunisie`) : null;
  return (
    <li className="py-3 flex flex-wrap items-start gap-3 text-sm">
      <div className="min-w-0 flex-1">
        <div className="font-semibold flex flex-wrap items-center gap-1.5">
          <span dir="auto" className="[unicode-bidi:plaintext]">{d.name}</span>
          {d.nameLatin && <span className="text-slate-500 font-normal">({d.nameLatin})</span>}
        </div>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {d.distanceKm !== undefined && <Badge tone="blue">{d.approxLocation ? '≈ ' : ''}{d.distanceKm} km</Badge>}
          {d.bookable && !d.demo && <Badge tone="green">Sur DiabLink</Badge>}
          {d.demo && <Badge tone="amber">Compte de démonstration</Badge>}
          {d.bookable === false && <Badge>Annuaire · à appeler</Badge>}
          {d.teleconsult && <Badge tone="green"><Video className="inline w-3 h-3" /> Téléconsultation</Badge>}
          {d.homeSampling && <Badge tone="green">Prélèvement à domicile</Badge>}
        </div>
        <div dir="auto" className="text-xs text-slate-500 mt-1 [unicode-bidi:plaintext]">{[d.specialty, d.clinic].filter(Boolean).join(' · ')}{d.specialty || d.clinic ? ' · ' : ''}{addr}</div>
        {d.verified === false && <div className="text-[11px] text-amber-700 mt-1 flex items-center gap-1"><ShieldAlert className="w-3 h-3" />Fiche non vérifiée — appelez pour confirmer horaires et services.</div>}
      </div>
      <div className="flex flex-col items-end gap-1">
        {phones.map((p) => <a key={p} href={telHref(p)} className="inline-flex items-center gap-1 text-teal-700 font-semibold underline decoration-dotted"><Phone className="w-4 h-4" />{p}</a>)}
        {map && <a href={map} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-slate-600 underline"><MapPin className="w-3.5 h-3.5" />{d.approxLocation || !d.lat ? 'Chercher sur la carte' : 'Carte'}</a>}
        {action}
      </div>
    </li>
  );
}
