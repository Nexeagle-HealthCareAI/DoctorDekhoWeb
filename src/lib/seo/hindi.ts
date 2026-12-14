import { SPECIALTY_NAME_HI } from "@/lib/i18n/specialties";
import { fitDescription, fitTitle } from "@/lib/seo/titles";

// The Hindi pages: their own addresses under /hi, linked to the English page with hreflang, so Google can show a
// Hindi page to someone searching in Hindi ("पूर्णिया में यूरोलॉजिस्ट"). Only places in Hindi-speaking states get a
// Hindi page; Bengali comes later. The wording keeps the same rule as the English pages: no "best" or "top" (the
// NMC does not allow claims of being the best), and nothing a doctor's profile does not say.

export const HI_PREFIX = "/hi";

/** States where people search in Hindi. A town elsewhere has no Hindi page. */
const HINDI_STATES = new Set([
  "bihar", "jharkhand", "uttar pradesh", "delhi", "madhya pradesh", "rajasthan", "haryana", "chhattisgarh", "uttarakhand", "himachal pradesh",
]);

export function hasHindi(state: string | null | undefined): boolean {
  return !!state && HINDI_STATES.has(state.trim().toLowerCase());
}

export const hiPath = (path: string) => (path === "/" ? HI_PREFIX : `${HI_PREFIX}${path}`);

/** The English page of a Hindi address, or the address itself. */
export const enPath = (path: string) => (path === HI_PREFIX ? "/" : path.startsWith(`${HI_PREFIX}/`) ? path.slice(HI_PREFIX.length) : path);

/** Canonical and hreflang for a page. `path` is the English address; `hindi` says whether a Hindi page exists. */
export function languageAlternates(path: string, locale: "en" | "hi", hindi: boolean) {
  const canonical = locale === "hi" ? hiPath(path) : path;
  return hindi
    ? { canonical, languages: { "en-IN": path, "hi-IN": hiPath(path), "x-default": path } }
    : { canonical };
}

// ── Places ────────────────────────────────────────────────────────────────────────────────────────────────────

const PLACES: Record<string, string> = {
  purnea: "पूर्णिया", purnia: "पूर्णिया", kishanganj: "किशनगंज", araria: "अररिया", katihar: "कटिहार", forbesganj: "फारबिसगंज",
  madhepura: "मधेपुरा", saharsa: "सहरसा", supaul: "सुपौल", bahadurganj: "बहादुरगंज", thakurganj: "ठाकुरगंज", kasba: "कसबा",
  banmankhi: "बनमनखी", dalkhola: "दालकोला", islampur: "इस्लामपुर", siliguri: "सिलीगुड़ी", malda: "मालदा", bhagalpur: "भागलपुर",
  patna: "पटना", darbhanga: "दरभंगा", muzaffarpur: "मुज़फ़्फ़रपुर", "delhi ncr": "दिल्ली एनसीआर", delhi: "दिल्ली", kolkata: "कोलकाता",
  "line bazar": "लाइन बाज़ार", "bhatta bazar": "भट्ठा बाज़ार", "khazanchi haat": "खजांची हाट", madhubani: "मधुबनी", gulabbagh: "गुलाबबाग",
  "thana chowk": "थाना चौक", "bahadurganj road": "बहादुरगंज रोड", mirchaibari: "मिर्चाईबाड़ी",
  "gtb nagar": "जीटीबी नगर", "malka ganj": "मलका गंज", saket: "साकेत", dwarka: "द्वारका", noida: "नोएडा", gurugram: "गुरुग्राम",
};

const STATES: Record<string, string> = {
  bihar: "बिहार", jharkhand: "झारखंड", "uttar pradesh": "उत्तर प्रदेश", delhi: "दिल्ली", "madhya pradesh": "मध्य प्रदेश",
  rajasthan: "राजस्थान", haryana: "हरियाणा", chhattisgarh: "छत्तीसगढ़", uttarakhand: "उत्तराखंड", "himachal pradesh": "हिमाचल प्रदेश",
  "west bengal": "पश्चिम बंगाल",
};

