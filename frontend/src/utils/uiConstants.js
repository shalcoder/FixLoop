/** Shared Preset A (Civic Pulse Studio) WCAG AA+ tokens and domain labels. */

export const CATEGORIES = [
  'Pothole',
  'Waterlogging',
  'Open Manhole',
  'Broken Road Edge',
  'Streetlight',
];

export const SEVERITIES = ['High', 'Medium', 'Low'];

export const STATUS_STYLES = {
  Received: {
    badge: 'bg-red-100 text-red-900 border-red-300',
    dot: 'bg-red-700',
    pinColor: '#B91C1C',
  },
  'Under Review': {
    badge: 'bg-amber-100 text-amber-950 border-amber-300',
    dot: 'bg-amber-700',
    pinColor: '#B45309',
  },
  Assigned: {
    badge: 'bg-orange-100 text-orange-950 border-orange-300',
    dot: 'bg-orange-700',
    pinColor: '#B45309',
  },
  'Work in Progress': {
    badge: 'bg-amber-100 text-amber-950 border-amber-400',
    dot: 'bg-amber-700',
    pinColor: '#B45309',
  },
  'Marked Resolved': {
    badge: 'bg-sky-100 text-sky-950 border-sky-300',
    dot: 'bg-sky-700',
    pinColor: '#B45309',
  },
  'Verified Resolved': {
    badge: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    dot: 'bg-emerald-700',
    pinColor: '#047857',
  },
  Reopened: {
    badge: 'bg-red-100 text-red-950 border-red-400',
    dot: 'bg-red-700',
    pinColor: '#B91C1C',
  },
};

export const SEVERITY_STYLES = {
  High: 'bg-civic-crimson text-white',
  Medium: 'bg-civic-amber text-white',
  Low: 'bg-slate-700 text-white',
};

export const LANGUAGE_LABELS = {
  'hi-IN': 'हिंदी (Hindi)',
  hinglish: 'Hinglish',
  'ta-IN': 'தமிழ் (Tamil)',
  tanglish: 'Tanglish',
  'mr-IN': 'मराठी (Marathi)',
  minglish: 'Marathi-Eng',
  'kn-IN': 'ಕನ್ನಡ (Kannada)',
  kanglish: 'Kanglish',
  'te-IN': 'తెలుగు (Telugu)',
  tenglish: 'Tenglish',
  'gu-IN': 'ગુજરાતી (Gujarati)',
  gujlish: 'Gujlish',
  'en-IN': 'English (IN)',
};

export function getMarkerColor(complaint) {
  if (complaint.status === 'Verified Resolved') {
    return '#047857'; // Green: Verified Resolved
  }
  if (
    complaint.status === 'Under Review' ||
    complaint.status === 'Assigned' ||
    complaint.status === 'Work in Progress' ||
    complaint.status === 'Marked Resolved'
  ) {
    return '#B45309'; // Amber: In Progress / Awaiting Verify
  }
  return '#B91C1C'; // Red: High / Open (Received / Reopened)
}

export function formatTimestamp(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}
