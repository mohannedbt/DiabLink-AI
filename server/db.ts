import fs from 'fs';
import path from 'path';
import type {
  AccountStatus,
  EmergencyContact,
  AiSummary,
  GlucoseReading,
  LabRequest,
  LabSchedule,
  Meal,
  Message,
  Notification,
  PatientProfile,
  UserRole,
} from '../src/types/diablink.ts';

export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export interface StoredUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  normalizedEmail: string;
  phone?: string;
  passwordHash: string;
  status: AccountStatus;
  createdAt: string;
  specialty?: string;
  clinic?: string;
  address?: string;
  city?: string;
  schedule?: LabSchedule;
  profile?: PatientProfile;
  governorate?: string;
  lat?: number;
  lng?: number;
  teleconsult?: boolean;
  homeSampling?: boolean;
  emergencyContact?: EmergencyContact;
}

export interface StoredLink {
  id: string;
  patientId: string;
  doctorId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'revoked';
  shareMeals: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Schema {
  users: StoredUser[];
  links: StoredLink[];
  readings: GlucoseReading[];
  meals: Meal[];
  messages: Message[];
  notifications: Notification[];
  labRequests: LabRequest[];
  aiSummaries: AiSummary[];
}

const empty = (): Schema => ({
  users: [],
  links: [],
  readings: [],
  meals: [],
  messages: [],
  notifications: [],
  labRequests: [],
  aiSummaries: [],
});

let cache: Schema | null = null;
let writing = false;
let dirty = false;

export function db(): Schema {
  if (cache) return cache;
  fs.mkdirSync(UPLOADS_DIR, {recursive: true});
  if (fs.existsSync(DB_FILE)) {
    try {
      cache = {...empty(), ...(JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<Schema>)};
      return cache;
    } catch (err) {
      // Never silently discard a corrupt DB: keep a copy and start fresh.
      const backup = `${DB_FILE}.corrupt-${Date.now()}`;
      fs.copyFileSync(DB_FILE, backup);
      console.error(`db.json unreadable, backed up to ${backup}`, err);
    }
  }
  cache = empty();
  return cache;
}

/** Atomic (tmp + rename), coalesced and strictly sequential: one write+rename at a time. */
export function save(): void {
  dirty = true;
  if (writing) return;
  writing = true;
  setImmediate(async function flush() {
    while (dirty) {
      dirty = false;
      const tmp = `${DB_FILE}.tmp`;
      try {
        await fs.promises.writeFile(tmp, JSON.stringify(cache));
        await fs.promises.rename(tmp, DB_FILE);
      } catch (err) {
        console.error('db write failed', err);
      }
    }
    writing = false;
  });
}

export function flushSync(): void {
  if (!cache) return;
  fs.mkdirSync(DATA_DIR, {recursive: true});
  fs.writeFileSync(DB_FILE, JSON.stringify(cache));
}

export function resetForTests(next?: Schema) {
  cache = next ?? empty();
}
