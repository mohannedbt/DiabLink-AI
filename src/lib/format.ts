export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {day: '2-digit', month: 'short'});
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});
export const fmtDayLong = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});
/** value for <input type="datetime-local"> in local time */
export const toLocalInput = (d = new Date()) => {
  const o = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return o.toISOString().slice(0, 16);
};
export const glucoseTone = (v: number, lo = 70, hi = 180) =>
  v < 54 ? 'text-red-700' : v < lo ? 'text-amber-600' : v > 250 ? 'text-red-700' : v > hi ? 'text-amber-600' : 'text-emerald-600';
