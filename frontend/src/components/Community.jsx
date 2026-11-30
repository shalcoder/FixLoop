import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Construction,
  Droplets,
  Lightbulb,
  MapPin,
  MessageCircle,
  Mic,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { complaintInRegion } from '../data/regions.js';
import { fetchCommunity, getVoterId, toggleComplaintUpvote } from '../utils/api.js';
import { SEVERITY_STYLES, STATUS_STYLES, formatTimestamp } from '../utils/uiConstants.js';
import WarliCommunityArt from './hero/WarliCommunityArt.jsx';
import RegionalMonumentArt from './regional/RegionalMonumentArt.jsx';

const CATEGORY_QUICK_PICKS = [
  { name: 'Pothole', num: '01', Icon: Construction, tone: 'bg-orange-50 text-orange-700 border-orange-200' },
  { name: 'Waterlogging', num: '02', Icon: Droplets, tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  { name: 'Open Manhole', num: '03', Icon: ShieldAlert, tone: 'bg-red-50 text-red-700 border-red-200' },
  { name: 'Broken Road Edge', num: '04', Icon: Building2, tone: 'bg-lime-50 text-lime-800 border-lime-200' },
  { name: 'Streetlight', num: '05', Icon: Lightbulb, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
];

export default function Community({ region, onOpenReportWithCategory, onOpenDiscussion }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState('all'); // 'all' | 'region'
  const [busyId, setBusyId] = useState('');
  const [voterId] = useState(getVoterId);

  const loadCommunity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCommunity(voterId);
      setReports(data.complaints || []);
    } catch (err) {
      setError(err.message || 'Unable to load community feed.');
    } finally {
      setLoading(false);
    }
  }, [voterId]);

  useEffect(() => {
    loadCommunity();
  }, [loadCommunity]);

  const regionalReports = useMemo(
    () => reports.filter((item) => complaintInRegion(item, region)),
    [reports, region],
  );

  const visibleReports = scope === 'region' ? regionalReports : reports;
  const totalUpvotes = visibleReports.reduce((sum, item) => sum + (item.upvote_count || 0), 0);
  const totalComments = visibleReports.reduce((sum, item) => sum + (item.comment_count || 0), 0);

  const handleToggleVote = async (report) => {
    if (busyId) return;
    setBusyId(report.complaint_id);
    try {
      const updated = await toggleComplaintUpvote(
        report.complaint_id,
        Boolean(report.has_upvoted),
        voterId,
      );
      setReports((prev) =>
        prev
          .map((item) => (item.complaint_id === report.complaint_id ? { ...item, ...updated } : item))
          .sort(
            (a, b) =>
              (b.upvote_count || 0) - (a.upvote_count || 0) ||
              (b.comment_count || 0) - (a.comment_count || 0),
          ),
      );
    } catch (err) {
      setError(err.message || 'Could not save upvote.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Cultural Warli + Regional Monument Hero Card with Orange Accents */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#154e39] via-[#133d38] to-[#0B1D33] text-white shadow-lg border border-emerald-900/40">
        <RegionalMonumentArt art={region.art} variant="hero" />
        <WarliCommunityArt />

        <div className="relative z-10 p-6 sm:p-8 max-w-xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-orange-300/30 text-xs font-bold tracking-wide text-orange-200">
            <span className="w-2 h-2 rounded-full bg-[#f48c36]" />
            {region.city.toUpperCase()}, {region.state.toUpperCase()} · {region.landmark.toUpperCase()}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            See something? <span className="text-[#ffd8b8]">Say something.</span>
          </h2>

          <p className="text-sm text-emerald-100/90 leading-relaxed">
            Upvote urgent street hazards reported by neighbours, share local context in public
            discussions, or tap a hazard category below to speak a new report in 9 languages.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenReportWithCategory('')}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-civic-saffron hover:bg-orange-700 text-white text-sm font-extrabold shadow-sm transition"
            >
              <Mic className="w-4 h-4" />
              Report an issue
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center gap-3 px-3.5 py-2 rounded-xl bg-black/25 border border-white/10 text-xs font-semibold text-emerald-100">
              <span>{visibleReports.length} reports</span>
              <span className="text-white/40">·</span>
              <span>{totalUpvotes} upvotes</span>
              <span className="text-white/40">·</span>
              <span>{totalComments} comments</span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Category Cards (from Community / Overview UX) */}
      <section aria-label="Quick category report triggers" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-civic-saffron rounded-full" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              What did you spot? Tap to report by voice
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {CATEGORY_QUICK_PICKS.map(({ name, num, Icon, tone }) => (
            <button
              key={name}
              type="button"
              onClick={() => onOpenReportWithCategory(name)}
              className="group relative flex flex-col items-start justify-between min-h-[86px] p-3.5 rounded-xl bg-white/95 border border-slate-200 hover:border-orange-400 hover:shadow-md text-left transition"
            >
              <div className="w-full flex items-center justify-between">
                <span className={`w-8 h-8 rounded-lg border flex items-center justify-center ${tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-xs font-mono font-bold text-slate-400 group-hover:text-civic-saffron">
                  {num}
                </span>
              </div>
              <div className="mt-2.5 w-full flex items-center justify-between gap-1">
                <span className="text-xs font-extrabold text-civic-navy">{name}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-civic-saffron transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Community Feed Header + Region Scope Toggle */}
      <section className="rounded-2xl bg-white/95 border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-civic-saffron" />
              <h3 className="text-base font-extrabold text-civic-navy">
                Neighbourhood Voice & Public Discussions
              </h3>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              One upvote per browser. Comments are posted as “Neighbour” so anyone can add street context.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  scope === 'all'
                    ? 'bg-civic-saffron text-white shadow-sm'
                    : 'text-slate-700 hover:text-civic-navy'
                }`}
              >
                All India ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setScope('region')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  scope === 'region'
                    ? 'bg-civic-saffron text-white shadow-sm'
                    : 'text-slate-700 hover:text-civic-navy'
                }`}
              >
                {region.city} ({regionalReports.length})
              </button>
            </div>

            <button
              type="button"
              onClick={loadCommunity}
              disabled={loading}
              aria-label="Refresh community feed"
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-900"
          >
            {error}
          </div>
        )}

        {loading && (
          <div className="py-10 text-center text-sm font-semibold text-slate-500">
            Loading community reports...
          </div>
        )}

        {!loading && visibleReports.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-3">
            <MapPin className="w-7 h-7 text-civic-saffron mx-auto" />
            <div>
              <p className="text-sm font-bold text-slate-900">
                No reports pinned inside {region.city} yet
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Seeded demo tickets are located across Chennai, or submit a new voice report for {region.city}.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setScope('all')}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                Show All India Reports ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => onOpenReportWithCategory('')}
                className="px-4 py-2 rounded-xl bg-civic-saffron text-white text-xs font-bold hover:bg-orange-700"
              >
                Report in {region.city}
              </button>
            </div>
          </div>
        )}

        {!loading && visibleReports.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {visibleReports.map((report) => {
              const st = STATUS_STYLES[report.status] || STATUS_STYLES.Received;
              const sevClass = SEVERITY_STYLES[report.severity] || SEVERITY_STYLES.Medium;
              const isVoting = busyId === report.complaint_id;
              return (
                <article
                  key={report.complaint_id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-orange-300 transition space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-mono font-bold text-slate-600">
                            {report.complaint_id}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${sevClass}`}>
                            {report.severity}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatTimestamp(report.created_at)}
                          </span>
                        </div>
                        <h4 className="text-sm font-extrabold text-civic-navy mt-1">
                          {report.category}
                        </h4>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${st.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        {report.status}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-slate-700 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-civic-saffron shrink-0 mt-0.5" />
                      <span>{report.landmark || 'Location not set'}</span>
                    </p>

                    {report.raw_transcript && (
                      <p dir="auto" className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        “{report.raw_transcript}”
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isVoting}
                      aria-pressed={Boolean(report.has_upvoted)}
                      onClick={() => handleToggleVote(report)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-lg border text-xs font-bold transition ${
                        report.has_upvoted
                          ? 'bg-orange-50 border-orange-400 text-orange-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-orange-300 hover:text-orange-900'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{report.has_upvoted ? 'Supported' : 'Support issue'}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/80 font-mono text-[11px]">
                        {report.upvote_count || 0}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenDiscussion(report.complaint_id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-civic-navy" />
                      <span>{report.comment_count ? 'Join discussion' : 'Discuss'}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white font-mono text-[11px]">
                        {report.comment_count || 0}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