/** A town or market in Hindi; a name not in the list stays as it is (a doctor's own spelling is never guessed). */
export const hiPlace = (name: string) => PLACES[name.trim().toLowerCase()] ?? name;
export const hiState = (name: string) => STATES[name.trim().toLowerCase()] ?? name;

// ── Doctors ───────────────────────────────────────────────────────────────────────────────────────────────────

/** What people call the doctor when they search in Hindi: mostly the English word in Devanagari. */
const SHORT: Record<string, string> = {
  general: "जनरल फिजिशियन", pediatrics: "बच्चों के डॉक्टर", cardiology: "कार्डियोलॉजिस्ट", dermatology: "स्किन डॉक्टर",
  orthopedics: "हड्डी के डॉक्टर", gynecology: "गायनेकोलॉजिस्ट", dentistry: "डेंटिस्ट", ent: "ईएनटी डॉक्टर",
  ophthalmology: "आंखों के डॉक्टर", neurology: "न्यूरोलॉजिस्ट", psychiatry: "साइकेट्रिस्ट", urology: "यूरोलॉजिस्ट",
  gastroenterology: "गैस्ट्रोएंटेरोलॉजिस्ट", endocrinology: "एंडोक्राइनोलॉजिस्ट", pulmonology: "पल्मोनोलॉजिस्ट",
  nephrology: "नेफ्रोलॉजिस्ट", oncology: "ऑन्कोलॉजिस्ट", rheumatology: "रूमेटोलॉजिस्ट", physiotherapy: "फिजियोथेरेपिस्ट",
  dietetics: "डायटीशियन", generalsurgery: "जनरल सर्जन", neurosurgery: "न्यूरोसर्जन", plasticsurgery: "प्लास्टिक सर्जन",
  vascularsurgery: "वैस्कुलर सर्जन", cardiothoracicsurgery: "कार्डियोथोरेसिक सर्जन", anesthesiology: "एनेस्थेटिस्ट",
  radiology: "रेडियोलॉजिस्ट", pathology: "पैथोलॉजिस्ट", emergencymedicine: "इमरजेंसी डॉक्टर", geriatrics: "जेरियाट्रिशियन",
  sportsmedicine: "स्पोर्ट्स मेडिसिन डॉक्टर",
};

/** What each kind of doctor usually sees, in plain Hindi, for the page text and questions. */
const TREATS: Record<string, string> = {
  general: "बुखार, सर्दी-खांसी, संक्रमण और सामान्य जांच", pediatrics: "बच्चों की सेहत, टीके और बढ़त",
  cardiology: "दिल, ब्लड प्रेशर और सीने से जुड़ी समस्याएं", dermatology: "त्वचा, बाल और नाखून की समस्याएं",
  orthopedics: "हड्डी, जोड़ों और चोट की समस्याएं", gynecology: "महिलाओं की सेहत, गर्भावस्था और माहवारी",
  dentistry: "दांत और मसूड़ों की समस्याएं", ent: "कान, नाक और गले की समस्याएं", ophthalmology: "आंखों की समस्याएं और नज़र",
  neurology: "दिमाग और नसों की समस्याएं, सिर दर्द और दौरे", psychiatry: "मानसिक स्वास्थ्य, तनाव, डिप्रेशन और नींद",
  urology: "पेशाब की समस्याएं, किडनी की पथरी और प्रोस्टेट", gastroenterology: "पेट, पाचन, लिवर और एसिडिटी",
  endocrinology: "डायबिटीज़, थायरॉइड और हार्मोन", pulmonology: "फेफड़े, सांस, अस्थमा और पुरानी खांसी",
  nephrology: "किडनी के रोग और डायलिसिस", oncology: "कैंसर की जांच और इलाज", rheumatology: "गठिया, जोड़ों का दर्द और सूजन",
  physiotherapy: "दर्द, चोट के बाद की कसरत और चलने-फिरने में मदद", dietetics: "खान-पान, वज़न और डाइट",
  generalsurgery: "हर्निया, पित्त की पथरी, फोड़े और सामान्य ऑपरेशन", neurosurgery: "दिमाग और रीढ़ की हड्डी के ऑपरेशन",
  plasticsurgery: "जलने, चोट और बनावट से जुड़ी सर्जरी", vascularsurgery: "नसों और रक्तवाहिकाओं की सर्जरी",
  cardiothoracicsurgery: "दिल और सीने के ऑपरेशन", anesthesiology: "ऑपरेशन के समय बेहोशी और दर्द से राहत",
  radiology: "एक्स-रे, अल्ट्रासाउंड, सीटी स्कैन और एमआरआई", pathology: "खून, पेशाब और दूसरी लैब जांचें",
  emergencymedicine: "अचानक हुई बीमारी और चोट का तुरंत इलाज", geriatrics: "बुज़ुर्गों की सेहत", sportsmedicine: "खेल की चोट और फिटनेस",
};

