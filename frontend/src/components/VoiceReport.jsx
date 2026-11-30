import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  GitMerge,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  fetchNearbyComplaints,
  parseVoiceTranscript,
  submitComplaint,
  synthesizeSpeechWithSarvam,
  transcribeAudioWithSarvam,
} from '../utils/api.js';
import {
  PRESET_VOICE_SAMPLES,
  createAudioRecorderSession,
  createSpeechSession,
  isAudioRecordingSupported,
  isConfirmationUtterance,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeechSynthesis,
} from '../utils/speech.js';
import { regionCenter } from '../data/regions.js';
import { CATEGORIES, LANGUAGE_LABELS, SEVERITIES, SEVERITY_STYLES } from '../utils/uiConstants.js';

const DEFAULT_CHENNAI_CENTER = [13.0418, 80.2341];

const EMPTY_SLOTS = {
  raw_transcript: '',
  language: 'auto',
  category: '',
  severity: 'Medium',
  landmark: '',
  latitude: null,
  longitude: null,
};

export default function VoiceReport({
  language,
  ttsEnabled,
  sarvamConfigured = false,
  preselectedCategory = '',
  selectedRegion = null,
  onComplaintSubmitted,
  onNavigate,
}) {
  const speechAvailable = isSpeechRecognitionSupported();
  const [isListening, setIsListening] = useState(false);
  const [confirmListening, setConfirmListening] = useState(false);
  const [showTextFallback, setShowTextFallback] = useState(!speechAvailable);
  const [showMapPicker, setShowMapPicker] = useState(false);

  const [manualText, setManualText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [lastConfidence, setLastConfidence] = useState(null);
  const [langConfidence, setLangConfidence] = useState(null);
  const [unclearPart, setUnclearPart] = useState(null);
  const [assistantMessage, setAssistantMessage] = useState('');
  const [assistantSpeakText, setAssistantSpeakText] = useState('');
  const [assistantTtsLang, setAssistantTtsLang] = useState('en-IN');
  const [readBackSummary, setReadBackSummary] = useState('');

  const [slots, setSlots] = useState(EMPTY_SLOTS);
  const slotsRef = useRef(EMPTY_SLOTS);

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');

  const [nearbyMatches, setNearbyMatches] = useState([]);
  const [selectedMergeId, setSelectedMergeId] = useState('');
  const [nearbyPrompt, setNearbyPrompt] = useState('');
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateDecisionCoords, setDuplicateDecisionCoords] = useState(null);

  const [gpsStatus, setGpsStatus] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);

  const recognitionRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const updateSlots = (updater) => {
    setSlots((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      slotsRef.current = next;
      return next;
    });
  };

  // Sync quick-category selection from Community/Header
  useEffect(() => {
    if (preselectedCategory) {
      updateSlots((prev) => ({ ...prev, category: preselectedCategory }));
    }
  }, [preselectedCategory]);

  // Unmount-only mic & speech cleanup
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      stopSpeechSynthesis();
    };
  }, []);

  // Separate object-URL cleanup so attaching/removing a photo never aborts the mic
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  // Escape handler for Duplicate Alert Modal
  useEffect(() => {
    if (!showDuplicateModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowDuplicateModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDuplicateModal]);

  // Properly initialize & tear down manual Leaflet pin-drop map on toggle
  useEffect(() => {
    if (!showMapPicker || !mapContainerRef.current) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return undefined;
    }

    const fallbackCenter = selectedRegion ? regionCenter(selectedRegion) : DEFAULT_CHENNAI_CENTER;
    const initialLat = slotsRef.current.latitude ?? fallbackCenter[0];
    const initialLng = slotsRef.current.longitude ?? fallbackCenter[1];

    const map = L.map(mapContainerRef.current).setView([initialLat, initialLng], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const pin = L.circleMarker([initialLat, initialLng], {
      radius: 10,
      color: '#0B1D33',
      weight: 3,
      fillColor: '#C2410C',
      fillOpacity: 0.9,
    }).addTo(map);

    map.on('click', async (event) => {
      const roundedLat = Number(event.latlng.lat.toFixed(6));
      const roundedLng = Number(event.latlng.lng.toFixed(6));
      pin.setLatLng([roundedLat, roundedLng]);
      await applyCoordinates(roundedLat, roundedLng, 'Manual map pin set');
    });

    mapInstanceRef.current = map;
    markerRef.current = pin;
    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, [showMapPicker]); // eslint-disable-line react-hooks/exhaustive-deps

  const speakAssistant = async (displayMsg, ttsLang, speakOverride = null) => {
    const speakString = speakOverride || displayMsg;
    setAssistantMessage(displayMsg);
    setAssistantSpeakText(speakString);
    setAssistantTtsLang(ttsLang || 'en-IN');

    if (!ttsEnabled || !speakString) return;

    if (sarvamConfigured) {
      try {
        const res = await synthesizeSpeechWithSarvam({
          text: speakString,
          language: ttsLang || 'en-IN',
        });
        if (res?.available && res.audio_base64) {
          const audio = new Audio(`data:${res.mime_type || 'audio/wav'};base64,${res.audio_base64}`);
          audio.play().catch(() => speakText(speakString, ttsLang || 'en-IN', { enabled: true }));
          return;
        }
      } catch {
        // Fallback to browser speechSynthesis cleanly
      }
    }
    speakText(speakString, ttsLang || 'en-IN', { enabled: ttsEnabled });
  };

  const checkNearbyDuplicates = async (lat, lng, langHint, ttsLangOverride = null) => {
    try {
      const effectiveLang = langHint && langHint !== 'auto' ? langHint : language;
      const res = await fetchNearbyComplaints({
        lat,
        lng,
        radiusM: 50,
        language: effectiveLang,
      });
      if (res.duplicate_detected && res.matches.length > 0) {
        setNearbyMatches(res.matches);
        setSelectedMergeId(res.matches[0].complaint_id);
        setNearbyPrompt(res.prompt || '');

        const movedFarFromDismissed =
          !duplicateDecisionCoords ||
          Math.abs(duplicateDecisionCoords.lat - lat) > 0.0005 ||
          Math.abs(duplicateDecisionCoords.lng - lng) > 0.0005;

        if (movedFarFromDismissed) {
          setShowDuplicateModal(true);
          if (res.prompt) {
            await speakAssistant(
              res.prompt,
              res.tts_lang || ttsLangOverride || assistantTtsLang,
              res.tts_speak_text || res.prompt
            );
          }
          return true;
        }
      } else {
        setNearbyMatches([]);
        setSelectedMergeId('');
        setNearbyPrompt('');
      }
    } catch {
      // Non-blocking
    }
    return false;
  };

  const applyCoordinates = async (lat, lng, statusText) => {
    setGpsStatus(`${statusText}: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    const latestSlots = { ...slotsRef.current, latitude: lat, longitude: lng };
    updateSlots(latestSlots);

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], 16);
    }

    const modalOpened = await checkNearbyDuplicates(lat, lng, latestSlots.language);

    if (latestSlots.raw_transcript) {
      try {
        const reparsed = await parseVoiceTranscript({
          transcript: latestSlots.raw_transcript,
          language,
          confidence: lastConfidence ?? 0.95,
          currentSlots: latestSlots,
        });
        setReadBackSummary(reparsed.read_back_summary || '');
        if (reparsed.is_complete && !modalOpened) {
          await speakAssistant(
            reparsed.read_back_summary,
            reparsed.tts_lang,
            reparsed.tts_speak_text
          );
        }
      } catch {
        // Ignore silent re-summary error
      }
    }
  };

  const processTranscript = async (
    transcriptText,
    confidenceScore = 0.92,
    presetCoords = null,
    { resetSlots = false } = {}
  ) => {
    const clean = transcriptText.trim();
    if (!clean) return;

    setIsProcessing(true);
    setErrorMessage('');
    setSubmittedResult(null);

    try {
      const startingSlots = resetSlots ? { ...EMPTY_SLOTS } : { ...slotsRef.current };
      const baseSlots = {
        ...startingSlots,
        ...(presetCoords ? { latitude: presetCoords.lat, longitude: presetCoords.lng } : {}),
      };

      if (resetSlots) {
        setDuplicateDecisionCoords(null);
      }

      const parsed = await parseVoiceTranscript({
        transcript: clean,
        language,
        confidence: confidenceScore,
        currentSlots: baseSlots,
      });

      const mergedSlots = {
        raw_transcript: parsed.raw_transcript,
        language: parsed.language,
        category: parsed.extracted.category || '',
        severity: parsed.extracted.severity || 'Medium',
        landmark: parsed.extracted.landmark || '',
        latitude: parsed.extracted.latitude ?? baseSlots.latitude,
        longitude: parsed.extracted.longitude ?? baseSlots.longitude,
      };

      updateSlots(mergedSlots);
      setLastConfidence(parsed.confidence);
      setLangConfidence(parsed.language_confidence ?? null);
      setUnclearPart(parsed.unclear_part || null);
      setReadBackSummary(parsed.read_back_summary || '');

      if (presetCoords) {
        setGpsStatus(`Location locked: ${presetCoords.lat.toFixed(5)}, ${presetCoords.lng.toFixed(5)}`);
      }

      let modalOpened = false;
      if (mergedSlots.latitude != null && mergedSlots.longitude != null) {
        modalOpened = await checkNearbyDuplicates(
          mergedSlots.latitude,
          mergedSlots.longitude,
          mergedSlots.language,
          parsed.tts_lang
        );
      }

      if (!modalOpened) {
        await speakAssistant(parsed.tts_reply, parsed.tts_lang, parsed.tts_speak_text);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not parse voice input.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePushToTalk = async () => {
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    // Prefer Sarvam Saaras audio capture when SARVAM_API_KEY is active
    if (sarvamConfigured && isAudioRecordingSupported()) {
      setErrorMessage('');
      setInterimText('Recording audio for Sarvam Saaras AI…');
      setIsListening(true);
      const recorderSession = await createAudioRecorderSession({
        onBlobReady: async (audioBlob) => {
          setInterimText('');
          setIsProcessing(true);
          try {
            const stt = await transcribeAudioWithSarvam({ audioBlob, language });
            if (stt?.available && stt.transcript) {
              await processTranscript(stt.transcript, stt.confidence ?? 0.94);
            } else {
              setIsProcessing(false);
              setShowTextFallback(true);
              setErrorMessage('Could not transcribe audio — type below or choose a sample.');
            }
          } catch (err) {
            setIsProcessing(false);
            setShowTextFallback(true);
            setErrorMessage(err.message || 'Sarvam audio transcription failed.');
          }
        },
        onError: (msg) => {
          setInterimText('');
          setIsListening(false);
          setShowTextFallback(true);
          setErrorMessage(msg);
        },
      });
      if (recorderSession) {
        recognitionRef.current = recorderSession;
      } else {
        setIsListening(false);
        setInterimText('');
      }
      return;
    }

    if (!speechAvailable) {
      setShowTextFallback(true);
      setErrorMessage('Web Speech API is unavailable in this browser. Type below or choose a sample.');
      return;
    }

    setErrorMessage('');
    setInterimText('');
    setIsListening(true);

    recognitionRef.current = createSpeechSession({
      lang: language,
      onInterim: (text) => setInterimText(text),
      onResult: async ({ transcript, confidence }) => {
        setInterimText('');
        setIsListening(false);
        await processTranscript(transcript, confidence);
      },
      onError: (_code, msg) => {
        setInterimText('');
        setIsListening(false);
        setShowTextFallback(true);
        setErrorMessage(msg);
      },
      onEnd: () => {
        setInterimText('');
        setIsListening(false);
      },
    });
  };

  const handleLockGps = () => {
    setErrorMessage('');
    if (!navigator.geolocation) {
      setShowMapPicker(true);
      setGpsStatus('Geolocation unavailable — tap the map to drop a pin.');
      return;
    }
    setGpsStatus('Acquiring GPS fix...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await applyCoordinates(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
          'GPS locked'
        );
      },
      () => {
        setShowMapPicker(true);
        setGpsStatus('GPS blocked or unavailable — tap the map below to set the pin.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (mergeIntoId = null) => {
    setErrorMessage('');
    const current = slotsRef.current;

    if (!current.raw_transcript) {
      setErrorMessage('Speak or enter a hazard description first.');
      return;
    }
    if (!mergeIntoId) {
      if (!current.category) {
        setErrorMessage('Select or speak the hazard category before submitting.');
        return;
      }
      if (!current.landmark) {
        setErrorMessage('Provide a nearby landmark before submitting.');
        return;
      }
      if (current.latitude == null || current.longitude == null) {
        setErrorMessage('Lock GPS or drop a map pin so maintenance crews know the exact spot.');
        return;
      }
    }

    setIsProcessing(true);
    try {
      const result = await submitComplaint({
        rawTranscript: current.raw_transcript,
        language: current.language || language,
        category: current.category || 'Pothole',
        severity: current.severity || 'Medium',
        latitude: current.latitude ?? DEFAULT_CHENNAI_CENTER[0],
        longitude: current.longitude ?? DEFAULT_CHENNAI_CENTER[1],
        landmark: current.landmark || 'Reported Location',
        mergeIntoId,
        photoFile,
      });

      setShowDuplicateModal(false);
      setSubmittedResult(result);
      const successMsg = result.merged
        ? `Merged your evidence into ticket ${result.complaint_id}. Total citizen reports: ${result.support_count}.`
        : `Complaint submitted! Your acknowledgement ID is ${result.complaint_id}.`;
      await speakAssistant(successMsg, 'en-IN', successMsg);
      await onComplaintSubmitted?.(result);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to submit complaint.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSpeakConfirm = () => {
    if (confirmListening) {
      recognitionRef.current?.stop?.();
      setConfirmListening(false);
      return;
    }
    if (!speechAvailable) {
      handleSubmit(null);
      return;
    }
    setConfirmListening(true);
    recognitionRef.current = createSpeechSession({
      lang: language,
      onResult: async ({ transcript }) => {
        setConfirmListening(false);
        if (isConfirmationUtterance(transcript)) {
          await handleSubmit(null);
        } else {
          const retryMsg = `Heard "${transcript}". Say "Confirm", "हाँ", "சரி", "होय", "ಹೌದು", "అవును", or "હા", or tap Confirm & Submit.`;
          setErrorMessage(retryMsg);
          speakText(retryMsg, 'en-IN', { enabled: ttsEnabled });
        }
      },
      onError: () => setConfirmListening(false),
      onEnd: () => setConfirmListening(false),
    });
  };

  const handleReset = () => {
    recognitionRef.current?.abort?.();
    stopSpeechSynthesis();
    setIsListening(false);
    setConfirmListening(false);
    setShowDuplicateModal(false);
    setSubmittedResult(null);
    updateSlots(EMPTY_SLOTS);
    setManualText('');
    setInterimText('');
    setLastConfidence(null);
    setLangConfidence(null);
    setUnclearPart(null);
    setAssistantMessage('');
    setAssistantSpeakText('');
    setAssistantTtsLang('en-IN');
    setReadBackSummary('');
    setNearbyMatches([]);
    setSelectedMergeId('');
    setNearbyPrompt('');
    setDuplicateDecisionCoords(null);
    setGpsStatus('');
    setErrorMessage('');
    setPhotoFile(null);
    setPhotoPreviewUrl('');
  };

  const confidenceOk = lastConfidence === null || lastConfidence >= 0.65;
  const readyToConfirm = Boolean(
    slots.category &&
      slots.landmark &&
      slots.latitude != null &&
      slots.longitude != null &&
      confidenceOk
  );

  // Voice Orb State Machine
  const voiceState = isListening
    ? 'listening'
    : isProcessing
      ? 'thinking'
      : readyToConfirm
        ? 'ready'
        : assistantMessage
          ? 'speaking'
          : 'idle';

  const orbMeta = {
    idle: {
      bg: 'bg-civic-saffron hover:bg-orange-800',
      ring: 'bg-orange-500/20',
      label: 'Speak to Report',
      sub: 'Tap to speak in Hindi, Tamil, Marathi, Kannada, Telugu, Gujarati, or English',
    },
    listening: {
      bg: 'bg-civic-crimson',
      ring: 'bg-red-500/25',
      label: 'Listening…',
      sub: 'Tap again to finish speaking',
    },
    thinking: {
      bg: 'bg-civic-navy',
      ring: 'bg-sky-500/25',
      label: 'Parsing…',
      sub: 'Classifying language & extracting hazard details',
    },
    speaking: {
      bg: 'bg-civic-saffron hover:bg-orange-800',
      ring: 'bg-amber-500/20',
      label: 'Reply & Speak',
      sub: 'Tap to add details or reply to the assistant',
    },
    ready: {
      bg: 'bg-civic-emerald hover:bg-emerald-800',
      ring: 'bg-emerald-500/20',
      label: 'Ready to Submit',
      sub: 'Review extracted ticket or tap Speak to update',
    },
  }[voiceState];

  if (submittedResult) {
    return (
      <section className="bg-white rounded-2xl border-2 border-civic-emerald shadow-sm p-5 sm:p-7 max-w-3xl mx-auto space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-civic-emerald flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-civic-emerald">
              {submittedResult.merged ? 'Duplicate Report Merged' : 'Complaint Logged'}
            </p>
            <h2 className="text-2xl font-extrabold font-mono text-civic-navy mt-0.5">
              {submittedResult.complaint_id}
            </h2>
            <p className="text-sm text-slate-700 mt-1">
              {submittedResult.category} · {submittedResult.severity} Priority · {submittedResult.landmark}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-1.5">
          <p className="text-xs font-bold text-slate-600">Verbatim Transcript Preserved:</p>
          <p
            dir="auto"
            className="text-base font-medium text-slate-900 leading-relaxed border-s-2 border-civic-saffron ps-3"
          >
            “{submittedResult.raw_transcript}”
          </p>
          <p className="text-xs text-slate-600 pt-1">
            Status: <span className="font-bold text-slate-900">{submittedResult.status}</span> ·
            Citizen supporters:{' '}
            <span className="font-bold text-slate-900">{submittedResult.support_count}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('reports', submittedResult.complaint_id)}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-civic-navy text-white text-sm font-bold hover:bg-slate-800"
          >
            Track in My Reports
          </button>
          <button
            type="button"
            onClick={() => onNavigate('map', submittedResult.complaint_id)}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-sm font-bold hover:bg-amber-200"
          >
            View on Hazard Map
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-sm font-bold hover:bg-slate-200"
          >
            <RotateCcw className="w-4 h-4" />
            Report Another Hazard
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {selectedRegion && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider uppercase text-slate-600">
            <span className="w-4 h-0.5 bg-civic-saffron rounded-full" />
            <span>
              {selectedRegion.city}, {selectedRegion.state} · {selectedRegion.landmark}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const selected = slots.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => updateSlots((prev) => ({ ...prev, category: cat }))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                    selected
                      ? 'bg-civic-saffron text-white border-civic-saffron shadow-sm'
                      : 'bg-white/90 text-slate-700 border-slate-200 hover:border-orange-300'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Safety Pull-Over Notice */}
      <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-amber-950">
        <ShieldAlert className="w-5 h-5 text-civic-amber shrink-0" />
        <p>
          <strong>Commuter Safety First:</strong> Pull over safely before speaking or taking a photo.
          Tap-to-talk only listens while active — zero background recording.
        </p>
      </div>

      {/* Preset A Dual-Pane Voice AI Studio (42% Voice Stage Left | 58% Live Ticket Canvas Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Pane: Reactive Voice Orb Stage */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col items-center text-center space-y-3">
            {/* 108px Concentric Reactive Voice Orb */}
            <div className="relative w-[132px] h-[132px] flex items-center justify-center">
              <div
                aria-hidden="true"
                className={`absolute inset-0 rounded-full ${orbMeta.ring} ${
                  isListening || isProcessing ? 'animate-orb-pulse' : ''
                }`}
              />
              <button
                type="button"
                onClick={handlePushToTalk}
                disabled={isProcessing}
                aria-label={orbMeta.label}
                className={`relative w-[108px] h-[108px] rounded-full text-white shadow-lg flex flex-col items-center justify-center gap-1 transition ${orbMeta.bg} disabled:opacity-75`}
              >
                {isListening ? (
                  <MicOff className="w-7 h-7" />
                ) : isProcessing ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <Mic className="w-7 h-7" />
                )}
                <span className="text-xs font-extrabold leading-tight px-2">{orbMeta.label}</span>
              </button>
            </div>

            {/* Audio Frequency Waveform */}
            <div className="h-6 flex items-center justify-center gap-1.5" aria-hidden="true">
              {isListening ? (
                <>
                  <span className="w-1.5 h-6 rounded-full bg-civic-crimson animate-wave-1" />
                  <span className="w-1.5 h-6 rounded-full bg-civic-saffron animate-wave-2" />
                  <span className="w-1.5 h-6 rounded-full bg-civic-crimson animate-wave-3" />
                  <span className="w-1.5 h-6 rounded-full bg-civic-saffron animate-wave-4" />
                  <span className="w-1.5 h-6 rounded-full bg-civic-crimson animate-wave-2" />
                </>
              ) : (
                <p className="text-xs text-slate-600">{orbMeta.sub}</p>
              )}
            </div>

            {/* Streaming Interim / Final Transcript Bubble */}
            {(interimText || slots.raw_transcript) && (
              <div className="w-full text-left rounded-xl bg-slate-50 border-s-4 border-civic-saffron p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600">
                  <span>{interimText ? 'Listening Live…' : 'Captured Speech'}</span>
                  {slots.language && slots.language !== 'auto' && !interimText && (
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-300 text-civic-navy">
                      {LANGUAGE_LABELS[slots.language] || slots.language}
                      {langConfidence ? ` · ${Math.round(langConfidence * 100)}%` : ''}
                    </span>
                  )}
                </div>
                <p
                  dir="auto"
                  className={`text-sm sm:text-base font-semibold leading-relaxed text-slate-900 ${
                    interimText ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  “{interimText || slots.raw_transcript}”
                </p>
              </div>
            )}
          </div>

          {/* Assistant Reply Card (Visible even if TTS muted) */}
          {assistantMessage && (
            <div
              className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                !confidenceOk
                  ? 'bg-amber-50 border-amber-400 text-amber-950'
                  : 'bg-sky-50 border-sky-200 text-slate-900'
              }`}
            >
              <div className="space-y-1">
                <div
                  className={`flex flex-wrap items-center gap-2 text-xs font-bold ${
                    !confidenceOk ? 'text-amber-950' : 'text-sky-950'
                  }`}
                >
                  <span>FixLoop Assistant</span>
                  {lastConfidence !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        !confidenceOk
                          ? 'bg-amber-200 text-amber-950'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      Audio Clarity {Math.round(lastConfidence * 100)}%
                    </span>
                  )}
                </div>
                <p dir="auto" className="text-sm font-medium leading-relaxed">
                  {assistantMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakAssistant(assistantMessage, assistantTtsLang, assistantSpeakText)
                }
                aria-label="Replay assistant voice reply"
                title="Replay voice prompt"
                className="p-2.5 min-w-[40px] min-h-[40px] rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-civic-navy shrink-0 flex items-center justify-center"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-sm text-red-900 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-civic-crimson" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Type Fallback & 9-Language Preset Sample Drawer */}
          <div className="border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setShowTextFallback((prev) => !prev)}
              className="w-full min-h-[40px] flex items-center justify-between text-xs font-bold text-slate-700 hover:text-civic-navy"
            >
              <span>
                {speechAvailable
                  ? 'Type Fallback & Multilingual Voice Samples'
                  : 'Mic Unavailable — Inline Text & Voice Sample Drawer'}
              </span>
              {showTextFallback ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showTextFallback && (
              <div className="mt-3 space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    processTranscript(manualText, 0.94, null, {
                      resetSlots: !slots.raw_transcript,
                    });
                  }}
                  className="flex gap-2"
                >
                  <label htmlFor="manual-voice-input" className="sr-only">
                    Type hazard report
                  </label>
                  <input
                    id="manual-voice-input"
                    type="text"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder='e.g. "इथे शाळेजवळ रस्त्यावर मोठा खड्डा आहे"'
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-civic-saffron"
                  />
                  <button
                    type="submit"
                    disabled={isProcessing || isListening || !manualText.trim()}
                    className="px-4 min-h-[44px] rounded-xl bg-civic-navy text-white text-sm font-bold disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    Parse
                  </button>
                </form>

                <div>
                  <p className="text-xs font-bold text-slate-600 mb-2 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-civic-amber" />
                    One-Tap Test Utterances (9 Languages + Sample GPS)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_VOICE_SAMPLES.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        disabled={isProcessing || isListening}
                        onClick={() => {
                          setManualText(sample.transcript);
                          processTranscript(
                            sample.transcript,
                            sample.confidence,
                            { lat: sample.lat, lng: sample.lng },
                            { resetSlots: true }
                          );
                        }}
                        className="text-left text-xs sm:text-sm leading-relaxed px-3 py-2 rounded-xl bg-slate-100 hover:bg-orange-50 border border-slate-200 hover:border-orange-300 transition disabled:opacity-50"
                      >
                        <span className="font-bold text-civic-navy">{sample.tag}:</span>{' '}
                        <span className="text-slate-800">{sample.transcript}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Live Extracted Ticket & Location Canvas */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-civic-navy">
                Structured Hazard Ticket
              </h2>
              <p className="text-xs text-slate-600">
                Auto-populated from voice — tap any field to adjust before submitting.
              </p>
            </div>
            {slots.language && slots.raw_transcript && (
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-civic-navy">
                {LANGUAGE_LABELS[slots.language] || slots.language}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="slot-category"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Hazard Category
                {unclearPart === 'category' && !confidenceOk && (
                  <span className="ml-1 text-civic-amber">(Needs clarity)</span>
                )}
              </label>
              <select
                id="slot-category"
                value={slots.category}
                onChange={(e) => {
                  const val = e.target.value;
                  updateSlots((prev) => ({ ...prev, category: val }));
                  setUnclearPart((p) => (p === 'category' ? null : p));
                }}
                className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold bg-white leading-relaxed ${
                  unclearPart === 'category' && !confidenceOk
                    ? 'border-amber-500 ring-2 ring-amber-200'
                    : 'border-slate-300'
                }`}
              >
                <option value="">Select hazard...</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">Severity</span>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Severity level">
                {SEVERITIES.map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    aria-pressed={slots.severity === sev}
                    onClick={() => updateSlots((prev) => ({ ...prev, severity: sev }))}
                    className={`min-h-[44px] py-2 rounded-xl text-xs font-bold border transition ${
                      slots.severity === sev
                        ? `${SEVERITY_STYLES[sev]} border-transparent`
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="slot-landmark"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Nearest Landmark
                {unclearPart === 'landmark' && !confidenceOk && (
                  <span className="ml-1 text-civic-amber">(Needs clarity)</span>
                )}
              </label>
              <input
                id="slot-landmark"
                type="text"
                value={slots.landmark}
                onChange={(e) => {
                  const val = e.target.value;
                  updateSlots((prev) => ({ ...prev, landmark: val }));
                  setUnclearPart((p) => (p === 'landmark' ? null : p));
                }}
                placeholder="e.g. School Main Gate"
                className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-sm leading-relaxed ${
                  unclearPart === 'landmark' && !confidenceOk
                    ? 'border-amber-500 ring-2 ring-amber-200'
                    : 'border-slate-300'
                }`}
              />
            </div>
          </div>

          {/* GPS Coordinate Lock + Manual Map Pin + Accessible Camera Upload */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleLockGps}
              className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-civic-navy text-white text-xs sm:text-sm font-bold hover:bg-slate-800"
            >
              <Crosshair className="w-4 h-4" />
              {slots.latitude != null ? 'Refresh GPS Lock' : 'Lock GPS Location'}
            </button>

            <button
              type="button"
              onClick={() => setShowMapPicker((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-slate-100 text-slate-900 border border-slate-300 text-xs sm:text-sm font-bold hover:bg-slate-200"
            >
              <MapPin className="w-4 h-4 text-civic-saffron" />
              {showMapPicker ? 'Hide Pin Map' : 'Pin on Map'}
            </button>

            <label className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-slate-100 text-slate-900 border border-slate-300 text-xs sm:text-sm font-bold hover:bg-slate-200 cursor-pointer focus-within:ring-2 focus-within:ring-civic-saffron">
              <Camera className="w-4 h-4 text-civic-navy" />
              <span>{photoFile ? 'Change Photo' : 'Add Photo (Optional)'}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
          </div>

          {gpsStatus && (
            <p className="text-xs font-semibold font-mono text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              {gpsStatus}
            </p>
          )}

          {showMapPicker && (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-600">
                Tap anywhere on the map to set the exact hazard coordinates.
              </p>
              <div
                ref={mapContainerRef}
                className="w-full h-60 rounded-xl border border-slate-300 overflow-hidden"
              />
            </div>
          )}

          {photoPreviewUrl && (
            <div className="relative inline-block">
              <img
                src={photoPreviewUrl}
                alt="Hazard preview"
                className="h-28 w-44 object-cover rounded-xl border border-slate-300"
              />
              <button
                type="button"
                onClick={() => {
                  setPhotoFile(null);
                  setPhotoPreviewUrl('');
                }}
                aria-label="Remove photo"
                className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-civic-navy text-white flex items-center justify-center shadow"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {nearbyMatches.length > 0 && !showDuplicateModal && (
            <div className="rounded-xl bg-orange-50 border border-orange-300 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-orange-950">
                Nearby match within 50m:{' '}
                <strong className="font-mono">{nearbyMatches[0].complaint_id}</strong> (
                {Math.round(nearbyMatches[0].distance_m)}m away)
              </span>
              <button
                type="button"
                onClick={() => setShowDuplicateModal(true)}
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-civic-saffron text-white font-bold"
              >
                Review Merge Option
              </button>
            </div>
          )}

          {/* Stage 5 Read-Back & Explicit Confirmation Bar */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            {readBackSummary && readyToConfirm && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm leading-relaxed text-emerald-950">
                <span className="text-xs font-bold block mb-0.5">
                  Stage 5 Read-Back Summary:
                </span>
                <span dir="auto">{readBackSummary}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 min-h-[44px] rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Clear
              </button>

              <div className="flex flex-wrap gap-2">
                {speechAvailable && readyToConfirm && (
                  <button
                    type="button"
                    onClick={handleSpeakConfirm}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-sm font-bold hover:bg-amber-200"
                  >
                    <Mic className="w-4 h-4" />
                    {confirmListening ? 'Listening… Tap to Stop' : 'Speak "Confirm"'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSubmit(null)}
                  disabled={isProcessing || isListening || !slots.raw_transcript}
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-civic-emerald hover:bg-emerald-800 text-white text-sm font-extrabold shadow-sm disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm & Submit
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 50-Meter Duplicate Alert Modal */}
      {showDuplicateModal && nearbyMatches.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="duplicate-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-100 text-civic-saffron flex items-center justify-center shrink-0">
                  <GitMerge className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="duplicate-modal-title" className="text-lg font-extrabold text-civic-navy">
                    Existing Report Within 50m
                  </h3>
                  <p dir="auto" className="text-xs sm:text-sm leading-relaxed text-slate-700 mt-1">
                    {nearbyPrompt || 'An open civic report already exists right next to this location.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close duplicate modal"
                onClick={() => setShowDuplicateModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {nearbyMatches.map((match) => {
                const chosen = (selectedMergeId || nearbyMatches[0].complaint_id) === match.complaint_id;
                return (
                  <button
                    key={match.complaint_id}
                    type="button"
                    onClick={() => setSelectedMergeId(match.complaint_id)}
                    className={`w-full text-left rounded-xl border p-3 text-xs space-y-1 transition ${
                      chosen
                        ? 'border-civic-saffron bg-orange-50/70 ring-1 ring-civic-saffron'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-slate-900">
                      <span className="font-mono">
                        {match.complaint_id} · {match.category}
                      </span>
                      <span className="text-civic-saffron">{Math.round(match.distance_m)}m away</span>
                    </div>
                    <p className="text-slate-700">{match.landmark}</p>
                    <p className="text-slate-600">
                      Status: {match.status} · Citizen supporters: {match.support_count}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => handleSubmit(selectedMergeId || nearbyMatches[0].complaint_id)}
                disabled={isProcessing || !slots.raw_transcript}
                className="flex-1 px-4 min-h-[44px] rounded-xl bg-civic-saffron text-white text-sm font-extrabold hover:bg-orange-800 whitespace-nowrap disabled:opacity-50"
              >
                Merge into {selectedMergeId || nearbyMatches[0].complaint_id}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDuplicateDecisionCoords({
                    lat: slotsRef.current.latitude,
                    lng: slotsRef.current.longitude,
                  });
                  setShowDuplicateModal(false);
                }}
                className="flex-1 px-4 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-sm font-bold hover:bg-slate-200 whitespace-nowrap"
              >
                File Separate Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
