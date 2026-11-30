import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Compass,
  Construction,
  Droplets,
  FileCheck2,
  Filter,
  LocateFixed,
  MapPin,
  Mic,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Siren,
  Sparkles,
  Upload,
  Volume2,
  Waves,
  ThumbsUp,
  X,
} from "lucide-react";
import RegionalBackground from "./components/regional/RegionalBackground.jsx";
import RegionalMonumentArt from "./components/regional/RegionalMonumentArt.jsx";
import { SplashMandala, SplashSkyline } from "./components/hero/SplashArtwork.jsx";
import WarliCommunityArt from "./components/hero/WarliCommunityArt.jsx";
import { LeafletComplaintsMap, LeafletPinPicker, regionCenter } from "./components/LeafletMap.jsx";
import { VoiceStatusChecker } from "./components/VoiceStatusChecker.jsx";
import { CameraCaptureModal } from "./components/CameraCaptureModal.jsx";

const LANGUAGES = [
  { value: "auto", label: "Auto detect" },
  { value: "en-IN", label: "English" },
  { value: "hi-IN", label: "हिन्दी (Hindi)" },
  { value: "hinglish", label: "Hinglish" },
  { value: "ta-IN", label: "தமிழ் (Tamil)" },
  { value: "tanglish", label: "Tanglish" },
  { value: "mr-IN", label: "मराठी (Marathi)" },
  { value: "minglish", label: "Marathi-Eng" },
  { value: "kn-IN", label: "ಕನ್ನಡ (Kannada)" },
  { value: "kanglish", label: "Kanglish" },
  { value: "te-IN", label: "తెలుగు (Telugu)" },
  { value: "tenglish", label: "Tenglish" },
  { value: "gu-IN", label: "ગુજરાતી (Gujarati)" },
  { value: "gujlish", label: "Gujlish" },
];

const SPEECH_LOCALE_MAP = {
  auto: "en-IN",
  hinglish: "hi-IN",
  tanglish: "ta-IN",
  minglish: "mr-IN",
  kanglish: "kn-IN",
  tenglish: "te-IN",
  gujlish: "gu-IN",
};

function toSpeechLocale(lang) {
  return SPEECH_LOCALE_MAP[lang] || lang || "en-IN";
}

const CATEGORIES = [
  { name: "Pothole", icon: Construction, color: "orange" },
  { name: "Waterlogging", icon: Droplets, color: "blue" },
  { name: "Open Manhole", icon: Siren, color: "red" },
  { name: "Broken Road Edge", icon: Waves, color: "olive" },
  { name: "Streetlight", icon: Radio, color: "yellow" },
];

const REGIONS = [
  { value: "Amaravati, Andhra Pradesh", city: "Amaravati", state: "Andhra Pradesh", landmark: "Amaravati Stupa", art: "stupa", bounds: [16.2, 16.9, 80.1, 80.8], accent: "#79a687", areas: ["Amaravati", "Vijayawada"] },
  { value: "Itanagar, Arunachal Pradesh", city: "Itanagar", state: "Arunachal Pradesh", landmark: "Ita Fort", art: "fort", bounds: [26.8, 27.5, 93.3, 94.0], accent: "#a6aa79", areas: ["Itanagar", "Naharlagun"] },
  { value: "Guwahati, Assam", city: "Guwahati", state: "Assam", landmark: "Kamakhya Temple", art: "temple", bounds: [25.8, 26.5, 91.4, 92.1], accent: "#78a6a0", areas: ["Guwahati", "Dispur"] },
  { value: "Patna, Bihar", city: "Patna", state: "Bihar", landmark: "Golghar", art: "dome", bounds: [25.3, 26.0, 84.8, 85.5], accent: "#b18d68", areas: ["Patna", "Bankipore"] },
  { value: "Raipur, Chhattisgarh", city: "Raipur", state: "Chhattisgarh", landmark: "Bastar Palace", art: "palace", bounds: [20.9, 21.6, 81.3, 82.0], accent: "#9b9c68", areas: ["Raipur", "Naya Raipur"] },
  { value: "Panaji, Goa", city: "Panaji", state: "Goa", landmark: "Basilica of Bom Jesus", art: "church", bounds: [15.2, 15.9, 73.5, 74.2], accent: "#70a8a0", areas: ["Panaji", "Old Goa"] },
  { value: "Ahmedabad, Gujarat", city: "Ahmedabad", state: "Gujarat", landmark: "Adalaj Stepwell", art: "stepwell", bounds: [22.7, 23.4, 72.2, 72.9], accent: "#c59a5e", areas: ["Ahmedabad", "Gandhinagar"] },
  { value: "Gurugram, Haryana", city: "Gurugram", state: "Haryana", landmark: "Sultanpur Gate", art: "gateway", bounds: [28.2, 28.7, 76.7, 77.3], accent: "#8eaa76", areas: ["Gurugram", "Faridabad"] },
  { value: "Shimla, Himachal Pradesh", city: "Shimla", state: "Himachal Pradesh", landmark: "Viceregal Lodge", art: "colonial", bounds: [30.8, 31.4, 76.9, 77.5], accent: "#7998a4", areas: ["Shimla", "The Ridge"] },
  { value: "Ranchi, Jharkhand", city: "Ranchi", state: "Jharkhand", landmark: "Jagannath Temple", art: "temple", bounds: [23.0, 23.7, 85.0, 85.7], accent: "#9b9b70", areas: ["Ranchi", "Hatia"] },
  { value: "Mysuru, Karnataka", city: "Mysuru", state: "Karnataka", landmark: "Mysore Palace", art: "palace", bounds: [12.0, 12.7, 76.3, 77.0], accent: "#c39a61", areas: ["Mysuru", "Chamundi Hill"] },
  { value: "Thiruvananthapuram, Kerala", city: "Thiruvananthapuram", state: "Kerala", landmark: "Padmanabhaswamy Temple", art: "temple", bounds: [8.2, 8.9, 76.6, 77.3], accent: "#63a194", areas: ["Thiruvananthapuram", "Kovalam"] },
  { value: "Bhopal, Madhya Pradesh", city: "Bhopal", state: "Madhya Pradesh", landmark: "Sanchi Stupa", art: "stupa", bounds: [22.9, 23.6, 77.0, 77.8], accent: "#a6a26b", areas: ["Bhopal", "Sanchi"] },
  { value: "Mumbai, Maharashtra", city: "Mumbai", state: "Maharashtra", landmark: "Gateway of India & CSMT", art: "mumbai", bounds: [18.7, 19.5, 72.6, 73.2], accent: "#d1a063", areas: ["Colaba", "Fort", "Churchgate"] },
  { value: "Imphal, Manipur", city: "Imphal", state: "Manipur", landmark: "Kangla Fort", art: "fort", bounds: [24.5, 25.2, 93.6, 94.3], accent: "#82a58b", areas: ["Imphal", "Kangla"] },
  { value: "Shillong, Meghalaya", city: "Shillong", state: "Meghalaya", landmark: "Shillong Cathedral", art: "church", bounds: [25.2, 25.9, 91.5, 92.2], accent: "#719d9b", areas: ["Shillong", "Laitumkhrah"] },
  { value: "Aizawl, Mizoram", city: "Aizawl", state: "Mizoram", landmark: "Solomon's Temple", art: "temple", bounds: [23.4, 24.1, 92.4, 93.1], accent: "#9b9b78", areas: ["Aizawl", "Durtlang"] },
  { value: "Kohima, Nagaland", city: "Kohima", state: "Nagaland", landmark: "Kohima War Cemetery", art: "monument", bounds: [25.3, 26.0, 93.8, 94.5], accent: "#a08e71", areas: ["Kohima", "Kisama"] },
  { value: "Konark, Odisha", city: "Konark", state: "Odisha", landmark: "Konark Sun Temple", art: "sun", bounds: [19.5, 20.2, 85.7, 86.4], accent: "#c28d58", areas: ["Konark", "Puri"] },
  { value: "Amritsar, Punjab", city: "Amritsar", state: "Punjab", landmark: "Golden Temple", art: "domed", bounds: [31.3, 32.0, 74.5, 75.2], accent: "#c7a263", areas: ["Amritsar", "Hall Bazaar"] },
  { value: "Jaipur, Rajasthan", city: "Jaipur", state: "Rajasthan", landmark: "Hawa Mahal", art: "hawa", bounds: [26.6, 27.3, 75.4, 76.1], accent: "#c68466", areas: ["Jaipur", "Pink City"] },
  { value: "Gangtok, Sikkim", city: "Gangtok", state: "Sikkim", landmark: "Rumtek Monastery", art: "monastery", bounds: [27.0, 27.7, 88.3, 89.0], accent: "#7ca18b", areas: ["Gangtok", "Rumtek"] },
  { value: "Chennai, Tamil Nadu", city: "Chennai", state: "Tamil Nadu", landmark: "Kapaleeshwarar Temple", art: "temple", bounds: [12.7, 13.4, 79.9, 80.6], accent: "#79a184", areas: ["T. Nagar", "Mylapore", "Adyar"] },
  { value: "Hyderabad, Telangana", city: "Hyderabad", state: "Telangana", landmark: "Charminar", art: "minaret", bounds: [17.0, 17.7, 78.1, 78.8], accent: "#c39d64", areas: ["Charminar", "Hussain Sagar"] },
  { value: "Agartala, Tripura", city: "Agartala", state: "Tripura", landmark: "Ujjayanta Palace", art: "palace", bounds: [23.5, 24.2, 91.0, 91.7], accent: "#ac966d", areas: ["Agartala", "Ujjayanta Palace"] },
  { value: "Agra, Uttar Pradesh", city: "Agra", state: "Uttar Pradesh", landmark: "Taj Mahal", art: "mausoleum", bounds: [26.8, 27.5, 77.6, 78.3], accent: "#bba887", areas: ["Agra", "Taj Ganj"] },
  { value: "Dehradun, Uttarakhand", city: "Dehradun", state: "Uttarakhand", landmark: "Forest Research Institute", art: "colonial", bounds: [30.0, 30.7, 77.7, 78.4], accent: "#799b86", areas: ["Dehradun", "Mussoorie"] },
  { value: "Kolkata, West Bengal", city: "Kolkata", state: "West Bengal", landmark: "Victoria Memorial", art: "memorial", bounds: [22.2, 22.9, 88.0, 88.7], accent: "#c7aa7a", areas: ["Maidan", "North Kolkata"] },
  { value: "Port Blair, Andaman and Nicobar Islands", city: "Port Blair", state: "Andaman and Nicobar Islands", landmark: "Cellular Jail", art: "fort", bounds: [11.3, 12.0, 92.4, 93.1], accent: "#6da6a0", areas: ["Port Blair", "Aberdeen"] },
  { value: "Chandigarh, Chandigarh", city: "Chandigarh", state: "Chandigarh", landmark: "Capitol Complex", art: "modern", bounds: [30.4, 31.1, 76.4, 77.1], accent: "#859d9b", areas: ["Sector 17", "Capitol Complex"] },
  { value: "Daman, Dadra and Nagar Haveli and Daman and Diu", city: "Daman", state: "Dadra and Nagar Haveli and Daman and Diu", landmark: "Moti Daman Fort", art: "fort", bounds: [20.1, 20.8, 72.5, 73.2], accent: "#b89a6a", areas: ["Daman", "Moti Daman"] },
  { value: "New Delhi, Delhi", city: "New Delhi", state: "Delhi", landmark: "India Gate", art: "gateway", bounds: [28.3, 29.0, 76.9, 77.6], accent: "#c3a06b", areas: ["Connaught Place", "Lutyens' Delhi"] },
  { value: "Srinagar, Jammu and Kashmir", city: "Srinagar", state: "Jammu and Kashmir", landmark: "Hazratbal Shrine", art: "domed", bounds: [33.7, 34.4, 74.5, 75.2], accent: "#77a09b", areas: ["Dal Lake", "Hazratbal"] },
  { value: "Leh, Ladakh", city: "Leh", state: "Ladakh", landmark: "Leh Palace", art: "mountain", bounds: [33.8, 34.5, 77.2, 77.9], accent: "#b49b77", areas: ["Leh", "Shanti Stupa"] },
  { value: "Kavaratti, Lakshadweep", city: "Kavaratti", state: "Lakshadweep", landmark: "Ujra Mosque", art: "coast", bounds: [10.2, 10.9, 72.3, 73.0], accent: "#62a9a7", areas: ["Kavaratti", "Lagoon"] },
  { value: "Puducherry, Puducherry", city: "Puducherry", state: "Puducherry", landmark: "French Quarter", art: "colonial", bounds: [11.6, 12.3, 79.5, 80.2], accent: "#c3a47a", areas: ["White Town", "Promenade"] },
];
const DEFAULT_REGION = REGIONS.find((item) => item.value === "Chennai, Tamil Nadu");

const STATUS_TONES = {
  Received: "blue",
  "Under Review": "violet",
  Assigned: "blue",
  "Work in Progress": "amber",
  "Marked Resolved": "green",
  "Verified Resolved": "green",
  Reopened: "red",
};