export interface HiDoctor { short: string; formal: string; treats: string | null }

/** "यूरोलॉजिस्ट" and "मूत्र रोग विशेषज्ञ" for urology; a speciality with no Hindi name keeps its English one. */
export function hiDoctor(specialtyId: string, englishName: string): HiDoctor {
  const formal = SPECIALTY_NAME_HI[specialtyId] ?? englishName;
  return { short: SHORT[specialtyId] ?? formal, formal, treats: TREATS[specialtyId] ?? null };
}

/** "यूरोलॉजिस्ट (मूत्र रोग विशेषज्ञ)", or one name when both are the same. */
export const hiDoctorFull = (d: HiDoctor) => (d.short === d.formal ? d.short : `${d.short} (${d.formal})`);

// ── Conditions ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Hindi names for the conditions doctors list, by the condition's address part. A condition page gets a Hindi
 * version only when its name is here: half-English Hindi pages help nobody.
 */
const CONDITIONS: Record<string, string> = {
  "kidney-stones": "किडनी की पथरी", "kidney-stone": "किडनी की पथरी", "renal-stones": "किडनी की पथरी", stones: "पथरी",
  "gallbladder-stones": "पित्त की पथरी", "gall-stones": "पित्त की पथरी", gallstones: "पित्त की पथरी",
  prostate: "प्रोस्टेट", "prostate-enlargement": "प्रोस्टेट बढ़ना", bph: "प्रोस्टेट बढ़ना",
  uti: "पेशाब का संक्रमण (UTI)", "urinary-tract-infection": "पेशाब का संक्रमण (UTI)", "urinary-tract-infections": "पेशाब का संक्रमण (UTI)",
  diabetes: "डायबिटीज़ (शुगर)", hypertension: "हाई ब्लड प्रेशर", "high-blood-pressure": "हाई ब्लड प्रेशर", thyroid: "थायरॉइड",
  "thyroid-disorders": "थायरॉइड", fever: "बुखार", typhoid: "टाइफाइड", dengue: "डेंगू", malaria: "मलेरिया", jaundice: "पीलिया",
  asthma: "अस्थमा (दमा)", tuberculosis: "टीबी", tb: "टीबी", cough: "खांसी", arthritis: "गठिया (जोड़ों का दर्द)",
  "joint-pain": "जोड़ों का दर्द", "back-pain": "कमर दर्द", "knee-pain": "घुटने का दर्द", fractures: "हड्डी टूटना", fracture: "हड्डी टूटना",
  migraine: "माइग्रेन (सिर दर्द)", headache: "सिर दर्द", epilepsy: "मिर्गी", stroke: "लकवा (स्ट्रोक)", paralysis: "लकवा",
  depression: "डिप्रेशन", anxiety: "घबराहट (एंग्ज़ायटी)", pregnancy: "गर्भावस्था", pcos: "पीसीओएस", pcod: "पीसीओडी",
  infertility: "बांझपन", "skin-allergy": "त्वचा की एलर्जी", acne: "मुंहासे", "hair-fall": "बाल झड़ना", "hair-loss": "बाल झड़ना",
  psoriasis: "सोरायसिस", eczema: "एक्ज़िमा", cataract: "मोतियाबिंद", glaucoma: "काला मोतिया (ग्लूकोमा)",
  "heart-disease": "दिल की बीमारी", "chest-pain": "सीने में दर्द", piles: "बवासीर", hemorrhoids: "बवासीर", hernia: "हर्निया",
  gastritis: "गैस्ट्राइटिस (पेट में जलन)", acidity: "एसिडिटी", constipation: "कब्ज़", "fatty-liver": "फैटी लिवर",
  "kidney-disease": "किडनी की बीमारी", dialysis: "डायलिसिस", "tooth-pain": "दांत दर्द", "root-canal": "रूट कैनाल",
  "ear-infection": "कान का संक्रमण", sinusitis: "साइनस", tonsillitis: "टॉन्सिल", obesity: "मोटापा", anemia: "खून की कमी (एनीमिया)",
  vaccination: "टीकाकरण", "child-vaccination": "बच्चों का टीकाकरण",
};

