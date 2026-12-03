import type {AuthUser, Notification} from '../types/diablink';
import {Card} from './ui';

export type LabTab = 'demandes' | 'horaires';

/**
 * ──────────────── PARTNER TASK 1 (easy UI, API is ready) ────────────────
 * See docs/HANDOFF.md → "Tâche A : espace laboratoire".
 */
export function LabWorkspace({tab}: {user: AuthUser; tab: LabTab; lastEvent: Notification | null}) {
  return (
    <Card title={tab === 'demandes' ? 'Demandes d’analyses (TODO)' : 'Horaires du laboratoire (TODO)'}>
      <p className="text-sm text-slate-600">À construire — voir <code>docs/HANDOFF.md</code>, tâche A.</p>
    </Card>
  );
}
