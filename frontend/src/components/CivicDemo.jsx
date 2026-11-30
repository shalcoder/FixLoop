import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { advanceComplaintStatus } from '../utils/api.js';
import {
  SEVERITY_STYLES,
  STATUS_STYLES,
  formatTimestamp,
} from '../utils/uiConstants.js';

export default function CivicDemo({
  complaints,
  loading,
  focusedComplaintId,
  onRefresh,
  onOpenVerify,
}) {
  const [updatingId, setUpdatingId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const handleAdvance = async (complaintId, nextStatus) => {
    setUpdatingId(complaintId);
    setFeedback('');
    setError('');
    try {
      const updated = await advanceComplaintStatus(complaintId, nextStatus);
      setFeedback(`Moved ${updated.complaint_id} -> ${updated.status}`);
      await onRefresh();
    } catch (err) {
      setError(err.message || 'Could not update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Simulated Municipal Demo Notice */}
      <section className="bg-civic-navy text-white rounded-2xl p-4 sm:p-5 shadow-sm space-y-2">
        <div className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-amber-400" />
          <h2 className="text-base sm:text-lg font-extrabold">
            Simulated Municipal Demo — Civic Authority Queue
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
          Evaluators can advance any complaint step-by-step through{' '}
          <strong>Received → Under Review → Assigned → Work in Progress → Marked Resolved</strong>.
          Once a ticket reaches <strong>Marked Resolved</strong>, the municipality cannot close it
          directly — the citizen must verify or reopen it in <strong>My Reports</strong>.
        </p>
      </section>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-950">
          {feedback}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-900"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          Loading municipal queue...
        </div>
      ) : complaints.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          No tickets in the municipal queue yet. File a report from the Voice Report tab.
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((item) => {
            const stStyle = STATUS_STYLES[item.status] || STATUS_STYLES.Received;
            const nextStatus = item.allowed_next_statuses?.[0] || null;
            const isHighlighted = focusedComplaintId === item.complaint_id;
            const latestReopen = [...(item.evidence || [])]
              .reverse()
              .find((ev) => ev.evidence_type === 'reopen');

            return (
              <article
                key={item.complaint_id}
                className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isHighlighted ? 'border-civic-saffron ring-2 ring-orange-200' : 'border-slate-200'
                }`}
              >
                <div className="space-y-1.5 flex-1 min-w-0">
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
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                      <Users className="w-3.5 h-3.5" />
                      {item.support_count}
                    </span>
                    {item.reopen_count > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-900">
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reopened x{item.reopen_count}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-bold text-slate-900">
                    {item.category} · {item.landmark}
                  </p>
                  <p
                    dir="auto"
                    className="text-sm text-slate-700 leading-relaxed border-s-2 border-slate-300 ps-2.5"
                  >
                    “{item.raw_transcript}”
                  </p>
                  {latestReopen && (
                    <p className="text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                      <strong>Citizen Reopen Note:</strong> {latestReopen.note}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    Last updated {formatTimestamp(item.updated_at)}
                  </p>
                </div>

                <div className="shrink-0 flex flex-col sm:items-end gap-2">
                  {nextStatus ? (
                    <button
                      type="button"
                      disabled={updatingId === item.complaint_id}
                      onClick={() => handleAdvance(item.complaint_id, nextStatus)}
                      className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-civic-saffron hover:bg-orange-800 text-white text-xs sm:text-sm font-extrabold shadow-sm disabled:opacity-50"
                    >
                      {updatingId === item.complaint_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowRight className="w-4 h-4" />
                      )}
                      <span>Advance to {nextStatus}</span>
                    </button>
                  ) : item.status === 'Marked Resolved' ? (
                    <button
                      type="button"
                      onClick={() => onOpenVerify(item.complaint_id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-extrabold"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Awaiting Citizen Verify →
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      Citizen Verified Closed
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