/** How people type the common conditions in Roman script (Hinglish), shown on the condition pages so those searches find them. */
const HINGLISH: Record<string, string[]> = {
  "kidney-stones": ["pathri", "gurde ki pathri", "kidney me pathri"], "kidney-stone": ["pathri", "gurde ki pathri"], stones: ["pathri"],
  "gallbladder-stones": ["pitt ki pathri", "pitte ki pathri"], gallstones: ["pitt ki pathri", "pitte ki pathri"], "gall-stones": ["pitt ki pathri"],
  "prostate-enlargement": ["prostate badhna"], bph: ["prostate badhna"], uti: ["peshab me jalan", "peshab ka infection"],
  "urinary-tract-infection": ["peshab me jalan", "peshab ka infection"], diabetes: ["sugar", "sugar ki bimari"], hypertension: ["bp", "high bp"],
  "high-blood-pressure": ["bp", "high bp"], fever: ["bukhar"], typhoid: ["motijhara", "typhoid bukhar"], jaundice: ["piliya"],
  asthma: ["dama", "saans ki takleef"], tuberculosis: ["tb", "tapedik"], tb: ["tapedik"], cough: ["khansi"], arthritis: ["gathiya", "jodo ka dard"],
  "joint-pain": ["jodo ka dard"], "back-pain": ["kamar dard"], "knee-pain": ["ghutne ka dard"], fracture: ["haddi tootna"], fractures: ["haddi tootna"],
  migraine: ["sar dard", "adhkapari"], headache: ["sar dard"], epilepsy: ["mirgi"], stroke: ["lakwa"], paralysis: ["lakwa"], anxiety: ["ghabrahat"],
  pregnancy: ["garbhavastha"], infertility: ["baanjhpan"], acne: ["muhase", "pimple"], "hair-fall": ["baal jhadna"], "hair-loss": ["baal jhadna"],
  cataract: ["motiyabind"], glaucoma: ["kala motiya"], "heart-disease": ["dil ki bimari"], "chest-pain": ["seene me dard"], piles: ["bawasir"],
  hemorrhoids: ["bawasir"], acidity: ["gas", "pet me jalan"], gastritis: ["pet me jalan"], constipation: ["kabz"], "tooth-pain": ["daant dard"],
  "ear-infection": ["kaan me dard"], obesity: ["motapa"], anemia: ["khoon ki kami"], vaccination: ["teeka", "tikakaran"], "child-vaccination": ["bachchon ka teeka"],
};

/** Names set in the CMS (Manage Website → Hindi names), by the condition's address part; they replace the built-in ones. */
export type ConditionNames = Record<string, { hindi: string | null; hinglish: string[] }>;

export const hiCondition = (slug: string, names?: ConditionNames): string | null => names?.[slug]?.hindi ?? CONDITIONS[slug] ?? null;

/** The Hinglish names for a condition: the CMS's first, then the built-in ones, without repeats. */
export const hinglishNames = (slug: string, names?: ConditionNames): string[] =>
  Array.from(new Set([...(names?.[slug]?.hinglish ?? []), ...(HINGLISH[slug] ?? [])].map((h) => h.toLowerCase()))).slice(0, 6);

// ── Titles, descriptions and headings ─────────────────────────────────────────────────────────────────────────

