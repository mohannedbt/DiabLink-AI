import type {LabSchedule, LabSlot} from '../src/types/diablink.ts';
import {db} from './db.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** Count of patients already holding (or awaiting confirmation for) a slot. */
export function slotLoad(labId: string, startIso: string, ignoreRequestId?: string): number {
  const t = new Date(startIso).getTime();
  return db().labRequests.filter(
    (r) =>
      r.labId === labId &&
      r.id !== ignoreRequestId &&
      (r.status === 'rdv_demande' || r.status === 'rdv_confirme') &&
      r.chosenSlot &&
      new Date(r.chosenSlot.start).getTime() === t,
  ).length;
}

/**
 * Free slots generated from the lab's weekly schedule (the prototype's
 * "simulated availability", but computed against real bookings).
 * Times are interpreted in the server's local timezone (set TZ=Africa/Tunis).
 */
export function freeSlots(labId: string, schedule: LabSchedule, days = 14, now = new Date()): LabSlot[] {
  const out: LabSlot[] = [];
  const [oh, om] = schedule.opensAt.split(':').map(Number);
  const [ch, cm] = schedule.closesAt.split(':').map(Number);
  const openMin = oh * 60 + om;
  const closeMin = ch * 60 + cm;
  for (let d = 0; d < days; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    if (!schedule.openDays.includes(day.getDay())) continue;
    for (let m = openMin; m + schedule.slotMinutes <= closeMin; m += schedule.slotMinutes) {
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60);
      if (start.getTime() < now.getTime() + 30 * 60000) continue; // ≥30 min notice
      const startIso = start.toISOString();
      if (slotLoad(labId, startIso) >= schedule.capacity) continue;
      out.push({
        start: startIso,
        end: new Date(start.getTime() + schedule.slotMinutes * 60000).toISOString(),
      });
    }
  }
  return out;
}

export const hhmmValid = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export { pad };
