import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { ArrowRight, Compass, MapPin, Users } from 'lucide-react';
import { regionCenter } from '../data/regions.js';
import { mediaUrl } from '../utils/api.js';
import {
  LANGUAGE_LABELS,
  SEVERITY_STYLES,
  STATUS_STYLES,
  formatTimestamp,
  getMarkerColor,
} from '../utils/uiConstants.js';

export default function HazardMap({
  complaints,
  loading,
  focusedComplaintId,
  selectedRegion = null,
  onInspectInReports,
  onAdvanceInDemo,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [colorFilter, setColorFilter] = useState('all'); // 'all' | 'open' | 'progress' | 'verified'
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [tileWarning, setTileWarning] = useState(false);

  const visibleComplaints = useMemo(() => {
    return complaints.filter((item) => {
      const color = getMarkerColor(item);
      if (colorFilter === 'open') return color === '#B91C1C';
      if (colorFilter === 'progress') return color === '#B45309';
      if (colorFilter === 'verified') return color === '#047857';
      return true;
    });
  }, [complaints, colorFilter]);

  // Keep selectedTicket synchronized with visible complaints & focusedComplaintId
  useEffect(() => {
    if (focusedComplaintId) {
      const found = visibleComplaints.find((c) => c.complaint_id === focusedComplaintId);
      if (found) {
        setSelectedTicket(found);
        return;
      }
    }
    setSelectedTicket((prev) => {
      if (prev) {
        const refreshed = visibleComplaints.find((c) => c.complaint_id === prev.complaint_id);
        if (refreshed) return refreshed;
      }
      return visibleComplaints[0] || null;
    });
  }, [visibleComplaints, focusedComplaintId]);

  // Initialize Leaflet map once container is mounted (fixes loading===true race)
  useEffect(() => {
    if (loading || !mapContainerRef.current || mapRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: [13.035, 80.234],
      zoom: 12,
    });

    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    tiles.on('tileerror', () => setTileWarning(true));
    tiles.addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [loading]);

  // Render markers without resetting pan/zoom on pin clicks; offset overlapping pins cleanly
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // Detect overlapping pins (~25m) and spiral-offset so every pin stays clickable
    const coordCounts = new Map();
    visibleComplaints.forEach((item) => {
      const bucket = `${Number(item.latitude).toFixed(4)},${Number(item.longitude).toFixed(4)}`;
      const idx = coordCounts.get(bucket) || 0;
      coordCounts.set(bucket, idx + 1);

      let displayLat = Number(item.latitude);
      let displayLng = Number(item.longitude);
      if (idx > 0) {
        const angle = (idx * 2 * Math.PI) / 6;
        displayLat += 0.00018 * Math.cos(angle);
        displayLng += 0.00018 * Math.sin(angle);
      }

      const color = getMarkerColor(item);
      const count = item.support_count || 1;
      const isSelected = selectedTicket?.complaint_id === item.complaint_id;

      const size = isSelected ? 40 : 34;
      const iconHtml = `
        <button type="button" aria-label="${item.complaint_id} ${item.category} (${item.status})" style="
          display:flex;
          align-items:center;
          justify-content:center;
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${color};
          color:#ffffff;
          font-weight:800;
          font-size:12px;
          border:${isSelected ? '3px solid #0B1D33' : '2.5px solid #ffffff'};
          box-shadow:0 3px 10px rgba(11,29,51,0.35);
          cursor:pointer;
        ">${count}</button>
      `;

      const icon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([displayLat, displayLng], { icon });
      marker.bindTooltip(
        `${item.complaint_id} · ${item.category} (${item.status})`,
        { direction: 'top', offset: [0, -16] }
      );
      marker.on('click', () => {
        setSelectedTicket(item);
      });
      marker.addTo(layer);
    });
  }, [visibleComplaints, selectedTicket]);

  // Fit bounds ONLY on filter change, initial load, or explicit focusedComplaintId navigation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || visibleComplaints.length === 0) return;

    if (focusedComplaintId) {
      const target = visibleComplaints.find((c) => c.complaint_id === focusedComplaintId);
      if (target) {
        map.setView([target.latitude, target.longitude], 16);
        return;
      }
    }

    const bounds = visibleComplaints.map((c) => [c.latitude, c.longitude]);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }, [colorFilter, focusedComplaintId, loading, complaints.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      {/* Map Legend & Filter Header */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-civic-crimson inline-block" />
            High / Open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-civic-amber inline-block" />
            In Progress / Awaiting Verify
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-civic-emerald inline-block" />
            Verified Resolved
          </span>
          <span className="text-slate-600 font-normal">
            (Pin number = merged citizen reports)
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Map status filters">
          {[
            { id: 'all', label: `All (${complaints.length})` },
            { id: 'open', label: 'Open / High' },
            { id: 'progress', label: 'In Progress' },
            { id: 'verified', label: 'Verified Fixed' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={colorFilter === tab.id}
              onClick={() => setColorFilter(tab.id)}
              className={`px-3 min-h-[38px] rounded-xl text-xs font-bold border transition ${
                colorFilter === tab.id
                  ? 'bg-civic-navy text-white border-civic-navy'
                  : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {selectedRegion && (
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (map) map.flyTo(regionCenter(selectedRegion), 12, { duration: 0.7 });
              }}
              title={`Center map on ${selectedRegion.city}`}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-bold border border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100 transition"
            >
              <Compass className="w-3.5 h-3.5 text-civic-saffron" />
              Center: {selectedRegion.city}
            </button>
          )}
        </div>
      </section>

      {tileWarning && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2 text-xs text-amber-950">
          OpenStreetMap tiles could not load (offline or blocked) — pin coordinates and inspector still work normally.
        </div>
      )}

      {/* Interactive OpenStreetMap + Selected Pin Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="h-[400px] lg:h-[520px] flex items-center justify-center text-sm text-slate-600">
              Loading OpenStreetMap hazard pins...
            </div>
          ) : (
            <div ref={mapContainerRef} className="w-full h-[400px] sm:h-[460px] lg:h-[520px]" />
          )}
        </div>

        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            Selected Hazard Inspector
          </h2>

          {!selectedTicket ? (
            <p className="text-sm text-slate-600">
              Tap any colored pin on the map to inspect the complaint transcript, cluster count, and lifecycle actions.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-extrabold font-mono text-civic-navy">
                  {selectedTicket.complaint_id}
                </span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    (STATUS_STYLES[selectedTicket.status] || STATUS_STYLES.Received).badge
                  }`}
                >
                  {selectedTicket.status}
                </span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    SEVERITY_STYLES[selectedTicket.severity] || SEVERITY_STYLES.Medium
                  }`}
                >
                  {selectedTicket.severity}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900">{selectedTicket.category}</h3>
                <p className="text-xs text-slate-700 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-civic-saffron shrink-0" />
                  {selectedTicket.landmark}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1.5">
                <p className="font-bold text-slate-700">
                  {LANGUAGE_LABELS[selectedTicket.language] || selectedTicket.language}
                </p>
                <p
                  dir="auto"
                  className="text-slate-900 text-sm leading-relaxed border-s-2 border-slate-300 ps-2.5"
                >
                  “{selectedTicket.raw_transcript}”
                </p>
                <p className="text-slate-600 pt-1">
                  Updated: {formatTimestamp(selectedTicket.updated_at)}
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Users className="w-4 h-4 text-civic-navy" />
                <span>
                  {selectedTicket.support_count} citizen{' '}
                  {selectedTicket.support_count === 1 ? 'report' : 'merged reports'}
                </span>
              </div>

              {selectedTicket.photo_url && (
                <img
                  src={mediaUrl(selectedTicket.photo_url)}
                  alt={selectedTicket.landmark}
                  className="w-full h-36 object-cover rounded-xl border border-slate-200"
                />
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onInspectInReports(selectedTicket.complaint_id)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-civic-navy text-white text-xs sm:text-sm font-bold hover:bg-slate-800"
                >
                  Open in My Reports
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onAdvanceInDemo(selectedTicket.complaint_id)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-xs sm:text-sm font-bold hover:bg-amber-200"
                >
                  Advance in Municipal Demo
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
