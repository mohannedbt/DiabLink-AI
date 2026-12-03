import crypto from 'crypto';
import {hashPassword} from './auth.ts';
import {db, save} from './db.ts';

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD (no credentials are hardcoded). */
export function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    if (!db().users.some((u) => u.role === 'admin'))
      console.warn('[bootstrap] No admin exists. Set ADMIN_EMAIL and ADMIN_PASSWORD (≥8 chars) to create one.');
    return;
  }
  if (password.length < 8) return void console.warn('[bootstrap] ADMIN_PASSWORD too short, admin not created.');
  const existing = db().users.find((u) => u.normalizedEmail === email);
  if (existing) return;
  db().users.push({
    id: crypto.randomUUID(),
    role: 'admin',
    name: 'Administrateur',
    email,
    normalizedEmail: email,
    passwordHash: hashPassword(password),
    status: 'active',
    createdAt: new Date().toISOString(),
  });
  save();
  console.log(`[bootstrap] Admin created: ${email}`);
}