export const hiTitles = {
  home: "डॉक्टर देखो – पूर्णिया और किशनगंज में डॉक्टर खोजें, अपॉइंटमेंट बुक करें",
  specialty: (d: HiDoctor) => fitTitle([`${hiDoctorFull(d)} | ऑनलाइन अपॉइंटमेंट`, `${d.short} | ऑनलाइन अपॉइंटमेंट`, d.short]),
  specialtyCity: (d: HiDoctor, city: string) =>
    fitTitle([`${city} में ${hiDoctorFull(d)} | अपॉइंटमेंट बुक करें`, `${city} में ${hiDoctorFull(d)}`, `${city} में ${d.short} | ऑनलाइन बुकिंग`, `${city} में ${d.short}`]),
  specialtyArea: (d: HiDoctor, area: string, city: string) =>
    fitTitle([`${area}, ${city} में ${d.short} | अपॉइंटमेंट बुक करें`, `${area}, ${city} में ${d.short}`, `${area} में ${d.short}`]),
  conditionCity: (condition: string, city: string) =>
    fitTitle([`${city} में ${condition} के डॉक्टर | अपॉइंटमेंट बुक करें`, `${city} में ${condition} के डॉक्टर`, `${condition} के डॉक्टर, ${city}`]),
  conditionArea: (condition: string, area: string, city: string) =>
    fitTitle([`${area}, ${city} में ${condition} के डॉक्टर | अपॉइंटमेंट`, `${area}, ${city} में ${condition} के डॉक्टर`, `${area} में ${condition} के डॉक्टर`]),
};

export const hiDescriptions = {
  home: "डॉक्टर देखो (NexEagle) पर पूर्णिया, किशनगंज और आसपास के डॉक्टर खोजें। अनुभव, विशेषज्ञता और जगह देखें और बिना ऐप या लॉगिन के ऑनलाइन अपॉइंटमेंट बुक करें।",
  specialty: (d: HiDoctor, where?: string) =>
    fitDescription([
      `${where ? `${where} में ` : "अपने पास के "}${hiDoctorFull(d)} खोजें। अनुभव, फीस और रिव्यू देखें और डॉक्टर देखो पर ऑनलाइन अपॉइंटमेंट बुक करें।`,
      `${where ? `${where} में ` : "अपने पास के "}${d.short} खोजें। अनुभव और फीस देखें, फिर ऑनलाइन बुक करें।`,
    ]),
  condition: (condition: string, where: string) =>
    fitDescription([
      `${where} में ${condition} का इलाज करने वाले डॉक्टर खोजें। अनुभव, फीस और रिव्यू देखें और डॉक्टर देखो पर ऑनलाइन अपॉइंटमेंट बुक करें।`,
      `${where} में ${condition} के डॉक्टर खोजें और ऑनलाइन अपॉइंटमेंट बुक करें।`,
    ]),
};

export const hiHeadings = {
  specialty: (d: HiDoctor) => `आपके पास के ${d.short}`,
  specialtyCity: (d: HiDoctor, city: string, state: string) => `${city}, ${state} में ${d.short}`,
  specialtyArea: (d: HiDoctor, area: string, city: string) => `${area}, ${city} में ${d.short}`,
  conditionCity: (condition: string, city: string, state: string) => `${city}, ${state} में ${condition} के डॉक्टर`,
  conditionArea: (condition: string, area: string, city: string) => `${area}, ${city} में ${condition} के डॉक्टर`,
};

export const HI_HOME = "होम";

// ── The page's own text and questions (shown on the page and given to Google as FAQ data) ───────────────────

export interface HiFaq { q: string; a: string }
export interface HiGuide { intro: string[]; faqs: HiFaq[] }

const BOOKING = "डॉक्टर चुनें, समय चुनें और अपना नाम और मोबाइल नंबर दें। कोई ऐप या लॉगिन ज़रूरी नहीं है।";
const FEES = "फीस डॉक्टर, उनके अनुभव और अस्पताल के हिसाब से अलग होती है। जिन डॉक्टरों ने फीस बताई है, उनकी फीस प्रोफ़ाइल पर बुकिंग से पहले दिखती है।";
export const HI_EMERGENCY = "इमरजेंसी में अपॉइंटमेंट का इंतज़ार न करें: तुरंत नज़दीकी अस्पताल जाएं या 108 पर एम्बुलेंस बुलाएं।";

