import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/src/context/AppContext';
import { formatKarachiDate, toEpochMs } from '@/src/lib/utils';
import {
  COMMON_CITIES_BY_PROVINCE,
  PAKISTAN_PROVINCES,
  estimateDataUrlBytes,
  extractCnicDigits,
  formatCnic,
  formatFileSize,
  getKycStatusLabel,
  isValidCnic,
  processKycImageFile,
  type ImageQualityReport,
} from '@/src/lib/kyc';
import { KycCameraScanner, type ScannedDocumentResult } from '@/src/components/KycCameraScanner';
import { KycDocumentViewer } from '@/src/components/KycDocumentViewer';
import {
  Button,
  Card,
  Dialog,
  Input,
  Label,
  Select,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import type { KycDocumentRecord } from '@/src/types';

interface DocumentUploadState {
  fileName: string;
  dataUrl: string;
  contentType: 'image/jpeg' | 'image/webp' | 'image/png';
  fileSize: number;
  quality: ImageQualityReport;
}

const DocumentCard: React.FC<{
  side: 'front' | 'back';
  docState: DocumentUploadState | null;
  progress: number;
  onFileSelected: (file: File) => void;
  onOpenCamera: () => void;
  onPreview: () => void;
  onRemove: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}> = ({
  side,
  docState,
  progress,
  onFileSelected,
  onOpenCamera,
  onPreview,
  onRemove,
  inputRef,
}) => {
  const [dragging, setDragging] = useState(false);
  const label = side === 'front' ? 'CNIC Front Image' : 'CNIC Back Image';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onFileSelected(file);
      }}
      className={`rounded-2xl border-2 border-dashed p-4 space-y-3 transition-colors ${
        dragging
          ? 'border-royal-blue bg-light-secondary-container/40 dark:bg-dark-secondary-container/30'
          : docState
          ? 'border-emerald-500/60 bg-light-surface-container/40 dark:bg-dark-surface-container/50'
          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container/30 dark:bg-dark-surface-container/30'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-label text-sm">{label} *</p>
          <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            JPG, JPEG, PNG, or WebP · Max 10 MB · Upload or Live Camera Scan
          </p>
        </div>
        {docState && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelected(file);
          e.target.value = '';
        }}
      />

      {progress > 0 && progress < 100 && (
        <div className="space-y-1">
          <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
            <div className="h-full bg-royal-blue transition-all duration-200" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[11px] text-light-on-surface-variant">Processing image… {progress}%</p>
        </div>
      )}

      {docState ? (
        <div className="space-y-2.5">
          <div className="relative rounded-xl overflow-hidden border border-light-outline-variant/60 dark:border-dark-outline-variant bg-black/90 flex items-center justify-center aspect-[1.586/1]">
            <img
              src={docState.dataUrl}
              alt={`${label} preview`}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-light-on-surface-variant">
            <span className="truncate max-w-[65%]">{docState.fileName}</span>
            <span className="font-mono">{formatFileSize(docState.fileSize)}</span>
          </div>
          <div
            className={`rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 ${
              docState.quality.readable
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
            }`}
          >
            {docState.quality.readable ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{docState.quality.note}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" size="sm" variant="secondary" onClick={onPreview}>
              <Eye className="w-3.5 h-3.5" /> Preview
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Replace
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onOpenCamera}>
              <Camera className="w-3.5 h-3.5" /> Retake
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onRemove} className="text-light-error">
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-5 flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-light-secondary-container/70 dark:bg-dark-secondary-container/60 flex items-center justify-center">
            <FileCheck2 className="w-6 h-6 text-royal-blue dark:text-sky-blue" />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Upload from Device
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onOpenCamera}>
              <Camera className="w-3.5 h-3.5" /> Live Camera Scan
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

// Compact status card displayed inside Profile & Settings linking to /profile/verification
export const KycVerificationSummaryCard: React.FC = () => {
  const { kycStatus, kycRequests, profile, openProfileVerification } = useApp();

  const latestRequest = useMemo(
    () =>
      [...kycRequests].sort(
        (a, b) => toEpochMs(b.submittedAt || b.createdAt) - toEpochMs(a.submittedAt || a.createdAt),
      )[0] || null,
    [kycRequests],
  );
  const displayStatus =
    latestRequest?.status === 'correction_requested' && kycStatus === 'rejected'
      ? 'correction_requested'
      : kycStatus;

  const badgeStatus =
    displayStatus === 'pending'
      ? 'pending_verification'
      : displayStatus === 'rejected'
      ? 'verification_rejected'
      : displayStatus;

  return (
    <Card className="p-5 sm:p-6 border border-light-outline-variant/80 dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            kycStatus === 'verified'
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
              : kycStatus === 'under_review'
              ? 'mm-shield-pulse bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
              : kycStatus === 'pending'
              ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400'
              : kycStatus === 'rejected' || kycStatus === 'revoked'
              ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
              : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {kycStatus === 'verified' ? (
            <ShieldCheck className="w-6 h-6" />
          ) : kycStatus === 'pending' || kycStatus === 'under_review' ? (
            <Clock className="w-6 h-6" />
          ) : kycStatus === 'rejected' || kycStatus === 'revoked' ? (
            <XCircle className="w-6 h-6" />
          ) : (
            <ShieldAlert className="w-6 h-6" />
          )}
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-headline text-headline-sm">Account Verification Center</h3>
            <StatusText status={badgeStatus} />
          </div>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl">
            {kycStatus === 'verified'
              ? `Verified on ${formatKarachiDate(profile?.kycVerifiedAt || latestRequest?.reviewedAt)}. Your identity documents and verified legal details are protected.`
              : kycStatus === 'pending' || kycStatus === 'under_review'
              ? `Request ${latestRequest?.id || profile?.kycRequestId || ''} is currently ${getKycStatusLabel(kycStatus).toLowerCase()}. Open the verification center to check status and preview submitted documents.`
              : displayStatus === 'correction_requested'
              ? 'An administrator requested corrections to your verification submission. Please review the notes and resubmit.'
              : kycStatus === 'rejected' || kycStatus === 'revoked'
              ? `Action required: ${profile?.kycRejectionReason || latestRequest?.rejectionReason || 'Please resubmit updated verification details.'}`
              : 'Complete manual identity verification with your Pakistani CNIC and residential address to activate earning plans.'}
          </p>
        </div>
      </div>

      <Button onClick={openProfileVerification}>
        <ShieldCheck className="w-4 h-4" />
        {kycStatus === 'unverified'
          ? 'Verify Account'
          : kycStatus === 'rejected' || kycStatus === 'revoked'
          ? 'Resubmit Verification'
          : 'Open Verification Center'}
      </Button>
    </Card>
  );
};

// Dedicated Single-Page Verification Center (/profile/verification)
export const VerificationPageView: React.FC = () => {
  const {
    profile,
    firebaseUser,
    kycStatus,
    kycRequests,
    kycReviewEvents,
    submitKycRequest,
    getKycDocument,
    requestVerifiedIdentityUpdate,
    setRoute,
  } = useApp();

  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);

  const sortedRequests = useMemo(
    () =>
      [...kycRequests].sort(
        (a, b) => toEpochMs(b.submittedAt || b.createdAt) - toEpochMs(a.submittedAt || a.createdAt),
      ),
    [kycRequests],
  );
  const latestRequest = sortedRequests[0] || null;
  const isCorrectionRequested = latestRequest?.status === 'correction_requested' && kycStatus === 'rejected';
  const effectiveDisplayStatus = isCorrectionRequested ? 'correction_requested' : kycStatus;

  const canSubmit = kycStatus === 'unverified' || kycStatus === 'rejected' || kycStatus === 'revoked';
  const [showResubmitForm, setShowResubmitForm] = useState(kycStatus === 'unverified');

  const [fullLegalName, setFullLegalName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [mobileNumber, setMobileNumber] = useState(profile?.mobileNumber || '');
  const [cnic, setCnic] = useState('');
  const [province, setProvince] = useState<string>(PAKISTAN_PROVINCES[0]);
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [frontDoc, setFrontDoc] = useState<DocumentUploadState | null>(null);
  const [backDoc, setBackDoc] = useState<DocumentUploadState | null>(null);
  const [frontProgress, setFrontProgress] = useState(0);
  const [backProgress, setBackProgress] = useState(0);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [scannerSide, setScannerSide] = useState<'front' | 'back' | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; dataUrl: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Own submitted document preview on Status view
  const [ownDocRecord, setOwnDocRecord] = useState<KycDocumentRecord | null>(null);
  const [ownDocLoading, setOwnDocLoading] = useState(false);
  const [ownDocRequestId, setOwnDocRequestId] = useState<string | null>(null);

  const [updateReqOpen, setUpdateReqOpen] = useState(false);
  const [updateReqMsg, setUpdateReqMsg] = useState('');
  const [updateReqBusy, setUpdateReqBusy] = useState(false);

  useEffect(() => {
    if (profile?.mobileNumber && !mobileNumber) {
      setMobileNumber(profile.mobileNumber);
    }
  }, [profile?.mobileNumber, mobileNumber]);

  useEffect(() => {
    if (kycStatus === 'unverified') {
      setShowResubmitForm(true);
    } else if (kycStatus === 'pending' || kycStatus === 'under_review' || kycStatus === 'verified') {
      setShowResubmitForm(false);
    }
  }, [kycStatus]);

  const prefillFromLatest = () => {
    if (latestRequest) {
      setFullLegalName(latestRequest.fullLegalName || '');
      setFatherName(latestRequest.fatherOrHusbandName || '');
      setMobileNumber(latestRequest.mobileNumber || profile?.mobileNumber || '');
      setProvince(latestRequest.province || PAKISTAN_PROVINCES[0]);
      setCity(latestRequest.city || '');
      setDistrict(latestRequest.district || '');
      setAddress(latestRequest.address || '');
    } else if (profile?.mobileNumber) {
      setMobileNumber(profile.mobileNumber);
    }
    setShowResubmitForm(true);
  };

  // Compute completion percentage (0% - 100%)
  const completionChecks = useMemo(
    () => [
      { label: 'Full Legal Name', done: fullLegalName.trim().length >= 3 },
      { label: 'Father / Husband Name', done: fatherName.trim().length >= 3 },
      { label: 'Mobile Number', done: mobileNumber.replace(/\D/g, '').length >= 10 },
      { label: '13-Digit CNIC', done: isValidCnic(cnic) },
      { label: 'CNIC Front Image', done: Boolean(frontDoc) },
      { label: 'CNIC Back Image', done: Boolean(backDoc) },
      { label: 'Province', done: Boolean(province) },
      { label: 'District', done: district.trim().length >= 2 },
      { label: 'City', done: city.trim().length >= 2 },
      { label: 'Complete Residential Address', done: address.trim().length >= 8 },
      { label: 'Consent Confirmed', done: consentAccepted },
    ],
    [fullLegalName, fatherName, mobileNumber, cnic, frontDoc, backDoc, province, district, city, address, consentAccepted],
  );
  const completionPct = Math.round(
    (completionChecks.filter((c) => c.done).length / completionChecks.length) * 100,
  );
  const allReady = completionPct === 100;

  const handleFilePick = async (side: 'front' | 'back', file: File) => {
    const setProg = side === 'front' ? setFrontProgress : setBackProgress;
    const setDoc = side === 'front' ? setFrontDoc : setBackDoc;
    try {
      setProg(10);
      const result = await processKycImageFile(file, setProg);
      setDoc({
        fileName: file.name,
        dataUrl: result.dataUrl,
        contentType: result.contentType,
        fileSize: estimateDataUrlBytes(result.dataUrl),
        quality: result.quality,
      });
      if (!result.quality.readable) {
        toast.warning(`CNIC ${side} note: ${result.quality.note}`);
      } else {
        toast.success(`CNIC ${side} image attached.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      window.setTimeout(() => setProg(0), 400);
    }
  };

  const handleCameraConfirm = (side: 'front' | 'back', res: ScannedDocumentResult) => {
    const setDoc = side === 'front' ? setFrontDoc : setBackDoc;
    setDoc({
      fileName: res.fileName,
      dataUrl: res.dataUrl,
      contentType: res.contentType,
      fileSize: estimateDataUrlBytes(res.dataUrl),
      quality: res.quality,
    });
    toast.success(`CNIC ${side} photo captured.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontDoc || !backDoc) {
      toast.error('Please upload or scan both CNIC Front and Back images.');
      return;
    }
    if (!allReady) {
      const missing = completionChecks.filter((c) => !c.done).map((c) => c.label).slice(0, 3).join(', ');
      toast.error(`Please complete all required fields before submitting: ${missing}.`);
      return;
    }
    setSubmitting(true);
    try {
      const ok = await submitKycRequest({
        fullLegalName,
        fatherOrHusbandName: fatherName,
        mobileNumber,
        cnic,
        province,
        city,
        district,
        address,
        frontImageName: frontDoc.fileName,
        frontDataUrl: frontDoc.dataUrl,
        frontContentType: frontDoc.contentType,
        frontFileSize: frontDoc.fileSize,
        frontQualityNote: frontDoc.quality.note,
        backImageName: backDoc.fileName,
        backDataUrl: backDoc.dataUrl,
        backContentType: backDoc.contentType,
        backFileSize: backDoc.fileSize,
        backQualityNote: backDoc.quality.note,
        consentAccepted: true,
      });
      if (ok) {
        setShowResubmitForm(false);
        setCnic('');
        setFrontDoc(null);
        setBackDoc(null);
        setConsentAccepted(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadOwnDocs = async (requestId: string) => {
    setOwnDocLoading(true);
    setOwnDocRequestId(requestId);
    try {
      const rec = await getKycDocument(requestId, false);
      setOwnDocRecord(rec);
      if (!rec) toast.error('Submitted documents could not be loaded.');
    } finally {
      setOwnDocLoading(false);
    }
  };

  const userFacingEvents = useMemo(
    () =>
      [...kycReviewEvents]
        .filter((ev) => ev.action !== 'note_added')
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [kycReviewEvents],
  );

  const cityOptions = COMMON_CITIES_BY_PROVINCE[province] || [];
  const cnicDigitsCount = extractCnicDigits(cnic).length;
  const reasonText =
    latestRequest?.correctionReason ||
    profile?.kycRejectionReason ||
    latestRequest?.rejectionReason ||
    '';

  const statusBadgeKey =
    effectiveDisplayStatus === 'pending'
      ? 'pending_verification'
      : effectiveDisplayStatus === 'rejected'
      ? 'verification_rejected'
      : effectiveDisplayStatus;

  return (
    <div className="space-y-6">
      {/* Top Bar & Status Overview */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => setRoute('profile')}>
          <ArrowLeft className="w-4 h-4" /> Back to Profile &amp; Settings
        </Button>
        <StatusText status={statusBadgeKey} />
      </div>

      {/* Status Header Banner */}
      <Card className="p-5 sm:p-6 space-y-4 border border-light-outline-variant/80 dark:border-dark-outline-variant">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                kycStatus === 'verified'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : kycStatus === 'under_review'
                  ? 'mm-shield-pulse bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                  : kycStatus === 'pending'
                  ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400'
                  : kycStatus === 'rejected' || kycStatus === 'revoked'
                  ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                  : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {kycStatus === 'verified' ? (
                <ShieldCheck className="w-6 h-6" />
              ) : kycStatus === 'pending' || kycStatus === 'under_review' ? (
                <Clock className="w-6 h-6" />
              ) : kycStatus === 'rejected' || kycStatus === 'revoked' ? (
                <XCircle className="w-6 h-6" />
              ) : (
                <ShieldAlert className="w-6 h-6" />
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="font-headline text-headline-sm">
                Account Verification Center — {getKycStatusLabel(effectiveDisplayStatus)}
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Manual verification by an authorized administrator. Completing this form does not automatically verify your account.
              </p>
            </div>
          </div>

          {kycStatus === 'verified' && (
            <Button size="sm" variant="outline" onClick={() => setUpdateReqOpen(true)}>
              <Lock className="w-3.5 h-3.5" /> Request Identity Update
            </Button>
          )}
          {(kycStatus === 'rejected' || kycStatus === 'revoked') && !showResubmitForm && (
            <Button onClick={prefillFromLatest}>
              <RefreshCw className="w-4 h-4" /> Resubmit Verification
            </Button>
          )}
        </div>

        {/* Status-specific guidance */}
        {kycStatus === 'pending' && (
          <div className="rounded-xl border border-orange-300/70 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 p-4 text-sm text-orange-950 dark:text-orange-100 space-y-1">
            <p className="font-label">Verification Request Submitted — Pending Admin Review</p>
            <p className="text-xs opacity-90">
              Your documents are safely stored in our private review vault. Editing and duplicate submissions are locked while your request awaits review.
            </p>
          </div>
        )}
        {kycStatus === 'under_review' && (
          <div className="rounded-xl border border-blue-300/70 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-4 text-sm text-blue-950 dark:text-blue-100 space-y-1">
            <p className="font-label">Currently Under Review</p>
            <p className="text-xs opacity-90">
              An administrator is actively reviewing your CNIC details and documents. You will be notified as soon as a decision is recorded.
            </p>
          </div>
        )}
        {kycStatus === 'verified' && (
          <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-950 dark:text-emerald-100 space-y-1">
            <p className="font-label">Your account has been verified.</p>
            <p className="text-xs opacity-90">
              Approved on {formatKarachiDate(profile?.kycVerifiedAt || latestRequest?.reviewedAt)}. Earning plans are unlocked and your verified details are locked.
            </p>
          </div>
        )}
        {(kycStatus === 'rejected' || kycStatus === 'revoked') && (
          <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-950 dark:text-red-100 space-y-1.5">
            <p className="font-label">
              {isCorrectionRequested
                ? 'Corrections Requested by Administrator'
                : kycStatus === 'revoked'
                ? 'Account Verification Revoked'
                : 'Verification Request Rejected'}
            </p>
            <p className="text-xs">
              <strong>Reason:</strong> {reasonText || 'Please verify your information and resubmit clear CNIC images.'}
            </p>
            {kycStatus === 'revoked' && (
              <p className="text-xs opacity-85">
                Your existing account balance is preserved. You may submit updated verification documents below to restore verified status.
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Completion Progress Bar (shown when form is active) */}
      {canSubmit && showResubmitForm && (
        <Card className="p-5 space-y-3 border border-light-outline-variant/80 dark:border-dark-outline-variant">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-label text-sm">Verification Setup Progress</h3>
              <p className="text-[11px] text-light-on-surface-variant">
                Complete all 4 sections below to reach 100% and submit for review.
              </p>
            </div>
            <span
              className={`font-mono font-bold text-lg tabular-nums ${
                allReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-royal-blue dark:text-sky-blue'
              }`}
            >
              {completionPct}%
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${allReady ? 'bg-emerald-500' : 'bg-royal-blue'}`}
              initial={{ width: 0 }}
              animate={{ width: `${completionPct}%` }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
            {completionChecks.map((c) => (
              <span
                key={c.label}
                className={c.done ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-light-on-surface-variant'}
              >
                {c.done ? '✓' : '○'} {c.label}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Single-Page Full Verification Form */}
      {canSubmit && showResubmitForm && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Personal Information */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-headline-sm">1. Personal Information</h3>
              {latestRequest && (
                <button
                  type="button"
                  onClick={() => setShowResubmitForm(false)}
                  className="text-xs text-light-on-surface-variant hover:underline cursor-pointer"
                >
                  Hide Form
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="kyc-fullname">Full Legal Name (exact CNIC name) *</Label>
                <Input
                  id="kyc-fullname"
                  required
                  minLength={3}
                  maxLength={100}
                  value={fullLegalName}
                  onChange={(e) => setFullLegalName(e.target.value)}
                  placeholder="e.g. Muhammad Ahmed Khan"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kyc-father">Father or Husband Name *</Label>
                <Input
                  id="kyc-father"
                  required
                  minLength={3}
                  maxLength={100}
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  placeholder="As printed on CNIC"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kyc-mobile">Mobile Number *</Label>
                <Input
                  id="kyc-mobile"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="0300-1234567"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kyc-email">Registered Email Address</Label>
                <Input
                  id="kyc-email"
                  value={profile?.email || firebaseUser?.email || ''}
                  disabled
                  readOnly
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="kyc-cnic">CNIC Number (Pakistani 13 Digits) *</Label>
                  <span
                    className={`text-[11px] font-mono ${
                      cnicDigitsCount === 13 ? 'text-emerald-600 dark:text-emerald-400' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {cnicDigitsCount}/13 digits
                  </span>
                </div>
                <Input
                  id="kyc-cnic"
                  required
                  inputMode="numeric"
                  maxLength={15}
                  value={cnic}
                  onChange={(e) => setCnic(formatCnic(e.target.value))}
                  placeholder="35202-1234567-1"
                  className="font-mono"
                />
                <p className="text-[11px] text-light-on-surface-variant">
                  Format validation checks digits only. Authenticity is verified manually by an authorized administrator.
                </p>
              </div>
            </div>
          </Card>

          {/* Section 2: Identity Documents */}
          <Card className="p-5 sm:p-6 space-y-4">
            <h3 className="font-headline text-headline-sm">2. Identity Documents</h3>
            <p className="text-xs text-light-on-surface-variant">
              Upload clear, uncropped photos of both sides of your original CNIC, or capture them directly using the Live Camera Scan.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DocumentCard
                side="front"
                docState={frontDoc}
                progress={frontProgress}
                inputRef={frontInputRef}
                onFileSelected={(f) => void handleFilePick('front', f)}
                onOpenCamera={() => setScannerSide('front')}
                onPreview={() => frontDoc && setPreviewDoc({ title: 'CNIC Front Side', dataUrl: frontDoc.dataUrl })}
                onRemove={() => setFrontDoc(null)}
              />
              <DocumentCard
                side="back"
                docState={backDoc}
                progress={backProgress}
                inputRef={backInputRef}
                onFileSelected={(f) => void handleFilePick('back', f)}
                onOpenCamera={() => setScannerSide('back')}
                onPreview={() => backDoc && setPreviewDoc({ title: 'CNIC Back Side', dataUrl: backDoc.dataUrl })}
                onRemove={() => setBackDoc(null)}
              />
            </div>
          </Card>

          {/* Section 3: Address Information */}
          <Card className="p-5 sm:p-6 space-y-4">
            <h3 className="font-headline text-headline-sm">3. Address Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="kyc-country">Country</Label>
                <Input id="kyc-country" value="Pakistan" disabled readOnly />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kyc-province">Province *</Label>
                <Select id="kyc-province" value={province} onChange={(e) => setProvince(e.target.value)}>
                  {PAKISTAN_PROVINCES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kyc-district">District *</Label>
                <Input
                  id="kyc-district"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Lahore"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kyc-city">City *</Label>
                <Input
                  id="kyc-city"
                  required
                  list="kyc-city-options"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Lahore"
                />
                <datalist id="kyc-city-options">
                  {cityOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kyc-address">Complete Residential Address *</Label>
              <Textarea
                id="kyc-address"
                required
                minLength={8}
                maxLength={400}
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House/Flat #, Street #, Mohalla/Sector, Tehsil..."
              />
            </div>
          </Card>

          {/* Section 4: Review and Submission */}
          <Card className="p-5 sm:p-6 space-y-5">
            <h3 className="font-headline text-headline-sm">4. Review &amp; Submission</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-light-surface-container/70 dark:bg-dark-surface-container p-4 text-xs">
              <p><strong>Full Legal Name:</strong> {fullLegalName || '—'}</p>
              <p><strong>Father / Husband Name:</strong> {fatherName || '—'}</p>
              <p><strong>Mobile Number:</strong> {mobileNumber || '—'}</p>
              <p><strong>Registered Email:</strong> {profile?.email || firebaseUser?.email || '—'}</p>
              <p><strong>CNIC Number:</strong> <span className="font-mono">{cnic || '—'}</span></p>
              <p><strong>Location:</strong> {[district, city, province, 'Pakistan'].filter(Boolean).join(', ')}</p>
              <p className="sm:col-span-2"><strong>Residential Address:</strong> {address || '—'}</p>
            </div>

            {(frontDoc || backDoc) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {frontDoc && (
                  <div className="rounded-xl border border-light-outline-variant/60 p-2 bg-black/90 space-y-1">
                    <p className="text-[11px] text-white/80 px-1">CNIC Front Preview</p>
                    <img src={frontDoc.dataUrl} alt="CNIC Front Review" className="w-full h-36 object-contain" />
                  </div>
                )}
                {backDoc && (
                  <div className="rounded-xl border border-light-outline-variant/60 p-2 bg-black/90 space-y-1">
                    <p className="text-[11px] text-white/80 px-1">CNIC Back Preview</p>
                    <img src={backDoc.dataUrl} alt="CNIC Back Review" className="w-full h-36 object-contain" />
                  </div>
                )}
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs cursor-pointer rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant p-3.5">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 accent-royal-blue"
              />
              <span className="leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                I confirm that all submitted details and CNIC documents belong to me and are genuine. I understand that submitting this form does not automatically verify my account and I consent to Money Mizaaj securely processing and privately storing my documents for manual verification under the{' '}
                <button
                  type="button"
                  onClick={() => setRoute('privacy')}
                  className="text-royal-blue dark:text-sky-blue hover:underline font-label cursor-pointer"
                >
                  Privacy Policy
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setRoute('terms')}
                  className="text-royal-blue dark:text-sky-blue hover:underline font-label cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                .
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant">
              <span className="text-xs text-light-on-surface-variant">
                Completion: <strong className="font-mono">{completionPct}%</strong>
              </span>
              <Button type="submit" size="lg" disabled={submitting || !allReady}>
                {submitting ? 'Submitting Request...' : 'Submit Verification Request'}
              </Button>
            </div>
          </Card>
        </form>
      )}

      {/* Verification Status & Submitted Details View */}
      {latestRequest && (
        <Card className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-headline text-headline-sm">Latest Verification Request</h3>
              <p className="text-xs text-light-on-surface-variant">
                Request ID: <span className="font-mono">{latestRequest.id}</span>
              </p>
            </div>
            <StatusText status={statusBadgeKey} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs bg-light-surface-container/60 dark:bg-dark-surface-container rounded-xl p-4">
            <div>
              <span className="text-light-on-surface-variant block">Current Status</span>
              <strong className="font-label">{getKycStatusLabel(effectiveDisplayStatus)}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Submission Date &amp; Time</span>
              <strong>{formatKarachiDate(latestRequest.submittedAt || latestRequest.createdAt)}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Review Date &amp; Time</span>
              <strong>{latestRequest.reviewedAt ? formatKarachiDate(latestRequest.reviewedAt) : 'Pending review'}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Full Legal Name</span>
              <strong>{latestRequest.fullLegalName}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Father / Husband Name</span>
              <strong>{latestRequest.fatherOrHusbandName}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">CNIC Number (Masked)</span>
              <strong className="font-mono">{latestRequest.cnicMasked}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Mobile Number</span>
              <strong>{latestRequest.mobileNumber}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Registered Email</span>
              <strong className="break-all">{latestRequest.registeredEmail}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">City / District / Province</span>
              <strong>{latestRequest.city}, {latestRequest.district}, {latestRequest.province}</strong>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <span className="text-light-on-surface-variant block">Complete Residential Address</span>
              <strong>{latestRequest.address}</strong>
            </div>
          </div>

          {reasonText && (kycStatus === 'rejected' || kycStatus === 'revoked' || isCorrectionRequested) && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-3.5 text-xs text-red-900 dark:text-red-200">
              <strong>Reviewer Note / Reason:</strong> {reasonText}
            </div>
          )}

          {/* Secure Own-Document Preview */}
          <div className="space-y-3 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-label text-sm">Submitted Identity Documents</h4>
                <p className="text-[11px] text-light-on-surface-variant">
                  Only you and authorized administrators can preview your private CNIC documents.
                </p>
              </div>
              {ownDocRequestId !== latestRequest.id && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={ownDocLoading}
                  onClick={() => void handleLoadOwnDocs(latestRequest.id)}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {ownDocLoading ? 'Loading...' : 'Preview My Documents'}
                </Button>
              )}
            </div>

            {ownDocRequestId === latestRequest.id && ownDocRecord && (
              <KycDocumentViewer
                request={latestRequest}
                document={ownDocRecord}
                isAdminMode={false}
              />
            )}
          </div>
        </Card>
      )}

      {/* Full Verification History */}
      {(sortedRequests.length > 0 || userFacingEvents.length > 0) && (
        <Card className="p-5 sm:p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Verification History</h3>
          {userFacingEvents.length > 0 && (
            <div className="space-y-2">
              {userFacingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex flex-wrap items-start justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-label capitalize">{ev.action.replace(/_/g, ' ')}</p>
                    <p className="text-light-on-surface-variant">{ev.note}</p>
                    <p className="text-[11px] text-light-on-surface-variant font-mono">
                      Ref: {ev.requestId} · {formatKarachiDate(ev.createdAt)}
                    </p>
                  </div>
                  <StatusText status={ev.statusAfter === 'pending' ? 'pending_verification' : ev.statusAfter === 'approved' ? 'verified' : ev.statusAfter} />
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2 pt-2 border-t border-light-outline-variant/40">
            <h4 className="font-label text-xs uppercase tracking-wider text-light-on-surface-variant">
              Submission Records ({sortedRequests.length})
            </h4>
            {sortedRequests.map((req) => (
              <div
                key={req.id}
                className="p-3 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-mono font-semibold">{req.id}</p>
                  <p className="text-light-on-surface-variant">
                    CNIC: {req.cnicMasked} · Submitted {formatKarachiDate(req.submittedAt || req.createdAt)}
                    {req.reviewedAt ? ` · Reviewed ${formatKarachiDate(req.reviewedAt)}` : ''}
                  </p>
                </div>
                <StatusText
                  status={
                    req.status === 'pending'
                      ? 'pending_verification'
                      : req.status === 'rejected'
                      ? 'verification_rejected'
                      : req.status === 'approved'
                      ? 'verified'
                      : req.status
                  }
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Camera Scanner Modal */}
      <KycCameraScanner
        open={scannerSide !== null}
        side={scannerSide || 'front'}
        onClose={() => setScannerSide(null)}
        onConfirm={(res) => {
          if (scannerSide) handleCameraConfirm(scannerSide, res);
        }}
        onFallbackUpload={() => {
          if (scannerSide === 'front') frontInputRef.current?.click();
          if (scannerSide === 'back') backInputRef.current?.click();
        }}
      />

      {/* Local Image Preview Modal */}
      <Dialog
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Document Preview'}
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden bg-black flex items-center justify-center p-2">
              <img src={previewDoc.dataUrl} alt={previewDoc.title} className="max-h-[62vh] w-auto object-contain" />
            </div>
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={() => setPreviewDoc(null)}>Close</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Verified Identity Update Request Dialog */}
      <Dialog
        open={updateReqOpen}
        onClose={() => setUpdateReqOpen(false)}
        title="Request Verified Identity Update"
        description="Verified legal details are locked. Submit a secure support request for an administrator to review any required change."
      >
        <div className="space-y-4">
          <Textarea
            rows={4}
            value={updateReqMsg}
            onChange={(e) => setUpdateReqMsg(e.target.value)}
            placeholder="Explain which verified detail needs updating and why..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setUpdateReqOpen(false)}>Cancel</Button>
            <Button
              disabled={updateReqBusy}
              onClick={async () => {
                setUpdateReqBusy(true);
                try {
                  const ok = await requestVerifiedIdentityUpdate(updateReqMsg);
                  if (ok) {
                    setUpdateReqMsg('');
                    setUpdateReqOpen(false);
                  }
                } finally {
                  setUpdateReqBusy(false);
                }
              }}
            >
              {updateReqBusy ? 'Sending...' : 'Submit Update Request'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

// Backwards-compatible alias
export const KycVerificationSection = KycVerificationSummaryCard;
