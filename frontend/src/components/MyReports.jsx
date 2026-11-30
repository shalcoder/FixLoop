import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Users,
  Volume2,
} from 'lucide-react';
import {
  mediaUrl,
  queryVoiceStatus,
  synthesizeSpeechWithSarvam,
  transcribeAudioWithSarvam,
  verifyComplaintStatus,
} from '../utils/api.js';
import {
  PRESET_STATUS_QUERIES,
  createAudioRecorderSession,
  createSpeechSession,
  isAudioRecordingSupported,
  isConfirmationUtterance,
  isReopenUtterance,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeechSynthesis,
} from '../utils/speech.js';
import {
  CATEGORIES,
  LANGUAGE_LABELS,
  SEVERITY_STYLES,
  STATUS_STYLES,
  formatTimestamp,
} from '../utils/uiConstants.js';
import TicketDiscussion from './TicketDiscussion.jsx';

export default function MyReports({
  complaints,
  loading,
  language,
  ttsEnabled,
  sarvamConfigured = false,
  focusedComplaintId,
  onRefresh,
}) {
  const speechAvailable = isSpeechRecognitionSupported();
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchText, setSearchText] = useState('');

  // Voice status query state
  const [queryText, setQueryText] = useState('');
  const [listeningQuery, setListeningQuery] = useState(false);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryResult, setQueryResult] = useState(null);
  const [queryError, setQueryError] = useState('');

  // Citizen verification / reopen workflow state (per-ticket notes & photos)
  const [reopeningId, setReopeningId] = useState(null);
  const [reopenNotes, setReopenNotes] = useState({});
  const [reopenPhotos, setReopenPhotos] = useState({});
  const [verifyingId, setVerifyingId] = useState(null);
  const [listeningVerifyId, setListeningVerifyId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState('');
  const [actionError, setActionError] = useState('');

  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      stopSpeechSynthesis();
    };
  }, []);

  const playVoiceReply = async (text, ttsLang) => {
    if (!ttsEnabled || !text) return;
    if (sarvamConfigured) {
      try {
        const res = await synthesizeSpeechWithSarvam({ text, language: ttsLang || 'en-IN' });
        if (res?.available && res.audio_base64) {
          const audio = new Audio(`data:${res.mime_type || 'audio/wav'};base64,${res.audio_base64}`);
          audio.play().catch(() => speakText(text, ttsLang || 'en-IN', { enabled: true }));
          return;
        }
      } catch {
        // Fallback to browser TTS
      }
    }
    speakText(text, ttsLang || 'en-IN', { enabled: ttsEnabled });
  };

  const filteredComplaints = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return complaints.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (q) {
        const hay =
          `${item.complaint_id} ${item.landmark} ${item.category} ${item.raw_transcript}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, categoryFilter, searchText]);

  const runStatusQuery = async (transcript) => {
    const clean = transcript.trim();
    if (!clean) return;
    setQueryLoading(true);
    setQueryError('');
    try {
      const res = await queryVoiceStatus({
        transcript: clean,
        language,
      });
      setQueryResult(res);
      await playVoiceReply(res.tts_speak_text || res.tts_reply, res.tts_lang);
    } catch (err) {
      setQueryError(err.message || 'Status lookup failed.');
    } finally {
      setQueryLoading(false);
    }
  };

  const handleVoiceStatusMic = async () => {
    if (listeningQuery) {
      recognitionRef.current?.stop?.();
      setListeningQuery(false);
      return;
    }
    setQueryError('');

    if (sarvamConfigured && isAudioRecordingSupported()) {
      setListeningQuery(true);
      const recorderSession = await createAudioRecorderSession({
        onBlobReady: async (audioBlob) => {
          setQueryLoading(true);
          try {
            const stt = await transcribeAudioWithSarvam({ audioBlob, language });
            if (stt?.available && stt.transcript) {
              setQueryText(stt.transcript);
              await runStatusQuery(stt.transcript);
            } else {
              setQueryLoading(false);
              setQueryError('Could not transcribe audio. Try typing your status question.');
            }
          } catch (err) {
            setQueryLoading(false);
            setQueryError(err.message || 'Audio transcription failed.');
          }
        },
        onError: (msg) => {
          setListeningQuery(false);
          setQueryError(msg);
        },
      });
      if (recorderSession) {
        recognitionRef.current = recorderSession;
      } else {
        setListeningQuery(false);
      }
      return;
    }

    setListeningQuery(true);
    recognitionRef.current = createSpeechSession({
      lang: language,
      onInterim: (text) => setQueryText(text),
      onResult: async ({ transcript }) => {
        setListeningQuery(false);
        setQueryText(transcript);
        await runStatusQuery(transcript);
      },
      onError: (_code, msg) => {
        setListeningQuery(false);
        setQueryError(msg);
      },
      onEnd: () => setListeningQuery(false),
    });
  };

  const handleConfirmFixed = async (complaintId) => {
    setVerifyingId(complaintId);
    setActionFeedback('');
    setActionError('');
    try {
      const updated = await verifyComplaintStatus(complaintId, { confirmed: true });
      setReopeningId(null);
      setActionFeedback(`Confirmed ${updated.complaint_id} as Verified Resolved.`);
      await playVoiceReply(
        `Thank you! Ticket ${updated.complaint_id} is now closed as Verified Resolved.`,
        'en-IN'
      );
      await onRefresh();
    } catch (err) {
      setActionError(err.message || 'Verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleReopenSubmit = async (complaintId) => {
    setVerifyingId(complaintId);
    setActionFeedback('');
    setActionError('');
    try {
      const note = (reopenNotes[complaintId] || '').trim();
      const photoFile = reopenPhotos[complaintId] || null;
      const updated = await verifyComplaintStatus(complaintId, {
        confirmed: false,
        reopenNote: note || 'Citizen verified hazard is still unresolved.',
        photoFile,
      });
      setReopeningId(null);
      setReopenNotes((prev) => ({ ...prev, [complaintId]: '' }));
      setReopenPhotos((prev) => ({ ...prev, [complaintId]: null }));
      setActionFeedback(
        `Reopened ${updated.complaint_id} with new evidence (priority: ${updated.severity}).`
      );
      await playVoiceReply(
        `Ticket ${updated.complaint_id} has been reopened and escalated back to municipal review.`,
        'en-IN'
      );
      await onRefresh();
    } catch (err) {
      setActionError(err.message || 'Reopen failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleVoiceVerification = (complaintId) => {
    if (listeningVerifyId === complaintId) {
      recognitionRef.current?.stop?.();
      setListeningVerifyId(null);
      return;
    }
    if (!speechAvailable) return;
    setActionError('');
    setListeningVerifyId(complaintId);
    recognitionRef.current = createSpeechSession({
      lang: language,
      onResult: async ({ transcript }) => {
        setListeningVerifyId(null);
        if (isConfirmationUtterance(transcript)) {
          await handleConfirmFixed(complaintId);
        } else if (isReopenUtterance(transcript) || transcript.trim().length > 0) {
          setReopeningId(complaintId);
          setReopenNotes((prev) => ({ ...prev, [complaintId]: transcript }));
        }
      },
      onError: (_code, msg) => {
        setListeningVerifyId(null);
        setActionError(msg);
      },
      onEnd: () => setListeningVerifyId(null),
    });
  };

  return (
    <div className="space-y-4">
      {/* Voice Status Query Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-civic-navy">
              Ask Status by Voice or Text
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Speak naturally in any supported Indian language to check your latest or specific ticket.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runStatusQuery(queryText);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="flex flex-1 gap-2">
            {speechAvailable && (
              <button
                type="button"
                onClick={handleVoiceStatusMic}
                className={`px-4 min-h-[44px] rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 ${
                  listeningQuery
                    ? 'bg-civic-crimson text-white'
                    : 'bg-civic-saffron text-white hover:bg-orange-800'
                }`}
              >
                {listeningQuery ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{listeningQuery ? 'Stop' : 'Speak Query'}</span>
              </button>
            )}
            <label htmlFor="status-query-input" className="sr-only">
              Status query text
            </label>
            <input
              id="status-query-input"
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder='e.g. "Meri road complaint ka kya hua?" or "माझ्या तक्रारीची स्थिती काय आहे?"'
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-civic-saffron"
            />
          </div>
          <button
            type="submit"
            disabled={queryLoading || !queryText.trim()}
            className="px-4 min-h-[44px] rounded-xl bg-civic-navy text-white text-sm font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            {queryLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Check Status
          </button>
        </form>

        {/* Quick Status Samples across languages */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_STATUS_QUERIES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setQueryText(sample.transcript);
                runStatusQuery(sample.transcript);
              }}
              className="text-xs leading-relaxed px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-orange-50 border border-slate-200 text-slate-800"
            >
              <strong>{sample.label}:</strong> “{sample.transcript}”
            </button>
          ))}
        </div>

        {queryError && (
          <p className="text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {queryError}
          </p>
        )}

        {queryResult && (
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 flex items-start justify-between gap-3">
            <div className="space-y-1 text-sm">
              <p className="text-xs font-bold text-sky-950">
                Spoken Status Summary
                {queryResult.matched_complaint && (
                  <span className="font-mono ml-1.5">
                    · {queryResult.matched_complaint.complaint_id}
                  </span>
                )}
                {queryResult.language && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-white border border-sky-200 text-civic-navy text-xs">
                    {LANGUAGE_LABELS[queryResult.language] || queryResult.language}
                  </span>
                )}
              </p>
              <p dir="auto" className="font-medium text-slate-900 leading-relaxed">
                {queryResult.tts_reply}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                playVoiceReply(queryResult.tts_speak_text || queryResult.tts_reply, queryResult.tts_lang)
              }
              aria-label="Replay spoken status summary"
              title="Replay status summary"
              className="p-2.5 min-w-[40px] min-h-[40px] rounded-lg bg-white border border-sky-200 text-slate-700 shrink-0 flex items-center justify-center"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {actionFeedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-950">
          {actionFeedback}
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-900"
        >
          {actionError}
        </div>
      )}

      {/* Filter Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <Filter className="w-4 h-4" />
          <span>Filters:</span>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-slate-500 absolute start-3 top-3" />
          <label htmlFor="reports-search" className="sr-only">
            Search complaints
          </label>
          <input
            id="reports-search"
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search ID, landmark, or transcript..."
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
          />
        </div>

        <label htmlFor="reports-status-filter" className="sr-only">
          Filter by status
        </label>
        <select
          id="reports-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[40px] max-w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Marked Resolved">Marked Resolved (Verify)</option>
          <option value="Received">Received</option>
          <option value="Under Review">Under Review</option>
          <option value="Assigned">Assigned</option>
          <option value="Work in Progress">Work in Progress</option>
          <option value="Reopened">Reopened</option>
          <option value="Verified Resolved">Verified Resolved</option>
        </select>

        <label htmlFor="reports-category-filter" className="sr-only">
          Filter by category
        </label>
        <select
          id="reports-category-filter"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold bg-white"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </section>

      {/* Complaint Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          Loading citizen complaints...
        </div>
      ) : filteredComplaints.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          No complaints match the current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredComplaints.map((item) => {
            const stStyle = STATUS_STYLES[item.status] || STATUS_STYLES.Received;
            const isHighlighted = focusedComplaintId === item.complaint_id;
            const isMarkedResolved = item.status === 'Marked Resolved';
            const currentNote = reopenNotes[item.complaint_id] || '';
            const currentPhoto = reopenPhotos[item.complaint_id] || null;

            return (
              <article
                key={item.complaint_id}
                className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-5 space-y-3 transition ${
                  isHighlighted
                    ? 'border-civic-saffron ring-2 ring-orange-200'
                    : isMarkedResolved
                      ? 'border-sky-500'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold font-mono text-civic-navy">
                        {item.complaint_id}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${stStyle.badge}`}
                      >
                        {item.status}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.Medium
                        }`}
                      >
                        {item.severity}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                        {LANGUAGE_LABELS[item.language] || item.language}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {item.category} · {item.landmark}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100">
                      <Users className="w-3.5 h-3.5 text-civic-navy" />
                      {item.support_count}
                    </span>
                    {item.reopen_count > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-100 text-red-900">
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reopened x{item.reopen_count}
                      </span>
                    )}
                  </div>
                </div>

                {/* Verbatim Transcript & Photo (no synthetic italic on Indic scripts) */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm">
                    <p className="text-xs font-bold text-slate-600 mb-1">
                      Verbatim Citizen Speech
                    </p>
                    <p
                      dir="auto"
                      className="text-slate-900 leading-relaxed border-s-2 border-slate-300 ps-2.5"
                    >
                      “{item.raw_transcript}”
                    </p>
                    <p className="text-xs font-mono text-slate-600 mt-2 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {item.latitude != null && item.longitude != null ? (
                        <>
                          <span>
                            {Number(item.latitude).toFixed(5)}, {Number(item.longitude).toFixed(5)}
                          </span>
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${item.latitude}&mlon=${item.longitude}#map=17/${item.latitude}/${item.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-sans font-bold text-civic-saffron underline hover:text-orange-800 ml-1"
                          >
                            OSM
                          </a>
                        </>
                      ) : (
                        'No GPS'
                      )}{' '}
                      · Updated {formatTimestamp(item.updated_at)}
                    </p>
                  </div>

                  {item.photo_url && (
                    <img
                      src={mediaUrl(item.photo_url)}
                      alt={`Hazard at ${item.landmark}`}
                      className="w-full sm:w-36 h-28 object-cover rounded-xl border border-slate-200 shrink-0"
                    />
                  )}
                </div>

                {/* Evidence List */}
                {item.evidence && item.evidence.length > 0 && (
                  <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3 space-y-1.5">
                    <p className="text-xs font-bold text-amber-950">
                      Merged Reports & Reopen Evidence ({item.evidence.length})
                    </p>
                    <ul className="space-y-1 text-xs leading-relaxed text-slate-900">
                      {item.evidence.map((ev) => (
                        <li key={ev.id} className="flex items-start justify-between gap-2">
                          <span dir="auto">
                            <strong className="uppercase text-xs text-amber-900 mr-1.5">
                              [{ev.evidence_type === 'reopen' ? 'Reopen' : 'Merged'}]
                            </strong>
                            {ev.note}
                          </span>
                          {ev.photo_url && (
                            <a
                              href={mediaUrl(ev.photo_url)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-civic-navy underline font-semibold shrink-0"
                            >
                              Photo
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Immutable Status Audit Timeline */}
                {item.status_history && item.status_history.length > 0 && (
                  <div className="pt-1">
                    <p className="text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Status Timeline
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {item.status_history.map((entry, idx) => (
                        <React.Fragment key={entry.id}>
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-semibold text-slate-800">
                            {entry.new_status}{' '}
                            <span className="text-slate-600 font-normal">
                              ({formatTimestamp(entry.changed_at)})
                            </span>
                          </span>
                          {idx < item.status_history.length - 1 && (
                            <span className="text-slate-500 font-bold">→</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                )}

                {/* Public Discussion & Upvotes */}
                <TicketDiscussion
                  complaintId={item.complaint_id}
                  defaultOpen={isHighlighted}
                />

                {/* Citizen Verification Loop */}
                {isMarkedResolved && (
                  <div className="rounded-xl bg-sky-50 border-2 border-sky-400 p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-5 h-5 text-sky-800 shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm text-sky-950 leading-relaxed">
                        <strong>Citizen Verification Required:</strong> The municipal team marked this
                        hazard resolved. Is the road truly safe and repaired?
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={verifyingId === item.complaint_id}
                        onClick={() => handleConfirmFixed(item.complaint_id)}
                        className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-civic-emerald hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Fixed
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setReopeningId(reopeningId === item.complaint_id ? null : item.complaint_id)
                        }
                        className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-civic-crimson hover:bg-red-800 text-white text-xs sm:text-sm font-extrabold"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Reopen with New Evidence
                      </button>

                      {speechAvailable && (
                        <button
                          type="button"
                          onClick={() => handleVoiceVerification(item.complaint_id)}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl bg-white border border-sky-300 text-sky-950 text-xs font-bold"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          {listeningVerifyId === item.complaint_id
                            ? 'Listening…'
                            : 'Verify by Voice'}
                        </button>
                      )}
                    </div>

                    {reopeningId === item.complaint_id && (
                      <div className="bg-white rounded-xl border border-red-200 p-3.5 space-y-2.5">
                        <label
                          htmlFor={`reopen-note-${item.complaint_id}`}
                          className="block text-xs font-bold text-slate-800"
                        >
                          Why is this hazard still unsafe? (Voice/Text Note)
                        </label>
                        <textarea
                          id={`reopen-note-${item.complaint_id}`}
                          rows={2}
                          value={currentNote}
                          onChange={(e) =>
                            setReopenNotes((prev) => ({
                              ...prev,
                              [item.complaint_id]: e.target.value,
                            }))
                          }
                          placeholder='e.g. "Patch washed away after rain, hole is still dangerous"'
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm leading-relaxed"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 min-h-[40px] max-w-full rounded-xl bg-slate-100 border border-slate-300 text-xs font-bold cursor-pointer focus-within:ring-2 focus-within:ring-civic-saffron">
                            <Camera className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[180px]">
                              {currentPhoto ? currentPhoto.name : 'Attach Proof Photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) =>
                                setReopenPhotos((prev) => ({
                                  ...prev,
                                  [item.complaint_id]: e.target.files?.[0] || null,
                                }))
                              }
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={verifyingId === item.complaint_id}
                            onClick={() => handleReopenSubmit(item.complaint_id)}
                            className="px-4 min-h-[40px] rounded-xl bg-civic-crimson text-white text-xs font-extrabold hover:bg-red-800"
                          >
                            Submit Reopen & Escalate
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
