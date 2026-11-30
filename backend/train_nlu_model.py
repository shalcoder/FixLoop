"""Train and serialize the zero-key offline multilingual ML classifier for FixLoop.

Produces `backend/models/fixloop_nlu.joblib` (<2 MB, <5 ms CPU inference) covering:
- 13 language variants (hi-IN, hinglish, ta-IN, tanglish, mr-IN, minglish,
  kn-IN, kanglish, te-IN, tenglish, gu-IN, gujlish, en-IN)
- 5 hazard categories (Pothole, Waterlogging, Open Manhole, Broken Road Edge, Streetlight)
- 3 severity levels (High, Medium, Low)
"""

from __future__ import annotations

import itertools
import time
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.pipeline import FeatureUnion, Pipeline

MODEL_OUT_PATH = Path(__file__).resolve().parent / "models" / "fixloop_nlu.joblib"

# (language_code, landmark_phrases, hazard_phrases_by_category, severity_cues)
LANGUAGE_TEMPLATES: list[dict] = [
    {
        "lang": "hi-IN",
        "landmarks": ["स्कूल गेट के पास", "बस स्टॉप के सामने", "मेट्रो स्टेशन के बाहर", "गांधी चौक के पास", "अस्पताल के पास"],
        "hazards": {
            "Pothole": ["गड्ढा है", "बड़ा गड्ढा हो गया है", "सड़क में गहरा गड्ढा है", "छोटा गड्ढा है"],
            "Waterlogging": ["पानी भरा है", "बारिश का पानी जमा है", "जलभराव हो गया है", "नाली जाम से पानी खड़ा है"],
            "Open Manhole": ["मैनहोल खुला है", "गटर का ढक्कन नहीं है", "खुला नाला बहुत खतरनाक है", "चैंबर खुला पड़ा है"],
            "Broken Road Edge": ["सड़क का किनारा टूटा है", "फुटपाथ टूटा हुआ है", "सड़क धंस गई है", "पटरी टूटी है"],
            "Streetlight": ["स्ट्रीट लाइट बंद है", "बत्ती नहीं जल रही है", "खंभा खराब है अंधेरा है", "सड़क की लाइट खराब है"],
        },
        "high_cues": ["बहुत खतरनाक", "तुरंत", "बड़ा", "गहरा", "दुर्घटना हो सकती है"],
        "low_cues": ["छोटा सा", "थोड़ा", "मामूली"],
    },
    {
        "lang": "hinglish",
        "landmarks": ["school gate ke paas", "metro station ke samne", "bus stop ke bahar", "main chowk ke pass", "mandir ke paas"],
        "hazards": {
            "Pothole": ["ek bada pothole hai", "sadak pe gaddha hai", "gehra khadda ho gaya", "chinna? nahi chota gaddha hai"],
            "Waterlogging": ["bahut paani bhara hai", "road pe paani jama hai", "baarish ka paani ruka hai", "naali jaam hai"],
            "Open Manhole": ["manhole khula hai", "gutter ka dhakkan nahi hai", "naali khuli padi hai", "dhakkan gayab hai"],
            "Broken Road Edge": ["road ka kinara toota hai", "footpath toota hua hai", "sadak dhas gayi hai", "side toot gaya"],
            "Streetlight": ["streetlight bilkul band hai", "batti gul hai raat ko andhera", "light nahi jal rahi", "khamba kharab hai"],
        },
        "high_cues": ["bohot khatarnak", "urgent", "bada", "gehra", "accident ho sakta"],
        "low_cues": ["chota", "thoda sa", "halka"],
    },
    {
        "lang": "ta-IN",
        "landmarks": ["பள்ளி வாசல் பக்கத்தில்", "பஸ் ஸ்டாப் அருகே", "ரயில் நிலையம் முன்னால்", "கோவில் எதிரில்", "மருத்துவமனை பக்கத்தில்"],
        "hazards": {
            "Pothole": ["பெரிய குழி இருக்கு", "சாலையில் பள்ளம் உள்ளது", "சின்ன குழி இருக்கு", "ரோட்டில் குழி"],
            "Waterlogging": ["தண்ணீர் தேங்கி இருக்கு", "மழை நீர் நிற்குது", "நீர் தேக்கம் அதிகம்", "சாலை முழுவதும் தண்ணீர்"],
            "Open Manhole": ["சாக்கடை மூடி திறந்திருக்கு", "மனிதக் குழி மூடி இல்லை", "திறந்த சாக்கடை ஆபத்து", "மூடி உடைந்துள்ளது"],
            "Broken Road Edge": ["சாலை ஓரம் உடைஞ்சு போச்சு", "நடைபாதை உடைந்துள்ளது", "ரோடு ஓரம் இடிஞ்சு போச்சு", "சாலை விளிம்பு சேதம்"],
            "Streetlight": ["தெருவிளக்கு எரியவில்லை", "விளக்கு எரியல இருட்டா இருக்கு", "மின்விளக்கு பழுதாகி உள்ளது", "லைட் எரியவில்லை"],
        },
        "high_cues": ["ரொம்ப ஆபத்து", "பெரிய", "அவசரம்", "விபத்து"],
        "low_cues": ["சின்ன", "கொஞ்சம்", "லேசான"],
    },
    {
        "lang": "tanglish",
        "landmarks": ["school entrance pakkathula", "bus stop kitta", "metro station munnaadi", "temple ethirla", "signal pakkathula"],
        "hazards": {
            "Pothole": ["oru periya pothole irukku", "road la pallam irukku", "chinna kuzhi irukku", "deep kuzhi irukku"],
            "Waterlogging": ["road full-a thanni nikkuthu", "mazhai thanni thengi irukku", "thanni pogala", "drainage thanni nikkuthu"],
            "Open Manhole": ["manhole open ah irukku", "saakkadai moodi illa", "gutter open romba abathu", "manhole moodi odanjirukku"],
            "Broken Road Edge": ["road oram odanju pochu", "footpath odanju irukku", "road side idinju pochu", "edge broken ah irukku"],
            "Streetlight": ["streetlight work aagala", "theru vilakku eriyala", "night la romba irutta irukku", "light illa"],
        },
        "high_cues": ["romba abathu", "periya", "danger", "two-wheeler vizhuranga"],
        "low_cues": ["chinna", "konjam", "patch work"],
    },
    {
        "lang": "mr-IN",
        "landmarks": ["शाळेजवळ", "बस स्टॉप समोर", "रेल्वे स्टेशन बाहेर", "चौकाजवळ", "मंदिरासमोर"],
        "hazards": {
            "Pothole": ["रस्त्यावर मोठा खड्डा आहे", "खोल खळगा पडला आहे", "लहान खड्डा आहे", "रस्त्यात खड्डे आहेत"],
            "Waterlogging": ["रस्त्यावर पाणी साचलं आहे", "पावसाचे पाणी तुंबले आहे", "गटार तुंबली असून पाणी आहे", "खूप पाणी साचले आहे"],
            "Open Manhole": ["गटार उघडे आहे", "मॅनहोलचे झाकण नाहीये", "उघडं गटार खूप धोकादायक आहे", "झाकण तुटलेले आहे"],
            "Broken Road Edge": ["रस्त्याचा कडेला तुटला आहे", "फूटपाथ खचला आहे", "रस्त्याची कडा तुटली आहे", "रस्ता खचला आहे"],
            "Streetlight": ["पथदिवा बंद आहे", "रस्त्याचा दिवा लागत नाही", "संपूर्ण अंधार आहे", "स्ट्रीट लाईट बंद आहे"],
        },
        "high_cues": ["खूप धोकादायक", "मोठा", "खोल", "अपघात होऊ शकतो"],
        "low_cues": ["लहान", "थोडं", "किरकोळ"],
    },
    {
        "lang": "minglish",
        "landmarks": ["school gate jawal", "bus stop samor", "station baher", "chowk javal", "mandir shejari"],
        "hazards": {
            "Pothole": ["rastyavar motha khadda aahe", "khol khalga aahe", "lahan khadda aahe", "rastyat khadde aahet"],
            "Waterlogging": ["paani sachla aahe", "pavsache paani tumbala aahe", "rastyavar paani bharla aahe", "gatar tumbali aahe"],
            "Open Manhole": ["gatar ughda aahe", "jhakan nahiye", "ughde gatar dhokadayak aahe", "manhole ughda aahe"],
            "Broken Road Edge": ["rastyachi kada tutli aahe", "kadela tutla aahe", "rasta khachla aahe", "footpath tutla aahe"],
            "Streetlight": ["pathdiva band aahe", "diva band aahe raatri andhar aahe", "light band aahe", "khamb kharab aahe"],
        },
        "high_cues": ["dhokadayak", "motha", "khol", "lavkar"],
        "low_cues": ["lahan", "thoda", "normal"],
    },
    {
        "lang": "kn-IN",
        "landmarks": ["ಶಾಲೆ ಗೇಟ್ ಹತ್ತಿರ", "ಬಸ್ ನಿಲ್ದಾಣ ಮುಂದೆ", "ಮೆಟ್ರೋ ನಿಲ್ದಾಣ ಹತ್ತಿರ", "ಆಸ್ಪತ್ರೆ ಪಕ್ಕದಲ್ಲಿ", "ದೇವಸ್ಥಾನ ಎದುರು"],
        "hazards": {
            "Pothole": ["ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ", "ರಸ್ತೆಯಲ್ಲಿ ಹಳ್ಳ ಇದೆ", "ಚಿಕ್ಕ ಗುಂಡಿ ಇದೆ", "ರಸ್ತೆ ಗುಂಡಿ ಅಪಾಯಕಾರಿ"],
            "Waterlogging": ["ನೀರು ನಿಂತಿದೆ", "ಮಳೆ ನೀರು ತುಂಬಿದೆ", "ರಸ್ತೆ ತುಂಬಾ ನೀರು ಇದೆ", "ಜಲಾವೃತವಾಗಿದೆ"],
            "Open Manhole": ["ತೆರೆದ ಮೋರಿ ಇದೆ", "ಮೋರಿ ಮುಚ್ಚಳ ಇಲ್ಲ", "ಮ್ಯಾನ್‌ಹೋಲ್ ತೆರೆದಿದೆ", "ತುಂಬಾ ಅಪಾಯದ ಮೋರಿ"],
            "Broken Road Edge": ["ರಸ್ತೆ ಅಂಚು ಮುರಿದಿದೆ", "ಫುಟ್‌ಪಾತ್ ಕುಸಿದಿದೆ", "ರಸ್ತೆ ಪಕ್ಕ ಮುರಿದಿದೆ", "ಅಂಚು ಕುಸಿದಿದೆ"],
            "Streetlight": ["ಬೀದಿ ದೀಪ ಉರಿಯುತ್ತಿಲ್ಲ", "ಲೈಟ್ ಇಲ್ಲ ಕತ್ತಲೆ ಇದೆ", "ಕಂಬದ ದೀಪ ಕೆಟ್ಟಿದೆ", "ರಾತ್ರಿ ಕತ್ತಲೆ ಇದೆ"],
        },
        "high_cues": ["ತುಂಬಾ ಅಪಾಯ", "ದೊಡ್ಡ", "ಆಳ", "ಅಪಘಾತ"],
        "low_cues": ["ಚಿಕ್ಕ", "ಸ್ವಲ್ಪ", "ಸಣ್ಣ"],
    },
    {
        "lang": "kanglish",
        "landmarks": ["school gate hatthira", "bus stop munde", "metro station pakkadalli", "circle hatthira", "temple eduru"],
        "hazards": {
            "Pothole": ["dodda gundi ide", "raste mele gundi ide", "chikka gundi ide", "tumba deep gundi ide"],
            "Waterlogging": ["neeru nintide", "male neeru tumbide", "raste full neeru ide", "neeru nillutte"],
            "Open Manhole": ["mori teredu ide", "muchhala illa", "tereda mori tumba apaya", "manhole open ide"],
            "Broken Road Edge": ["raste anchu muridu ide", "footpath muridu hogide", "raste kusidu ide", "anchu sari illa"],
            "Streetlight": ["beedhi deepa uriyuttilla", "streetlight illa kattale ide", "light work aaguttilla", "deepa band ide"],
        },
        "high_cues": ["tumba apaya", "dodda", "aala", "urgent"],
        "low_cues": ["chikka", "swalpa", "minor"],
    },
    {
        "lang": "te-IN",
        "landmarks": ["స్కూల్ గేట్ దగ్గర", "బస్ స్టాప్ ముందు", "మెట్రో స్టేషన్ పక్కన", "గుడి ఎదురుగా", "ఆసుపత్రి దగ్గర"],
        "hazards": {
            "Pothole": ["పెద్ద గుంత ఉంది", "రోడ్డుపై గొయ్యి ఉంది", "చిన్న గుంత ఉంది", "లోతైన గుంత ప్రమాదకరం"],
            "Waterlogging": ["నీళ్ళు నిలిచాయి", "వర్షపు నీరు చేరింది", "రోడ్డుపై నీరు నిలిచింది", "నీరు పోవడం లేదు"],
            "Open Manhole": ["మ్యాన్‌హోల్ తెరిచి ఉంది", "మూత లేదు", "తెరిచి ఉన్న కాలువ ప్రమాదం", "డ్రైనేజీ మూత లేదు"],
            "Broken Road Edge": ["రోడ్డు అంచు విరిగింది", "ఫుట్‌పాత్ కుంగింది", "రోడ్డు పక్క విరిగింది", "అంచు కూలిపోయింది"],
            "Streetlight": ["వీధి దీపం వెలగడం లేదు", "లైట్ వెలగడం లేదు చీకటిగా ఉంది", "దీపం పాడైంది", "రాత్రి చీకటి"],
        },
        "high_cues": ["చాలా ప్రమాదం", "పెద్ద", "లోతు", "ప్రమాదకర"],
        "low_cues": ["చిన్న", "కొంచెం", "సాధారణ"],
    },
    {
        "lang": "tenglish",
        "landmarks": ["school gate daggara", "bus stop mundu", "metro station pakkana", "temple eduruga", "hospital daggara"],
        "hazards": {
            "Pothole": ["pedda gunta undi", "road meeda goyyi undi", "chinna gunta undi", "deep gunta chala pramadam"],
            "Waterlogging": ["neellu nilichindi", "varsham neellu cherindi", "road meeda neeru undi", "neellu povatam ledu"],
            "Open Manhole": ["manhole terichi undi", "mootha ledu", "kaluva terichi undi pramadam", "open drain undi"],
            "Broken Road Edge": ["road anchu virigindi", "footpath virigindi", "road kungindi", "side edge virigindi"],
            "Streetlight": ["veedhi deepam velagatam ledu", "streetlight work avvatam ledu", "cheekati ga undi", "light ledu"],
        },
        "high_cues": ["chala pramadam", "pedda", "lotu", "urgent"],
        "low_cues": ["chinna", "konchem", "normal"],
    },
    {
        "lang": "gu-IN",
        "landmarks": ["શાળા ગેટ પાસે", "બસ સ્ટોપ સામે", "મેટ્રો સ્ટેશન બહાર", "મંદિર નજીક", "હોસ્પિટલ પાસે"],
        "hazards": {
            "Pothole": ["મોટો ખાડો છે", "રસ્તા પર ખાડો પડ્યો છે", "નાનો ખાડો છે", "ઊંડો ખાડો જોખમી છે"],
            "Waterlogging": ["પાણી ભરાયું છે", "વરસાદનું પાણી જમા થયું છે", "રસ્તા પર પાણી ભરાઈ ગયું છે", "ગટર ઉભરાય છે"],
            "Open Manhole": ["ગટર ખુલ્લી છે", "ઢાંકણ નથી", "મેનહોલ ખુલ્લું છે જોખમી છે", "ખુલ્લી ગટર છે"],
            "Broken Road Edge": ["રસ્તાની કિનારી તૂટેલી છે", "ફૂટપાથ તૂટેલો છે", "રસ્તો બેસી ગયો છે", "કિનારી તૂટી ગઈ છે"],
            "Streetlight": ["સ્ટ્રીટ લાઇટ બંધ છે", "દીવો બંધ છે અંધારું છે", "લાઇટ ચાલુ નથી", "થાંભલાની લાઇટ ખરાબ છે"],
        },
        "high_cues": ["ખૂબ જોખમી", "મોટો", "ઊંડો", "ખતરનાક"],
        "low_cues": ["નાનો", "થોડું", "સામાન્ય"],
    },
    {
        "lang": "gujlish",
        "landmarks": ["school gate pase", "bus stop saame", "metro station bahar", "temple najik", "chowk pase"],
        "hazards": {
            "Pothole": ["moto khado chhe", "rasta par khado chhe", "nano khado chhe", "undo khado jokhami chhe"],
            "Waterlogging": ["paani bharayu chhe", "rasta par paani bharay gayu", "varasad nu paani jama chhe", "gatar ubhratu chhe"],
            "Open Manhole": ["gatar khullu chhe", "dhakan nathi", "manhole khullu chhe", "khullu gatar jokhami chhe"],
            "Broken Road Edge": ["rasta ni kinari tuteli chhe", "rasto tutelo chhe", "footpath tutelo chhe", "rasto besi gayo"],
            "Streetlight": ["street light bandh chhe", "divo bandh chhe andharu chhe", "light chalu nathi", "raatre bahu andharu"],
        },
        "high_cues": ["bahu jokhami", "moto", "ghano", "khatarnak"],
        "low_cues": ["nano", "thodu", "normal"],
    },
    {
        "lang": "en-IN",
        "landmarks": ["near the school entrance", "outside the metro station", "opposite the bus stop", "at the main junction", "beside the hospital gate"],
        "hazards": {
            "Pothole": ["there is a deep pothole", "big pothole on the road", "small pothole needs patching", "dangerous crater on the lane"],
            "Waterlogging": ["severe waterlogging on the street", "stagnant rainwater flooded the road", "drainage overflow waterlogged", "knee deep water"],
            "Open Manhole": ["open manhole without cover", "uncovered sewer drain on the road", "missing manhole cover", "open drain hazard"],
            "Broken Road Edge": ["broken road edge caved in", "eroded road shoulder near drain", "collapsed pavement edge", "footpath broken"],
            "Streetlight": ["streetlight is not working", "dark street with fused lamp post", "lights out near the crossing", "dim flickering streetlight"],
        },
        "high_cues": ["very dangerous", "deep", "urgent", "severe", "two-wheeler accident risk"],
        "low_cues": ["small", "minor", "slight", "patch"],
    },
]

