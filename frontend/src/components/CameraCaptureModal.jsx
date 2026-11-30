import { useEffect, useRef, useState } from "react";
import { Camera, Check, RotateCcw, Upload, X } from "lucide-react";

export function CameraCaptureModal({ onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fallbackInputRef = useRef(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [capturedFile, setCapturedFile] = useState(null);

  useEffect(() => {
    let active = true;
    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Live camera preview isn’t supported in this browser. Use device camera capture below.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch {
        setError("Camera access was denied or unavailable. Use device camera capture or attach a photo instead.");
      }
    }
    startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const snapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setCapturedFile(file);
      },
      "image/jpeg",
      0.9,
    );
  };

  const retake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setCapturedFile(null);
  };

  const confirmPhoto = () => {
    if (!capturedFile) return;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onCapture(capturedFile);
  };

  const handleFallbackCapture = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      onCapture(file);
    }
  };

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="camera-dialog" role="dialog" aria-modal="true" aria-labelledby="camera-modal-title">
        <header className="dialog-header">
          <div className="dialog-brand"><Camera size={16} /><span>FIXLOOP · CAMERA CAPTURE</span></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close camera"><X size={18} /></button>
        </header>
        <div className="dialog-body">
          <h2 id="camera-modal-title">Take a photo</h2>
          <div className="camera-stage">
            {previewUrl ? (
              <img src={previewUrl} alt="Captured preview" className="camera-preview-media" />
            ) : (
              <video ref={videoRef} playsInline muted className="camera-preview-media" />
            )}
          </div>
          {error && <div className="dialog-error" role="alert">{error}</div>}
          <input
            ref={fallbackInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            capture="environment"
            hidden
            onChange={handleFallbackCapture}
          />
          <div className="dialog-actions">
            {previewUrl ? (
              <>
                <button type="button" className="outline-button" onClick={retake}><RotateCcw size={15} /> Retake</button>
                <button type="button" className="primary-button" onClick={confirmPhoto}><Check size={16} /> Use photo</button>
              </>
            ) : (
              <>
                <button type="button" className="outline-button" onClick={() => fallbackInputRef.current?.click()}><Upload size={15} /> Device camera</button>
                <button type="button" className="primary-button" onClick={snapPhoto} disabled={!ready}><Camera size={16} /> Capture photo</button>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
