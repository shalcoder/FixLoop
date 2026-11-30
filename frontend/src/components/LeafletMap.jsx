import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function statusColor(status, severity) {
  if (status === "Marked Resolved" || status === "Verified Resolved") return "#1b4d3e";
  if (status === "Under Review" || status === "Assigned" || status === "Work in Progress") return "#2d6a9f";
  if (severity === "High" || status === "Reopened") return "#c94a38";
  return "#d97745";
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function regionCenter(region) {
  if (!region?.bounds || region.bounds.length !== 4) return [13.0827, 80.2707];
  const [minLat, maxLat, minLng, maxLng] = region.bounds;
  return [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
}

export function LeafletComplaintsMap({ complaints, region, loading, onOpenTicket }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const onOpenTicketRef = useRef(onOpenTicket);
  onOpenTicketRef.current = onOpenTicket;

  const locatedSignature = complaints
    .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude))
    .map((item) => `${item.complaint_id}:${item.status}:${item.severity}:${item.latitude}:${item.longitude}`)
    .join("|");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const center = regionCenter(region);
    const map = L.map(containerRef.current, {
      center,
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const located = complaints.filter(
      (item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude),
    );

    if (located.length > 0) {
      const latLngs = [];
      located.forEach((item) => {
        const color = statusColor(item.status, item.severity);
        const isHigh = item.severity === "High" && item.status !== "Verified Resolved";
        const icon = L.divIcon({
          className: "fixloop-leaflet-marker-wrap",
          html: `<span class="fixloop-leaflet-marker ${isHigh ? "is-high" : ""}" style="--pin-color:${color}"><i></i></span>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        const marker = L.marker([item.latitude, item.longitude], {
          icon,
          title: `${item.category} · ${item.landmark}`,
        });
        marker.bindTooltip(
          `<strong>${escapeHtml(item.category)}</strong><br/>${escapeHtml(item.landmark)}<br/><small>${escapeHtml(item.complaint_id)} · ${escapeHtml(item.status)}</small>`,
          { direction: "top", offset: [0, -10] },
        );
        marker.on("click", () => onOpenTicketRef.current(item));
        marker.addTo(layer);
        latLngs.push([item.latitude, item.longitude]);
      });

      if (latLngs.length === 1) {
        map.setView(latLngs[0], 14, { animate: false });
      } else {
        map.fitBounds(L.latLngBounds(latLngs), { padding: [44, 44], maxZoom: 14 });
      }
    } else {
      map.setView(regionCenter(region), 12, { animate: false });
    }
  }, [locatedSignature, region.value]);

  const locatedCount = complaints.filter(
    (item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude),
  ).length;

  return (
    <div className="leaflet-map-shell">
      <div ref={containerRef} className="leaflet-map-canvas" aria-label={`Interactive map of ${region.city}`} />
      {!locatedCount && !loading && (
        <div className="map-empty">No report locations in {region.city} yet</div>
      )}
      <div className="map-legend">
        <span><i className="legend-open" /> Open</span>
        <span><i className="legend-progress" /> In progress</span>
        <span><i className="legend-resolved" /> Resolved</span>
      </div>
    </div>
  );
}

export function LeafletPinPicker({ latitude, longitude, region, onPick }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const hasCoords = Number.isFinite(latitude) && Number.isFinite(longitude);
    const initial = hasCoords ? [latitude, longitude] : regionCenter(region);
    const map = L.map(containerRef.current, {
      center: initial,
      zoom: hasCoords ? 15 : 12,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    const icon = L.divIcon({
      className: "fixloop-leaflet-marker-wrap",
      html: `<span class="fixloop-leaflet-marker is-picker" style="--pin-color:#1b4d3e"><i></i></span>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    const marker = L.marker(initial, { icon, draggable: true }).addTo(map);
    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onPickRef.current(pos.lat, pos.lng);
    });
    map.on("click", (event) => {
      const { lat, lng } = event.latlng;
      marker.setLatLng([lat, lng]);
      onPickRef.current(lat, lng);
    });

    mapRef.current = map;
    markerRef.current = marker;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.panTo([latitude, longitude], { animate: true });
    }
  }, [latitude, longitude]);

  return (
    <div className="pin-picker-wrap">
      <div ref={containerRef} className="pin-picker-canvas" aria-label="Pin location picker map" />
      <small className="pin-picker-hint">Click anywhere on the map or drag the pin to fine-tune the exact spot.</small>
    </div>
  );
}