STATUS_QUERY_EXAMPLES: list[tuple[str, str]] = [
    ("hi-IN", "मेरी सड़क शिकायत की स्थिति क्या है?"),
    ("hi-IN", "मेरी शिकायत का क्या हुआ?"),
    ("hinglish", "Meri road complaint ka kya hua?"),
    ("hinglish", "Mere ticket ka status batao"),
    ("ta-IN", "என் புகார் நிலை என்ன?"),
    ("ta-IN", "புகார் எங்கே உள்ளது?"),
    ("tanglish", "Ennoda complaint status enna?"),
    ("tanglish", "Complaint enna aachu?"),
    ("mr-IN", "माझ्या तक्रारीची स्थिती काय आहे?"),
    ("mr-IN", "माझ्या तक्रारीचं काय झालं?"),
    ("minglish", "Majhya takraricha status kay aahe?"),
    ("minglish", "Majhi complaint kay jhala?"),
    ("kn-IN", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ ಏನು?"),
    ("kn-IN", "ನನ್ನ ದೂರು ಎಲ್ಲಿಯವರೆಗೆ ಬಂದಿದೆ?"),
    ("kanglish", "Nanna durina status enu?"),
    ("kanglish", "Nanna complaint en aaytu?"),
    ("te-IN", "నా ఫిర్యాదు స్థితి ఏమిటి?"),
    ("te-IN", "నా కంప్లైంట్ ఏమైంది?"),
    ("tenglish", "Naa complaint status enti?"),
    ("tenglish", "Naa phiryadu emaindi?"),
    ("gu-IN", "મારી ફરિયાદની સ્થિતિ શું છે?"),
    ("gu-IN", "મારી ફરિયાદનું શું થયું?"),
    ("gujlish", "Mari fariyad nu status shu chhe?"),
    ("gujlish", "Mari complaint nu shu thayu?"),
    ("en-IN", "What is the status of my latest complaint?"),
    ("en-IN", "Check my road repair ticket status"),
]


def _infer_severity_label(text: str, category: str, high_cues: list[str], low_cues: list[str]) -> str:
    lowered = text.lower()
    if any(c in lowered or c in text for c in high_cues):
        return "High"
    if any(c in lowered or c in text for c in low_cues):
        return "Low"
    if category == "Open Manhole":
        return "High"
    return "Medium"


def build_training_corpus() -> tuple[list[str], list[str], list[str], list[str], list[str]]:
    """Generate a balanced multilingual training corpus for language, category, and severity."""
    lang_texts: list[str] = []
    lang_labels: list[str] = []

    cat_texts: list[str] = []
    cat_labels: list[str] = []
    sev_labels: list[str] = []

    for spec in LANGUAGE_TEMPLATES:
        lang = spec["lang"]
        landmarks = spec["landmarks"]
        high_cues = spec["high_cues"]
        low_cues = spec["low_cues"]

        for category, phrases in spec["hazards"].items():
            for lm, phrase in itertools.product(landmarks, phrases):
                sentence = f"{lm} {phrase}"
                lang_texts.append(sentence)
                lang_labels.append(lang)
                cat_texts.append(sentence)
                cat_labels.append(category)
                sev_labels.append(_infer_severity_label(sentence, category, high_cues, low_cues))

            # Add cue-augmented severity samples
            for cue in high_cues[:2]:
                sentence = f"{landmarks[0]} {cue} {phrases[0]}"
                lang_texts.append(sentence)
                lang_labels.append(lang)
                cat_texts.append(sentence)
                cat_labels.append(category)
                sev_labels.append("High")

            for cue in low_cues[:2]:
                sentence = f"{landmarks[1]} {cue} {phrases[-1]}"
                lang_texts.append(sentence)
                lang_labels.append(lang)
                cat_texts.append(sentence)
                cat_labels.append(category)
                sev_labels.append("Low")

    for lang_code, query in STATUS_QUERY_EXAMPLES:
        lang_texts.append(query)
        lang_labels.append(lang_code)

    return lang_texts, lang_labels, cat_texts, cat_labels, sev_labels


def _make_pipeline(max_features: int = 12000) -> Pipeline:
    features = FeatureUnion(
        [
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, max_features=max_features)),
            ("word", TfidfVectorizer(analyzer="word", ngram_range=(1, 2), sublinear_tf=True, max_features=4000)),
        ]
    )
    return Pipeline(
        [
            ("features", features),
            ("clf", LogisticRegression(max_iter=1000, C=12.0)),
        ]
    )


