import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {UserRole} from '../src/types/diablink.ts';
import {DATA_DIR} from './db.ts';

// Secret: env var, else a random one persisted on disk so sessions survive restarts.
function loadSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const file = path.join(DATA_DIR, '.auth_secret');
  try {
    return fs.readFileSync(file, 'utf-8').trim();
  } catch {
    const s = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(DATA_DIR, {recursive: true});
    fs.writeFileSync(file, s, {mode: 0o600});
    return s;
  }
}
let SECRET: string | null = null;
const secret = () => (SECRET ??= loadSecret());

export function signToken(id: string, role: UserRole): string {
  const body = Buffer.from(JSON.stringify({id, role, exp: Date.now() + 7 * 86400000})).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(token: string): {id: string; role: UserRole} | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as {id: string; role: UserRole; exp: number};
    return Date.now() > p.exp ? null : {id: p.id, role: p.role};
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

// Naive in-memory login throttle: 8 failures / 15 min per ip+email.
const fails = new Map<string, {n: number; reset: number}>();
export function throttled(key: string): boolean {
  const f = fails.get(key);
  return !!f && f.reset > Date.now() && f.n >= 8;
}
export function recordFailure(key: string) {
  const f = fails.get(key);
  if (!f || f.reset < Date.now()) fails.set(key, {n: 1, reset: Date.now() + 15 * 60000});
  else f.n++;
}
export const clearFailures = (key: string) => fails.delete(key);
