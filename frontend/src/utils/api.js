/** Centralized API client for FixLoop FastAPI endpoints. */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function mediaUrl(path) {
  if (!path) return '';
  if (/^(https?:|blob:|data:)/i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

async function requestJson(url, options = {}) {
  const targetUrl = url.startsWith('/') ? `${API_BASE}${url}` : url;
  const response = await fetch(targetUrl, options);
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json')
    ? await response.json()
    : { detail: await response.text() };

  if (!response.ok) {
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : Array.isArray(body?.detail)
          ? body.detail.map((item) => item.msg || JSON.stringify(item)).join('; ')
          : `Request failed with status ${response.status}`;
    const err = new Error(detail);
    err.status = response.status;
    throw err;
  }
  return body;
}

export function fetchHealth() {
  return requestJson('/api/health');
}

export function parseVoiceTranscript({ transcript, language = 'auto', confidence = 1.0, currentSlots = {} }) {
  return requestJson('/api/voice/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      language,
      confidence,
      current_slots: currentSlots,
    }),
  });
}

export function queryVoiceStatus({ transcript, language = 'auto', complaintId = null }) {
  return requestJson('/api/voice/status-query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      language,
      complaint_id: complaintId,
    }),
  });
}

export function transcribeAudioWithSarvam({ audioBlob, language = 'auto' }) {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'recording.webm');
  formData.append('language', language);
  return requestJson('/api/voice/transcribe', {
    method: 'POST',
    body: formData,
  });
}

export function synthesizeSpeechWithSarvam({ text, language = 'en-IN' }) {
  return requestJson('/api/voice/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
}

export function fetchNearbyComplaints({ lat, lng, radiusM = 50, language = 'auto' }) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius_m: String(radiusM),
    language,
  });
  return requestJson(`/api/complaints/nearby?${params.toString()}`);
}

export function fetchComplaints({ status = '', category = '', language = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (category) params.set('category', category);
  if (language) params.set('language', language);
  if (search) params.set('search', search);
  const query = params.toString();
  return requestJson(`/api/complaints${query ? `?${query}` : ''}`);
}

export function submitComplaint({
  rawTranscript,
  language,
  category,
  severity,
  latitude,
  longitude,
  landmark,
  mergeIntoId = null,
  photoFile = null,
}) {
  if (photoFile) {
    const formData = new FormData();
    formData.append('raw_transcript', rawTranscript);
    formData.append('language', language || 'auto');
    if (category) formData.append('category', category);
    if (severity) formData.append('severity', severity);
    if (latitude != null) formData.append('latitude', String(latitude));
    if (longitude != null) formData.append('longitude', String(longitude));
    if (landmark) formData.append('landmark', landmark);
    if (mergeIntoId) formData.append('merge_into_id', mergeIntoId);
    formData.append('photo', photoFile);
    return requestJson('/api/complaints', {
      method: 'POST',
      body: formData,
    });
  }

  return requestJson('/api/complaints', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      raw_transcript: rawTranscript,
      language: language || 'auto',
      category,
      severity,
      latitude,
      longitude,
      landmark,
      merge_into_id: mergeIntoId,
    }),
  });
}

export function advanceComplaintStatus(complaintId, newStatus) {
  return requestJson(`/api/complaints/${encodeURIComponent(complaintId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ new_status: newStatus }),
  });
}

export function verifyComplaintStatus(complaintId, { confirmed, reopenNote = '', photoFile = null }) {
  if (photoFile) {
    const formData = new FormData();
    formData.append('confirmed', confirmed ? 'true' : 'false');
    if (reopenNote) formData.append('reopen_note', reopenNote);
    formData.append('photo', photoFile);
    return requestJson(`/api/complaints/${encodeURIComponent(complaintId)}/verify`, {
      method: 'POST',
      body: formData,
    });
  }

  return requestJson(`/api/complaints/${encodeURIComponent(complaintId)}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      confirmed,
      reopen_note: reopenNote || null,
    }),
  });
}

export function getVoterId() {
  const key = 'fixloop-voter-id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const voterId =
      window.crypto?.randomUUID?.() || `voter-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(key, voterId);
    return voterId;
  } catch {
    return 'anonymous-session';
  }
}

export function fetchCommunity(voterId = getVoterId()) {
  return requestJson('/api/community', {
    headers: { 'X-Voter-ID': voterId },
  });
}

export function toggleComplaintUpvote(complaintId, currentlyUpvoted, voterId = getVoterId()) {
  return requestJson(`/api/complaints/${encodeURIComponent(complaintId)}/upvote`, {
    method: currentlyUpvoted ? 'DELETE' : 'PUT',
    headers: { 'X-Voter-ID': voterId },
  });
}

export function fetchComplaintDiscussion(complaintId, voterId = getVoterId()) {
  return requestJson(`/api/complaints/${encodeURIComponent(complaintId)}/discussion`, {
    headers: { 'X-Voter-ID': voterId },
  });
}

export function postComplaintComment(complaintId, message, author = 'Neighbour') {
  return requestJson(`/api/complaints/${encodeURIComponent(complaintId)}/discussion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, author }),
  });
}