const API_ERROR = "We couldn’t reach FixLoop. Check your connection and try again.";

function getVoterId() {
  const key = "fixloop-voter-id";
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const voterId = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `voter-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, voterId);
    return voterId;
  } catch {
    return `voter-mem-${Math.random().toString(36).slice(2, 10)}`;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

function mediaUrl(path) {
  if (!path) return "";
  if (/^(https?:|blob:|data:)/i.test(path)) return path;
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function api(path, options = {}) {
  const target = path.startsWith("/") ? `${API_BASE}${path}` : path;
  let response;
  try {
    response = await fetch(target, options);
  } catch {
    throw new Error(API_ERROR);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof body.detail === "string" ? body.detail : "Please try again.";
    throw new Error(detail);
  }
  return body;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(value, compact = false) {
  if (!value) return "Just now";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: compact ? "short" : "long",
    ...(compact ? {} : { hour: "numeric", minute: "2-digit" }),
  }).format(date);
}

function CategoryIcon({ name, size = 18 }) {
  const category = CATEGORIES.find((item) => item.name === name);
  const Icon = category?.icon || Construction;
  return <Icon size={size} strokeWidth={1.8} />;
}

function StatusPill({ status }) {
  return (
    <span className={`status-pill status-${(STATUS_TONES[status] || "blue").toLowerCase()}`}>
      <span className="status-dot" />
      {status}
    </span>
  );
}

function App() {
  const [page, setPage] = useState("home");
  const [complaints, setComplaints] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [region, setRegion] = useState(() => {
    try {
      const savedRegion = window.localStorage.getItem("fixloop-region");
      return REGIONS.some((item) => item.value === savedRegion) ? savedRegion : DEFAULT_REGION.value;
    } catch {
      return DEFAULT_REGION.value;
    }
  });
  const [language, setLanguage] = useState("auto");
  const [showNotifications, setShowNotifications] = useState(false);
  const [readNotifications, setReadNotifications] = useState(() => {
    try {
      const saved = window.localStorage.getItem("fixloop-read-notifs");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [roleSession, setRoleSession] = useState(() => {
    try {
      const saved = window.sessionStorage.getItem("fixloop-role-session");
      return saved ? JSON.parse(saved) : { role: "citizen", token: "citizen-demo", label: "Neighbourhood resident" };
    } catch {
      return { role: "citizen", token: "citizen-demo", label: "Neighbourhood resident" };
    }
  });
  const [officerLoginOpen, setOfficerLoginOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState("");
  const [ticketOpen, setTicketOpen] = useState(null);
  const [communityRefresh, setCommunityRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All reports");
  const [openMenu, setOpenMenu] = useState(null);
  const [splashMinDone, setSplashMinDone] = useState(false);
  const [splashHidden, setSplashHidden] = useState(false);
  const regionMenuRef = useRef(null);
  const languageMenuRef = useRef(null);
  const selectedRegion = REGIONS.find((item) => item.value === region) || DEFAULT_REGION;
  const selectedLanguage = LANGUAGES.find((item) => item.value === language) || LANGUAGES[0];
  const regionalComplaints = complaints.filter((item) => complaintInRegion(item, selectedRegion));

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [list, service] = await Promise.all([api("/api/complaints"), api("/api/health")]);
      setComplaints(list.complaints);
      setHealth(service);
    } catch (error) {
      setLoadError(error.message || API_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashMinDone(true), 1400);
    return () => window.clearTimeout(timer);
  }, []);

  const splashExiting = splashMinDone && !loading;
  const showSplash = !splashHidden;

  useEffect(() => {
    if (!splashExiting) return undefined;
    const timer = window.setTimeout(() => setSplashHidden(true), 360);
    return () => window.clearTimeout(timer);
  }, [splashExiting]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const handlePointer = (event) => {
      const target = event.target;
      if (regionMenuRef.current?.contains(target) || languageMenuRef.current?.contains(target)) return;
      setOpenMenu(null);
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [openMenu]);

  const updateComplaint = (updated) => {
    setComplaints((items) => items.map((item) => item.complaint_id === updated.complaint_id ? updated : item));
    setTicketOpen(updated);
  };

  const openReport = (category = "") => {
    setReportCategory(category);
    setReportOpen(true);
    setTicketOpen(null);
  };

  const selectPage = (nextPage) => {
    setPage(nextPage);
    setTicketOpen(null);
    setShowNotifications(false);
  };

  const changeRegion = (nextRegion) => {
    const next = REGIONS.find((item) => item.value === nextRegion);
    if (!next) return;
    setRegion(nextRegion);
    try {
      window.localStorage.setItem("fixloop-region", nextRegion);
    } catch {
      setNotice("Region changed for this session, but browser storage is unavailable.");
      return;
    }
    if (nextRegion !== DEFAULT_REGION.value) setNotice(`${next.city} selected. Your dashboard is set to ${next.city}; seeded demo reports currently cover Chennai.`);
  };

  const filterComplaints = (items) => items.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesText = !query || [item.complaint_id, item.category, item.landmark, item.raw_transcript]
      .some((value) => String(value || "").toLowerCase().includes(query));
    const matchesStatus = statusFilter === "All reports" || item.status === statusFilter;
    return matchesText && matchesStatus;
  });
  const visibleComplaints = filterComplaints(regionalComplaints);
  const visibleOperationsComplaints = filterComplaints(complaints);

  const saveRoleSession = (next) => {
    setRoleSession(next);
    try {
      window.sessionStorage.setItem("fixloop-role-session", JSON.stringify(next));
    } catch {
      // sessionStorage unavailable
    }
  };

  const switchToCitizen = () => {
    saveRoleSession({ role: "citizen", token: "citizen-demo", label: "Neighbourhood resident" });
    setPage("home");
    setTicketOpen(null);
    setNotice("Logged out of Municipal Officer mode. Returned to Citizen view.");
  };

  const notificationItems = regionalComplaints
    .filter((item) => ["Marked Resolved", "Work in Progress", "Assigned", "Reopened"].includes(item.status))
    .slice(0, 6)
    .map((item) => ({
      id: `${item.complaint_id}:${item.status}:${item.updated_at}`,
      complaint: item,
      label:
        item.status === "Marked Resolved"
          ? `${item.complaint_id} · confirm the repair`
          : `${item.complaint_id} · ${item.status}`,
    }));
  const unreadCount = notificationItems.filter((n) => !readNotifications.includes(n.id)).length;

  const markNotificationRead = (id) => {
    if (readNotifications.includes(id)) return;
    const next = [...readNotifications, id].slice(-50);
    setReadNotifications(next);
    try {
      window.localStorage.setItem("fixloop-read-notifs", JSON.stringify(next));
    } catch {
      // localStorage unavailable
    }
  };

  const markAllNotificationsRead = () => {
    const next = Array.from(new Set([...readNotifications, ...notificationItems.map((n) => n.id)])).slice(-50);
    setReadNotifications(next);
    try {
      window.localStorage.setItem("fixloop-read-notifs", JSON.stringify(next));
    } catch {
      // localStorage unavailable
    }
  };

  return (
    <div className="app-shell">
      {showSplash && (
        <div className={`app-splash ${splashExiting ? "is-exiting" : ""}`} role="status" aria-live="polite" aria-label="Loading FixLoop">
          <SplashMandala />
          <div className="app-splash__card">
            <img className="app-splash__logo" src="/symbol.png" alt="" aria-hidden="true" />
            <div className="app-splash__brand">fixloop<span>.</span></div>
            <p className="app-splash__tagline">Your neighbourhood, heard.</p>
            <div className="app-splash__bar" aria-hidden="true"><span /></div>
          </div>
          <SplashSkyline />
        </div>
      )}
      <aside className="sidebar">
        <button className="brand-lockup" onClick={() => selectPage("home")} aria-label="FixLoop home">
          <img className="brand-symbol" src="/symbol.png" alt="" aria-hidden="true" />
          <span className="brand-name">fixloop<span>.</span></span>
        </button>

        <div className="workspace-label">YOUR NEIGHBOURHOOD</div>
        <div className="region-dropdown-wrap" ref={regionMenuRef}>
          <button
            type="button"
            className={`region-switcher ${openMenu === "region" ? "is-open" : ""}`}
            aria-label="Select your region"
            aria-haspopup="listbox"
            aria-expanded={openMenu === "region"}
            onClick={() => setOpenMenu((m) => (m === "region" ? null : "region"))}
          >
            <span className="region-pin"><MapPin size={18} /></span>
            <span className="region-copy"><strong>{selectedRegion.city}</strong><small>{selectedRegion.state}</small></span>
            <ChevronDown size={18} className="muted-icon" />
          </button>
          {openMenu === "region" && (
            <div className="themed-menu region-menu" role="listbox" aria-label="Select your region">
              {REGIONS.map((item) => {
                const active = item.value === region;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`themed-menu-item ${active ? "is-selected" : ""}`}
                    onClick={() => { changeRegion(item.value); setOpenMenu(null); }}
                  >
                    <span className="themed-menu-copy">
                      <strong>{item.city}</strong>
                      <small>{item.state}</small>
                    </span>
                    {active && <Check size={15} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <nav className="primary-nav" aria-label="Main navigation">
          {roleSession.role === "officer" ? (
            <>
              <div className="nav-caption">MUNICIPAL OFFICER</div>
              <NavButton icon={ShieldCheck} label="Operations dashboard" active={page === "operations"} count={complaints.length} onClick={() => selectPage("operations")} />
              <NavButton icon={MapPin} label="Area map" active={page === "map"} onClick={() => selectPage("map")} />
              <div className="nav-caption nav-caption-spaced">SESSION</div>
              <NavButton icon={ArrowLeft} label="Log out" active={false} onClick={switchToCitizen} />
            </>
          ) : (
            <>
              <div className="nav-caption">CITIZEN</div>
              <NavButton icon={Compass} label="Overview" active={page === "home"} onClick={() => selectPage("home")} />
              <NavButton icon={FileCheck2} label="My reports" active={page === "reports"} count={regionalComplaints.length} onClick={() => selectPage("reports")} />
              <NavButton icon={MessageCircle} label="Community" active={page === "community"} onClick={() => selectPage("community")} />
              <NavButton icon={MapPin} label="Area map" active={page === "map"} onClick={() => selectPage("map")} />
              <div className="nav-caption nav-caption-spaced">CITY SERVICES</div>
              <NavButton icon={Construction} label="Roads & repairs" active={page === "roads"} onClick={() => selectPage("roads")} />
              <NavButton icon={CircleHelp} label="How it works" active={page === "how"} onClick={() => selectPage("how")} />
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          {roleSession.role === "officer" ? (
            <button className="ops-switch" onClick={switchToCitizen}>
              <span className="ops-icon"><ArrowLeft size={21} /></span>
              <span><strong>Log out</strong><small>Return to Citizen mode</small></span>
              <ArrowRight size={18} />
            </button>
          ) : (
            <button className="ops-switch" onClick={() => selectPage("operations")}>
              <span className="ops-icon"><ShieldCheck size={21} /></span>
              <span><strong>City operations</strong><small>Municipal workspace</small></span>
              <ArrowRight size={18} />
            </button>
          )}
          <button
            type="button"
            className="sidebar-profile sidebar-profile-btn"
            onClick={() => (roleSession.role === "officer" ? switchToCitizen() : setOfficerLoginOpen(true))}
            title={roleSession.role === "officer" ? "Log out to Citizen mode" : "Sign in as Municipal Officer"}
          >
            <div className="avatar">{roleSession.role === "officer" ? "M" : "A"}</div>
            <div>
              <strong>{roleSession.role === "officer" ? "Municipal Officer" : "Neighbourhood resident"}</strong>
              <small>{roleSession.role === "officer" ? "Authenticated · Log out" : `${selectedRegion.city}, India`}</small>
            </div>
            <MoreHorizontal size={20} className="muted-icon" />
          </button>
          <div className="sidebar-footer">A city that listens, moves.</div>
        </div>
      </aside>

      <main className="main-shell">
        <RegionalBackground key={selectedRegion.value} region={selectedRegion} />
        <header className="topbar">
          <div className="mobile-brand">
            <img className="brand-symbol" src="/symbol.png" alt="" aria-hidden="true" />
            <span className="brand-name">fixloop<span>.</span></span>
          </div>
          <div className="crumbs"><span>FixLoop</span><span className="crumb-divider">/</span><strong>{pageTitle(page)}</strong></div>
          <div className="topbar-actions">
            <label className="mobile-region-control">
              <MapPin size={14} aria-hidden="true" />
              <span className="mobile-region-label">{selectedRegion.city}</span>
              <select aria-label="Select your region" value={region} onChange={(event) => changeRegion(event.target.value)}>
                {REGIONS.map((item) => <option key={item.value} value={item.value}>{item.value}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
            <div className="language-dropdown-wrap" ref={languageMenuRef}>
              <button
                type="button"
                className={`language-control ${openMenu === "language" ? "is-open" : ""}`}
                aria-label="Report language"
                aria-haspopup="listbox"
                aria-expanded={openMenu === "language"}
                onClick={() => setOpenMenu((m) => (m === "language" ? null : "language"))}
              >
                <span className="language-globe">अ</span>
                <span className="language-current">{selectedLanguage.label}</span>
                <ChevronDown size={16} />
              </button>
              {openMenu === "language" && (
                <div className="themed-menu language-menu" role="listbox" aria-label="Report language">
                  {LANGUAGES.map((item) => {
                    const active = item.value === language;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`themed-menu-item ${active ? "is-selected" : ""}`}
                        onClick={() => { setLanguage(item.value); setOpenMenu(null); }}
                      >
                        <span>{item.label}</span>
                        {active && <Check size={15} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="notification-wrap">
              <button className={`icon-button ${showNotifications ? "is-active" : ""}`} aria-label="Notifications" onClick={() => setShowNotifications((show) => !show)}>
                <Bell size={22} />
                {unreadCount > 0 && <span className="notification-dot" />}
              </button>
              {showNotifications && <div className="notification-popover">
                <div className="notification-popover-head">
                  <strong>City updates {unreadCount > 0 ? `(${unreadCount})` : ""}</strong>
                  {unreadCount > 0 && (
                    <button type="button" className="text-link-button" onClick={markAllNotificationsRead}>Mark all read</button>
                  )}
                </div>
                <p>{notificationItems.length ? "Click any update to open the report." : "You’re all caught up on city updates."}</p>
                {notificationItems.map((entry) => {
                  const isUnread = !readNotifications.includes(entry.id);
                  return (
                    <button
                      key={entry.id}
                      className={isUnread ? "notif-unread" : "notif-read"}
                      onClick={() => {
                        markNotificationRead(entry.id);
                        setTicketOpen(entry.complaint);
                        setShowNotifications(false);
                      }}
                    >
                      <CheckCircle2 size={18} />
                      <span>{entry.label}</span>
                      {isUnread && <i className="notif-unread-pill">New</i>}
                    </button>
                  );
                })}
              </div>}
            </div>
            <button
              type="button"
              className="avatar avatar-top"
              aria-label={roleSession.role === "officer" ? "Municipal Officer (click to switch)" : "Neighbourhood resident (click for Officer sign-in)"}
              onClick={() => (roleSession.role === "officer" ? switchToCitizen() : setOfficerLoginOpen(true))}
              title={roleSession.role === "officer" ? "Municipal Officer · Click to switch to Citizen" : "Citizen · Click to sign in as Officer"}
            >
              {roleSession.role === "officer" ? "M" : "A"}
            </button>
          </div>
        </header>

        {loadError && <div className="global-error" role="alert">
          <span><CircleHelp size={20} /> {loadError}</span>
          <button onClick={loadData}>Try again</button>
        </div>}

        {page === "home" && <HomePage
          complaints={regionalComplaints}
          region={selectedRegion}
          health={health}
          loading={loading}
          onReport={openReport}
          onOpenTicket={setTicketOpen}
          onViewReports={() => selectPage("reports")}
          onViewCommunity={() => selectPage("community")}
        />}
        {page === "reports" && <ReportsPage
          complaints={visibleComplaints}
          allCount={regionalComplaints.length}
          language={language}
          search={search}
          setSearch={setSearch}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          loading={loading}
          onOpenTicket={setTicketOpen}
          onReport={() => openReport()}
          onRefresh={loadData}
        />}
        {page === "community" && <CommunityPage
          key={communityRefresh}
          region={selectedRegion}
          onOpenTicket={setTicketOpen}
          onReport={() => openReport()}
        />}
        {page === "map" && <MapPage complaints={regionalComplaints} region={selectedRegion} loading={loading} onOpenTicket={setTicketOpen} />}
        {page === "roads" && <RoadsPage
          complaints={regionalComplaints}
          region={selectedRegion}
          onReport={openReport}
          onOpenTicket={setTicketOpen}
        />}
        {page === "how" && <HowItWorksPage
          onReport={() => openReport()}
          onViewMap={() => selectPage("map")}
          onViewCommunity={() => selectPage("community")}
        />}
        {page === "operations" && <OperationsPage
          complaints={visibleOperationsComplaints}
          allComplaints={complaints}
          region={selectedRegion}
          search={search}
          setSearch={setSearch}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          loading={loading}
          roleSession={roleSession}
          onRequestOfficerLogin={() => setOfficerLoginOpen(true)}
          onSwitchCitizen={switchToCitizen}
          onOpenTicket={setTicketOpen}
          onUpdated={updateComplaint}
          onRefresh={loadData}
        />}
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {roleSession.role === "officer" ? (
          <>
            <button className={page === "operations" ? "active" : ""} onClick={() => selectPage("operations")}><ShieldCheck size={18} /><span>Operations</span></button>
            <button className={page === "map" ? "active" : ""} onClick={() => selectPage("map")}><MapPin size={18} /><span>Area map</span></button>
            <button onClick={switchToCitizen}><ArrowLeft size={18} /><span>Log out</span></button>
          </>
        ) : (
          <>
            <button className={page === "home" ? "active" : ""} onClick={() => selectPage("home")}><Compass size={20} /><span>Home</span></button>
            <button className={page === "reports" ? "active" : ""} onClick={() => selectPage("reports")}><FileCheck2 size={18} /><span>Reports</span></button>
            <button className={page === "community" ? "active" : ""} onClick={() => selectPage("community")}><MessageCircle size={18} /><span>Community</span></button>
            <button className={page === "map" ? "active" : ""} onClick={() => selectPage("map")}><MapPin size={18} /><span>Map</span></button>
            <button className={page === "operations" ? "active" : ""} onClick={() => selectPage("operations")}><ShieldCheck size={18} /><span>City ops</span></button>
          </>
        )}
      </nav>

      {reportOpen && <ReportDialog
        initialLanguage={language}
        initialCategory={reportCategory}
        region={selectedRegion}
        onClose={() => setReportOpen(false)}
        onCreated={(created) => {
          setReportOpen(false);
          setNotice(created.merged ? `Your update was added to ${created.complaint_id}.` : `Your report ${created.complaint_id} is in the city queue.`);
          loadData();
          setPage("reports");
          setTicketOpen(created);
        }}
      />}

      {ticketOpen && <TicketDrawer
        key={ticketOpen.complaint_id}
        complaint={ticketOpen}
        roleSession={roleSession}
        onRequestOfficerLogin={() => setOfficerLoginOpen(true)}
        onClose={() => {
          setTicketOpen(null);
          if (page === "community") setCommunityRefresh((value) => value + 1);
        }}
        onUpdated={(updated) => {
          updateComplaint(updated);
          loadData();
          setNotice(`Report ${updated.complaint_id} updated.`);
        }}
      />}

      {officerLoginOpen && <OfficerLoginModal
        onClose={() => setOfficerLoginOpen(false)}
        onSuccess={(session) => {
          saveRoleSession(session);
          setOfficerLoginOpen(false);
          setPage("operations");
          setTicketOpen(null);
          setNotice("Signed in as Municipal Officer.");
        }}
      />}

      {notice && <div className="toast" role="status"><CheckCircle2 size={17} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
    </div>
  );
}

function pageTitle(page) {
  return ({ home: "Overview", reports: "My reports", community: "Community", map: "Area map", roads: "Roads & repairs", how: "How it works", operations: "City operations" })[page] || "Overview";
}

function NavButton({ icon: Icon, label, active, count, onClick }) {
  return <button className={`nav-item ${active ? "active" : ""}`} onClick={onClick}>
    <Icon size={22} strokeWidth={1.8} /><span>{label}</span>{count > 0 && <span className="nav-count">{count}</span>}
  </button>;
}

function complaintInRegion(complaint, region) {
  const [minLatitude, maxLatitude, minLongitude, maxLongitude] = region.bounds;
  return complaint.latitude >= minLatitude
    && complaint.latitude <= maxLatitude
    && complaint.longitude >= minLongitude
    && complaint.longitude <= maxLongitude;
}

function HomePage({ complaints, region, health, loading, onReport, onOpenTicket, onViewReports, onViewCommunity }) {
  const openReports = complaints.filter((item) => !["Verified Resolved"].includes(item.status));
  const totalSupport = complaints.reduce((total, item) => total + Math.max((item.support_count || 1) - 1, 0), 0);

  return <div className="page-content home-page">
    <section className="welcome-row">
      <div>
        <div className="eyebrow"><span className="eyebrow-line" /> {new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(new Date()).toUpperCase()}</div>
        <h1>{greeting()},<br /><span>neighbour.</span></h1>
        <p className="intro-copy">A better city starts with noticing. What needs attention around you?</p>
      </div>
      <div className="welcome-stamp" aria-hidden="true">
        <div className="stamp-orbit orbit-one" /><div className="stamp-orbit orbit-two" />
        <span className="stamp-core"><MapPin size={25} /></span>
        <span className="stamp-label">{region.city.toUpperCase()}<br /><strong>{region.state.toUpperCase()}</strong></span>
      </div>
    </section>

    <section className="report-hero">
      <RegionalMonumentArt art={region.art} variant="hero" />
      <WarliCommunityArt />
      <div className="hero-copy">
        <div className="hero-label"><span className="live-pulse" /> YOUR VOICE. YOUR NEIGHBOURHOOD. YOUR CITY.</div>
        <h2>See something?<br /><em>Say something.</em></h2>
        <p>Tell us what’s happening on your street. Speak in the language you’re comfortable with.</p>
        <button className="primary-button hero-cta" onClick={() => onReport()}>
          <Mic size={22} /> Report an issue <ArrowRight size={20} />
        </button>
        <div className="hero-caption"><ShieldCheck size={17} /> Your report is shared with the right city team.</div>
      </div>
    </section>

    <section className="section-block categories-section">
      <div className="section-heading">
        <div><div className="eyebrow">A LITTLE HEADS-UP</div><h2>What did you spot?</h2></div>
        <button className="text-button" onClick={() => onReport()}>View all concerns <ArrowRight size={18} /></button>
      </div>
      <div className="category-grid">
        {CATEGORIES.map((item, index) => <button key={item.name} className="category-card" onClick={() => onReport(item.name)}>
          <span className={`category-icon category-${item.color}`}><item.icon size={28} strokeWidth={1.8} /></span>
          <span className="category-name">{item.name}</span>
          <span className="category-number">0{index + 1}</span>
          <ArrowDownRight className="category-arrow" size={18} />
        </button>)}
      </div>
    </section>

    <section className="home-lower">
      <div className="section-block recent-block">
        <div className="section-heading compact-heading">
          <div><div className="eyebrow">THE NEIGHBOURHOOD PULSE</div><h2>Recent reports</h2></div>
          <button className="text-button" onClick={onViewReports}>See all <ArrowRight size={18} /></button>
        </div>
        <div className="recent-list">
          {loading && <div className="list-placeholder">Finding what’s happening nearby…</div>}
          {!loading && complaints.slice(0, 3).map((item) => <ReportRow key={item.complaint_id} item={item} onClick={() => onOpenTicket(item)} />)}
          {!loading && complaints.length === 0 && <EmptyState title="Nothing here just yet" detail="When a neighbour reports an issue, it’ll show up here." />}
        </div>
      </div>
      <aside className="community-card">
        <div className="community-top"><span className="community-icon"><Sparkles size={22} /></span><span className="community-kicker">SMALL ACTIONS, BIG CHANGE</span></div>
        <div className="community-number">{loading ? "—" : String(complaints.length).padStart(2, "0")}</div>
        <p>reports are helping city teams see the full picture.</p>
        <div className="community-divider" />
        <div className="community-foot"><span>{loading ? "Loading" : `${totalSupport} neighbours added their voice`}</span><span className="community-avatars"><i>A</i><i>R</i><i>M</i></span></div>
        <button className="community-cta" onClick={onViewCommunity}>Browse public discussions <ArrowRight size={13} /></button>
        {health?.mode && <div className="demo-label">DEMO SERVICE · {health.engine || "BUILT-IN ENGINE"}</div>}
      </aside>
    </section>

    <footer className="page-footer"><span>FixLoop <b>·</b> Better streets, built together</span><span>Designed for your neighbourhood <MapPin size={16} /></span></footer>
  </div>;
}

function ReportRow({ item, onClick }) {
  return <button className="report-row" onClick={onClick}>
    <span className={`row-category-icon category-${CATEGORIES.find((c) => c.name === item.category)?.color || "orange"}`}><CategoryIcon name={item.category} size={17} /></span>
    <span className="row-report-copy"><strong>{item.category}</strong><small><MapPin size={15} /> {item.landmark || "Location not set"}</small></span>
    <span className="row-report-meta"><StatusPill status={item.status} /><small>{formatDate(item.updated_at, true)}</small></span>
    <ArrowRight className="row-arrow" size={15} />
  </button>;
}

function ReportsPage({ complaints, allCount, language, search, setSearch, statusFilter, setStatusFilter, loading, onOpenTicket, onReport, onRefresh }) {
  const filters = ["All reports", "Received", "Under Review", "Assigned", "Work in Progress", "Marked Resolved", "Verified Resolved", "Reopened"];
  return <div className="page-content inner-page">
    <div className="page-title-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR CITY, IN THE LOOP</div><h1>My reports<span className="title-count">{allCount}</span></h1><p>Every report has a story. Follow yours all the way through.</p></div>
      <button className="primary-button" onClick={onReport}><Plus size={20} /> New report</button>
    </div>
    <VoiceStatusChecker
      api={api}
      language={language}
      toSpeechLocale={toSpeechLocale}
      onOpenComplaint={onOpenTicket}
      StatusPill={StatusPill}
    />
    <div className="toolbar">
      <label className="search-field"><Search size={20} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reports, places or IDs" /></label>
      <label className="filter-field"><Filter size={18} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{filters.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
      <button className="icon-button refresh-button" onClick={onRefresh} aria-label="Refresh reports"><Radio size={16} /></button>
    </div>
    <div className="report-table">
      <div className="table-head"><span>ISSUE</span><span>REPORT ID</span><span>STATUS</span><span>LAST UPDATED</span><span /></div>
      {loading && <div className="table-message">Loading your reports…</div>}
      {!loading && complaints.map((item) => <button className="table-row" key={item.complaint_id} onClick={() => onOpenTicket(item)}>
        <span className="table-issue"><span className="table-icon"><CategoryIcon name={item.category} /></span><span><strong>{item.category}</strong><small><MapPin size={15} />{item.landmark || "Location not set"}</small></span></span>
        <span className="table-id">{item.complaint_id}</span><span><StatusPill status={item.status} /></span><span className="table-date">{formatDate(item.updated_at, true)}</span><ArrowRight size={18} className="row-arrow" />
      </button>)}
      {!loading && complaints.length === 0 && <EmptyState title={allCount ? "No reports match that search" : "Your first report starts here"} detail={allCount ? "Try a different issue, location or status." : "Tell us what’s happening on your street, and we’ll take it from there."} action={!allCount ? <button className="primary-button small-button" onClick={onReport}><Plus size={18} /> Report an issue</button> : null} />}
    </div>
    <footer className="page-footer"><span>Showing {complaints.length} of {allCount} reports</span><span>Updates are shared as they happen</span></footer>
  </div>;
}

function CommunityPage({ region, onOpenTicket, onReport }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [voterId] = useState(getVoterId);

  const loadCommunity = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api("/api/community", { headers: { "X-Voter-ID": voterId } });
      setReports(data.complaints);
    } catch (requestError) {
      setError(requestError.message || API_ERROR);
    } finally {
      setLoading(false);
    }
  }, [voterId]);

  useEffect(() => {
    loadCommunity();
  }, [loadCommunity]);

  const regionalReports = reports.filter((item) => complaintInRegion(item, region));
  const totalUpvotes = regionalReports.reduce((total, item) => total + item.upvote_count, 0);
  const updateVote = (complaintId, vote) => {
    setReports((items) => items.map((item) => (
      item.complaint_id === complaintId ? { ...item, ...vote } : item
    )).sort((a, b) => b.upvote_count - a.upvote_count || b.comment_count - a.comment_count));
  };

  return <div className="page-content inner-page community-page">
    <div className="page-title-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> NEIGHBOURHOOD VOICE</div><h1>Community</h1><p>See what neighbours are raising and add your support.</p></div>
      <button className="primary-button" onClick={onReport}><Plus size={20} /> Report an issue</button>
    </div>
    <section className="community-intro-banner">
      <span className="community-banner-icon"><MessageCircle size={24} /></span>
      <div><strong>{regionalReports.length} reports · {totalUpvotes} neighbour upvotes</strong><small>Public support helps city teams understand where attention is needed.</small></div>
      <button className="icon-button" onClick={loadCommunity} aria-label="Refresh community reports" disabled={loading}><Radio size={16} /></button>
    </section>
    {error && <div className="global-error community-load-error" role="alert"><span><CircleHelp size={20} />{error}</span><button onClick={loadCommunity}>Try again</button></div>}
    {loading && <div className="community-feed-loading">Loading community reports…</div>}
    {!loading && !error && regionalReports.length === 0 && <EmptyState
      title={`No community reports in ${region.city} yet`}
      detail="Be the first to report an issue and invite neighbours to join the conversation."
      action={<button className="primary-button small-button" onClick={onReport}><Plus size={18} /> Report an issue</button>}
    />}
    {!loading && regionalReports.length > 0 && <div className="community-feed">
      {regionalReports.map((report) => <CommunityReportCard
        key={report.complaint_id}
        report={report}
        voterId={voterId}
        onVote={updateVote}
        onOpenDiscussion={() => onOpenTicket(report)}
      />)}
    </div>}
    <footer className="page-footer"><span>Public issue conversations · {region.city}</span><span>Comments display as “Neighbour”</span></footer>
  </div>;
}

function CommunityReportCard({ report, voterId, onVote, onOpenDiscussion }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggleVote = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const vote = await api(
        `/api/complaints/${encodeURIComponent(report.complaint_id)}/upvote`,
        {
          method: report.has_upvoted ? "DELETE" : "PUT",
          headers: { "X-Voter-ID": voterId },
        },
      );
      onVote(report.complaint_id, vote);
    } catch (requestError) {
      setError(requestError.message || API_ERROR);
    } finally {
      setBusy(false);
    }
  };

  return <article className="community-issue-card">
    <div className="community-issue-heading">
      <span className={`row-category-icon category-${CATEGORIES.find((item) => item.name === report.category)?.color || "orange"}`}><CategoryIcon name={report.category} size={17} /></span>
      <div><span className="community-issue-id">{report.complaint_id} · {formatDate(report.created_at, true)}</span><h2>{report.category}</h2></div>
      <StatusPill status={report.status} />
    </div>
    <p className="community-issue-location"><MapPin size={16} />{report.landmark || "Location not set"}</p>
    <div className="community-issue-actions">
      <button className={`community-vote-button ${report.has_upvoted ? "is-upvoted" : ""}`} onClick={toggleVote} aria-pressed={report.has_upvoted} disabled={busy}>
        <ThumbsUp size={18} />{report.has_upvoted ? "Supported" : "Support issue"}<strong>{report.upvote_count}</strong>
      </button>
      <button className="community-discuss-button" onClick={onOpenDiscussion}>
        <MessageCircle size={18} />{report.comment_count ? "Join discussion" : "Start discussion"}<strong>{report.comment_count}</strong>
      </button>
    </div>
    {error && <p className="community-vote-error" role="alert">{error}</p>}
  </article>;
}

function MapPage({ complaints, region, loading, onOpenTicket }) {
  const located = complaints.filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude));
  return <div className="page-content inner-page">
    <div className="page-title-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> {region.value.toUpperCase()}</div><h1>Area map</h1><p>Live OpenStreetMap view of the issues reported around {region.city}.</p></div>
      <span className="map-live"><span className="live-pulse" /> NEIGHBOURHOOD REPORTS</span>
    </div>
    <div className="map-page-layout">
      <LeafletComplaintsMap complaints={located} region={region} loading={loading} onOpenTicket={onOpenTicket} />
      <aside className="map-aside">
        <div className="map-aside-heading"><span>{region.city.toUpperCase()} SNAPSHOT</span><Compass size={20} /></div>
        <h2>{loading ? "…" : located.length}<small> reported locations</small></h2>
        <p>Click any marker on the map or select an issue below to inspect details.</p>
        <div className="map-aside-divider" />
        <div className="map-issue-list">
          {located.slice(0, 5).map((item) => <button key={item.complaint_id} onClick={() => onOpenTicket(item)}>
            <span className="map-list-icon"><CategoryIcon name={item.category} size={18} /></span><span><strong>{item.landmark}</strong><small>{item.category} · {item.complaint_id}</small></span><ArrowRight size={14} />
          </button>)}
          {!located.length && !loading && <p className="map-empty-aside">No coordinates logged in {region.city} yet.</p>}
        </div>
        <p className="map-disclaimer">Real coordinates plotted on OpenStreetMap tiles for {region.city}.</p>
      </aside>
    </div>
  </div>;
}

const ROAD_SERVICES = [
  { name: "Pothole", dept: "Road Surface & Asphalt Unit", sla: "48 hrs inspection", summary: "Deep craters, sunken patches, and broken tarmac." },
  { name: "Waterlogging", dept: "Stormwater & Drainage Unit", sla: "24 hrs pump/drain", summary: "Standing rainwater, blocked storm drains, and flooded junctions." },
  { name: "Open Manhole", dept: "Sewerage & Safety Rapid Team", sla: "Immediate barricade", summary: "Uncovered or damaged manhole lids posing pedestrian/rider danger." },
  { name: "Broken Road Edge", dept: "Civil Works & Shoulder Crew", sla: "72 hrs repair", summary: "Collapsed kerbs, eroded shoulders, and crumbling road edges." },
  { name: "Streetlight", dept: "Electrical & Lighting Maintenance", sla: "48 hrs restoration", summary: "Dark stretches, flickering poles, or damaged junction boxes." },
];

function RoadsPage({ complaints, region, onReport, onOpenTicket }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const filtered = selectedCategory === "All"
    ? complaints
    : complaints.filter((item) => item.category === selectedCategory);

  return <div className="page-content inner-page">
    <div className="page-title-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> CITY SERVICES · {region.city.toUpperCase()}</div><h1>Roads &amp; repairs</h1><p>Explore municipal road maintenance categories, response targets, and active issues in {region.city}.</p></div>
      <button className="primary-button" onClick={() => onReport(selectedCategory === "All" ? "" : selectedCategory)}><Plus size={20} /> Report road issue</button>
    </div>
    <div className="roads-service-grid">
      {ROAD_SERVICES.map((service) => {
        const count = complaints.filter((item) => item.category === service.name).length;
        const active = selectedCategory === service.name;
        return (
          <div key={service.name} className={`roads-service-card ${active ? "is-selected" : ""}`}>
            <div className="roads-card-head">
              <span className={`category-icon category-${CATEGORIES.find((c) => c.name === service.name)?.color || "orange"}`}>
                <CategoryIcon name={service.name} size={22} />
              </span>
              <span className="roads-count-badge">{count} active</span>
            </div>
            <h3>{service.name}</h3>
            <p>{service.summary}</p>
            <div className="roads-meta">
              <small><strong>Unit:</strong> {service.dept}</small>
              <small><strong>Target:</strong> {service.sla}</small>
            </div>
            <div className="roads-card-actions">
              <button type="button" className="outline-button" onClick={() => setSelectedCategory(active ? "All" : service.name)}>
                {active ? "Show all" : "Filter list"}
              </button>
              <button type="button" className="primary-button" onClick={() => onReport(service.name)}>
                Report <ArrowRight size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
    <section className="roads-filtered-list">
      <div className="section-heading compact-heading">
        <div><div className="eyebrow">ACTIVE QUEUE IN {region.city.toUpperCase()}</div><h2>{selectedCategory === "All" ? "All road & repair reports" : `${selectedCategory} reports`}</h2></div>
        {selectedCategory !== "All" && <button type="button" className="text-button" onClick={() => setSelectedCategory("All")}>Show all categories</button>}
      </div>
      <div className="recent-list">
        {filtered.map((item) => <ReportRow key={item.complaint_id} item={item} onClick={() => onOpenTicket(item)} />)}
        {filtered.length === 0 && <EmptyState title="No issues in this category" detail={`No ${selectedCategory.toLowerCase()} reports logged in ${region.city} yet.`} action={<button className="primary-button" onClick={() => onReport(selectedCategory === "All" ? "" : selectedCategory)}>Report an issue</button>} />}
      </div>
    </section>
  </div>;
}

const HOW_STEPS = [
  {
    num: "01",
    icon: Mic,
    tone: "green",
    title: "Speak or type in your language",
    body: "Report in English, Hindi, Hinglish, Tamil, Tanglish, Marathi, Kannada, Telugu, Gujarati, or Romanized mixes. FixLoop detects the hazard, severity, and landmark automatically.",
  },
  {
    num: "02",
    icon: MapPin,
    tone: "orange",
    title: "Pin location & 50m duplicate check",
    body: "Lock your GPS or enter coordinates. FixLoop checks open reports within 50 metres so neighbours can merge evidence into one stronger ticket instead of splitting attention.",
  },
  {
    num: "03",
    icon: ShieldCheck,
    tone: "blue",
    title: "Municipal routing & live status",
    body: "Reports enter the City Operations queue and move transparently through Received, Under Review, Assigned, Work in Progress, and Marked Resolved.",
  },
  {
    num: "04",
    icon: CheckCircle2,
    tone: "violet",
    title: "Citizen verification closes the loop",
    body: "A repair is only Verified Resolved after neighbours confirm it on the ground. If it was patched poorly, anyone can reopen it with a follow-up photo.",
  },
];

const HOW_FEATURES = [
  {
    icon: Sparkles,
    title: "13 language & script variants",
    body: "Native Indic scripts and Romanized code-switching (Hinglish, Tanglish, Minglish, Kanglish, Tenglish, Gujlish) work seamlessly with voice read-back.",
  },
  {
    icon: MessageCircle,
    title: "Community upvotes & updates",
    body: "Browse local issues in Community, upvote urgent hazards once per browser, and post public ground updates for neighbours and city teams.",
  },
  {
    icon: Compass,
    title: "36 Indian cities & regional views",
    body: "Switch your neighbourhood anytime in the sidebar to filter reports, area map pins, and municipal context to your city.",
  },
];

function HowItWorksPage({ onReport, onViewMap, onViewCommunity }) {
  return <div className="page-content inner-page how-page">
    <div className="page-title-row">
      <div>
        <div className="eyebrow"><span className="eyebrow-line" />CITIZEN GUIDE · FIXLOOP</div>
        <h1>How FixLoop works</h1>
        <p>From a quick voice note on your street to a verified repair — built for everyday Indian neighbourhoods.</p>
      </div>
      <button className="primary-button" onClick={onReport}><Plus size={20} /> Report an issue</button>
    </div>

    <div className="how-steps-grid">
      {HOW_STEPS.map((step) => (
        <article className="how-step-card" key={step.num}>
          <div className="how-step-top">
            <span className={`metric-icon metric-${step.tone}`}><step.icon size={22} /></span>
            <span className="how-step-num">{step.num}</span>
          </div>
          <h2>{step.title}</h2>
          <p>{step.body}</p>
        </article>
      ))}
    </div>

    <section className="how-features-section">
      <div className="section-heading compact-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />BUILT FOR REAL STREETS</div>
          <h2>What makes it different</h2>
        </div>
      </div>
      <div className="how-features-grid">
        {HOW_FEATURES.map((feat) => (
          <div className="how-feature-card" key={feat.title}>
            <span className="community-icon"><feat.icon size={20} /></span>
            <div>
              <strong>{feat.title}</strong>
              <p>{feat.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>

    <div className="how-cta-banner">
      <div>
        <strong>Spotted a pothole, open manhole, or broken streetlight?</strong>
        <p>Takes under 30 seconds by voice or text — no login required.</p>
      </div>
      <div className="how-cta-actions">
        <button className="outline-button" onClick={onViewCommunity}>Browse Community</button>
        <button className="outline-button" onClick={onViewMap}>View Area map</button>
        <button className="primary-button" onClick={onReport}><Mic size={20} /> Speak to report <ArrowRight size={18} /></button>
      </div>
    </div>
  </div>;
}

const OFFICER_DEPARTMENTS = [
  { key: "Road Maintenance", label: "Roads", categories: ["Pothole", "Broken Road Edge"] },
  { key: "Sanitation & Drainage", label: "Sanitation", categories: ["Open Manhole"] },
  { key: "Water & Stormwater", label: "Water", categories: ["Waterlogging"] },
  { key: "Streetlight & Electricity", label: "Electricity", categories: ["Streetlight"] },
  { key: "Drainage & Sewerage", label: "Drainage", categories: ["Waterlogging", "Open Manhole"] },
];

function OperationsPage({ complaints, allComplaints, region, search, setSearch, statusFilter, setStatusFilter, loading, roleSession, onRequestOfficerLogin, onSwitchCitizen, onOpenTicket, onUpdated, onRefresh }) {
  const [actionError, setActionError] = useState("");
  const [opsTab, setOpsTab] = useState("overview");
  const [deptFilter, setDeptFilter] = useState("All");
  const isOfficer = roleSession?.role === "officer";
  const incomingList = allComplaints.filter((item) => ["Received", "Reopened"].includes(item.status));
  const priorityList = allComplaints.filter((item) => item.severity === "High" && item.status !== "Verified Resolved");
  const resolutionList = allComplaints.filter((item) => item.status === "Marked Resolved");
  const pending = allComplaints.filter((item) => ["Received", "Under Review", "Reopened"].includes(item.status)).length;
  const critical = priorityList.length;
  const assigned = allComplaints.filter((item) => item.status === "Assigned").length;
  const inProgress = allComplaints.filter((item) => item.status === "Work in Progress").length;
  const awaitingVerification = resolutionList.length;
  const verified = allComplaints.filter((item) => item.status === "Verified Resolved").length;
  const reopened = allComplaints.filter((item) => item.status === "Reopened").length;
  const statusOptions = ["All reports", "Received", "Under Review", "Assigned", "Work in Progress", "Marked Resolved", "Verified Resolved", "Reopened"];

  const deptMatchedComplaints = deptFilter === "All"
    ? complaints
    : complaints.filter((item) => {
        if ((item.assigned_department || "").toLowerCase().includes(deptFilter.toLowerCase())) return true;
        const spec = OFFICER_DEPARTMENTS.find((d) => d.key === deptFilter);
        return spec ? spec.categories.includes(item.category) : false;
      });

  const advance = async (item) => {
    if (!isOfficer) {
      onRequestOfficerLogin();
      return;
    }
    const next = item.allowed_next_statuses?.[0];
    if (!next) return;
    try {
      const updated = await api(`/api/complaints/${encodeURIComponent(item.complaint_id)}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-FixLoop-Role": roleSession.role,
          "X-Officer-Token": roleSession.token,
        },
        body: JSON.stringify({ new_status: next, actor: "Municipal Officer" }),
      });
      setActionError("");
      onUpdated(updated);
    } catch (error) {
      setActionError(error.message || API_ERROR);
    }
  };

  return <div className="page-content ops-page">
    <div className="ops-title-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> FIXLOOP · MUNICIPAL WORKSPACE</div><h1>Municipal Operations<span className="demo-chip">{isOfficer ? "MUNICIPAL OFFICER" : "CITIZEN READ-ONLY"}</span></h1><p>Dedicated municipal command view for intake, department assignment, field repair, and resolution tracking.</p></div>
      <div className="ops-header-actions">
        {isOfficer ? (
          <button type="button" className="outline-button" onClick={onSwitchCitizen}><ArrowLeft size={16} /> Log out</button>
        ) : (
          <button type="button" className="primary-button" onClick={onRequestOfficerLogin}><ShieldCheck size={18} /> Officer sign-in</button>
        )}
        <button type="button" className="outline-button" onClick={onRefresh}><Radio size={18} /> Refresh queue</button>
      </div>
    </div>
    {!isOfficer && (
      <div className="ops-role-banner" role="status">
        <div>
          <strong>Viewing as Citizen (read-only)</strong>
          <span>Sign in as a Municipal Officer to unlock incoming triage, department/team assignment, repair evidence uploads, and status transitions.</span>
        </div>
        <button type="button" className="primary-button" onClick={onRequestOfficerLogin}>Sign in as Officer</button>
      </div>
    )}
    <div className="ops-metrics">
      <MetricCard label="Total complaints" value={allComplaints.length} note="All neighbourhoods" icon={FileCheck2} tone="green" />
      <MetricCard label="Pending review" value={pending} note="Received or under review" icon={Clock3} tone="amber" />
      <MetricCard label="Priority issues" value={critical} note="High severity unresolved" icon={Siren} tone="red" />
      <MetricCard label="Assigned" value={assigned} note="With a city team" icon={ShieldCheck} tone="violet" />
      <MetricCard label="In progress" value={inProgress} note="Repair underway" icon={Construction} tone="blue" />
      <MetricCard label="Awaiting check" value={awaitingVerification} note="Marked resolved" icon={CheckCircle2} tone="green" />
      <MetricCard label="Verified fixed" value={verified} note="Confirmed by citizens" icon={Check} tone="green" />
      <MetricCard label="Reopened" value={reopened} note="Returned by citizen" icon={ArrowLeft} tone="amber" />
    </div>

    {isOfficer && (
      <section className="ops-workspace-panels" aria-label="Municipal operations sections">
        <div className="ops-tabs" role="tablist">
          {[
            { id: "overview", label: `All queue (${allComplaints.length})` },
            { id: "incoming", label: `Incoming (${incomingList.length})` },
            { id: "priority", label: `Priority (${priorityList.length})` },
            { id: "departments", label: "Department assignments" },
            { id: "map", label: "Area map" },
            { id: "resolution", label: `Resolution tracking (${resolutionList.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={opsTab === tab.id}
              className={`ops-tab ${opsTab === tab.id ? "is-active" : ""}`}
              onClick={() => setOpsTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {opsTab === "incoming" && (
          <div className="ops-section-card">
            <h3>Incoming complaints awaiting officer review</h3>
            <div className="ops-mini-list">
              {incomingList.length ? incomingList.map((item) => (
                <div key={item.complaint_id} className="ops-mini-item">
                  <div><strong>{item.complaint_id} · {item.category}</strong><small>{item.landmark} · {item.severity} priority</small></div>
                  <div className="ops-mini-actions">
                    <StatusPill status={item.status} />
                    <button type="button" className="outline-button" onClick={() => onOpenTicket(item)}>Review &amp; Assign</button>
                  </div>
                </div>
              )) : <p className="ops-empty-copy">No incoming complaints awaiting review.</p>}
            </div>
          </div>
        )}

        {opsTab === "priority" && (
          <div className="ops-section-card">
            <h3>Priority high-severity complaints</h3>
            <div className="ops-mini-list">
              {priorityList.length ? priorityList.map((item) => (
                <div key={item.complaint_id} className="ops-mini-item">
                  <div><strong>{item.complaint_id} · {item.category}</strong><small>{item.landmark} · {item.assigned_department || "Unassigned"}</small></div>
                  <div className="ops-mini-actions">
                    <StatusPill status={item.status} />
                    <button type="button" className="primary-button" onClick={() => onOpenTicket(item)}>Open</button>
                  </div>
                </div>
              )) : <p className="ops-empty-copy">No open high-priority issues.</p>}
            </div>
          </div>
        )}

        {opsTab === "departments" && (
          <div className="ops-section-card">
            <h3>Department assignments</h3>
            <div className="ops-dept-grid">
              {OFFICER_DEPARTMENTS.map((dept) => {
                const count = allComplaints.filter((c) =>
                  (c.assigned_department || "").toLowerCase().includes(dept.key.toLowerCase())
                  || (!c.assigned_department && dept.categories.includes(c.category)),
                ).length;
                const active = deptFilter === dept.key;
                return (
                  <button
                    key={dept.key}
                    type="button"
                    className={`ops-dept-card ${active ? "is-selected" : ""}`}
                    onClick={() => setDeptFilter(active ? "All" : dept.key)}
                  >
                    <strong>{dept.label}</strong>
                    <span>{dept.key}</span>
                    <b>{count} reports</b>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {opsTab === "map" && (
          <div className="ops-section-card">
            <h3>Geographical distribution of complaints</h3>
            <LeafletComplaintsMap complaints={allComplaints} region={region} loading={loading} onOpenTicket={onOpenTicket} />
          </div>
        )}

        {opsTab === "resolution" && (
          <div className="ops-section-card">
            <h3>Resolution tracking (awaiting citizen verification)</h3>
            <div className="ops-mini-list">
              {resolutionList.length ? resolutionList.map((item) => (
                <div key={item.complaint_id} className="ops-mini-item">
                  <div><strong>{item.complaint_id} · {item.category}</strong><small>{item.landmark} · {item.progress_note || "Marked resolved by officer"}</small></div>
                  <div className="ops-mini-actions">
                    <StatusPill status={item.status} />
                    <button type="button" className="outline-button" onClick={() => onOpenTicket(item)}>Inspect</button>
                  </div>
                </div>
              )) : <p className="ops-empty-copy">No completed repairs awaiting citizen confirmation.</p>}
            </div>
          </div>
        )}
      </section>
    )}

    <section className="ops-queue">
      <div className="queue-heading"><div><h2>Issue queue {deptFilter !== "All" ? `· ${deptFilter}` : ""}</h2><p>Review reports, assign departments &amp; teams, and move each issue through the lifecycle.</p></div>      <div className="queue-live"><span className="live-pulse" /> CITY QUEUE</div></div>
      {actionError && <div className="ops-action-error" role="alert"><CircleHelp size={18} />{actionError}<button onClick={() => setActionError("")}>Dismiss</button></div>}
      <div className="toolbar ops-toolbar">
        <label className="search-field"><Search size={20} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, issue or landmark" /></label>
        <label className="filter-field"><Filter size={18} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
        {deptFilter !== "All" && <button type="button" className="outline-button" onClick={() => setDeptFilter("All")}>Clear department filter</button>}
      </div>
      <div className="report-table ops-table">
        <div className="table-head"><span>ISSUE / LOCATION</span><span>PRIORITY</span><span>STATUS</span><span>REPORTED</span><span>NEXT ACTION</span></div>
        {loading && <div className="table-message">Loading city reports…</div>}
        {!loading && deptMatchedComplaints.map((item) => <div className="table-row ops-row" key={item.complaint_id}>
          <button type="button" className="ops-row-main" onClick={() => onOpenTicket(item)}>
            <span className="table-issue"><span className="table-icon"><CategoryIcon name={item.category} /></span><span><strong>{item.category}</strong><small><MapPin size={15} />{item.landmark} · {item.complaint_id}{item.assigned_department ? ` · ${item.assigned_department}` : ""}</small></span></span>
            <span><span className={`priority-text priority-${item.severity.toLowerCase()}`}><i />{item.severity}</span></span>
            <span><StatusPill status={item.status} /></span>
            <span className="table-date">{formatDate(item.created_at, true)}</span>
          </button>
          <div className="next-action">
            {item.allowed_next_statuses?.length ? (
              <button
                type="button"
                className="advance-label"
                onClick={() => advance(item)}
                title={isOfficer ? `Advance to ${item.allowed_next_statuses[0]}` : "Officer sign-in required"}
              >
                {item.allowed_next_statuses[0]} <ArrowRight size={13} />
              </button>
            ) : item.needs_citizen_verification ? (
              <span className="waiting-label"><Clock3 size={13} /> Resident check</span>
            ) : (
              <span className="done-label"><Check size={14} /> Complete</span>
            )}
          </div>
        </div>)}
        {!loading && deptMatchedComplaints.length === 0 && <EmptyState title="No reports in this view" detail="Try another search, status, or department filter." />}
      </div>
      <div className="queue-footer"><span>Showing {deptMatchedComplaints.length} of {allComplaints.length} reports</span><span>Every status change is recorded in the activity timeline.</span></div>
    </section>
    <footer className="page-footer"><span>FixLoop Municipal Operations <b>·</b> Authenticated workspace</span><span>Citizen &amp; Officer roles enforced</span></footer>
  </div>;
}

function MetricCard({ label, value, note, icon: Icon, tone }) {
  return <div className="metric-card"><span className={`metric-icon metric-${tone}`}><Icon size={22} /></span><span className="metric-label">{label}</span><strong>{value}</strong><small>{note}</small></div>;
}

function EmptyState({ title, detail, action }) {
  return <div className="empty-state"><span className="empty-mark"><MapPin size={24} /></span><strong>{title}</strong><p>{detail}</p>{action}</div>;
}

function OfficerLoginModal({ onClose, onSuccess }) {
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [authenticatedSession, setAuthenticatedSession] = useState(null);

  useEffect(() => {
    if (!authenticatedSession) return undefined;
    const timer = window.setTimeout(() => onSuccess(authenticatedSession), 750);
    return () => window.clearTimeout(timer);
  }, [authenticatedSession, onSuccess]);

  const submitLogin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await api("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "officer", passcode }),
      });
      setAuthenticatedSession(session);
    } catch (err) {
      setError(err.message || "Invalid officer passcode. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy && !authenticatedSession) onClose(); }}>
      <section className="officer-login-dialog" role="dialog" aria-modal="true" aria-labelledby="officer-login-title">
        <header className="dialog-header">
          <div className="dialog-brand"><ShieldCheck size={16} /><span>FIXLOOP · MUNICIPAL ACCESS</span></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close officer sign-in" disabled={busy || Boolean(authenticatedSession)}><X size={18} /></button>
        </header>
        <div className="dialog-body">
          {authenticatedSession ? (
            <div className="officer-auth-success" role="status" aria-live="polite">
              <span className="officer-success-badge"><CheckCircle2 size={20} /> Officer authenticated · Success</span>
              <h2>Welcome to FixLoop Municipal Operations.</h2>
              <p>Redirecting to Municipal Operations dashboard…</p>
              <div className="app-splash__bar" aria-hidden="true"><span /></div>
            </div>
          ) : (
            <>
              <h2 id="officer-login-title">Sign in as Municipal Officer</h2>
              <p className="dialog-intro">Authorized city officers can assign departments, dispatch teams, record repair progress, upload completion evidence, and mark issues resolved.</p>
              <form onSubmit={submitLogin} className="officer-login-form">
                <label className="form-field">
                  <span>OFFICER PASSCODE</span>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter passcode (demo: fixloop-ops)"
                    autoFocus
                  />
                </label>
                <div className="officer-demo-hint">
                  <span>Demo passcode: <code>fixloop-ops</code></span>
                  <button type="button" className="text-link-button" onClick={() => setPasscode("fixloop-ops")}>Fill demo passcode</button>
                </div>
                {error && <div className="dialog-error" role="alert"><CircleHelp size={18} />{error}</div>}
                <div className="dialog-actions">
                  <button type="button" className="outline-button" onClick={onClose} disabled={busy}>Stay Citizen</button>
                  <button type="submit" className="primary-button" disabled={busy || !passcode.trim()}>
                    {busy ? "Verifying…" : "Sign in as Officer"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function ReportDialog({ initialLanguage, initialCategory, region, onClose, onCreated }) {
  const [transcript, setTranscript] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [language, setLanguage] = useState(initialLanguage || "auto");
  const [category, setCategory] = useState(initialCategory || "");
  const [severity, setSeverity] = useState("Medium");
  const [landmark, setLandmark] = useState("");
  const [location, setLocation] = useState(null);
  const [latitudeText, setLatitudeText] = useState("");
  const [longitudeText, setLongitudeText] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [phase, setPhase] = useState("capture");
  const [listening, setListening] = useState(false);
  const [transcribingAudio, setTranscribingAudio] = useState(false);
  const [speechConfidence, setSpeechConfidence] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [mergeId, setMergeId] = useState("");
  const [locationMessage, setLocationMessage] = useState("");
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const fileRef = useRef(null);
  const photoPreviewRef = useRef("");
  const reportText = [transcript, liveTranscript].filter(Boolean).join(" ").trim();

  useEffect(() => () => {
    recognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
  }, []);

  const stopListening = () => {
    recognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setListening(false);
  };

  const startListening = async () => {
    setError("");
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let startedAny = false;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = toSpeechLocale(language);
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          let finalText = "";
          let interimText = "";
          for (let index = event.resultIndex; index < event.results.length; index += 1) {
            const text = event.results[index][0].transcript;
            if (event.results[index].isFinal) {
              finalText += text;
              const confidence = event.results[index][0].confidence;
              if (Number.isFinite(confidence)) setSpeechConfidence(confidence);
            } else interimText += text;
          }
          if (finalText) {
            setTranscript((value) => `${value}${value ? " " : ""}${finalText}`.trim());
            setLiveTranscript(interimText);
          } else {
            setLiveTranscript(interimText);
          }
        };
        recognition.onerror = (event) => {
          if (event.error === "not-allowed") {
            setError("Microphone access was denied. Allow microphone access in your browser, or type your report.");
          }
        };
        recognition.onend = () => {
          if (!mediaRecorderRef.current || mediaRecorderRef.current.state === "inactive") {
            setListening(false);
          }
        };
        recognitionRef.current = recognition;
        recognition.start();
        startedAny = true;
        setListening(true);
      } catch {
        // Continue to MediaRecorder capture
      }
    }

    if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
          if (blob.size > 0) {
            setTranscribingAudio(true);
            try {
              const form = new FormData();
              form.append("audio", blob, "report.webm");
              form.append("language", language || "auto");
              const res = await api("/api/voice/transcribe", { method: "POST", body: form });
              if (res?.available && res.transcript) {
                setTranscript((prev) => res.transcript || prev);
                setLiveTranscript("");
                if (res.language) setLanguage(res.language);
              }
            } catch {
              // Keep Web Speech transcript or manual text fallback
            } finally {
              setTranscribingAudio(false);
            }
          }
          setListening(false);
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        startedAny = true;
        setListening(true);
      } catch {
        if (!startedAny) {
          setError("Voice input isn’t available in this browser. You can type your report instead.");
        }
      }
    } else if (!startedAny) {
      setError("Voice input isn’t available in this browser. You can type your report instead.");
    }
  };

  const applyPickedCoordinates = (lat, lng, sourceLabel = "Map pin updated") => {
    const next = { latitude: lat, longitude: lng };
    setLocation(next);
    setLatitudeText(lat.toFixed(6));
    setLongitudeText(lng.toFixed(6));
    const outOfRegion = region?.bounds && (
      lat < region.bounds[0] || lat > region.bounds[1] || lng < region.bounds[2] || lng > region.bounds[3]
    );
    setLocationMessage(
      outOfRegion
        ? `${sourceLabel} · Note: coordinates are outside ${region.city}. Drag the pin or click Center on ${region.city}.`
        : sourceLabel,
    );
  };

  const centerOnSelectedCity = () => {
    const [lat, lng] = regionCenter(region);
    applyPickedCoordinates(lat, lng, `Centered on ${region.city}`);
  };

  const captureLocation = () => {
    setError("");
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("Location isn’t available here. Pick a pin on the map or enter coordinates below.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        applyPickedCoordinates(
          position.coords.latitude,
          position.coords.longitude,
          `Location added · ±${Math.round(position.coords.accuracy)}m accuracy`,
        );
      },
      (geoError) => {
        const details = geoError.code === geoError.PERMISSION_DENIED
          ? "Location permission was denied. Pick a pin on the map or enter coordinates manually."
          : "Couldn’t get your location. Pick a pin on the map or enter coordinates manually.";
        setLocationMessage(details);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  };

  const parseLocation = () => {
    const latitude = Number(latitudeText);
    const longitude = Number(longitudeText);
    const hasManualCoordinates = latitudeText.trim() || longitudeText.trim();
    if (hasManualCoordinates) {
      if (!latitudeText.trim() || !longitudeText.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
        setLocationMessage("Enter valid latitude and longitude coordinates.");
        return null;
      }
      setLocationMessage("");
      setLocation({ latitude, longitude });
      return { latitude, longitude };
    }
    return location;
  };

  const analyzeReport = async () => {
    setError("");
    if (!reportText) {
      setError("Add a short description first — by voice or by typing.");
      return;
    }
    setBusy(true);
    try {
      const currentLocation = parseLocation();
      const parsed = await api("/api/voice/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: reportText,
          language,
          confidence: speechConfidence,
          current_slots: currentLocation || {},
        }),
      });
      const extracted = parsed.extracted || {};
      setAnalysis(parsed);
      setCategory(extracted.category || category);
      setSeverity(extracted.severity || "Medium");
      setLandmark(extracted.landmark || landmark);
      if (parsed.language) setLanguage(parsed.language);
      setPhase("review");
      if (currentLocation) {
        const duplicateCheck = await api(`/api/complaints/nearby?lat=${encodeURIComponent(currentLocation.latitude)}&lng=${encodeURIComponent(currentLocation.longitude)}&radius_m=50&language=${encodeURIComponent(parsed.language || language)}`);
        setNearby(duplicateCheck.matches || []);
      } else {
        setNearby([]);
      }
    } catch (requestError) {
      setError(requestError.message || API_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const submitReport = async () => {
    setError("");
    const currentLocation = parseLocation();
    if (!reportText) return setError("Add a short description before sending.");
    if (!category) return setError("Choose the road issue that best matches your report.");
    if (!landmark.trim()) return setError("Add a nearby landmark so the city team can find it.");
    if (!currentLocation && !mergeId) return setError("Add your location or enter coordinates to submit a new report.");
    if (!currentLocation && mergeId) return setError("Add a location before adding evidence to a nearby report.");
    if (photo && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(photo.type)) return setError("Choose a JPG, PNG, WebP or GIF image.");
    if (photo && photo.size > 10 * 1024 * 1024) return setError("Choose an image smaller than 10 MB.");

    setBusy(true);
    try {
      const data = new FormData();
      data.append("raw_transcript", reportText);
      data.append("language", language);
      data.append("category", category);
      data.append("severity", severity);
      data.append("latitude", String(currentLocation.latitude));
      data.append("longitude", String(currentLocation.longitude));
      data.append("landmark", landmark.trim());
      if (mergeId) data.append("merge_into_id", mergeId);
      if (photo) data.append("photo", photo);
      const result = await api("/api/complaints", { method: "POST", body: data });
      onCreated(result);
    } catch (requestError) {
      setError(requestError.message || API_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const playSummary = async () => {
    const summaryText = analysis?.read_back_summary;
    if (!summaryText) return;
    const ttsLocale = toSpeechLocale(language);
    try {
      const res = await api("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: summaryText, language: ttsLocale }),
      });
      if (res?.available && res.audio_base64) {
        const audio = new Audio(`data:${res.mime_type || "audio/wav"};base64,${res.audio_base64}`);
        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser SpeechSynthesis below
    }
    if (!window.speechSynthesis) {
      setError("Voice playback isn’t available in this browser. Review the report details below.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(summaryText);
    utterance.lang = ttsLocale;
    window.speechSynthesis.speak(utterance);
  };

  const applySelectedPhoto = (selected) => {
    setError("");
    if (selected && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(selected.type)) {
      setError("Choose a JPG, PNG, WebP or GIF image.");
      return;
    }
    if (selected && selected.size > 10 * 1024 * 1024) {
      setError("Choose an image smaller than 10 MB.");
      return;
    }
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    const preview = selected ? URL.createObjectURL(selected) : "";
    photoPreviewRef.current = preview;
    setPhotoPreview(preview);
    setPhoto(selected);
  };

  const choosePhoto = (event) => {
    applySelectedPhoto(event.target.files?.[0] || null);
  };

  const removePhoto = () => {
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    photoPreviewRef.current = "";
    setPhotoPreview("");
    setPhoto(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title">
      <header className="dialog-header">
        <div className="dialog-brand"><img className="brand-symbol mini-brand-symbol" src="/symbol.png" alt="" aria-hidden="true" /><span>FIXLOOP <i>·</i> CITIZEN REPORT</span></div>
        <button className="icon-button" onClick={onClose} aria-label="Close report dialog" disabled={busy}><X size={18} /></button>
      </header>
      <div className="dialog-progress"><span className={phase === "capture" ? "progress-active" : "progress-done"} /><span className={phase === "review" ? "progress-active" : ""} /></div>
      <div className="dialog-body">
        <div className="dialog-step-label">{phase === "capture" ? "STEP 01 · TELL US WHAT YOU SAW" : "STEP 02 · REVIEW BEFORE SENDING"}</div>
        <h2 id="report-dialog-title">{phase === "capture" ? <>A little heads-up<br /><em>goes a long way.</em></> : <>Here’s what we<br /><em>heard from you.</em></>}</h2>
        <p className="dialog-intro">{phase === "capture" ? "Speak naturally, or type it out. Use whichever language feels like you." : "Check the details and make any changes before your report reaches the city team."}</p>

        {phase === "capture" ? <>
          <div className="voice-panel">
            <div className="voice-orb-wrap">
              <div className={`voice-orbit ${listening ? "is-listening" : ""}`} />
              <button className={`voice-orb ${listening ? "is-listening" : ""}`} onClick={listening ? stopListening : startListening} aria-label={listening ? "Stop voice capture" : "Start voice report"}>
                {listening ? <AudioLines size={25} /> : <Mic size={25} />}
              </button>
            </div>
            <div className="voice-state">{transcribingAudio ? "Transcribing your audio…" : listening ? "Listening to your report…" : "Tap to tell us what happened"}</div>
            <div className="voice-substate">{listening ? "Tap again to finish · your words appear below" : "You can edit your words before sending"}</div>
            <div className="voice-wave" aria-hidden="true">{Array.from({ length: 31 }, (_, index) => <i key={index} style={{ "--wave-height": `${10 + ((index * 17) % 25)}px`, "--wave-delay": `${(index % 7) * 0.08}s` }} />)}</div>
          </div>
          <div className="field-label-row"><label htmlFor="report-transcript">YOUR REPORT</label><label className="field-language"><span>IN</span><select value={language} onChange={(event) => setLanguage(event.target.value)}>{LANGUAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={16} /></label></div>
          <textarea id="report-transcript" className="transcript-input" value={reportText} onChange={(event) => { setTranscript(event.target.value); setLiveTranscript(""); setSpeechConfidence(1); }} placeholder="For example: There’s a large pothole near the school entrance…" maxLength={2000} />
          <div className="transcript-footer"><span><ShieldCheck size={15} /> Only the transcript is sent with your report.</span><span>{reportText.length}/2000</span></div>
          <div className="capture-location-row">
            <button type="button" className={`location-button ${location ? "location-set" : ""}`} onClick={captureLocation}><LocateFixed size={16} />{location ? "Location added" : "Add my location"}</button>
            <button type="button" className="subtle-button" onClick={centerOnSelectedCity}>Center on {region?.city || "city"}</button>
            <input aria-label="Latitude" value={latitudeText} onChange={(event) => setLatitudeText(event.target.value)} placeholder="Latitude" inputMode="decimal" />
            <input aria-label="Longitude" value={longitudeText} onChange={(event) => setLongitudeText(event.target.value)} placeholder="Longitude" inputMode="decimal" />
          </div>
          {locationMessage && <div className="location-message"><MapPin size={14} />{locationMessage}</div>}
          <LeafletPinPicker
            latitude={Number.isFinite(Number(latitudeText)) && latitudeText.trim() ? Number(latitudeText) : location?.latitude}
            longitude={Number.isFinite(Number(longitudeText)) && longitudeText.trim() ? Number(longitudeText) : location?.longitude}
            region={region}
            onPick={(lat, lng) => applyPickedCoordinates(lat, lng, "Pin adjusted on map")}
          />
        </> : <>
          {analysis?.read_back_summary && <div className="readback-card"><div className="readback-icon"><AudioLines size={18} /></div><p>{analysis.read_back_summary}</p><button type="button" className="readback-play" onClick={playSummary} aria-label="Play report summary"><Volume2 size={17} /></button></div>}
          {analysis?.follow_up_question && analysis.missing_slots?.length > 0 && <div className="follow-up-note"><Sparkles size={15} /><span>{analysis.follow_up_question}</span></div>}
          <label className="form-field"><span>TRANSCRIPT (EDITABLE)</span><textarea className="transcript-input compact-transcript" value={reportText} onChange={(event) => { setTranscript(event.target.value); setLiveTranscript(""); }} maxLength={2000} /></label>
          <label className="form-field"><span>WHAT’S THE ISSUE?</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Choose a road issue</option>{CATEGORIES.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
          <div className="form-grid">
            <label className="form-field"><span>NEARBY LANDMARK</span><input value={landmark} onChange={(event) => setLandmark(event.target.value)} placeholder="School gate, bus stop…" maxLength={300} /></label>
            <label className="form-field"><span>PRIORITY</span><select value={severity} onChange={(event) => setSeverity(event.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></label>
          </div>
          <div className="review-location">
            <span className="review-pin"><MapPin size={16} /></span>
            <span><strong>{location ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}` : "No coordinates added"}</strong><small>{location ? "Location will help the city team find the issue" : "Add coordinates in the previous step to submit"}</small></span>
            <button className="subtle-button" onClick={() => setPhase("capture")}><ArrowLeft size={14} /> Edit</button>
          </div>
          {nearby.length > 0 && <div className="duplicate-panel">
            <div className="duplicate-heading"><span className="duplicate-icon"><Sparkles size={16} /></span><span><strong>There’s already a report nearby</strong><small>Add your voice to an existing report, or continue with a new one.</small></span></div>
            {nearby.slice(0, 3).map((item) => <label className={`duplicate-option ${mergeId === item.complaint_id ? "selected" : ""}`} key={item.complaint_id}>
              <input type="radio" name="duplicate" checked={mergeId === item.complaint_id} onChange={() => setMergeId(item.complaint_id)} />
              <span><strong>{item.category} · {item.complaint_id}</strong><small>{item.landmark} · {Math.round(item.distance_m)}m away</small></span><StatusPill status={item.status} />
            </label>)}
            {mergeId && <button className="text-button clear-merge" onClick={() => setMergeId("")}>Start a new report instead</button>}
          </div>}
          <div className="evidence-field">
            <div><strong>ADD A PHOTO <small>OPTIONAL</small></strong><p>Attach an image or take one with your camera.</p></div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={choosePhoto} hidden />
            <div className="evidence-actions">
              <button type="button" className="upload-button" onClick={() => setCameraOpen(true)}><Camera size={15} /> Take photo</button>
              <button type="button" className="upload-button" onClick={() => fileRef.current?.click()}><Upload size={15} />{photo ? "Change file" : "Add photo"}</button>
            </div>
          </div>
          {photo && <div className="photo-chip"><img src={photoPreview} alt="" /><span><CheckCircle2 size={14} />{photo.name}</span><button onClick={removePhoto} aria-label="Remove photo"><X size={14} /></button></div>}
          {cameraOpen && <CameraCaptureModal onClose={() => setCameraOpen(false)} onCapture={(file) => { applySelectedPhoto(file); setCameraOpen(false); }} />}
        </>}
        {error && <div className="dialog-error" role="alert"><CircleHelp size={18} />{error}</div>}
        <div className="dialog-actions">
          {phase === "capture" ? <button className="primary-button full-button" onClick={analyzeReport} disabled={busy}>
            {busy ? <span className="button-spinner" /> : <Sparkles size={16} />}{busy ? "Understanding your report…" : "Review report"}<ArrowRight size={16} />
          </button> : <>
            <button className="outline-button back-button" onClick={() => setPhase("capture")} disabled={busy}><ArrowLeft size={15} /> Back</button>
            <button className="primary-button full-button" onClick={submitReport} disabled={busy}>
              {busy ? <span className="button-spinner" /> : <Send size={15} />}{busy ? "Sending your report…" : mergeId ? "Add my voice" : "Send report"}<ArrowRight size={16} />
            </button>
          </>}
        </div>
        <div className="dialog-footnote"><ShieldCheck size={15} /> Your report is shared with city teams. Please don’t include personal or sensitive information.</div>
      </div>
    </section>
  </div>;
}

function TicketDrawer({ complaint, roleSession, onRequestOfficerLogin, onClose, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discussion, setDiscussion] = useState(null);
  const [discussionLoading, setDiscussionLoading] = useState(true);
  const [discussionBusy, setDiscussionBusy] = useState(false);
  const [discussionError, setDiscussionError] = useState("");
  const [commentText, setCommentText] = useState("");
  const [voterId] = useState(getVoterId);
  const [reopenMode, setReopenMode] = useState(false);
  const [reopenNote, setReopenNote] = useState("");
  const [reopenPhoto, setReopenPhoto] = useState(null);
  const [assignedDept, setAssignedDept] = useState(complaint.assigned_department || "");
  const [assignedTeam, setAssignedTeam] = useState(complaint.assigned_team || "");
  const [progressNote, setProgressNote] = useState(complaint.progress_note || "");
  const [completionPhoto, setCompletionPhoto] = useState(null);
  const [completionPreview, setCompletionPreview] = useState("");
  const [completionCameraOpen, setCompletionCameraOpen] = useState(false);
  const fileRef = useRef(null);
  const completionFileRef = useRef(null);
  const isCitizenVerify = complaint.status === "Marked Resolved";
  const isOfficer = roleSession?.role === "officer";

  useEffect(() => () => {
    if (completionPreview) URL.revokeObjectURL(completionPreview);
  }, [completionPreview]);

  const loadDiscussion = useCallback(async () => {
    setDiscussionLoading(true);
    setDiscussionError("");
    try {
      const data = await api(
        `/api/complaints/${encodeURIComponent(complaint.complaint_id)}/discussion`,
        { headers: { "X-Voter-ID": voterId } },
      );
      setDiscussion(data);
    } catch (requestError) {
      setDiscussionError(requestError.message || API_ERROR);
    } finally {
      setDiscussionLoading(false);
    }
  }, [complaint.complaint_id, voterId]);

  useEffect(() => {
    loadDiscussion();
  }, [loadDiscussion]);

  const toggleUpvote = async () => {
    if (!discussion || discussionBusy) return;
    setDiscussionBusy(true);
    setDiscussionError("");
    try {
      const updated = await api(
        `/api/complaints/${encodeURIComponent(complaint.complaint_id)}/upvote`,
        {
          method: discussion.has_upvoted ? "DELETE" : "PUT",
          headers: { "X-Voter-ID": voterId },
        },
      );
      setDiscussion((current) => current ? { ...current, ...updated } : current);
    } catch (requestError) {
      setDiscussionError(requestError.message || API_ERROR);
    } finally {
      setDiscussionBusy(false);
    }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    const message = commentText.trim();
    if (!discussion || !message || discussionBusy) return;
    setDiscussionBusy(true);
    setDiscussionError("");
    try {
      const result = await api(
        `/api/complaints/${encodeURIComponent(complaint.complaint_id)}/discussion`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        },
      );
      setDiscussion((current) => current ? {
        ...current,
        comments: [result.comment, ...current.comments],
        comment_count: current.comment_count + 1,
      } : current);
      setCommentText("");
    } catch (requestError) {
      setDiscussionError(requestError.message || API_ERROR);
    } finally {
      setDiscussionBusy(false);
    }
  };

  const verify = async (confirmed) => {
    if (!confirmed && reopenPhoto && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(reopenPhoto.type)) {
      setError("Choose a JPG, PNG, WebP or GIF image.");
      return;
    }
    if (!confirmed && reopenPhoto && reopenPhoto.size > 10 * 1024 * 1024) {
      setError("Choose an image smaller than 10 MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let updated;
      if (confirmed) {
        updated = await api(`/api/complaints/${encodeURIComponent(complaint.complaint_id)}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmed: true }),
        });
      } else {
        const data = new FormData();
        data.append("confirmed", "false");
        if (reopenNote.trim()) data.append("reopen_note", reopenNote.trim());
        if (reopenPhoto) data.append("photo", reopenPhoto);
        updated = await api(`/api/complaints/${encodeURIComponent(complaint.complaint_id)}/verify`, { method: "POST", body: data });
      }
      onUpdated(updated);
      setReopenMode(false);
    } catch (requestError) {
      setError(requestError.message || API_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const applyCompletionPhoto = (selected) => {
    setError("");
    if (selected && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(selected.type)) {
      setError("Choose a JPG, PNG, WebP or GIF image.");
      return;
    }
    if (selected && selected.size > 10 * 1024 * 1024) {
      setError("Choose an image smaller than 10 MB.");
      return;
    }
    if (completionPreview) URL.revokeObjectURL(completionPreview);
    setCompletionPreview(selected ? URL.createObjectURL(selected) : "");
    setCompletionPhoto(selected);
  };

  const chooseCompletionPhoto = (event) => {
    applyCompletionPhoto(event.target.files?.[0] || null);
  };

  const removeCompletionPhoto = () => {
    if (completionPreview) URL.revokeObjectURL(completionPreview);
    setCompletionPreview("");
    setCompletionPhoto(null);
    if (completionFileRef.current) completionFileRef.current.value = "";
  };

  const advanceStatus = async () => {
    if (!isOfficer) {
      onRequestOfficerLogin?.();
      return;
    }
    const nextStatus = complaint.allowed_next_statuses?.[0];
    if (!nextStatus) return;
    setBusy(true);
    setError("");
    try {
      const headers = {
        "X-FixLoop-Role": roleSession.role,
        "X-Officer-Token": roleSession.token,
      };
      let updated;
      if (completionPhoto) {
        const data = new FormData();
        data.append("new_status", nextStatus);
        data.append("actor", "Municipal Officer");
        if (assignedDept.trim()) data.append("assigned_department", assignedDept.trim());
        if (assignedTeam.trim()) data.append("assigned_team", assignedTeam.trim());
        if (progressNote.trim()) data.append("progress_note", progressNote.trim());
        data.append("photo", completionPhoto);
        updated = await api(`/api/complaints/${encodeURIComponent(complaint.complaint_id)}/status`, {
          method: "PATCH",
          headers,
          body: data,
        });
      } else {
        updated = await api(`/api/complaints/${encodeURIComponent(complaint.complaint_id)}/status`, {
          method: "PATCH",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            new_status: nextStatus,
            actor: "Municipal Officer",
            assigned_department: assignedDept.trim() || null,
            assigned_team: assignedTeam.trim() || null,
            progress_note: progressNote.trim() || null,
          }),
        });
      }
      removeCompletionPhoto();
      onUpdated(updated);
    } catch (requestError) {
      setError(requestError.message || API_ERROR);
    } finally {
      setBusy(false);
    }
  };

  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <aside className="ticket-drawer" role="dialog" aria-modal="true" aria-labelledby="ticket-heading">
      <header className="drawer-header"><div><span className="drawer-kicker">REPORT DETAILS</span><strong>{complaint.complaint_id}</strong></div><button className="icon-button" aria-label="Close report details" onClick={onClose}><X size={18} /></button></header>
      <div className="drawer-content">
        <div className="ticket-category"><span className="ticket-category-icon"><CategoryIcon name={complaint.category} size={22} /></span><span><h2 id="ticket-heading">{complaint.category}</h2><p><MapPin size={16} /> {complaint.landmark || "Location not set"}</p></span></div>
        <StatusPill status={complaint.status} />
        <div className="ticket-meta-grid"><div><span>PRIORITY</span><strong className={`priority-text priority-${complaint.severity.toLowerCase()}`}><i />{complaint.severity}</strong></div><div><span>REPORTED</span><strong>{formatDate(complaint.created_at)}</strong></div><div><span>LANGUAGE</span><strong>{LANGUAGES.find((item) => item.value === complaint.language)?.label || complaint.language}</strong></div><div><span>NEIGHBOURS</span><strong>{complaint.support_count || 1} supporting</strong></div>{complaint.assigned_department && <div><span>DEPARTMENT</span><strong>{complaint.assigned_department}</strong></div>}{complaint.assigned_team && <div><span>TEAM</span><strong>{complaint.assigned_team}</strong></div>}{complaint.progress_note && <div><span>REPAIR NOTE</span><strong>{complaint.progress_note}</strong></div>}</div>
        {complaint.raw_transcript && <div className="transcript-quote"><span>THE ORIGINAL REPORT</span><p>“{complaint.raw_transcript}”</p></div>}
        {(complaint.photo_url || complaint.evidence?.some((item) => item.photo_url)) && <div className="evidence-preview"><span>PHOTO EVIDENCE</span><div className="evidence-thumbnails">{[complaint.photo_url, ...(complaint.evidence || []).map((item) => item.photo_url)].filter(Boolean).map((url, index) => <img key={`${url}-${index}`} src={mediaUrl(url)} alt={`Report evidence ${index + 1}`} />)}</div></div>}
        {Number.isFinite(complaint.latitude) && <a className="ticket-map-link" href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=17/${complaint.latitude}/${complaint.longitude}`} target="_blank" rel="noreferrer"><MapPin size={18} /><span><strong>View on OpenStreetMap</strong><small>{complaint.latitude.toFixed(5)}, {complaint.longitude.toFixed(5)}</small></span><ArrowRight size={14} /></a>}

        <section className="public-discussion" aria-label="Public discussion">
          <div className="discussion-heading">
            <div><span>NEIGHBOURHOOD VOICE</span><h3>Public discussion</h3></div>
            <span className="discussion-count"><MessageCircle size={12} />{discussion?.comment_count || 0}</span>
          </div>
          {!isOfficer && (
            <>
              <p className="discussion-intro">Upvote to show support, or share how this issue affects your neighbourhood.</p>
              <button
                className={`discussion-upvote ${discussion?.has_upvoted ? "is-upvoted" : ""}`}
                aria-pressed={Boolean(discussion?.has_upvoted)}
                onClick={toggleUpvote}
                disabled={!discussion || discussionBusy}
              >
                <ThumbsUp size={18} />
                <span>{discussion?.has_upvoted ? "You support this issue" : "Add your voice"}</span>
                <strong>{discussion?.upvote_count ?? "—"}</strong>
              </button>
              <small className="discussion-note">One upvote per browser. Comments are public and posted as “Neighbour”; avoid personal details.</small>
            </>
          )}
          <form className="discussion-form" onSubmit={submitComment}>
            <label className="visually-hidden" htmlFor="public-comment">Add a public comment</label>
            <textarea
              id="public-comment"
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              placeholder="Share an update or how this issue affects you…"
              maxLength={500}
              disabled={!discussion || discussionLoading}
            />
            <div className="discussion-form-footer">
              <span>{commentText.length}/500</span>
              <button type="submit" disabled={!discussion || !commentText.trim() || discussionBusy}>
                {discussionBusy ? "Posting…" : "Post comment"} <ArrowRight size={13} />
              </button>
            </div>
          </form>
          {discussionError && <div className="dialog-error discussion-error" role="alert">
            <CircleHelp size={14} /><span>{discussionError}</span>
            <button type="button" onClick={loadDiscussion} disabled={discussionLoading}>Try again</button>
          </div>}
          <div className="discussion-comments" aria-live="polite">
            {discussionLoading ? <p className="discussion-empty">Loading discussion…</p> : discussion?.comments.length ? discussion.comments.map((comment) => (
              <article className="discussion-comment" key={comment.id}>
                <span className="comment-avatar">N</span>
                <div><strong>{comment.author}</strong><time dateTime={comment.created_at}>{formatDate(comment.created_at)}</time><p>{comment.message}</p></div>
              </article>
            )) : !discussionError && <p className="discussion-empty">No comments yet. Start the conversation.</p>}
          </div>
        </section>

        {!isOfficer && isCitizenVerify && <div className="verify-panel">
          {!reopenMode ? <>
            <span className="verify-eyebrow"><CheckCircle2 size={18} /> CITY TEAM MARKED THIS FIXED</span>
            <h3>Is the issue resolved?</h3>
            <p>Your confirmation is what closes the loop. If it’s still there, reopen the report and let the team know.</p>
            <button className="confirm-button" onClick={() => verify(true)} disabled={busy}>{busy ? "Saving…" : <><Check size={16} /> Yes, it’s fixed</>}</button>
            <button className="reopen-button" onClick={() => setReopenMode(true)} disabled={busy}>Not yet — reopen this report</button>
          </> : <>
            <span className="verify-eyebrow"><ArrowLeft size={15} /> REOPEN THIS REPORT</span>
            <h3>Still needs attention?</h3>
            <textarea value={reopenNote} onChange={(event) => setReopenNote(event.target.value)} placeholder="Tell the city team what still needs fixing…" maxLength={1000} />
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(event) => setReopenPhoto(event.target.files?.[0] || null)} />
            <button className="reopen-photo-button" onClick={() => fileRef.current?.click()}><Upload size={14} />{reopenPhoto ? reopenPhoto.name : "Add a current photo (optional)"}</button>
            <button className="confirm-button reopen-confirm" onClick={() => verify(false)} disabled={busy}>{busy ? "Reopening…" : "Reopen report"}</button>
            <button className="reopen-button" onClick={() => setReopenMode(false)}>Cancel</button>
          </>}
        </div>}

        {!isCitizenVerify && complaint.allowed_next_statuses?.length > 0 && (
          isOfficer ? (
            <div className="operator-action">
              <span className="verify-eyebrow"><ShieldCheck size={15} /> MUNICIPAL OFFICER WORKFLOW</span>
              <p>Assign a city department, record repair progress, and advance to the next workflow step.</p>
              <label className="form-field">
                <span>ASSIGNED DEPARTMENT</span>
                <select value={assignedDept} onChange={(e) => setAssignedDept(e.target.value)}>
                  <option value="">Select department (optional)</option>
                  <option value="Road Maintenance">Road Maintenance</option>
                  <option value="Sanitation & Drainage">Sanitation &amp; Drainage</option>
                  <option value="Water & Stormwater">Water &amp; Stormwater</option>
                  <option value="Streetlight & Electricity">Streetlight &amp; Electricity</option>
                  <option value="Drainage & Sewerage">Drainage &amp; Sewerage</option>
                </select>
              </label>
              <label className="form-field">
                <span>RESPONSIBLE TEAM</span>
                <input
                  value={assignedTeam}
                  onChange={(e) => setAssignedTeam(e.target.value)}
                  placeholder="e.g., Ward 14 Road Crew A"
                  maxLength={120}
                />
              </label>
              <label className="form-field">
                <span>REPAIR PROGRESS NOTE</span>
                <textarea
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="Inspection findings, crew dispatch, or completion summary…"
                  maxLength={600}
                />
              </label>
              <div className="evidence-field">
                <div><strong>COMPLETION EVIDENCE <small>OPTIONAL</small></strong><p>Attach a repair photo or capture with camera.</p></div>
                <input ref={completionFileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={chooseCompletionPhoto} hidden />
                <div className="evidence-actions">
                  <button type="button" className="upload-button" onClick={() => setCompletionCameraOpen(true)}><Camera size={15} /> Take photo</button>
                  <button type="button" className="upload-button" onClick={() => completionFileRef.current?.click()}><Upload size={15} />{completionPhoto ? "Change file" : "Add photo"}</button>
                </div>
              </div>
              {completionCameraOpen && <CameraCaptureModal onClose={() => setCompletionCameraOpen(false)} onCapture={(file) => { applyCompletionPhoto(file); setCompletionCameraOpen(false); }} />}
              {completionPhoto && (
                <div className="photo-chip">
                  <img src={completionPreview} alt="" />
                  <span><CheckCircle2 size={14} />{completionPhoto.name}</span>
                  <button type="button" onClick={removeCompletionPhoto} aria-label="Remove completion photo"><X size={14} /></button>
                </div>
              )}
              <button className="primary-button full-button" onClick={advanceStatus} disabled={busy}>
                {busy ? "Updating…" : <>Move to {complaint.allowed_next_statuses[0]} <ArrowRight size={18} /></>}
              </button>
            </div>
          ) : (
            <div className="operator-action operator-locked">
              <span className="verify-eyebrow"><ShieldCheck size={15} /> MUNICIPAL WORKFLOW</span>
              <p>Only authorized Municipal Officers can assign departments or advance ticket status.</p>
              <button type="button" className="outline-button full-button" onClick={() => onRequestOfficerLogin?.()}>
                <ShieldCheck size={16} /> Sign in as Municipal Officer
              </button>
            </div>
          )
        )}
        {complaint.status === "Verified Resolved" && <div className="verified-note"><CheckCircle2 size={16} /><span><strong>Confirmed by a resident</strong><small>The city team marked this resolved and the citizen confirmed the repair.</small></span></div>}
        {complaint.status === "Marked Resolved" && <div className="verified-note waiting-note"><Clock3 size={16} /><span><strong>Waiting for resident confirmation</strong><small>This repair is not closed until a resident verifies it.</small></span></div>}

        <div className="timeline-section"><div className="timeline-heading"><span>ACTIVITY</span><span>{complaint.status_history?.length || 0} updates</span></div>
          <div className="timeline">
            {(complaint.status_history || []).slice().reverse().map((entry, index) => <div className="timeline-item" key={`${entry.id}-${entry.changed_at}`}>
              <span className={`timeline-marker ${index === 0 ? "timeline-current" : ""}`}>{index === 0 ? <Check size={11} /> : null}</span>
              <div><strong>{entry.new_status}</strong><p>{entry.actor}</p><small>{formatDate(entry.changed_at)}</small></div>
            </div>)}
            {(!complaint.status_history || !complaint.status_history.length) && <p className="timeline-empty">No activity updates yet.</p>}
          </div>
        </div>
        {error && <div className="dialog-error drawer-error" role="alert"><CircleHelp size={18} />{error}</div>}
      </div>
      <footer className="drawer-footer"><ShieldCheck size={17} /> All updates are recorded in the activity log.</footer>
    </aside>
  </div>;
}

export default App;