def train_and_save(out_path: Path = MODEL_OUT_PATH) -> dict[str, float]:
    """Train language, category, and severity models, evaluate CV accuracy, and save bundle."""
    lang_x, lang_y, cat_x, cat_y, sev_y = build_training_corpus()

    lang_pipe = _make_pipeline(max_features=14000)
    cat_pipe = _make_pipeline(max_features=12000)
    sev_pipe = _make_pipeline(max_features=8000)

    cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)
    lang_cv = float(cross_val_score(lang_pipe, lang_x, lang_y, cv=cv).mean())
    cat_cv = float(cross_val_score(cat_pipe, cat_x, cat_y, cv=cv).mean())
    sev_cv = float(cross_val_score(sev_pipe, cat_x, sev_y, cv=cv).mean())

    lang_pipe.fit(lang_x, lang_y)
    cat_pipe.fit(cat_x, cat_y)
    sev_pipe.fit(cat_x, sev_y)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bundle = {
        "version": "1.0.0",
        "language_model": lang_pipe,
        "category_model": cat_pipe,
        "severity_model": sev_pipe,
        "metrics": {
            "language_cv_acc": round(lang_cv, 4),
            "category_cv_acc": round(cat_cv, 4),
            "severity_cv_acc": round(sev_cv, 4),
            "samples_language": len(lang_x),
            "samples_hazard": len(cat_x),
        },
    }
    joblib.dump(bundle, out_path, compress=3)

    # Benchmark single-utterance CPU inference speed
    t0 = time.perf_counter()
    lang_pipe.predict_proba(["इथे शाळेजवळ रस्त्यावर मोठा खड्डा आहे"])
    cat_pipe.predict_proba(["इथे शाळेजवळ रस्त्यावर मोठा खड्डा आहे"])
    latency_ms = (time.perf_counter() - t0) * 1000.0

    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"Saved {out_path} ({size_kb:.1f} KB) | "
        f"Lang CV={lang_cv:.4f}, Cat CV={cat_cv:.4f}, Sev CV={sev_cv:.4f} | "
        f"Inference={latency_ms:.2f} ms"
    )
    return {
        "size_kb": round(size_kb, 1),
        "language_cv_acc": round(lang_cv, 4),
        "category_cv_acc": round(cat_cv, 4),
        "severity_cv_acc": round(sev_cv, 4),
        "latency_ms": round(latency_ms, 2),
    }


if __name__ == "__main__":
    train_and_save()
