import { isSafeProofDataUrl } from '@/src/lib/utils';

export const PAKISTAN_PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad Capital Territory',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
] as const;

export const COMMON_CITIES_BY_PROVINCE: Record<string, string[]> = {
  Punjab: ['Lahore', 'Rawalpindi', 'Faisalabad', 'Multan', 'Gujranwala', 'Sialkot', 'Bahawalpur', 'Sargodha', 'Sheikhupura', 'Jhang', 'Sahiwal', 'Gujrat', 'Dera Ghazi Khan', 'Kasur', 'Okara', 'Rahim Yar Khan'],
  Sindh: ['Karachi', 'Hyderabad', 'Sukkur', 'Larkana', 'Nawabshah', 'Mirpurkhas', 'Jacobabad', 'Shikarpur', 'Khairpur', 'Thatta', 'Badin'],
  'Khyber Pakhtunkhwa': ['Peshawar', 'Mardan', 'Abbottabad', 'Mingora', 'Kohat', 'Dera Ismail Khan', 'Bannu', 'Charsadda', 'Nowshera', 'Swabi', 'Mansehra'],
  Balochistan: ['Quetta', 'Gwadar', 'Turbat', 'Khuzdar', 'Hub', 'Chaman', 'Sibi', 'Zhob', 'Loralai'],
  'Islamabad Capital Territory': ['Islamabad'],
  'Gilgit-Baltistan': ['Gilgit', 'Skardu', 'Hunza', 'Chilas', 'Ghizer'],
  'Azad Jammu & Kashmir': ['Muzaffarabad', 'Mirpur', 'Rawalakot', 'Kotli', 'Bhimber', 'Bagh'],
};

export const KYC_REJECTION_REASONS = [
  'Incorrect CNIC Information',
  'Unclear CNIC Front Image',
  'Unclear CNIC Back Image',
  'Name Does Not Match CNIC',
  'Invalid Address Information',
  'Incomplete Documents',
  'Duplicate Identity',
  'Other Reason',
] as const;

export const KYC_CORRECTION_REASONS = [
  'Upload Clearer CNIC Front Image',
  'Upload Clearer CNIC Back Image',
  'Correct Legal Name Spelling',
  'Correct CNIC Number Entry',
  'Complete Residential Address',
  'Other Correction Required',
] as const;

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function estimateDataUrlBytes(dataUrl?: string): number {
  if (!dataUrl) return 0;
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return 0;
  const b64Len = dataUrl.length - comma - 1;
  return Math.max(0, Math.round((b64Len * 3) / 4));
}

export interface ClientDeviceInfo {
  deviceType: string;
  browserName: string;
  osName: string;
  summary: string;
}

export function parseClientDeviceInfo(): ClientDeviceInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let deviceType = 'Desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua)) deviceType = 'Tablet';
  else if (/mobi|iphone|android|ipod/i.test(ua)) deviceType = 'Mobile';

  let browserName = 'Browser';
  if (/edg\//i.test(ua)) browserName = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browserName = 'Opera';
  else if (/chrome|crios/i.test(ua)) browserName = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browserName = 'Firefox';
  else if (/safari/i.test(ua)) browserName = 'Safari';

  let osName = 'Unknown OS';
  if (/windows/i.test(ua)) osName = 'Windows';
  else if (/android/i.test(ua)) osName = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) osName = 'iOS';
  else if (/mac os x|macintosh/i.test(ua)) osName = 'macOS';
  else if (/linux/i.test(ua)) osName = 'Linux';

  return {
    deviceType,
    browserName,
    osName,
    summary: `${deviceType} · ${browserName} (${osName})`,
  };
}

export const ACCEPTED_KYC_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
export const MAX_KYC_FILE_BYTES = 10 * 1024 * 1024;
const MAX_KYC_DATA_URL_LEN = 360000;

export function extractCnicDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 13);
}

/**
 * Formats Pakistani CNIC strictly as XXXXX-XXXXXXX-X while preserving leading zeros.
 */
export function formatCnic(value: string): string {
  const digits = extractCnicDigits(value);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
}

const CNIC_REGEX = /^[0-9]{5}-[0-9]{7}-[0-9]$/;

export function isValidCnic(value: string): boolean {
  return CNIC_REGEX.test(value.trim());
}

/**
 * Masks CNIC for general lists and notifications (never exposes full identity number).
 */
export function maskCnic(value: string): string {
  const digits = extractCnicDigits(value);
  if (digits.length !== 13) return '*****-*******-*';
  return `${digits.slice(0, 5)}-*******-${digits.slice(12)}`;
}

/**
 * Deterministic SHA-256 hash of 13 CNIC digits used solely for duplicate approved identity detection.
 */
