import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  ClipboardList,
  MapPin,
  Mic,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import CivicDemo from './components/CivicDemo.jsx';
import HazardMap from './components/HazardMap.jsx';
import MyReports from './components/MyReports.jsx';
import VoiceReport from './components/VoiceReport.jsx';
import { fetchComplaints, fetchHealth } from './utils/api.js';
import { LANGUAGE_OPTIONS, stopSpeechSynthesis } from './utils/speech.js';

const NAV_TABS = [
  { id: 'report', label: 'Voice Report', mobileLabel: 'Report', Icon: Mic },
  { id: 'reports', label: 'My Reports', mobileLabel: 'Reports', Icon: ClipboardList },
  { id: 'map', label: 'Map View', mobileLabel: 'Map', Icon: MapPin },
  { id: 'demo', label: 'Municipal Demo', mobileLabel: 'Civic', Icon: Building2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('report');
  const [language, setLanguage] = useState('auto');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [health, setHealth] = useState({
    engine: 'built-in',
    badge: 'Key not set — running built-in multilingual engine',
    banner: 'Simulated Municipal Demo · Built-in Multilingual Engine Active',
    local_ml_loaded: true,
    sarvam_configured: false,
    gemini_configured: false,
  });
  const [complaints, setComplaints] = useState([]);
  const [loadingComplaints, setLoadingComplaints] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [focusedComplaintId, setFocusedComplaintId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      setLoadError('');
      const [healthData, listData] = await Promise.all([
        fetchHealth().catch(() => null),
        fetchComplaints(),
      ]);
      if (healthData) {
        setHealth(healthData);
      }
      setComplaints(listData.complaints || []);
    } catch (err) {
      setLoadError(err.message || 'Unable to connect to FixLoop backend.');
    } finally {
      setLoadingComplaints(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    document.documentElement.lang = language === 'auto' ? 'en-IN' : language;
  }, [language]);

  const pendingVerifyCount = complaints.filter((c) => c.status === 'Marked Resolved').length;

  const handleToggleTts = () => {
    if (ttsEnabled) {
      stopSpeechSynthesis();
    }
    setTtsEnabled((prev) => !prev);
  };

  const handleSwitchTab = (tabId) => {
    stopSpeechSynthesis();
    setFocusedComplaintId(null);
    setActiveTab(tabId);
  };

  const handleNavigateWithTicket = (tabId, complaintId = null) => {
    stopSpeechSynthesis();
    setFocusedComplaintId(complaintId);
    setActiveTab(tabId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-civic-canvas text-civic-navy">
      {/* Preset A Header */}
      <header className="sticky top-0 z-30 bg-civic-navy text-white shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-civic-saffron flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight leading-none">FixLoop</h1>
              <p className="text-xs text-slate-300 mt-0.5">
                9-Language Voice Civic Road Repair
              </p>
            </div>
          </div>

          {/* Language Selector + TTS Toggle */}
          <div className="flex items-center gap-2 flex-wrap max-w-full">
            <div
              role="group"
              aria-label="Language selector"
              className="inline-flex flex-wrap rounded-xl bg-slate-900/90 p-1 border border-slate-700 gap-0.5"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLanguage(opt.id)}
                    title={opt.hint}
                    className={`px-2.5 py-1.5 min-h-[36px] text-xs font-bold rounded-lg transition ${
                      active
                        ? 'bg-civic-saffron text-white shadow-sm'
                        : 'text-slate-200 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleTts}
              aria-label={ttsEnabled ? 'Mute voice replies' : 'Enable voice replies'}
              title={ttsEnabled ? 'Voice read-back ON' : 'Voice read-back MUTED'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-bold border transition ${
                ttsEnabled
                  ? 'bg-emerald-900/60 border-emerald-400/60 text-emerald-100'
                  : 'bg-slate-800 border-slate-600 text-slate-300'
              }`}
            >
              {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{ttsEnabled ? 'Voice On' : 'Muted'}</span>
            </button>
          </div>
        </div>

        {/* Status Indicator Strip */}
        <div className="bg-slate-950/90 border-t border-slate-800 px-3 sm:px-6 py-1.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-amber-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {health.banner}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {health.local_ml_loaded && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-700 text-emerald-200 font-semibold">
                  Offline ML Ready
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-600 text-slate-200 font-medium">
                {health.badge}
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Tab Bar */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:block bg-white text-slate-800 border-b border-slate-200"
        >
          <div className="max-w-7xl mx-auto px-6 flex gap-2">
            {NAV_TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleSwitchTab(id)}
                  className={`relative flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition ${
                    active
                      ? 'border-civic-saffron text-civic-navy bg-orange-50/70'
                      : 'border-transparent text-slate-600 hover:text-civic-navy hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                  {id === 'reports' && pendingVerifyCount > 0 && (
                    <span className="ml-1 px-2 py-0.5 text-xs font-bold rounded-full bg-sky-700 text-white">
                      {pendingVerifyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 pb-24 md:pb-8">
        {loadError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 flex items-center justify-between gap-3"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadData}
              className="px-3.5 py-1.5 rounded-lg bg-civic-crimson text-white font-bold text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {activeTab === 'report' && (
          <VoiceReport
            language={language}
            ttsEnabled={ttsEnabled}
            sarvamConfigured={Boolean(health.sarvam_configured)}
            onComplaintSubmitted={async (ticket) => {
              await loadData();
              setFocusedComplaintId(ticket.complaint_id);
            }}
            onNavigate={handleNavigateWithTicket}
          />
        )}

        {activeTab === 'reports' && (
          <MyReports
            complaints={complaints}
            loading={loadingComplaints}
            language={language}
            ttsEnabled={ttsEnabled}
            sarvamConfigured={Boolean(health.sarvam_configured)}
            focusedComplaintId={focusedComplaintId}
            onRefresh={loadData}
          />
        )}

        {activeTab === 'map' && (
          <HazardMap
            complaints={complaints}
            loading={loadingComplaints}
            focusedComplaintId={focusedComplaintId}
            onInspectInReports={(cid) => handleNavigateWithTicket('reports', cid)}
            onAdvanceInDemo={(cid) => handleNavigateWithTicket('demo', cid)}
          />
        )}

        {activeTab === 'demo' && (
          <CivicDemo
            complaints={complaints}
            loading={loadingComplaints}
            focusedComplaintId={focusedComplaintId}
            onRefresh={loadData}
            onOpenVerify={(cid) => handleNavigateWithTicket('reports', cid)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-300 shadow-lg pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {NAV_TABS.map(({ id, mobileLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSwitchTab(id)}
                className={`relative flex flex-col items-center justify-center min-h-[56px] py-2 px-1 text-xs font-bold transition ${
                  active ? 'text-civic-saffron bg-orange-50' : 'text-slate-700'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span>{mobileLabel}</span>
                {id === 'reports' && pendingVerifyCount > 0 && (
                  <span className="absolute top-1.5 right-4 px-1.5 py-0.5 text-[11px] leading-none font-extrabold rounded-full bg-sky-700 text-white">
                    {pendingVerifyCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
