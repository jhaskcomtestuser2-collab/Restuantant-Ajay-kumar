"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";

type TableQRScannerModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

export default function TableQRScannerModal({ isOpen, onClose }: TableQRScannerModalProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState("");

  // Start camera when modal opens
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScannedResult(null);
      setCameraError(null);
      return;
    }

    let animationFrameId: number;
    let isActive = true;

    async function startCamera() {
      setCameraError(null);
      setScannedResult(null);
      setIsScanning(true);

      try {
        if (!navigator?.mediaDevices?.getUserMedia) {
          throw new Error("Camera access is not supported by your browser. Please enter the table code manually.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (!isActive) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute("playsinline", "true");
          await videoRef.current.play();
        }

        // Scan frames
        function scanFrame() {
          if (!isActive || !videoRef.current || !canvasRef.current) return;

          const video = videoRef.current;
          const canvas = canvasRef.current;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });

          if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: "dontInvert",
            });

            if (code && code.data) {
              const scannedText = code.data.trim();
              handleScannedUrl(scannedText);
              return;
            }
          }

          animationFrameId = requestAnimationFrame(scanFrame);
        }

        animationFrameId = requestAnimationFrame(scanFrame);
      } catch (err: unknown) {
        if (!isActive) return;
        const msg = err instanceof Error ? err.message : "Unable to access camera.";
        if (msg.includes("Permission") || msg.includes("denied")) {
          setCameraError("Camera permission was denied. Please allow camera access in your browser settings or enter table code below.");
        } else {
          setCameraError("Camera could not be started. You can enter your table code manually below.");
        }
        setIsScanning(false);
      }
    }

    void startCamera();

    return () => {
      isActive = false;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      stopCamera();
    };
  }, [isOpen]);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
  }

  function handleScannedUrl(url: string) {
    stopCamera();
    setScannedResult(url);

    // Extract table token from URL or raw string
    // formats supported:
    // https://domain.com/t/abc123token
    // /t/abc123token
    // abc123token
    let token = url;
    if (url.includes("/t/")) {
      const parts = url.split("/t/");
      token = parts[1]?.split("?")[0]?.split("#")[0] || "";
    } else if (url.includes("?token=")) {
      const match = url.match(/[?&]token=([^&#]+)/);
      if (match) token = match[1];
    }

    if (token) {
      setTimeout(() => {
        router.push(`/t/${encodeURIComponent(token)}`);
      }, 700);
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualToken.trim()) return;
    handleScannedUrl(manualToken.trim());
  }

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    >
      <div className="relative flex w-full max-w-md flex-col overflow-hidden rounded-[32px] border border-white/15 bg-[#181614] text-white shadow-2xl">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-2.5 w-2.5 rounded-full bg-[#ff7a00] animate-ping" />
            <h2 id="scanner-modal-title" className="text-sm font-black tracking-wider uppercase text-white">
              Scan Table Standee QR
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera scanner"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Camera Viewport Area */}
        <div className="relative aspect-square w-full overflow-hidden bg-black flex items-center justify-center">
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            playsInline
            muted
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Viewfinder Overlay Frame */}
          {isScanning && !scannedResult && !cameraError && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-8">
              {/* Target Scan Box */}
              <div className="relative h-64 w-64 rounded-3xl border-2 border-[#ff7a00]/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]">
                {/* Corner markers */}
                <span className="absolute -top-1 -left-1 h-6 w-6 border-t-4 border-l-4 border-[#ff7a00] rounded-tl-lg" />
                <span className="absolute -top-1 -right-1 h-6 w-6 border-t-4 border-r-4 border-[#ff7a00] rounded-tr-lg" />
                <span className="absolute -bottom-1 -left-1 h-6 w-6 border-b-4 border-l-4 border-[#ff7a00] rounded-bl-lg" />
                <span className="absolute -bottom-1 -right-1 h-6 w-6 border-b-4 border-r-4 border-[#ff7a00] rounded-br-lg" />

                {/* Animated Laser Scanning Line */}
                <div className="absolute inset-x-2 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#ff7a00] to-transparent shadow-[0_0_12px_#ff7a00] animate-bounce" />
              </div>

              <p className="mt-4 text-center text-xs font-bold text-white/90 drop-shadow">
                Point your camera at the QR code on your table
              </p>
            </div>
          )}

          {/* Success State */}
          {scannedResult && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/90 p-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-black text-white">Table QR Verified</h3>
              <p className="mt-1 text-xs text-white/70">Connecting to your table menu...</p>
            </div>
          )}

          {/* Error State */}
          {cameraError && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#181614] p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-white/80">{cameraError}</p>
            </div>
          )}
        </div>

        {/* Manual Fallback & Instructions */}
        <div className="p-5 border-t border-white/10 bg-[#1f1d1b]">
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              placeholder="Or enter Table Token (e.g. t-101)"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              className="flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-white placeholder-white/40 focus:border-[#ff7a00] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-[#ff7a00] px-5 py-2.5 text-xs font-black text-white hover:bg-[#e66e00] transition-colors"
            >
              Open
            </button>
          </form>

          <p className="mt-3 text-center text-[10px] text-white/50">
            Z Cafe & Restro · Contactless Table Dining
          </p>
        </div>
      </div>
    </div>
  );
}
