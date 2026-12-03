// Shared types between server and client. Single source of truth for the API contract.

export type UserRole = 'patient' | 'doctor' | 'lab' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface PatientProfile {
  diabetesType?: 'type1' | 'type2' | 'gestationnel' | 'autre';
  birthYear?: number;
  /** Target range in mg/dL, used for time-in-range. Defaults 70–180. */
  targetMin: number;
  targetMax: number;
}

export const GOVERNORATES = [
  'Tunis', 'Ariana', 'Ben Arous', 'Manouba', 'Nabeul', 'Zaghouan', 'Bizerte', 'Béja',
  'Jendouba', 'Le Kef', 'Siliana', 'Sousse', 'Monastir', 'Mahdia', 'Sfax', 'Kairouan',
  'Kasserine', 'Sidi Bouzid', 'Gabès', 'Médenine', 'Tataouine', 'Gafsa', 'Tozeur', 'Kébili',
] as const;

export interface EmergencyContact {
  name: string;
  phone: string;
}

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  phone?: string;
  status: AccountStatus;
  createdAt: string;
  governorate?: string;
  /** Practice/lab coordinates (public). A patient's position is never stored. */
  lat?: number;
  lng?: number;
  // doctor
  teleconsult?: boolean;
  specialty?: string;
  clinic?: string;
  // lab
  address?: string;
  city?: string;
  schedule?: LabSchedule;
  /** Lab offers sampling at the patient's home (rural access). */
  homeSampling?: boolean;
  // patient
  emergencyContact?: EmergencyContact;
  profile?: PatientProfile;
}

/** Public directory entry (no email/phone leak beyond what is needed). */
export interface DirectoryEntry {
  id: string;
  name: string;
  role: 'doctor' | 'lab';
  specialty?: string;
  clinic?: string;
  address?: string;
  city?: string;
  governorate?: string;
  phone?: string;
  lat?: number;
  lng?: number;
  teleconsult?: boolean;
  homeSampling?: boolean;
  /** Present when the search was given a position. */
  distanceKm?: number;
  nameLatin?: string;
  phones?: string[];
  /** true = account on the platform (can receive prescriptions / bookings); false = annuaire listing (call only). */
  bookable?: boolean;
  /** Listing coordinates are the centre of the area, not the lab's exact position. */
  approxLocation?: boolean;
  /** Annuaire entries come from an unverified document. */
  verified?: boolean;
  /** Demonstration (synthetic) account. */
  demo?: boolean;
}

// ---------- Care links (consent) ----------
export type LinkStatus = 'pending' | 'accepted' | 'rejected' | 'revoked';

export interface CareLink {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  status: LinkStatus;
  /** Patient consent: doctor may see meal photos & nutrition. Glucose is always shared once accepted. */
  shareMeals: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------- Glucose ----------
export type GlucoseContext =
  | 'a_jeun'
  | 'avant_repas'
  | 'apres_repas'
  | 'coucher'
  | 'autre';

export const GLUCOSE_CONTEXT_LABEL: Record<GlucoseContext, string> = {
  a_jeun: 'À jeun',
  avant_repas: 'Avant repas',
  apres_repas: 'Après repas',
  coucher: 'Au coucher',
  autre: 'Autre',
};

export interface GlucoseReading {
  id: string;
  patientId: string;
  /** mg/dL */
  value: number;
  /** Value and unit as typed by the patient (traceability); `value` is always mg/dL. */
  enteredValue?: number;
  enteredUnit?: 'mg/dL' | 'g/L' | 'mmol/L';
  context: GlucoseContext;
  measuredAt: string;
  note: string;
  symptoms: string[];
  /** Client-generated id so offline-queued readings sync exactly once. */
  clientId?: string;
  createdAt: string;
}

// ---------- Meals ----------
export type MealType = 'petit_dejeuner' | 'dejeuner' | 'diner' | 'collation';

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  petit_dejeuner: 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  diner: 'Dîner',
  collation: 'Collation',
};

export interface MealItem {
  name: string;
  grams: number | null;
  carbsG: number;
  kcal: number;
}

export type Uncertainty = 'faible' | 'moyenne' | 'elevee';

export interface MealNutrition {
  carbsG: number;
  kcal: number;
  proteinG: number;
  fatG: number;
}

export interface Meal {
  id: string;
  patientId: string;
  mealType: MealType;
  mealAt: string;
  photoUrl: string | null;
  description: string;
  items: MealItem[];
  totals: MealNutrition;
  /** How reliable the AI estimate is (or 'elevee' for manual rough entries). */
  uncertainty: Uncertainty;
  source: 'ia' | 'manuel';
  aiNotes: string;
  createdAt: string;
}

