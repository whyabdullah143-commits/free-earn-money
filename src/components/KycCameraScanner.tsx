import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RotateCw, RefreshCw, Upload, AlertTriangle, X } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  analyzeImageQuality,
  compressCanvasToSafeJpeg,
  rotateCanvas90,
  type ImageQualityReport,
} from '@/src/lib/kyc';
import { Button } from '@/src/components/ui/primitives';

export interface ScannedDocumentResult {
  dataUrl: string;
  contentType: 'image/jpeg';
  fileName: string;
  quality: ImageQualityReport;
}

export const KycCameraScanner: React.FC<{
  open: boolean;
  side: 'front' | 'back';
  onClose: () => void;
  onConfirm: (result: ScannedDocumentResult) => void;
  onFallbackUpload: () => void;
}> = ({ open, side, onClose, onConfirm, onFallbackUpload }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameBoxRef = useRef<HTMLDivElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [captured, setCaptured] = useState<{ dataUrl: string; quality: ImageQualityReport } | null>(null);
  const [liveHint, setLiveHint] = useState<string>('Align the CNIC edges inside the rectangular frame');
  const [busy, setBusy] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setCaptured(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCameraError('Camera access is not supported in this browser. Please upload an image from your gallery or computer.');
      return;
    }
    setStarting(true);
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Enable camera access in your browser settings or upload an image file instead.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera device was detected. Please upload a clear CNIC photo instead.');
      } else {
        setCameraError('Unable to open the camera on this device. Please use the manual image upload option.');
      }
    } finally {
      setStarting(false);
    }
  }, [stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCaptured(null);
      setCameraError(null);
      return;
    }
    void startCamera();
    return () => stopCamera();
  }, [open, startCamera, stopCamera]);

  // Lightweight live lighting & sharpness guidance every 1.2s while camera preview is active
  useEffect(() => {
    if (!open || captured || cameraError || starting) return;
    const probeCanvas = document.createElement('canvas');
    const id = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) return;
      probeCanvas.width = 240;
      probeCanvas.height = Math.max(80, Math.round((video.videoHeight / video.videoWidth) * 240));
      const ctx = probeCanvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, probeCanvas.width, probeCanvas.height);
      const q = analyzeImageQuality(probeCanvas);
      if (q.brightness < 55) {
        setLiveHint('Lighting is low — move to a brighter area');
      } else if (q.brightness > 235) {
        setLiveHint('Too much glare — tilt card slightly away from light');
      } else if (q.sharpness < 45) {
        setLiveHint('Hold steady so all CNIC text stays sharp');
      } else {
        setLiveHint('Lighting and focus look good — ready to capture');
      }
    }, 1200);
    return () => window.clearInterval(id);
  }, [open, captured, cameraError, starting]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    setBusy(true);
    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      // Crop proportionally to CNIC aspect ratio (1.586:1) centered inside the guide box
      const cardRatio = 1.586;
      let cropW = vw * 0.88;
      let cropH = cropW / cardRatio;
      if (cropH > vh * 0.82) {
        cropH = vh * 0.82;
        cropW = cropH * cardRatio;
      }
      const sx = Math.max(0, Math.round((vw - cropW) / 2));
      const sy = Math.max(0, Math.round((vh - cropH) / 2));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(cropW);
      canvas.height = Math.round(cropH);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);

      const quality = analyzeImageQuality(canvas);
      const dataUrl = compressCanvasToSafeJpeg(canvas);
      stopCamera();
      setCaptured({ dataUrl, quality });
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Failed to capture document image.');
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async () => {
    if (!captured) return;
    setBusy(true);
    try {
      const rotated = await rotateCanvas90(captured.dataUrl);
      setCaptured(rotated);
    } catch {
      // keep existing capture
    } finally {
      setBusy(false);
    }
  };

  const handleRetake = () => {
    setCaptured(null);
    void startCamera();
  };

  const handleUsePhoto = () => {
    if (!captured) return;
    onConfirm({
      dataUrl: captured.dataUrl,
      contentType: 'image/jpeg',
      fileName: `cnic-${side}-scan-${Date.now()}.jpg`,
      quality: captured.quality,
    });
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-admin-navy/85 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Scan CNIC ${side === 'front' ? 'Front' : 'Back'} Side`}
    >
      <div className="w-full max-w-xl rounded-2xl bg-slate-950 border border-slate-700 text-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-base sm:text-lg">
              Scan CNIC {side === 'front' ? 'Front' : 'Back'} Side
            </h3>
            <p className="text-[11px] text-slate-300">
              Document capture only — reviewed manually by an administrator.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close scanner"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          {cameraError ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-5 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-sm text-amber-100">{cameraError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button size="sm" variant="secondary" onClick={() => void startCamera()}>
                  <RefreshCw className="w-4 h-4" /> Try Again
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    stopCamera();
                    onClose();
                    onFallbackUpload();
                  }}
                >
                  <Upload className="w-4 h-4" /> Upload Image Instead
                </Button>
              </div>
            </div>
          ) : captured ? (
            <div className="space-y-3">
              <div className="rounded-xl overflow-hidden border border-slate-700 bg-black flex items-center justify-center">
                <img
                  src={captured.dataUrl}
                  alt={`Captured CNIC ${side} preview`}
                  className="max-h-[52vh] w-auto object-contain"
                />
              </div>
              <div
                className={`rounded-lg px-3 py-2 text-xs flex items-center gap-2 ${
                  captured.quality.readable
                    ? 'bg-emerald-950/60 border border-emerald-700/60 text-emerald-200'
                    : 'bg-amber-950/60 border border-amber-700/60 text-amber-200'
                }`}
              >
                {captured.quality.readable ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {captured.quality.note} ({captured.quality.width}×{captured.quality.height})
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={handleRotate}>
                    <RotateCw className="w-4 h-4" /> Rotate 90°
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={handleRetake}>
                    <RefreshCw className="w-4 h-4" /> Retake
                  </Button>
                </div>
                <Button size="sm" disabled={busy} onClick={handleUsePhoto}>
                  <CheckCircle2 className="w-4 h-4" /> Confirm Photo
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] sm:aspect-[16/10] flex items-center justify-center border border-slate-700">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {starting && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 text-sm text-slate-300">
                    Requesting camera permission...
                  </div>
                )}
                {/* Rectangular CNIC alignment guide */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5">
                  <div
                    ref={frameBoxRef}
                    className="relative w-full max-w-[92%] aspect-[1.586/1] rounded-xl border-2 border-sky-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] overflow-hidden"
                  >
                    <motion.div
                      initial={{ y: '0%' }}
                      animate={{ y: '100%' }}
                      transition={{ duration: 2.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
                      className="h-0.5 w-full bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.9)]"
                    />
                    <span className="absolute bottom-2 inset-x-0 text-center text-[11px] font-label text-white drop-shadow">
                      CNIC {side === 'front' ? 'FRONT' : 'BACK'} FRAME
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-xs text-center text-sky-200">{liveHint}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    stopCamera();
                    onClose();
                    onFallbackUpload();
                  }}
                >
                  <Upload className="w-4 h-4" /> Upload File
                </Button>
                <Button size="md" disabled={starting || busy} onClick={handleCapture}>
                  <Camera className="w-4 h-4" /> Capture {side === 'front' ? 'Front' : 'Back'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
