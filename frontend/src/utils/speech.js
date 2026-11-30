/** Browser Web Speech API (STT + TTS) wrappers across 9 Indian language families. */

export const LANGUAGE_OPTIONS = [
  { id: 'auto', shortLabel: 'Auto', label: 'Auto', sttLang: 'en-IN', ttsLang: 'en-IN', hint: 'Auto-detects Hinglish, Tanglish, Marathi, Kannada, Telugu, Gujarati & EN-IN' },
  { id: 'hi-IN', shortLabel: 'हिंदी', label: 'हिंदी / Hinglish', sttLang: 'hi-IN', ttsLang: 'hi-IN', hint: 'Hindi & Hinglish' },
  { id: 'ta-IN', shortLabel: 'தமிழ்', label: 'தமிழ் / Tanglish', sttLang: 'ta-IN', ttsLang: 'ta-IN', hint: 'Tamil & Tanglish' },
  { id: 'mr-IN', shortLabel: 'मराठी', label: 'मराठी / Minglish', sttLang: 'mr-IN', ttsLang: 'mr-IN', hint: 'Marathi & Romanized Marathi' },
  { id: 'kn-IN', shortLabel: 'ಕನ್ನಡ', label: 'ಕನ್ನಡ / Kanglish', sttLang: 'kn-IN', ttsLang: 'kn-IN', hint: 'Kannada & Kanglish' },
  { id: 'te-IN', shortLabel: 'తెలుగు', label: 'తెలుగు / Tenglish', sttLang: 'te-IN', ttsLang: 'te-IN', hint: 'Telugu & Tenglish' },
  { id: 'gu-IN', shortLabel: 'ગુજરાતી', label: 'ગુજરાતી / Gujlish', sttLang: 'gu-IN', ttsLang: 'gu-IN', hint: 'Gujarati & Gujlish' },
  { id: 'en-IN', shortLabel: 'EN-IN', label: 'English (IN)', sttLang: 'en-IN', ttsLang: 'en-IN', hint: 'Indian English' },
];

export const PRESET_VOICE_SAMPLES = [
  {
    id: 'hinglish-pothole',
    tag: 'Hinglish',
    language: 'auto',
    confidence: 0.92,
    transcript: 'Yahan school gate ke paas ek bada pothole hai',
    lat: 13.0419,
    lng: 80.23415,
  },
  {
    id: 'tanglish-pothole',
    tag: 'Tanglish',
    language: 'auto',
    confidence: 0.91,
    transcript: 'Inga school entrance pakkathula oru periya pothole irukku',
    lat: 13.0285,
    lng: 80.2442,
  },
  {
    id: 'tamil-manhole',
    tag: 'தமிழ்',
    language: 'ta-IN',
    confidence: 0.9,
    transcript: 'அடையாறு பஸ் ஸ்டாப் பக்கத்தில் சாக்கடை மூடி திறந்திருக்கு, ஆபத்து',
    lat: 13.0067,
    lng: 80.2572,
  },
  {
    id: 'hindi-water',
    tag: 'हिंदी',
    language: 'hi-IN',
    confidence: 0.9,
    transcript: 'यहाँ मेट्रो स्टेशन के सामने बहुत पानी भरा है',
    lat: 13.0849,
    lng: 80.2102,
  },
  {
    id: 'marathi-pothole',
    tag: 'मराठी',
    language: 'auto',
    confidence: 0.92,
    transcript: 'इथे शाळेजवळ रस्त्यावर मोठा खड्डा आहे',
    lat: 13.0312,
    lng: 80.2421,
  },
  {
    id: 'kannada-pothole',
    tag: 'ಕನ್ನಡ',
    language: 'auto',
    confidence: 0.92,
    transcript: 'ಇಲ್ಲಿ ಬಸ್ ನಿಲ್ದಾಣ ಹತ್ತಿರ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ',
    lat: 13.0451,
    lng: 80.2289,
  },
  {
    id: 'telugu-water',
    tag: 'తెలుగు',
    language: 'auto',
    confidence: 0.91,
    transcript: 'ఇక్కడ స్కూల్ గేట్ దగ్గర నీళ్ళు నిలిచాయి',
    lat: 13.0195,
    lng: 80.2394,
  },
  {
    id: 'gujarati-light',
    tag: 'ગુજરાતી',
    language: 'auto',
    confidence: 0.91,
    transcript: 'અહીં બસ સ્ટોપ પાસે સ્ટ્રીટ લાઇટ બંધ છે',
    lat: 13.0382,
    lng: 80.2512,
  },
  {
    id: 'english-edge',
    tag: 'English',
    language: 'en-IN',
    confidence: 0.93,
    transcript: 'Deeply eroded broken road edge outside Velachery school gate',
    lat: 12.9912,
    lng: 80.2215,
  },
  {
    id: 'noisy-low-conf',
    tag: 'Noisy Audio (<0.65)',
    language: 'auto',
    confidence: 0.48,
    transcript: 'Yahan bada pothole hai',
    lat: 13.0355,
    lng: 80.2491,
  },
];

export const PRESET_STATUS_QUERIES = [
  { label: 'Hinglish', transcript: 'Meri road complaint ka kya hua?', language: 'auto' },
  { label: 'Tanglish', transcript: 'Ennoda complaint status enna?', language: 'auto' },
  { label: 'मराठी', transcript: 'माझ्या तक्रारीची स्थिती काय आहे?', language: 'auto' },
  { label: 'ಕನ್ನಡ', transcript: 'ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ ಏನು?', language: 'auto' },
  { label: 'తెలుగు', transcript: 'నా ఫిర్యాదు స్థితి ఏమిటి?', language: 'auto' },
  { label: 'ગુજરાતી', transcript: 'મારી ફરિયાદની સ્થિતિ શું છે?', language: 'auto' },
  { label: 'English', transcript: 'What is the status of my latest complaint?', language: 'en-IN' },
];