export interface MealAnalysisDraft {
  description: string;
  items: MealItem[];
  totals: MealNutrition;
  uncertainty: Uncertainty;
  notes: string;
}

// ---------- Stats & AI ----------
export interface GlucoseStats {
  periodDays: number;
  count: number;
  mean: number | null;
  sd: number | null;
  /** Coefficient of variation in % */
  cv: number | null;
  min: number | null;
  max: number | null;
  targetMin: number;
  targetMax: number;
  timeInRangePct: number | null;
  belowPct: number | null;
  abovePct: number | null;
  below54Count: number;
  below70Count: number;
  above250Count: number;
  /** Glucose Management Indicator (estimated HbA1c %) from mean glucose — indicative only. */
  gmi: number | null;
  byContext: Array<{context: GlucoseContext; count: number; mean: number}>;
  /** Mean of 2nd half of period minus mean of 1st half (mg/dL). */
  trendDelta: number | null;
  mealResponses: Array<{
    mealId: string;
    mealAt: string;
    carbsG: number;
    before: number;
    after: number;
    delta: number;
  }>;
  /** Purely descriptive flags generated deterministically (never diagnostic). */
  flags: string[];
}

export interface AiSummary {
  id: string;
  patientId: string;
  generatedById: string;
  periodDays: number;
  summary: string;
  observations: string[];
  questionsForDoctor: string[];
  stats: GlucoseStats;
  /** 'gemini' when LLM wrote the narrative, 'local' for the deterministic fallback. */
  engine: 'gemini' | 'local';
  disclaimer: string;
  createdAt: string;
}

// ---------- Messaging & notifications ----------
export interface Message {
  id: string;
  patientId: string;
  doctorId: string;
  fromId: string;
  text: string;
  createdAt: string;
  readAt: string | null;
}

export interface Thread {
  patientId: string;
  doctorId: string;
  counterpartId: string;
  counterpartName: string;
  lastMessage: Message | null;
  unread: number;
}

export interface Notification {
  id: string;
  userId: string;
  type:
    | 'link_request'
    | 'link_update'
    | 'message'
    | 'lab_request'
    | 'lab_slots'
    | 'lab_booked'
    | 'lab_confirmed'
    | 'lab_results'
    | 'lab_cancelled'
    | 'urgent_alert';
  title: string;
  body: string;
  refId: string | null;
  read: boolean;
  createdAt: string;
}

// ---------- Lab ----------
export interface LabSchedule {
  /** 0 = Sunday … 6 = Saturday */
  openDays: number[];
  /** "HH:MM" */
  opensAt: string;
  closesAt: string;
  slotMinutes: number;
  /** Patients per slot */
  capacity: number;
}

export const DEFAULT_LAB_SCHEDULE: LabSchedule = {
  openDays: [1, 2, 3, 4, 5, 6],
  opensAt: '07:30',
  closesAt: '12:30',
  slotMinutes: 15,
  capacity: 2,
};

export const LAB_TESTS = [
  'HbA1c',
  'Glycémie à jeun',
  'Bilan lipidique',
  'Créatininémie / DFG',
  'Microalbuminurie',
  'Bilan hépatique',
  'NFS',
  'TSH',
] as const;

export type LabRequestStatus =
  | 'demandee'
  | 'creneaux_proposes'
  | 'rdv_demande'
  | 'rdv_confirme'
  | 'resultats_disponibles'
  | 'annulee';

export interface LabSlot {
  start: string;
  end: string;
}

export interface LabResultLine {
  test: string;
  value: string;
  unit: string;
  refRange: string;
  flag: 'normal' | 'bas' | 'eleve' | null;
}

export interface LabRequest {
  id: string;
  referenceCode: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  labId: string;
  labName: string;
  tests: string[];
  notes: string;
  fasting: boolean;
  /** Set by the patient when booking, if the lab offers home sampling. */
  homeVisit: {address: string} | null;
  labHomeSampling?: boolean;
  status: LabRequestStatus;
  proposedSlots: LabSlot[];
  /** Slot the patient picked (awaiting lab confirmation) / confirmed appointment. */
  chosenSlot: LabSlot | null;
  results: LabResultLine[];
  resultsNote: string;
  resultsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------- Aggregates ----------
export interface PatientSummaryRow {
  patient: Pick<AuthUser, 'id' | 'name' | 'email' | 'phone' | 'profile'>;
  linkId: string;
  shareMeals: boolean;
  lastReading: GlucoseReading | null;
  stats7d: Pick<GlucoseStats, 'count' | 'mean' | 'timeInRangePct' | 'below70Count' | 'gmi'>;
  pendingLabRequests: number;
}

export interface AdminOverview {
  patients: number;
  doctors: number;
  labs: number;
  readings: number;
  meals: number;
  labRequests: number;
  activeLinks: number;
}
