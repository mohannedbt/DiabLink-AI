import type {AuthUser} from '../types/diablink';
import {Card} from './ui';

/**
 * ──────────────── PARTNER TASK 2 (easy UI, API is ready) ────────────────
 * See docs/HANDOFF.md → "Tâche B : espace administrateur".
 */
export function AdminWorkspace(_props: {user: AuthUser}) {
  return (
    <Card title="Administration (TODO)">
      <p className="text-sm text-slate-600">À construire — voir <code>docs/HANDOFF.md</code>, tâche B.</p>
    </Card>
  );
}
