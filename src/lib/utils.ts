import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatKarachiDate(value?: string | Date | { toDate?: () => Date } | null): string {
  if (!value) return '—';
  let date: Date;
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    date = value.toDate();
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string') {
    date = new Date(value);
  } else {
    return '—';
  }
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatKarachiDay(value?: string | Date | { toDate?: () => Date } | null): string {
  if (!value) return '—';
  let date: Date;
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    date = value.toDate();
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string') {
    date = new Date(value);
  } else {
    return '—';
  }
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

export const DAY_MS = 24 * 60 * 60 * 1000;

export function toEpochMs(value?: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(d.getTime()) ? 0 : d.getTime();
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 0 : value.getTime();
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 0 : d.getTime();
  }
  return 0;
}

export function formatKarachiTime(value?: string | Date | { toDate?: () => Date } | null): string {
  const ms = toEpochMs(value);
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date(ms));
}

export function formatKarachiDayKey(value?: string | Date | { toDate?: () => Date } | null): string {
  const ms = toEpochMs(value);
  if (!ms) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

export function getNextClaimTimestamp(plan: {
  nextClaimDate?: string;
  lastClaimDate?: string;
  startDate?: string;
  updatedAt?: unknown;
}): number {
  const nextClaimMs = toEpochMs(plan.nextClaimDate);
  const lastClaimMs = toEpochMs(plan.lastClaimDate);
  const updatedMs = toEpochMs(plan.updatedAt);
  const startMs = toEpochMs(plan.startDate);
  return Math.max(
    nextClaimMs,
    lastClaimMs ? lastClaimMs + DAY_MS : 0,
    updatedMs ? updatedMs + DAY_MS : 0,
    !lastClaimMs && startMs ? startMs + DAY_MS : 0,
  );
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatCountdownVerbose(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}h : ${String(mins).padStart(2, '0')}m : ${String(secs).padStart(2, '0')}s`;
}

export function maskAccountNumber(accountNumber: string): string {
  const clean = accountNumber.replace(/\s+/g, '');
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

export function safeId(prefix: string): string {
  const rand = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${Date.now()}-${hex}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

export function sanitizeText(value: string, maxLen: number): string {
  return value.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLen);
}

export function sanitizeFilename(name: string, fallback = 'export'): string {
  const cleaned = name.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || fallback;
}

const cooldownMap = new Map<string, number>();

export function checkCooldown(key: string, cooldownMs: number): number {
  const now = Date.now();
  const last = cooldownMap.get(key) || 0;
  const remaining = Math.ceil((last + cooldownMs - now) / 1000);
  if (remaining > 0) return remaining;
  cooldownMap.set(key, now);
  return 0;
}

export function safeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim().replace(CONTROL_CHARS_RE, '');
  if (!trimmed || trimmed.includes('\\')) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below for restricted iframe contexts
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

const SAFE_PROOF_DATA_URL_RE = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;
const MAX_PROOF_DATA_URL_LEN = 360000;

export function isSafeProofDataUrl(url?: string): boolean {
  if (!url || url.length < 32 || url.length > 400000) return false;
  return SAFE_PROOF_DATA_URL_RE.test(url);
}

export async function compressScreenshotToDataUrl(
  file: File,
): Promise<{ contentType: 'image/jpeg'; dataUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const maxDims = [1080, 900, 720, 560];
    const qualities = [0.78, 0.65, 0.52, 0.4];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');

    for (const maxDim of maxDims) {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const q of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        if (dataUrl.length <= MAX_PROOF_DATA_URL_LEN && isSafeProofDataUrl(dataUrl)) {
          return { contentType: 'image/jpeg', dataUrl };
        }
      }
    }
    throw new Error('Screenshot is too large even after compression. Please upload a clearer cropped screenshot.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

