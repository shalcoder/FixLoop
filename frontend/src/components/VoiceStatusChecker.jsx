import { useEffect, useRef, useState } from "react";
import { ArrowRight, AudioLines, Mic, Search, Volume2 } from "lucide-react";

export function VoiceStatusChecker({
  api,
  language,
  toSpeechLocale,
  onOpenComplaint,
  StatusPill,
}) {
  const [queryText, setQueryText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const speakReply = async (text, ttsLang) => {
    if (!text) return;
    const locale = toSpeechLocale(ttsLang || language);
    try {
      const res = await api("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language: locale }),
      });
      if (res?.available && res.audio_base64) {
        const audio = new Audio(`data:${res.mime_type || "audio/wav"};base64,${res.audio_base64}`);
        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser speechSynthesis
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      window.speechSynthesis.speak(utterance);
    }
  };

  const runStatusQuery = async (text, shouldSpeak = false) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Speak or type a complaint ID or location (e.g., FL-2026-0410).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api("/api/voice/status-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: trimmed, language }),
      });
      setResult(res);
      if (shouldSpeak && (res.tts_speak_text || res.tts_reply)) {
        speakReply(res.tts_speak_text || res.tts_reply, res.tts_lang || res.language);
      }
    } catch (err) {
      setError(err.message || "Could not check complaint status.");
    } finally {
      setBusy(false);
    }
  };

  const stopVoiceCapture = () => {
    recognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setListening(false);
  };

  const startVoiceCapture = async () => {
    setError("");
    let webSpeechText = "";
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = toSpeechLocale(language);
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          let built = "";
          for (let i = 0; i < event.results.length; i += 1) {
            built += event.results[i][0].transcript;
          }
          webSpeechText = built.trim();
          if (webSpeechText) setQueryText(webSpeechText);
        };
        recognition.onend = () => {
          setListening(false);
          if (webSpeechText && (!mediaRecorderRef.current || mediaRecorderRef.current.state === "inactive")) {
            runStatusQuery(webSpeechText, true);
          }
        };
        recognitionRef.current = recognition;
        recognition.start();
        setListening(true);
      } catch {
        // Continue to MediaRecorder / manual fallback
      }
    }

    if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          if (blob.size > 0) {
            try {
              const form = new FormData();
              form.append("audio", blob, "status-query.webm");
              form.append("language", language || "auto");
              const stt = await api("/api/voice/transcribe", { method: "POST", body: form });
              if (stt?.available && stt.transcript) {
                setQueryText(stt.transcript);
                await runStatusQuery(stt.transcript, true);
                return;
              }
            } catch {
              // Fall back to Web Speech transcript if available
            }
          }
          if (webSpeechText) {
            await runStatusQuery(webSpeechText, true);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setListening(true);
        return;
      } catch {
        if (!SpeechRecognition) {
          setError("Microphone access unavailable. Type your complaint ID or question instead.");
        }
      }
    } else if (!SpeechRecognition) {
      setError("Voice capture isn’t supported in this browser. Type your complaint ID or question below.");
    }
  };

  const matched = result?.matched_complaint;

  return (
    <section className="voice-status-card" aria-label="Voice complaint status checker">
      <div className="voice-status-head">
        <div>
          <span className="eyebrow-inline">ASK BY VOICE OR TEXT</span>
          <h3>Check your complaint status</h3>
          <p>Ask “What happened to my complaint FL-2026-0410?” in any supported language.</p>
        </div>
        <button
          type="button"
          className={`voice-status-mic ${listening ? "is-listening" : ""}`}
          onClick={listening ? stopVoiceCapture : startVoiceCapture}
          aria-label={listening ? "Stop voice status query" : "Ask complaint status by voice"}
        >
          {listening ? <AudioLines size={18} /> : <Mic size={18} />}
          <span>{listening ? "Listening…" : "Ask by voice"}</span>
        </button>
      </div>

      <form
        className="voice-status-form"
        onSubmit={(e) => {
          e.preventDefault();
          runStatusQuery(queryText, true);
        }}
      >
        <label className="search-field">
          <Search size={18} />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="e.g., What happened to my complaint FL-2026-0410?"
            aria-label="Ask about a complaint status"
          />
        </label>
        <button type="submit" className="primary-button" disabled={busy}>
          {busy ? "Checking…" : "Check status"}
          <ArrowRight size={16} />
        </button>
      </form>

      {error && <div className="ops-action-error" role="alert">{error}</div>}

      {result && (
        <div className="voice-status-result" aria-live="polite">
          <div className="voice-status-reply-row">
            <p>{result.tts_reply}</p>
            <button
              type="button"
              className="readback-play"
              aria-label="Read status response aloud"
              onClick={() => speakReply(result.tts_speak_text || result.tts_reply, result.tts_lang || result.language)}
            >
              <Volume2 size={17} />
            </button>
          </div>
          {matched && (
            <div className="voice-status-grid">
              <div>
                <span>COMPLAINT ID</span>
                <button type="button" className="text-link-button" onClick={() => onOpenComplaint(matched)}>
                  {matched.complaint_id} <ArrowRight size={13} />
                </button>
              </div>
              <div>
                <span>CURRENT STATUS</span>
                <StatusPill status={matched.status} />
              </div>
              <div>
                <span>REPORTED LOCATION</span>
                <strong>{matched.landmark}</strong>
              </div>
              <div>
                <span>ASSIGNED DEPARTMENT</span>
                <strong>{result.assigned_department || matched.assigned_department || "Pending assignment"}</strong>
              </div>
              <div>
                <span>LATEST UPDATE</span>
                <strong>{result.latest_update || matched.updated_at}</strong>
              </div>
              <div>
                <span>EXPECTED NEXT ACTION</span>
                <strong>{result.expected_next_action || "In municipal review"}</strong>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
