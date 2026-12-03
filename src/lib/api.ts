import type {
  AdminOverview,
  AiSummary,
  AuthUser,
  CareLink,
  DirectoryEntry,
  GlucoseContext,
  GlucoseReading,
  GlucoseStats,
  LabRequest,
  LabResultLine,
  LabSchedule,
  LabSlot,
  Meal,
  MealAnalysisDraft,
  MealItem,
  MealType,
  Message,
  Notification,
  PatientSummaryRow,
  Thread,
  Uncertainty,
} from '../types/diablink';

const TOKEN_KEY = 'diablink_token';
export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);
export const setStoredToken = (t: string | null) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

export async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getStoredToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await fetch(url, {...options, headers});
  } catch {
    throw new Error('Connexion au serveur impossible.');
  }
  const text = await res.text();
  let data: {error?: string} = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    /* non-JSON body */
  }
  if (!res.ok) throw new Error(data.error || `Erreur serveur (${res.status}).`);
  return data as T;
}

const json = (method: string, body?: unknown): RequestInit => ({method, body: body === undefined ? undefined : JSON.stringify(body)});

async function shrinkImage(file: File, maxDim = 1400): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 300 * 1024) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
  return blob ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', {type: 'image/jpeg'}) : file;
}

export async function uploadFile(file: File) {
  const fd = new FormData();
  fd.append('file', await shrinkImage(file));
  return request<{url: string; name: string; mimeType: string}>('/api/upload', {method: 'POST', body: fd});
}