const countLine = (count: number) =>
  count === 0 ? "अभी किसी डॉक्टर की जानकारी नहीं है; नीचे आसपास के डॉक्टर देखें"
    : count === 1 ? "एक डॉक्टर की जानकारी है" : `${count.toLocaleString("hi-IN")} डॉक्टरों की जानकारी है`;

/** For a speciality page; `where` is "पूर्णिया" or "लाइन बाज़ार, पूर्णिया", left out for "near you". */
export function hiSpecialtyGuide(d: HiDoctor, count: number, where?: string): HiGuide {
  const place = where ?? "आपके आसपास";
  const intro = [
    count === 0
      ? `${place} में ${hiDoctorFull(d)} खोज रहे हैं? डॉक्टर देखो पर यहां ${countLine(0)}।`
      : `${place} में ${hiDoctorFull(d)} खोज रहे हैं? डॉक्टर देखो पर यहां के ${countLine(count)}: अनुभव, योग्यता, अस्पताल या क्लिनिक, और जहां बताया गया है वहां फीस और समय।`,
    ...(d.treats ? [`${d.formal} आम तौर पर ${d.treats} देखते हैं। अपनी समस्या के हिसाब से डॉक्टर चुनें और ऑनलाइन अपॉइंटमेंट बुक करें।`] : []),
    HI_EMERGENCY,
  ];
  const faqs: HiFaq[] = [
    { q: `${place} में ${d.short} की फीस कितनी है?`, a: FEES },
    { q: `${place} में सही ${d.short} कैसे चुनें?`, a: `डॉक्टर देखो पर ${d.short} का अनुभव, योग्यता, फीस, मरीज़ों के रिव्यू और दूरी देखकर तुलना करें, फिर अपनी समस्या के हिसाब से डॉक्टर चुनें।` },
    ...(d.treats ? [{ q: `${d.formal} किन समस्याओं का इलाज करते हैं?`, a: `${d.formal} आम तौर पर ${d.treats} देखते हैं। अपनी तकलीफ़ के लिए सही डॉक्टर कौन है, यह पक्का न हो तो पहले जनरल फिजिशियन से मिलें।` }] : []),
    { q: "अपॉइंटमेंट कैसे बुक करें?", a: BOOKING },
  ];
  return { intro, faqs };
}

/** For a condition page. */
export function hiConditionGuide(condition: string, count: number, where: string, hinglish: string[] = []): HiGuide {
  return {
    intro: [
      count === 0
        ? `${where} में ${condition} के लिए डॉक्टर खोज रहे हैं? डॉक्टर देखो पर अभी यहां ऐसे किसी डॉक्टर की जानकारी नहीं है; ऊपर खोज में पास का शहर चुनकर देखें।`
        : `${where} में ${condition} के लिए डॉक्टर खोज रहे हैं? यहां उन डॉक्टरों की सूची है जो ${condition} का इलाज करते हैं; डॉक्टर देखो पर ${countLine(count)}।`,
      ...(hinglish.length ? [`लोग इसे ${hinglish.join(", ")} नाम से भी खोजते हैं।`] : []),
      "अनुभव, योग्यता और जगह देखकर डॉक्टर चुनें और ऑनलाइन अपॉइंटमेंट बुक करें। दवा या इलाज डॉक्टर की सलाह से ही शुरू करें।",
      HI_EMERGENCY,
    ],
    faqs: [
      { q: `${where} में ${condition} का इलाज कौन करता है?`, a: `इस पेज पर ${where} के वे डॉक्टर हैं जिन्होंने ${condition} को अपनी विशेषज्ञता में बताया है। रिव्यू और अनुभव देखकर अपने लिए डॉक्टर चुनें।` },
      { q: `${condition} के डॉक्टर से कितनी जल्दी मिल सकते हैं?`, a: "हर डॉक्टर की प्रोफ़ाइल पर उनके मिलने का समय दिखता है। उसी के हिसाब से अपॉइंटमेंट बुक करें या समय पूछें।" },
      { q: "अपॉइंटमेंट कैसे बुक करें?", a: BOOKING },
    ],
  };
}

export function faqSchema(faqs: HiFaq[], inLanguage = "hi-IN") {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage,
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
