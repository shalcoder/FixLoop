import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  MapPin,
  MessageCircle,
  Mic,
  Volume2,
  VolumeX,
} from 'lucide-react';
import CivicDemo from './components/CivicDemo.jsx';
import Community from './components/Community.jsx';
import HazardMap from './components/HazardMap.jsx';
import MyReports from './components/MyReports.jsx';
import VoiceReport from './components/VoiceReport.jsx';
import RegionalBackground from './components/regional/RegionalBackground.jsx';
import { DEFAULT_REGION, REGIONS } from './data/regions.js';
import { fetchComplaints, fetchHealth } from './utils/api.js';
import { LANGUAGE_OPTIONS, stopSpeechSynthesis } from './utils/speech.js';

const NAV_TABS = [
  { id: 'report', label: 'Voice Report', mobileLabel: 'Report', Icon: Mic },
  { id: 'reports', label: 'My Reports', mobileLabel: 'Reports', Icon: ClipboardList },
  { id: 'community', label: 'Community', mobileLabel: 'Voice', Icon: MessageCircle },
  { id: 'map', label: 'Map View', mobileLabel: 'Map', Icon: MapPin },
  { id: 'demo', label: 'Municipal Demo', mobileLabel: 'Civic', Icon: Building2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('report');
  const [language, setLanguage] = useState('auto');
  const [regionValue, setRegionValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem('fixloop-region');
      return REGIONS.some((item) => item.value === saved) ? saved : DEFAULT_REGION.value;
    } catch {
      return DEFAULT_REGION.value;
    }
  });
  const [preselectedCategory, setPreselectedCategory] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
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

  const selectedRegion = REGIONS.find((item) => item.value === regionValue) || DEFAULT_REGION;
  const pendingVerifyItems = complaints.filter((c) => c.status === 'Marked Resolved');
  const pendingVerifyCount = pendingVerifyItems.length;

  const handleRegionChange = (nextValue) => {
    setRegionValue(nextValue);
    try {
      window.localStorage.setItem('fixloop-region', nextValue);
    } catch {
      // Ignore storage error in restricted environments
    }
  };

  const handleToggleTts = () => {
    if (ttsEnabled) {
      stopSpeechSynthesis();
    }
    setTtsEnabled((prev) => !prev);
  };

  const handleSwitchTab = (tabId) => {
    stopSpeechSynthesis();
    setFocusedComplaintId(null);
    setShowNotifications(false);
    setActiveTab(tabId);
  };

  const handleNavigateWithTicket = (tabId, complaintId = null) => {
    stopSpeechSynthesis();
    setFocusedComplaintId(complaintId);
    setShowNotifications(false);
    setActiveTab(tabId);
  };

  const handleReportWithCategory = (category = '') => {
    stopSpeechSynthesis();
    setPreselectedCategory(category);
    setShowNotifications(false);
    setActiveTab('report');
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-civic-canvas text-civic-navy">
      {/* Regional Indian Monument Watermark Layer (from Regional UI Integration) */}
      <RegionalBackground key={selectedRegion.value} region={selectedRegion} />

      {/* Preset A + Orange Cultural Accent Header */}
      <header className="sticky top-0 z-30 bg-civic-navy text-white shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleSwitchTab('report')}
              className="flex items-center gap-2.5 text-left"
              aria-label="FixLoop home"
            >
              <span className="brand-mark" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight leading-none">
                  fixloop<span className="text-[#f48c36]">.</span>
                </h1>
                <p className="text-xs text-slate-300 mt-0.5">
                  9-Language Voice Civic Road Repair
                </p>
              </div>
            </button>

            {/* Regional Indian State/UT Watermark Switcher */}
            <label
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 hover:border-orange-400/70 text-xs cursor-pointer transition"
              title={`Monument watermark: ${selectedRegion.landmark}`}
            >
              <MapPin className="w-3.5 h-3.5 text-[#f48c36] shrink-0" />
              <select
                aria-label="Select your Indian city or region"
                value={regionValue}
                onChange={(e) => handleRegionChange(e.target.value)}
                className="bg-transparent text-slate-100 font-bold text-xs outline-none cursor-pointer max-w-[120px] sm:max-w-[170px]"
              >
                {REGIONS.map((r) => (
                  <option key={r.value} value={r.value} className="text-slate-900 bg-white">
                    {r.city}, {r.state}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Language Selector + Notifications + TTS Toggle */}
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

            {/* City Updates Notification Bell Popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="City updates notifications"
                onClick={() => setShowNotifications((prev) => !prev)}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 transition"
              >
                <Bell className="w-4 h-4" />
                {pendingVerifyCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#f48c36]" />
                )}
              </button>
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xl p-4 z-50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <strong className="text-xs font-extrabold uppercase tracking-wider text-civic-navy">
                      City Updates
                    </strong>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs text-slate-600">
                    {pendingVerifyCount > 0
                      ? `${pendingVerifyCount} repair${pendingVerifyCount > 1 ? 's are' : ' is'} waiting for your confirmation.`
                      : 'You are all caught up on city updates.'}
                  </p>
                  {pendingVerifyItems.slice(0, 3).map((item) => (
                    <button
                      key={item.complaint_id}
                      type="button"
                      onClick={() => handleNavigateWithTicket('reports', item.complaint_id)}
                      className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-left text-xs font-bold text-orange-950 transition"
                    >
                      <CheckCircle2 className="w-4 h-4 text-civic-saffron shrink-0" />
                      <span className="truncate">
                        {item.complaint_id} · Confirm {item.category}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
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
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 pb-24 md:pb-8">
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
            preselectedCategory={preselectedCategory}
            selectedRegion={selectedRegion}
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

        {activeTab === 'community' && (
          <Community
            region={selectedRegion}
            onOpenReportWithCategory={handleReportWithCategory}
            onOpenDiscussion={(cid) => handleNavigateWithTicket('reports', cid)}
          />
        )}

        {activeTab === 'map' && (
          <HazardMap
            complaints={complaints}
            loading={loadingComplaints}
            focusedComplaintId={focusedComplaintId}
            selectedRegion={selectedRegion}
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
        <div className="grid grid-cols-5">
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