export async function hashCnic(cnic: string): Promise<string> {
  const digits = extractCnicDigits(cnic);
  if (digits.length !== 13) throw new Error('CNIC must contain exactly 13 digits.');
  const data = new TextEncoder().encode(`mm_pk_cnic_v1:${digits}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface ImageQualityReport {
  width: number;
  height: number;
  brightness: number; // 0..255
  sharpness: number; // Laplacian variance estimate
  readable: boolean;
  note: string;
  warnings: string[];
}

/**
 * Evaluates brightness, sharpness (blur), and resolution on a canvas image.
 */
export function analyzeImageQuality(source: HTMLCanvasElement): ImageQualityReport {
  const sampleW = 240;
  const sampleH = Math.max(80, Math.round((source.height / Math.max(1, source.width)) * sampleW));
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      width: source.width,
      height: source.height,
      brightness: 128,
      sharpness: 100,
      readable: true,
      note: 'Quality check skipped',
      warnings: [],
    };
  }
  ctx.drawImage(source, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const gray = new Float32Array(sampleW * sampleH);
  let brightnessSum = 0;

  for (let i = 0; i < sampleW * sampleH; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = y;
    brightnessSum += y;
  }
  const brightness = brightnessSum / (sampleW * sampleH);

  // Laplacian variance for blur estimation
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const lap =
        gray[idx - sampleW] +
        gray[idx + sampleW] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const mean = count ? lapSum / count : 0;
  const sharpness = count ? lapSqSum / count - mean * mean : 0;

  const warnings: string[] = [];
  if (source.width < 320 || source.height < 200) {
    warnings.push('Low resolution image — move closer or upload a clearer photo.');
  }
  if (brightness < 55) {
    warnings.push('Lighting looks too dark — retake in a well-lit area.');
  } else if (brightness > 235) {
    warnings.push('Glare or overexposure detected — reduce direct light.');
  }
  if (sharpness < 45) {
    warnings.push('Image appears slightly blurry — hold steady for sharper text.');
  }

  return {
    width: source.width,
    height: source.height,
    brightness: Math.round(brightness),
    sharpness: Math.round(sharpness),
    readable: warnings.length === 0,
    note: warnings.length === 0 ? 'Clear & readable' : warnings[0],
    warnings,
  };
}

/**
 * Compresses an uploaded CNIC image or canvas snapshot to <=360KB JPEG Data URL with quality report.
 */
export async function processKycImageFile(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{
  contentType: 'image/jpeg';
  dataUrl: string;
  quality: ImageQualityReport;
}> {
  if (!ACCEPTED_KYC_MIME_TYPES.includes(file.type.toLowerCase())) {
    throw new Error('Only JPG, JPEG, PNG, and WebP images are supported.');
  }
  if (file.size > MAX_KYC_FILE_BYTES) {
    throw new Error('Image file size must be 10 MB or smaller.');
  }
  onProgress?.(20);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });
    if (img.naturalWidth < 200 || img.naturalHeight < 120) {
      throw new Error('Image is too small. Please upload a clear CNIC photo.');
    }
    onProgress?.(55);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');

    const probeScale = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * probeScale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * probeScale));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const quality = analyzeImageQuality(canvas);
    onProgress?.(80);

    const encoded = compressCanvasToSafeJpeg(img);
    onProgress?.(100);
    return {
      contentType: 'image/jpeg',
      dataUrl: encoded,
      quality,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function compressCanvasToSafeJpeg(source: HTMLCanvasElement | HTMLImageElement): string {
  const natW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const natH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const maxDims = [1080, 900, 760, 600];
  const qualities = [0.78, 0.66, 0.54, 0.42];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');

  for (const maxDim of maxDims) {
    const scale = Math.min(1, maxDim / Math.max(1, natW, natH));
    canvas.width = Math.max(1, Math.round(natW * scale));
    canvas.height = Math.max(1, Math.round(natH * scale));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const q of qualities) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length <= MAX_KYC_DATA_URL_LEN && isSafeProofDataUrl(url)) {
        return url;
      }
    }
  }
  throw new Error('Document image is too large even after compression. Please crop tighter and retry.');
}

export function rotateCanvas90(sourceDataUrl: string): Promise<{ dataUrl: string; quality: ImageQualityReport }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalHeight;
      canvas.height = img.naturalWidth;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not rotate image.'));
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      try {
        const quality = analyzeImageQuality(canvas);
        const dataUrl = compressCanvasToSafeJpeg(canvas);
        resolve({ dataUrl, quality });
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Could not read image to rotate.'));
    img.src = sourceDataUrl;
  });
}

export function getKycStatusLabel(status?: string): string {
  switch (status) {
    case 'verified':
    case 'approved':
      return 'Verified';
    case 'under_review':
      return 'Under Review';
    case 'pending':
      return 'Pending';
    case 'correction_requested':
      return 'Correction Requested';
    case 'rejected':
      return 'Rejected';
    case 'revoked':
      return 'Revoked';
    default:
      return 'Unverified';
  }
}