let cachedVoices = [];

function refreshVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
    }
  } catch {
    // Ignore browser speech synthesis quirks
  }
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
}

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isAudioRecordingSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

export function isSpeechSynthesisSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.speechSynthesis && typeof window.SpeechSynthesisUtterance !== 'undefined');
}

export function getSttLang(selectedLang) {
  const found = LANGUAGE_OPTIONS.find((opt) => opt.id === selectedLang);
  return found ? found.sttLang : 'en-IN';
}

export function stopSpeechSynthesis() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function createSpeechSession({
  lang = 'en-IN',
  onInterim,
  onResult,
  onError,
  onEnd,
}) {
  // Prevent mic from capturing the app's own TTS speaker output
  stopSpeechSynthesis();

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onError?.('unsupported', 'Browser speech recognition is unavailable — use text input or voice samples below.');
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = getSttLang(lang);
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finished = false;

  recognition.onresult = (event) => {
    let interimText = '';
    let finalText = '';
    let finalConfidence = 0.9;

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const alternative = result[0];
      if (!alternative) continue;

      if (result.isFinal) {
        finalText += alternative.transcript;
        if (typeof alternative.confidence === 'number' && alternative.confidence > 0) {
          finalConfidence = alternative.confidence;
        }
      } else {
        interimText += alternative.transcript;
      }
    }

    if (interimText.trim()) {
      onInterim?.(interimText.trim());
    }
    if (finalText.trim()) {
      finished = true;
      onResult?.({
        transcript: finalText.trim(),
        confidence: Number(finalConfidence.toFixed(2)),
      });
    }
  };

  recognition.onerror = (event) => {
    const code = event?.error || 'unknown';
    const messageMap = {
      'not-allowed': 'Microphone permission denied. Type your report or pick a sample below.',
      'audio-capture': 'No microphone detected. Switched to text input fallback.',
      network: 'Browser speech service unreachable. Type your report or pick a sample below.',
      'no-speech': 'No speech detected. Tap the microphone again or type your report.',
      aborted: 'Listening stopped.',
    };
    onError?.(code, messageMap[code] || `Speech input fallback activated (${code}).`);
  };

  recognition.onend = () => {
    onEnd?.(finished);
  };

  try {
    recognition.start();
    return recognition;
  } catch (err) {
    onError?.('start-failed', err?.message || 'Could not start microphone.');
    return null;
  }
}

export async function createAudioRecorderSession({ onBlobReady, onError }) {
  stopSpeechSynthesis();
  if (!isAudioRecordingSupported()) {
    onError?.('Browser audio recording is unavailable.');
    return null;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = window.MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';
    const recorder = mimeType
      ? new window.MediaRecorder(stream, { mimeType })
      : new window.MediaRecorder(stream);
    const chunks = [];

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      if (blob.size > 0) {
        onBlobReady?.(blob);
      } else {
        onError?.('No audio captured. Please try speaking again.');
      }
    };

    recorder.onerror = () => {
      stream.getTracks().forEach((track) => track.stop());
      onError?.('Microphone recording failed.');
    };

    recorder.start();
    return {
      stop: () => {
        if (recorder.state !== 'inactive') recorder.stop();
      },
      abort: () => {
        stream.getTracks().forEach((track) => track.stop());
        if (recorder.state !== 'inactive') recorder.stop();
      },
    };
  } catch (err) {
    onError?.(err?.message || 'Microphone permission denied.');
    return null;
  }
}

export function speakText(text, lang = 'en-IN', { enabled = true } = {}) {
  if (!enabled || !text || !isSpeechSynthesisSupported()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    refreshVoices();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = lang || 'en-IN';
    const prefix = (lang || 'en-IN').split('-')[0].toLowerCase();
    utterance.rate = prefix === 'en' ? 0.98 : 0.92;
    utterance.pitch = 1.0;

    const voices = cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices() || [];
    const exactMatch = voices.find((v) => v.lang?.toLowerCase() === utterance.lang.toLowerCase());
    const familyMatch = voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
    if (exactMatch || familyMatch) {
      utterance.voice = exactMatch || familyMatch;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function isConfirmationUtterance(text = '') {
  const normalized = text.trim().replace(/[।.,!?]+$/g, '').toLowerCase();
  return /(?:^|\s)(confirm|confirmed|yes|submit|ok|okay|haan|haan ji|ha|theek hai|thik hai|sahi|aama|aamam|sari|hoy|nakki|barobar|howdu|haudu|avunu|avnu|haa|हाँ|हाँ जी|ठीक है|आमा|ஆமாம்|சரி|होय|नक्की|बरोबर|ಹೌದು|ಸರಿ|అవును|సరే|હા|બરાબર)(?=$|\s)/i.test(
    normalized
  );
}

export function isReopenUtterance(text = '') {
  const normalized = text.trim().toLowerCase();
  return /(reopen|not fixed|still broken|nahi bana|nahi hua|illa|sari aagala|tutle|baki aahe|sariyagilla|fix avvaledu|thik nathi|नहीं बना|नहीं हुआ|अभी भी|சரியாகல|இன்னும்|दुरुस्त नाही|संपले नाही|ಸರಿಹೋಗಿಲ್ಲ|బాగుపడలేదు|ઠીક નથી)/i.test(
    normalized
  );
}
