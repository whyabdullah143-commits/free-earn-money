import React, { useState } from 'react';
import {
  Download,
  Eye,
  Lock,
  Maximize2,
  RotateCw,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '@/src/lib/firebase';
import { estimateDataUrlBytes, formatFileSize } from '@/src/lib/kyc';
import { formatKarachiDate, isSafeProofDataUrl, sanitizeFilename } from '@/src/lib/utils';
import { Button, Dialog, Input, Label, Textarea } from '@/src/components/ui/primitives';
import type { KycDocumentRecord, KycRequestRecord } from '@/src/types';

export interface KycDocumentViewerProps {
  request: KycRequestRecord;
  document: KycDocumentRecord;
  isAdminMode?: boolean;
  onLogDownload?: (input: {
    requestId: string;
    targetUserId: string;
    side: 'front' | 'back';
    accessReason: string;
  }) => Promise<void>;
}

/**
 * Triggers a short-lived in-memory blob download preserving original bytes and revoking URL immediately.
 */
function triggerShortLivedDownload(dataUrl: string, fileName: string, mimeType: string) {
  const parts = dataUrl.split(',');
  if (parts.length !== 2) throw new Error('Invalid image payload.');
  const bin = atob(parts[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'image/jpeg' });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export const KycDocumentViewer: React.FC<KycDocumentViewerProps> = ({
  request,
  document: kycDoc,
  isAdminMode = false,
  onLogDownload,
}) => {
  const [viewer, setViewer] = useState<{
    side: 'front' | 'back';
    title: string;
    dataUrl: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  const [downloadGate, setDownloadGate] = useState<{
    side: 'front' | 'back';
    dataUrl: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  const [accessReason, setAccessReason] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [downloadBusy, setDownloadBusy] = useState(false);

  const frontSize = kycDoc.frontFileSize || request.frontFileSize || estimateDataUrlBytes(kycDoc.frontDataUrl);
  const backSize = kycDoc.backFileSize || request.backFileSize || estimateDataUrlBytes(kycDoc.backDataUrl);
  const uploadedLabel = formatKarachiDate(request.submittedAt || request.createdAt || kycDoc.createdAt);

  const openFullViewer = (side: 'front' | 'back') => {
    const dataUrl = side === 'front' ? kycDoc.frontDataUrl : kycDoc.backDataUrl;
    if (!isSafeProofDataUrl(dataUrl)) {
      toast.error('Invalid document image format.');
      return;
    }
    setZoom(1);
    setRotation(0);
    setViewer({
      side,
      title: side === 'front' ? 'CNIC Front Image' : 'CNIC Back Image',
      dataUrl,
      fileName: side === 'front' ? kycDoc.frontImageName : kycDoc.backImageName,
      mimeType: side === 'front' ? kycDoc.frontContentType : kycDoc.backContentType,
      fileSize: side === 'front' ? frontSize : backSize,
    });
  };

  const requestDownload = (side: 'front' | 'back') => {
    const dataUrl = side === 'front' ? kycDoc.frontDataUrl : kycDoc.backDataUrl;
    const rawName = side === 'front' ? kycDoc.frontImageName : kycDoc.backImageName;
    const mimeType = side === 'front' ? kycDoc.frontContentType : kycDoc.backContentType;
    if (!isSafeProofDataUrl(dataUrl)) {
      toast.error('Document image is unavailable.');
      return;
    }
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const base = sanitizeFilename(`${request.memberId}-${request.id}-${side}`, `cnic-${side}`);
    const fileName = rawName.toLowerCase().endsWith(`.${ext}`) ? sanitizeFilename(rawName, `${base}.${ext}`) : `${base}.${ext}`;

    if (isAdminMode) {
      setAccessReason('');
      setAdminPassword('');
      setDownloadGate({ side, dataUrl, fileName, mimeType });
    } else {
      try {
        triggerShortLivedDownload(dataUrl, fileName, mimeType);
        toast.success(`Downloaded your CNIC ${side} image.`);
      } catch {
        toast.error('Could not download image.');
      }
    }
  };

  const confirmAdminDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!downloadGate) return;
    if (accessReason.trim().length < 5) {
      toast.error('Please enter a documented access reason (at least 5 characters).');
      return;
    }
    if (!adminPassword) {
      toast.error('Please confirm your administrator password to authorize this sensitive download.');
      return;
    }
    setDownloadBusy(true);
    try {
      const current = auth.currentUser;
      if (!current || !current.email) {
        throw new Error('Administrator session expired. Please sign in again.');
      }
      const usesPassword = current.providerData.some((p) => p.providerId === 'password');
      if (usesPassword) {
        const cred = EmailAuthProvider.credential(current.email, adminPassword);
        await reauthenticateWithCredential(current, cred);
      }
      if (onLogDownload) {
        await onLogDownload({
          requestId: request.id,
          targetUserId: request.userId,
          side: downloadGate.side,
          accessReason: accessReason.trim(),
        });
      }
      triggerShortLivedDownload(downloadGate.dataUrl, downloadGate.fileName, downloadGate.mimeType);
      toast.success(`CNIC ${downloadGate.side} downloaded & recorded in security audit log.`);
      setDownloadGate(null);
      setAdminPassword('');
      setAccessReason('');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        toast.error('Administrator password verification failed. Download denied.');
      } else {
        toast.error(err instanceof Error ? err.message : 'Download authorization failed.');
      }
    } finally {
      setDownloadBusy(false);
    }
  };

  const renderCard = (side: 'front' | 'back') => {
    const isFront = side === 'front';
    const dataUrl = isFront ? kycDoc.frontDataUrl : kycDoc.backDataUrl;
    const fileName = isFront ? kycDoc.frontImageName : kycDoc.backImageName;
    const mimeType = isFront ? kycDoc.frontContentType : kycDoc.backContentType;
    const fileSize = isFront ? frontSize : backSize;
    const qualityNote = isFront ? request.frontQualityNote : request.backQualityNote;
    const safeImg = isSafeProofDataUrl(dataUrl);

    return (
      <div
        key={side}
        className="rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container/40 dark:bg-dark-surface-container/50 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-label text-xs uppercase tracking-wider text-light-on-surface dark:text-dark-on-surface">
              {isFront ? 'CNIC Front Image' : 'CNIC Back Image'}
            </p>
            <p className="text-[11px] text-light-on-surface-variant truncate">{fileName}</p>
          </div>
          {qualityNote && (
            <span className="text-[10px] font-label px-2 py-0.5 rounded-full bg-light-secondary-container/70 dark:bg-dark-secondary-container text-royal-blue dark:text-sky-blue shrink-0">
              {qualityNote.includes('Clear') ? 'Readable' : 'Review'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => openFullViewer(side)}
          className="group relative w-full aspect-[1.586/1] rounded-lg overflow-hidden bg-slate-950 flex items-center justify-center border border-light-outline-variant/40 cursor-pointer"
          aria-label={`Open full preview of CNIC ${side}`}
        >
          {safeImg ? (
            <img
              src={dataUrl}
              alt={`CNIC ${side}`}
              className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
          ) : (
            <p className="text-xs text-slate-400">Preview unavailable</p>
          )}
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/85 text-white text-[11px] font-label opacity-90 group-hover:opacity-100">
            <Maximize2 className="w-3 h-3" /> Full Screen
          </span>
        </button>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-light-on-surface-variant">
          <span className="truncate">Type: <strong className="text-light-on-surface dark:text-dark-on-surface">{mimeType}</strong></span>
          <span className="truncate">Size: <strong className="text-light-on-surface dark:text-dark-on-surface">{formatFileSize(fileSize)}</strong></span>
          <span className="col-span-2 truncate">Uploaded: <strong className="text-light-on-surface dark:text-dark-on-surface">{uploadedLabel}</strong></span>
          <span className="col-span-2 truncate font-mono">Ref: {request.id}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => openFullViewer(side)}>
            <Eye className="w-3.5 h-3.5" /> View Full Image
          </Button>
          {isAdminMode && (
            <Button size="sm" variant="outline" onClick={() => requestDownload(side)}>
              <Download className="w-3.5 h-3.5" /> Download CNIC {isFront ? 'Front' : 'Back'}
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderCard('front')}
        {renderCard('back')}
      </div>

      {isAdminMode && (
        <p className="text-[11px] text-light-on-surface-variant flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-royal-blue shrink-0" />
          Private storage access only. Each view &amp; download is logged with admin identity, reason, and timestamp. Bulk downloads are disabled.
        </p>
      )}

      {/* Full-Screen Zoom & Rotate Viewer */}
      {viewer && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/92 flex flex-col p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={viewer.title}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 text-white">
            <div className="min-w-0">
              <h3 className="font-headline text-sm sm:text-base truncate">{viewer.title} — {request.username}</h3>
              <p className="text-[11px] text-slate-400 font-mono truncate">
                {viewer.fileName} · {viewer.mimeType} · {formatFileSize(viewer.fileSize)} · Ref: {request.id}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </Button>
              <span className="px-2 text-xs font-mono text-slate-200 min-w-[48px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                aria-label="Rotate 90 degrees"
              >
                <RotateCw className="w-4 h-4" /> Rotate
              </Button>
              {isAdminMode && (
                <Button size="sm" onClick={() => requestDownload(viewer.side)}>
                  <Download className="w-4 h-4" /> Download Original
                </Button>
              )}
              <button
                type="button"
                onClick={() => setViewer(null)}
                aria-label="Close document preview"
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer ml-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-auto flex items-center justify-center p-4"
            onClick={() => setViewer(null)}
          >
            <img
              src={viewer.dataUrl}
              alt={viewer.title}
              onClick={(e) => e.stopPropagation()}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transition: 'transform 0.16s ease-out',
              }}
              className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl select-none"
            />
          </div>
        </div>
      )}

      {/* Authenticated Admin Sensitive Download Gate */}
      <Dialog
        open={Boolean(downloadGate)}
        onClose={() => {
          if (!downloadBusy) setDownloadGate(null);
        }}
        title="Authorize Identity Document Download"
        description="This action downloads an original private CNIC image and writes an immutable entry to the security audit log."
      >
        {downloadGate && (
          <form onSubmit={confirmAdminDownload} className="space-y-4 text-sm">
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 dark:border-amber-800 p-3 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Downloading <strong>CNIC {downloadGate.side === 'front' ? 'Front' : 'Back'}</strong> for{' '}
                <strong>{request.username}</strong> ({request.memberId}) · Ref:{' '}
                <span className="font-mono">{request.id}</span>
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dl-reason">Access Reason *</Label>
              <Textarea
                id="dl-reason"
                required
                minLength={5}
                maxLength={240}
                rows={2}
                value={accessReason}
                onChange={(e) => setAccessReason(e.target.value)}
                placeholder="e.g. Manual KYC compliance review / dispute verification"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dl-pwd">Confirm Administrator Password *</Label>
              <Input
                id="dl-pwd"
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Re-enter your admin password"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" type="button" disabled={downloadBusy} onClick={() => setDownloadGate(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={downloadBusy}>
                <Download className="w-4 h-4" />
                {downloadBusy ? 'Authorizing...' : 'Verify & Download'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
};