export const api = {
  health: () => request<{ok: boolean; ai: boolean}>('/api/health'),

  // auth
  register: (b: {name: string; email: string; phone?: string; password: string; diabetesType?: string}) =>
    request<{token: string; user: AuthUser}>('/api/auth/register', json('POST', b)),
  login: (b: {email: string; password: string}) => request<{token: string; user: AuthUser}>('/api/auth/login', json('POST', b)),
  me: () => request<{user: AuthUser}>('/api/auth/me'),
  updateMe: (b: Partial<{governorate: string; lat: number | null; lng: number | null; teleconsult: boolean; homeSampling: boolean; emergencyContact: {name: string; phone: string} | null; name: string; phone: string; targetMin: number; targetMax: number; diabetesType: string; birthYear: number; address: string; city: string; clinic: string; specialty: string; schedule: LabSchedule}>) =>
    request<{user: AuthUser}>('/api/auth/me', json('PATCH', b)),
  changePassword: (current: string, next: string) => request<{ok: boolean}>('/api/auth/password', json('POST', {current, next})),

  directory: (f: {role?: 'doctor' | 'lab'; q?: string; specialty?: string; governorate?: string; teleconsult?: boolean; homeSampling?: boolean; lat?: number; lng?: number; maxKm?: number} = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== false) qs.set(k, v === true ? '1' : String(v));
    return request<{entries: DirectoryEntry[]; note: string}>(`/api/directory?${qs}`);
  },
  publicLabs: (f: {q?: string; governorate?: string; homeSampling?: boolean; lat?: number; lng?: number; maxKm?: number} = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== false) qs.set(k, v === true ? '1' : String(v));
    return request<{entries: DirectoryEntry[]; note: string; total: number}>(`/api/public/labs?${qs}`);
  },
  publicGuide: () => request<{guide: unknown; emergency: {verified: boolean; numbers: Array<{label: string; number: string; primary?: boolean}>} | null}>('/api/public/guide'),
  urgentAlert: (b: {message?: string; lat?: number; lng?: number}) =>
    request<{notifiedDoctors: number; emergencyContact: {name: string; phone: string} | null}>('/api/urgent-alert', json('POST', b)),
  reference: () => request<{guide: unknown; emergency: {verified: boolean; numbers: Array<{label: string; number: string; primary?: boolean}>} | null}>('/api/reference'),

  // care links
  links: () => request<{links: CareLink[]}>('/api/links'),
  requestLink: (doctorId: string, shareMeals = true) => request<{link: CareLink}>('/api/links', json('POST', {doctorId, shareMeals})),
  respondLink: (id: string, accept: boolean) => request<{link: CareLink}>(`/api/links/${id}/respond`, json('POST', {accept})),
  revokeLink: (id: string) => request<{link: CareLink}>(`/api/links/${id}/revoke`, json('POST')),
  setMealConsent: (id: string, shareMeals: boolean) => request<{link: CareLink}>(`/api/links/${id}/consent`, json('PATCH', {shareMeals})),

  // glucose / stats
  addReading: (b: {value: number; unit?: 'mg/dL' | 'g/L' | 'mmol/L'; context: GlucoseContext; measuredAt?: string; note?: string; symptoms?: string[]}) =>
    request<{reading: GlucoseReading}>('/api/glucose', json('POST', b)),
  deleteReading: (id: string) => request<{ok: boolean}>(`/api/glucose/${id}`, json('DELETE')),
  readings: (pid: string, days = 30) => request<{readings: GlucoseReading[]}>(`/api/patients/${pid}/glucose?days=${days}`),
  stats: (pid: string, days = 30) => request<{stats: GlucoseStats}>(`/api/patients/${pid}/stats?days=${days}`),

  // meals
  analyzeMeal: (image: File, hint = '') => {
    const fd = new FormData();
    return shrinkImage(image, 1024).then((f) => {
      fd.append('image', f);
      fd.append('hint', hint);
      return request<{draft: MealAnalysisDraft; disclaimer: string}>('/api/ai/meal-analysis', {method: 'POST', body: fd});
    });
  },
  addMeal: (b: {mealType: MealType; mealAt?: string; photoUrl?: string | null; description: string; items: MealItem[]; totals?: {carbsG: number; kcal: number; proteinG: number; fatG: number}; uncertainty: Uncertainty; source: 'ia' | 'manuel'; aiNotes?: string}) =>
    request<{meal: Meal}>('/api/meals', json('POST', b)),
  deleteMeal: (id: string) => request<{ok: boolean}>(`/api/meals/${id}`, json('DELETE')),
  meals: (pid: string, days = 30) => request<{meals: Meal[]; restricted: boolean}>(`/api/patients/${pid}/meals?days=${days}`),

  // AI summary
  generateSummary: (pid: string, days: number) => request<{summary: AiSummary}>(`/api/patients/${pid}/ai-summary`, json('POST', {days})),
  summaries: (pid: string) => request<{summaries: AiSummary[]}>(`/api/patients/${pid}/ai-summaries`),

  // doctor
  doctorPatients: () => request<{patients: PatientSummaryRow[]}>('/api/doctor/patients'),

  // messaging
  threads: () => request<{threads: Thread[]}>('/api/threads'),
  messages: (otherId: string) => request<{messages: Message[]}>(`/api/messages/${otherId}`),
  sendMessage: (otherId: string, text: string) => request<{message: Message}>(`/api/messages/${otherId}`, json('POST', {text})),

  // notifications
  notifications: () => request<{notifications: Notification[]}>('/api/notifications'),
  markNotificationsRead: () => request<{ok: boolean}>('/api/notifications/read', json('POST')),

  // lab requests (patient / doctor / lab)
  labRequests: (patientId?: string) => request<{requests: LabRequest[]}>(`/api/lab-requests${patientId ? `?patientId=${patientId}` : ''}`),
  createLabRequest: (b: {patientId: string; labId: string; tests: string[]; notes?: string; fasting?: boolean}) =>
    request<{request: LabRequest}>('/api/lab-requests', json('POST', b)),
  labSlots: (labId: string, days = 14) => request<{slots: LabSlot[]; schedule: LabSchedule; simulated: boolean}>(`/api/labs/${labId}/slots?days=${days}`),
  proposeSlots: (rid: string, slots: string[]) => request<{request: LabRequest}>(`/api/lab-requests/${rid}/propose`, json('POST', {slots})),
  bookSlot: (rid: string, start: string, home?: {address: string}) =>
    request<{request: LabRequest}>(`/api/lab-requests/${rid}/book`, json('POST', {start, homeVisit: !!home, homeAddress: home?.address})),
  confirmAppointment: (rid: string) => request<{request: LabRequest}>(`/api/lab-requests/${rid}/confirm`, json('POST')),
  publishResults: (rid: string, results: LabResultLine[], note = '') => request<{request: LabRequest}>(`/api/lab-requests/${rid}/results`, json('POST', {results, note})),
  cancelLabRequest: (rid: string) => request<{request: LabRequest}>(`/api/lab-requests/${rid}/cancel`, json('POST')),

  // admin
  adminUsers: (role?: 'doctor' | 'lab' | 'patient') => request<{users: AuthUser[]}>(`/api/admin/users${role ? `?role=${role}` : ''}`),
  adminCreateUser: (b: {role: 'doctor' | 'lab'; name: string; email: string; password: string; phone?: string; governorate?: string; lat?: number; lng?: number; teleconsult?: boolean; homeSampling?: boolean; specialty?: string; clinic?: string; address?: string; city?: string}) =>
    request<{user: AuthUser}>('/api/admin/users', json('POST', b)),
  adminUpdateUser: (id: string, b: {status?: 'active' | 'suspended'; password?: string}) => request<{user: AuthUser}>(`/api/admin/users/${id}`, json('PATCH', b)),
  adminReference: () => request<{datasets: Array<{key: string; label: string; hint: string; columns: string[]; required: string[]; count: number}>; thresholds: Record<string, number | null>}>('/api/admin/reference'),
  adminImport: (key: string, b: {format: 'json' | 'csv'; text: string; mode: 'replace' | 'append'; dryRun?: boolean}) =>
    request<{accepted: number; rejected: Array<{row: number; error: string}>; applied: boolean; total?: number}>(`/api/admin/reference/${key}`, json('POST', b)),
  adminThresholds: (b: {level2Hypo: number | null; hyperAlert: number | null; tirTargetPct: number | null; cvTargetPct: number | null}) =>
    request<{thresholds: Record<string, number | null>}>('/api/admin/thresholds', json('POST', b)),
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
};

/** Subscribe to server-sent notifications. Returns an unsubscribe fn. */
export function subscribeNotifications(onNotify: (n: Notification) => void): () => void {
  const token = getStoredToken();
  if (!token) return () => {};
  const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  es.addEventListener('notify', (e) => onNotify(JSON.parse((e as MessageEvent).data) as Notification));
  return () => es.close();
}
