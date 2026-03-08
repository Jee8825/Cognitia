const bedrockService = require('../services/bedrockService');
const pollyService = require('../services/pollyService');
const sarvamTTSService = require('../services/sarvamTTSService');
const s3Service = require('../services/s3Service');
const dynamoService = require('../services/dynamoService');
const lambdaService = require('../services/lambdaService');
const apigatewayService = require('../services/apigatewayService');
const translateService = require('../services/translateService');
const transcribeService = require('../services/transcribeService');
const ragService = require('../services/ragService');
const feedbackService = require('../services/feedbackService');
const sesService = require('../services/sesService');

const QUIZ_OPTION_KEYS = ['A', 'B', 'C', 'D'];
const STRICT_QUIZ_SYSTEM_PROMPT = 'You create high-quality multiple-choice quizzes from study material. Every question must be clearly written, logically answerable from the source material, and free of markdown artifacts or filler. Never output generic fallback language. Return only valid JSON.';

const CODE_RUNTIME_MAP = {
    javascript: { engine: 'javascript', paiza: 'javascript', display: 'JavaScript' },
    typescript: { engine: 'typescript', paiza: 'typescript', display: 'TypeScript' },
    python: { engine: 'python', paiza: 'python3', display: 'Python' },
    java: { engine: 'java', paiza: 'java', display: 'Java' },
    c: { engine: 'c', paiza: 'c', display: 'C' },
    cpp: { engine: 'cpp', paiza: 'cpp', display: 'C++' },
    csharp: { engine: 'csharp', paiza: 'csharp', display: 'C#' },
    go: { engine: 'go', paiza: 'go', display: 'Go' },
    rust: { engine: 'rust', paiza: 'rust', display: 'Rust' },
    ruby: { engine: 'ruby', paiza: 'ruby', display: 'Ruby' },
    php: { engine: 'php', paiza: 'php', display: 'PHP' },
    swift: { engine: 'swift', paiza: 'swift', display: 'Swift' },
    kotlin: { engine: 'kotlin', paiza: 'kotlin', display: 'Kotlin' }
};

const CODE_RUNTIME_ALIASES = {
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    'c++': 'cpp',
    cs: 'csharp',
    'c#': 'csharp'
};

function resolveCodeRuntime(language) {
    const raw = String(language || 'javascript').trim().toLowerCase();
    const key = CODE_RUNTIME_ALIASES[raw] || raw;
    const runtime = CODE_RUNTIME_MAP[key];
    if (!runtime) {
        throw new Error(`Unsupported language "${language}"`);
    }
    return runtime;
}

function respondServiceError(res, error, fallbackMessage) {
    if (error?.statusCode) {
        return res.status(error.statusCode).json({ error: error.message });
    }
    return res.status(500).json({ error: fallbackMessage });
}

function getIndicScriptPattern(lang) {
    const normalizedLang = String(lang || '').trim().toLowerCase();
    if (normalizedLang.includes('hindi') || normalizedLang === 'hi') return /[\u0900-\u097F]/u;
    if (normalizedLang.includes('tamil') || normalizedLang === 'ta') return /[\u0B80-\u0BFF]/u;
    if (normalizedLang.includes('telugu') || normalizedLang === 'te') return /[\u0C00-\u0C7F]/u;
    if (normalizedLang.includes('malayalam') || normalizedLang === 'ml') return /[\u0D00-\u0D7F]/u;
    if (normalizedLang.includes('kannada') || normalizedLang === 'kn') return /[\u0C80-\u0CFF]/u;
    if (normalizedLang.includes('bengali') || normalizedLang === 'bn') return /[\u0980-\u09FF]/u;
    if (normalizedLang.includes('marathi') || normalizedLang === 'mr') return /[\u0900-\u097F]/u;
    if (normalizedLang.includes('gujarati') || normalizedLang === 'gu') return /[\u0A80-\u0AFF]/u;
    return null;
}

function isSarvamLanguage(lang) {
    const normalizedLang = String(lang || 'English').trim().toLowerCase();
    const sarvamLanguages = new Set([
        'hindi', 'hi',
        'tamil', 'ta',
        'telugu', 'te',
        'malayalam', 'ml',
        'kannada', 'kn',
        'bengali', 'bn',
        'marathi', 'mr',
        'gujarati', 'gu'
    ]);

    return sarvamLanguages.has(normalizedLang);
}

function isPollySupportedLanguage(lang) {
    const normalizedLang = String(lang || 'English').trim().toLowerCase();
    const pollyLanguages = new Set([
        'english', 'en', 'en-us', 'en-in',
        'hindi', 'hi', 'hi-in',
        'german', 'de', 'de-de',
        'spanish', 'es', 'es-es',
        'french', 'fr', 'fr-fr'
    ]);

    return pollyLanguages.has(normalizedLang);
}

const TRANSLATION_LANGUAGE_MAP = {
    ta: 'Tamil',
    te: 'Telugu',
    hi: 'Hindi',
    ml: 'Malayalam',
    kn: 'Kannada',
    bn: 'Bengali',
    mr: 'Marathi',
    gu: 'Gujarati',
    de: 'German',
    es: 'Spanish',
    fr: 'French'
};

const SPEECH_SAFE_TRANSLATION_PACKS = {
    ta: {
        inlineCode: 'இந்த குறியீட்டு சொல்',
        codeBlock: 'இந்த குறியீட்டு எடுத்துக்காட்டு',
        technicalTerm: 'இந்த தொழில்நுட்ப சொல்',
        terms: {
            react: 'ரியாக்ட்',
            javascript: 'ஜாவாஸ்கிரிப்ட்',
            typescript: 'டைப்ஸ்கிரிப்ட்',
            python: 'பைதான்',
            html: 'எச் டி எம் எல்',
            css: 'சி எஸ் எஸ்',
            api: 'ஏ பி ஐ',
            ui: 'யூ ஐ',
            ux: 'யூ எக்ஸ்',
            usestate: 'யூஸ் ஸ்டேட்',
            setstate: 'செட் ஸ்டேட்',
            useeffect: 'யூஸ் எஃபெக்ட்',
            props: 'ப்ராப்ஸ்',
            state: 'ஸ்டேட்',
            hook: 'ஹுக்',
            component: 'காம்போனென்ட்',
            render: 'ரெண்டர்'
        }
    },
    te: {
        inlineCode: 'ఈ కోడ్ పదం',
        codeBlock: 'ఈ కోడ్ ఉదాహరణ',
        technicalTerm: 'ఈ సాంకేతిక పదం',
        terms: {
            react: 'రియాక్ట్',
            javascript: 'జావాస్క్రిప్ట్',
            typescript: 'టైప్‌స్క్రిప్ట్',
            python: 'పైథాన్',
            html: 'హెచ్ టి ఎమ్ ఎల్',
            css: 'సి ఎస్ ఎస్',
            api: 'ఏ పి ఐ',
            ui: 'యూ ఐ',
            ux: 'యూ ఎక్స్',
            usestate: 'యూజ్ స్టేట్',
            setstate: 'సెట్ స్టేట్',
            useeffect: 'యూజ్ ఎఫెక్ట్',
            props: 'ప్రాప్స్',
            state: 'స్టేట్',
            hook: 'హుక్',
            component: 'కాంపోనెంట్',
            render: 'రెండర్'
        }
    },
    hi: {
        inlineCode: 'यह कोड शब्द',
        codeBlock: 'यह कोड उदाहरण',
        technicalTerm: 'यह तकनीकी शब्द',
        terms: {
            react: 'रिएक्ट',
            javascript: 'जावास्क्रिप्ट',
            typescript: 'टाइपस्क्रिप्ट',
            python: 'पाइथन',
            html: 'एच टी एम एल',
            css: 'सी एस एस',
            api: 'ए पी आई',
            ui: 'यू आई',
            ux: 'यू एक्स',
            usestate: 'यूज़ स्टेट',
            setstate: 'सेट स्टेट',
            useeffect: 'यूज़ इफेक्ट',
            props: 'प्रॉप्स',
            state: 'स्टेट',
            hook: 'हुक',
            component: 'कम्पोनेंट',
            render: 'रेंडर'
        }
    },
    ml: {
        inlineCode: 'ഈ കോഡ് പദം',
        codeBlock: 'ഈ കോഡ് ഉദാഹരണം',
        technicalTerm: 'ഈ സാങ്കേതിക പദം',
        terms: {
            react: 'റിയാക്റ്റ്',
            javascript: 'ജാവാസ്ക്രിപ്റ്റ്',
            typescript: 'ടൈപ്‌സ്ക്രിപ്റ്റ്',
            python: 'പൈതൺ',
            html: 'എച്ച് ടി എം എൽ',
            css: 'സി എസ് എസ്',
            api: 'എ പി ഐ',
            ui: 'യു ഐ',
            ux: 'യു എക്സ്',
            usestate: 'യൂസ് സ്റ്റേറ്റ്',
            setstate: 'സെറ്റ് സ്റ്റേറ്റ്',
            useeffect: 'യൂസ് എഫക്റ്റ്',
            props: 'പ്രോപ്സ്',
            state: 'സ്റ്റേറ്റ്',
            hook: 'ഹുക്ക്',
            component: 'കോംപോണന്റ്',
            render: 'റെൻഡർ'
        }
    },
    kn: {
        inlineCode: 'ಈ ಕೋಡ್ ಪದ',
        codeBlock: 'ಈ ಕೋಡ್ ಉದಾಹರಣೆ',
        technicalTerm: 'ಈ ತಾಂತ್ರಿಕ ಪದ',
        terms: {
            react: 'ರಿಯಾಕ್ಟ್',
            javascript: 'ಜಾವಾಸ್ಕ್ರಿಪ್ಟ್',
            typescript: 'ಟೈಪ್‌ಸ್ಕ್ರಿಪ್ಟ್',
            python: 'ಪೈಥಾನ್',
            html: 'ಎಚ್ ಟಿ ಎಂ ಎಲ್',
            css: 'ಸಿ ಎಸ್ ಎಸ್',
            api: 'ಎ ಪಿ ಐ',
            ui: 'ಯು ಐ',
            ux: 'ಯು ಎಕ್ಸ್',
            usestate: 'ಯೂಸ್ ಸ್ಟೇಟ್',
            setstate: 'ಸೆಟ್ ಸ್ಟೇಟ್',
            useeffect: 'ಯೂಸ್ ಎಫೆಕ್ಟ್',
            props: 'ಪ್ರಾಪ್ಸ್',
            state: 'ಸ್ಟೇಟ್',
            hook: 'ಹುಕ್',
            component: 'ಕಾಂಪೊನೇಂಟ್',
            render: 'ರೆಂಡರ್'
        }
    },
    bn: {
        inlineCode: 'এই কোড শব্দটি',
        codeBlock: 'এই কোড উদাহরণটি',
        technicalTerm: 'এই প্রযুক্তিগত শব্দটি',
        terms: {
            react: 'রিঅ্যাক্ট',
            javascript: 'জাভাস্ক্রিপ্ট',
            typescript: 'টাইপস্ক্রিপ্ট',
            python: 'পাইথন',
            html: 'এইচ টি এম এল',
            css: 'সি এস এস',
            api: 'এ পি আই',
            ui: 'ইউ আই',
            ux: 'ইউ এক্স',
            usestate: 'ইউজ স্টেট',
            setstate: 'সেট স্টেট',
            useeffect: 'ইউজ ইফেক্ট',
            props: 'প্রপস',
            state: 'স্টেট',
            hook: 'হুক',
            component: 'কম্পোনেন্ট',
            render: 'রেন্ডার'
        }
    },
    mr: {
        inlineCode: 'हा कोड शब्द',
        codeBlock: 'हे कोड उदाहरण',
        technicalTerm: 'हा तांत्रिक शब्द',
        terms: {
            react: 'रिअॅक्ट',
            javascript: 'जावास्क्रिप्ट',
            typescript: 'टाइपस्क्रिप्ट',
            python: 'पायथन',
            html: 'एच टी एम एल',
            css: 'सी एस एस',
            api: 'ए पी आय',
            ui: 'यू आय',
            ux: 'यू एक्स',
            usestate: 'यूज स्टेट',
            setstate: 'सेट स्टेट',
            useeffect: 'यूज इफेक्ट',
            props: 'प्रॉप्स',
            state: 'स्टेट',
            hook: 'हुक',
            component: 'कंपोनेंट',
            render: 'रेंडर'
        }
    },
    gu: {
        inlineCode: 'આ કોડ શબ્દ',
        codeBlock: 'આ કોડ ઉદાહરણ',
        technicalTerm: 'આ ટેકનિકલ શબ્દ',
        terms: {
            react: 'રીએક્ટ',
            javascript: 'જાવાસ્ક્રિપ્ટ',
            typescript: 'ટાઇપસ્ક્રિપ્ટ',
            python: 'પાયથન',
            html: 'એચ ટી એમ એલ',
            css: 'સી એસ એસ',
            api: 'એ પી આઈ',
            ui: 'યૂ આઈ',
            ux: 'યૂ એક્સ',
            usestate: 'યુઝ સ્ટેટ',
            setstate: 'સેટ સ્ટેટ',
            useeffect: 'યુઝ ઇફેક્ટ',
            props: 'પ્રોપ્સ',
            state: 'સ્ટેટ',
            hook: 'હુક',
            component: 'કોમ્પોનન્ટ',
            render: 'રેન્ડર'
        }
    }
};

function escapeRegExp(value) {
    return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getSpeechSafeTranslationPack(targetLang) {
    const key = String(targetLang || '').trim().toLowerCase();
    return SPEECH_SAFE_TRANSLATION_PACKS[key] || null;
}

function describeInlineCodeForSpeech(code, targetLang) {
    const pack = getSpeechSafeTranslationPack(targetLang);
    const fallback = pack?.inlineCode || 'this code term';
    const normalizedCode = String(code || '').replace(/`/g, '').trim();
    if (!normalizedCode) return fallback;

    const normalizedKey = normalizedCode
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '');

    return pack?.terms?.[normalizedKey] || fallback;
}

function applySpeechSafeTermMap(text, targetLang) {
    const pack = getSpeechSafeTranslationPack(targetLang);
    if (!pack) return String(text || '');

    let speechText = String(text || '');
    const termEntries = Object.entries(pack.terms || {}).sort((a, b) => b[0].length - a[0].length);

    for (const [term, spoken] of termEntries) {
        const pattern = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'gi');
        speechText = speechText.replace(pattern, spoken);
    }

    return speechText;
}

function buildSpeechFriendlyTranslation(sourceText, translatedText, targetLang) {
    const targetLanguageName = TRANSLATION_LANGUAGE_MAP[String(targetLang || '').trim().toLowerCase()];
    if (!targetLanguageName || !isSarvamLanguage(targetLanguageName)) {
        return translatedText;
    }

    const pack = getSpeechSafeTranslationPack(targetLang);
    if (!pack) return translatedText;

    const { codeBlocks, inlineCodes } = protectCodeSegments(sourceText || '');
    let speechText = String(translatedText || '');

    codeBlocks.forEach((codeBlock) => {
        if (!codeBlock) return;
        speechText = speechText.split(codeBlock).join(` ${pack.codeBlock} `);
    });

    inlineCodes.forEach((inlineCode) => {
        if (!inlineCode) return;
        speechText = speechText.split(inlineCode).join(` ${describeInlineCodeForSpeech(inlineCode, targetLang)} `);
    });

    speechText = speechText
        .replace(/```[\s\S]*?```/g, ` ${pack.codeBlock} `)
        .replace(/`([^`\n]+)`/g, (_, code) => ` ${describeInlineCodeForSpeech(code, targetLang)} `);

    speechText = applySpeechSafeTermMap(speechText, targetLang)
        .replace(/\b[A-Za-z]+(?:[A-Z][A-Za-z0-9]+)+\b/g, ` ${pack.inlineCode} `)
        .replace(/\b[a-z]+(?:_[a-z0-9]+)+\b/g, ` ${pack.inlineCode} `)
        .replace(/\b[A-Za-z][A-Za-z0-9_.()/-]{2,}\b/g, ` ${pack.technicalTerm} `)
        .replace(/\s{2,}/g, ' ')
        .trim();

    return sanitizeTextForTts(speechText, targetLanguageName, 'sarvam');
}

function sanitizeTextForTts(text, lang, provider) {
    const isSarvamTarget = resolveTtsProvider(lang, provider) === 'sarvam';
    const scriptPattern = getIndicScriptPattern(lang);

    let cleanText = String(text || '')
        .replace(/\r\n/g, '\n')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s*[-_=~*`]{4,}\s*$/gm, ' ')
        .replace(/^\s*\|(?:\s*[:\-]+)+\s*\|\s*$/gm, ' ')
        .replace(/^\s*\|.*\|\s*$/gm, ' ')
        .replace(/\|/g, ' ')
        .replace(/[_=*#~`]+/g, ' ')
        .replace(/[•▪◦●]/g, ' ')
        // Preserve combining marks so Indic scripts do not get split into broken letters.
        .replace(/[^\p{L}\p{M}\p{N}\p{P}\p{Z}\n]/gu, ' ')
        .trim();

    const rawLines = cleanText
        .split(/\n+/)
        .map(line => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .filter(line => /[\p{L}\p{N}]/u.test(line));

    const filteredLines = rawLines.filter((line) => {
        if (!isSarvamTarget || !scriptPattern) return true;

        const withoutPunct = line.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
        const hasTargetScript = scriptPattern.test(line);
        const hasLatin = /[A-Za-z]/.test(line);
        const isMostlyLatin = hasLatin && !hasTargetScript;
        const looksLikeLabel = /^(translated|translation|example|output|result|note|summary)\b/i.test(withoutPunct);
        const looksLikeSpellingNoise = /^[A-Za-z\s()\-:]+$/.test(line);

        if (looksLikeLabel || (isMostlyLatin && looksLikeSpellingNoise)) {
            return false;
        }

        return true;
    });

    const dedupedLines = [];
    let prevKey = '';
    for (const line of filteredLines) {
        const key = line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        if (!key || key === prevKey) continue;
        dedupedLines.push(line);
        prevKey = key;
    }

    cleanText = dedupedLines
        .join('. ')
        .replace(/([!?.,:;]){2,}/g, '$1')
        .replace(/\s*[-–—]{2,}\s*/g, '. ')
        .replace(/\(\s*[A-Za-z\s]+\s*\)/g, ' ')
        .replace(/\b[A-Z]{2,}\b/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();

    if (isSarvamTarget && scriptPattern) {
        cleanText = cleanText
            .replace(/[A-Za-z][A-Za-z0-9_]{1,}/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim();
    }

    return cleanText;
}

function resolveTtsProvider(lang, provider) {
    const normalizedProvider = String(provider || 'auto').trim().toLowerCase();
    if (normalizedProvider === 'sarvam') return 'sarvam';
    if (normalizedProvider === 'aws' || normalizedProvider === 'polly') return 'polly';

    return isSarvamLanguage(lang) ? 'sarvam' : 'polly';
}

async function generateSpeechAudioWithProviderFallback(text, lang, provider) {
    const requestedProvider = String(provider || 'auto').trim().toLowerCase() || 'auto';
    const preferredProvider = resolveTtsProvider(lang, requestedProvider);

    if ((requestedProvider === 'polly' || requestedProvider === 'aws') && !isPollySupportedLanguage(lang)) {
        const error = new Error(`AWS Polly does not support ${lang || 'this language'}`);
        error.statusCode = 400;
        throw error;
    }

    if (requestedProvider === 'sarvam' && !isSarvamLanguage(lang)) {
        const error = new Error(`Sarvam voice is not configured for ${lang || 'this language'}`);
        error.statusCode = 400;
        throw error;
    }

    const invokeProvider = async (ttsProvider) => {
        if (ttsProvider === 'sarvam') {
            return sarvamTTSService.generateSpeechAudio(text, lang || 'English');
        }
        return pollyService.generateSpeechAudio(text, lang || 'English');
    };

    if (preferredProvider === 'sarvam' && requestedProvider === 'auto' && !process.env.SARVAM_API_KEY) {
        if (!isPollySupportedLanguage(lang)) {
            const error = new Error(`Sarvam voice is unavailable for ${lang || 'this language'}`);
            error.statusCode = 503;
            throw error;
        }
        const audioStream = await invokeProvider('polly');
        return {
            audioStream,
            providerUsed: 'polly',
            requestedProvider,
            providerFallback: true
        };
    }

    try {
        const audioStream = await invokeProvider(preferredProvider);
        return {
            audioStream,
            providerUsed: preferredProvider,
            requestedProvider,
            providerFallback: false
        };
    } catch (error) {
        const shouldFallbackToPolly = requestedProvider === 'auto'
            && preferredProvider === 'sarvam'
            && isPollySupportedLanguage(lang);
        if (!shouldFallbackToPolly) {
            throw error;
        }

        console.warn(`[TTS] Sarvam failed for "${lang || 'English'}". Falling back to Polly.`, error.message);
        const audioStream = await invokeProvider('polly');
        return {
            audioStream,
            providerUsed: 'polly',
            requestedProvider,
            providerFallback: true
        };
    }
}

function cleanQuizJsonPayload(raw) {
    return String(raw || '')
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .replace(/[\x00-\x1F\x7F]/g, ' ')
        .trim();
}

function extractJsonPayload(cleaned, prefer = 'object') {
    const parseCandidate = (candidate) => {
        if (!candidate) return null;
        try {
            return JSON.parse(candidate);
        } catch {
            return null;
        }
    };

    if (prefer === 'array') {
        const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
        if (arrayMatch) {
            const parsedArray = parseCandidate(arrayMatch[0]);
            if (parsedArray) return parsedArray;
        }
    }

    const objectMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objectMatch) {
        const parsedObject = parseCandidate(objectMatch[0]);
        if (parsedObject) return parsedObject;
    }

    if (prefer !== 'array') {
        const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
        if (arrayMatch) {
            return parseCandidate(arrayMatch[0]);
        }
    }

    return null;
}

function normalizeQuizOptions(options) {
    if (!options) return null;

    const normalized = {};
    if (Array.isArray(options)) {
        options.slice(0, 4).forEach((value, index) => {
            const key = QUIZ_OPTION_KEYS[index];
            normalized[key] = typeof value === 'object' ? String(Object.values(value || {})[0] || '') : String(value || '');
        });
    } else if (typeof options === 'object') {
        QUIZ_OPTION_KEYS.forEach((key) => {
            if (options[key] !== undefined) {
                normalized[key] = String(options[key] || '');
                return;
            }
            const lower = key.toLowerCase();
            const sourceKey = Object.keys(options).find(k => String(k || '').trim().toLowerCase() === lower);
            if (sourceKey !== undefined) {
                normalized[key] = String(options[sourceKey] || '');
            }
        });
    }

    QUIZ_OPTION_KEYS.forEach((key) => {
        if (!normalized[key] || !normalized[key].trim()) {
            normalized[key] = `Option ${key}`;
        }
    });

    return normalized;
}

function resolveCorrectQuizOption(rawCorrect, options, question) {
    const candidate = String(rawCorrect || question?.correctAnswer || question?.answer || '')
        .replace(/option\s*/i, '')
        .replace(/[).:-]+$/, '')
        .trim();
    const directLetter = candidate.charAt(0).toUpperCase();
    if (QUIZ_OPTION_KEYS.includes(directLetter) && options[directLetter]) {
        return directLetter;
    }

    const lowerCandidate = candidate.toLowerCase();
    const matchingKey = QUIZ_OPTION_KEYS.find((key) => String(options[key] || '').trim().toLowerCase() === lowerCandidate);
    if (matchingKey) return matchingKey;

    return 'A';
}

function parseQuizPayload(raw, fallbackTitle = 'Untitled Quiz') {
    const cleaned = cleanQuizJsonPayload(raw);
    let title = fallbackTitle;
    const parsedPayload = extractJsonPayload(cleaned, 'object');

    let questions = [];
    if (parsedPayload) {
        if (Array.isArray(parsedPayload)) {
            questions = parsedPayload;
        } else if (Array.isArray(parsedPayload.questions)) {
            questions = parsedPayload.questions;
            if (parsedPayload.title && typeof parsedPayload.title === 'string') {
                title = parsedPayload.title.trim() || title;
            }
        } else if (parsedPayload.questions && typeof parsedPayload.questions === 'object') {
            questions = Object.values(parsedPayload.questions);
            if (parsedPayload.title && typeof parsedPayload.title === 'string') {
                title = parsedPayload.title.trim() || title;
            }
        }
    }

    const seenQuestions = new Set();
    const normalizedQuestions = (Array.isArray(questions) ? questions : [])
        .map((q) => {
            if (!q || !q.question) return null;
            const options = normalizeQuizOptions(q.options);
            if (!options) return null;

            const correct = resolveCorrectQuizOption(q.correct, options, q);

            const questionText = String(q.question).trim();
            const questionKey = questionText.toLowerCase();
            if (!questionText || seenQuestions.has(questionKey)) return null;
            seenQuestions.add(questionKey);

            return {
                question: questionText,
                options,
                correct,
                explanation: String(q.explanation || 'Derived from your learning context.').trim()
            };
        })
        .filter(Boolean);

    return { title, questions: normalizedQuestions };
}

function parseFlashcardsPayload(raw) {
    const cleaned = cleanQuizJsonPayload(raw);
    const parsedPayload = extractJsonPayload(cleaned, 'array');

    let cards = [];
    if (Array.isArray(parsedPayload)) {
        cards = parsedPayload;
    } else if (Array.isArray(parsedPayload?.flashcards)) {
        cards = parsedPayload.flashcards;
    } else if (Array.isArray(parsedPayload?.cards)) {
        cards = parsedPayload.cards;
    } else if (Array.isArray(parsedPayload?.data)) {
        cards = parsedPayload.data;
    }

    const seenQuestions = new Set();
    return (Array.isArray(cards) ? cards : [])
        .map((card) => {
            if (!card || typeof card !== 'object') return null;
            const question = String(card.question || card.front || card.prompt || '').replace(/\s+/g, ' ').trim();
            const answer = String(card.answer || card.back || card.definition || '').replace(/\s+/g, ' ').trim();
            const deck = String(card.deck || '').replace(/\s+/g, ' ').trim();
            if (!question || !answer) return null;

            const key = question.toLowerCase();
            if (seenQuestions.has(key)) return null;
            seenQuestions.add(key);

            return {
                question: question.length > 180 ? `${question.slice(0, 177)}...` : question,
                answer: answer.length > 420 ? `${answer.slice(0, 417)}...` : answer,
                ...(deck ? { deck: deck.slice(0, 60) } : {})
            };
        })
        .filter(Boolean)
        .slice(0, 5);
}

function buildFallbackFlashcards(sourceText, deck = 'General') {
    const snippets = String(sourceText || '')
        .split(/(?<=[.!?])\s+|[\n\r]+/g)
        .map(line => line.replace(/\s+/g, ' ').trim())
        .filter(line => line.length >= 24)
        .slice(0, 5);

    const baseSnippets = snippets.length > 0
        ? snippets
        : [
            `${deck} involves understanding the core ideas before memorizing details.`,
            `Practice and spaced repetition help turn short-term recall into long-term understanding.`,
            `Reviewing mistakes is often the fastest way to improve future quiz and flashcard performance.`,
            `Breaking a large topic into smaller concepts makes learning more reliable.`,
            `Concrete examples make abstract technical concepts easier to retain.`
        ];

    return baseSnippets.map((snippet, index) => ({
        question: `What key idea should you remember about ${deck} #${index + 1}?`,
        answer: snippet
    }));
}

function formatRetrievedLearningContext(retrieved = []) {
    if (!Array.isArray(retrieved) || retrieved.length === 0) return '';
    return retrieved
        .slice(0, 4)
        .map((item, index) => `[Relevant prior item ${index + 1} | ${item.sourceType}: ${item.title} | score ${item.score}]\n${item.text}`)
        .join('\n\n');
}

function inferFlashcardDeck({ deck, topic, text }) {
    const explicit = String(deck || topic || '').replace(/\s+/g, ' ').trim();
    if (explicit) {
        return explicit.length > 60 ? `${explicit.slice(0, 57)}...` : explicit;
    }

    const firstMeaningfulLine = String(text || '')
        .split(/\n+/)
        .map(line => line.replace(/^(user|assistant|mentor|system)\s*:\s*/i, '').trim())
        .find(line => line.length >= 8);

    if (!firstMeaningfulLine) return 'General';
    return firstMeaningfulLine.length > 60 ? `${firstMeaningfulLine.slice(0, 57)}...` : firstMeaningfulLine;
}

function getFrontendAppUrl() {
    return String(
        process.env.FRONTEND_APP_URL ||
        process.env.CORS_ALLOWED_ORIGIN ||
        'http://localhost:5173'
    ).replace(/\/+$/, '');
}

function inferQuizSourceLabel(source) {
    if (source === 'history') return 'chat history';
    if (source === 'notes') return 'saved notes';
    return 'provided topic';
}

function sanitizeQuizSourceLine(line) {
    return String(line || '')
        .replace(/^(user|assistant|mentor|system)\s*:\s*/gi, '')
        .replace(/^Role:\s*/gi, '')
        .replace(/^Content:\s*/gi, '')
        .replace(/^\[(Source|Chat|Note)[^\]]*\]:?/gi, '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/^[-*•#>\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function collectMeaningfulSourceLines(text, limit = 24) {
    return String(text || '')
        .split(/[\n\r]+|(?<=[.!?])\s+/g)
        .map(sanitizeQuizSourceLine)
        .filter(line => line.length >= 24)
        .filter(line => !/^(user|assistant|mentor|system)$/i.test(line))
        .slice(0, limit);
}

function buildTranscriptQuizStudyMaterial(text, fallbackTitle = 'Conversation') {
    const transcriptLines = String(text || '')
        .split(/\r?\n+/)
        .map(line => line.trim())
        .filter(Boolean);

    const userPrompts = [];
    const mentorNotes = [];

    transcriptLines.forEach((line) => {
        const match = line.match(/^(user|assistant|mentor|system)\s*:\s*(.+)$/i);
        if (!match) return;

        const role = match[1].toLowerCase();
        const cleaned = sanitizeQuizSourceLine(match[2]);
        if (cleaned.length < 12) return;

        if (role === 'user') {
            if (userPrompts.length < 6) userPrompts.push(cleaned);
            return;
        }

        if (cleaned.length >= 24 && mentorNotes.length < 12) {
            mentorNotes.push(cleaned);
        }
    });

    if (userPrompts.length === 0 && mentorNotes.length === 0) {
        return String(text || '');
    }

    const sections = [`[Chat Topic] ${sanitizeQuizSourceLine(fallbackTitle) || 'Conversation'}`];
    if (userPrompts.length > 0) {
        sections.push(`Questions discussed:\n- ${userPrompts.join('\n- ')}`);
    }
    if (mentorNotes.length > 0) {
        sections.push(`Teaching notes:\n- ${mentorNotes.join('\n- ')}`);
    }

    return sections.join('\n\n');
}

function buildChatQuizStudyMaterial(chat) {
    const messages = Array.isArray(chat?.messages) ? chat.messages : [];
    const userPrompts = messages
        .filter(message => String(message?.role || '').toLowerCase() === 'user')
        .map(message => sanitizeQuizSourceLine(message?.content))
        .filter(line => line.length >= 12)
        .slice(0, 5);
    const mentorNotes = messages
        .filter(message => String(message?.role || '').toLowerCase() !== 'user')
        .map(message => sanitizeQuizSourceLine(message?.content))
        .filter(line => line.length >= 24)
        .slice(0, 10);

    const sections = [`[Chat Topic] ${chat?.title || 'Conversation'}`];
    if (userPrompts.length > 0) {
        sections.push(`Questions discussed:\n- ${userPrompts.join('\n- ')}`);
    }
    if (mentorNotes.length > 0) {
        sections.push(`Teaching notes:\n- ${mentorNotes.join('\n- ')}`);
    }
    return sections.join('\n\n');
}

function buildNoteQuizStudyMaterial(note) {
    const title = sanitizeQuizSourceLine(note?.title || 'Untitled Note');
    const lines = collectMeaningfulSourceLines(note?.content || note?.preview || '', 14);
    const sections = [`[Saved Note] ${title}`];
    if (lines.length > 0) {
        sections.push(`Study material:\n- ${lines.join('\n- ')}`);
    }
    return sections.join('\n\n');
}

function detectDominantQuizLanguage(text) {
    const sample = String(text || '');
    if (!sample.trim()) return 'English';
    const counts = {
        Tamil: (sample.match(/[\u0B80-\u0BFF]/g) || []).length,
        Hindi: (sample.match(/[\u0900-\u097F]/g) || []).length,
        Telugu: (sample.match(/[\u0C00-\u0C7F]/g) || []).length,
        Kannada: (sample.match(/[\u0C80-\u0CFF]/g) || []).length,
        Malayalam: (sample.match(/[\u0D00-\u0D7F]/g) || []).length
    };
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 20) return top[0];
    return 'English';
}

function parseQuizConceptDigest(raw, fallbackTitle = 'Learning Quiz') {
    const cleaned = cleanQuizJsonPayload(raw);
    const parsed = extractJsonPayload(cleaned, 'object');
    const title = String(parsed?.title || fallbackTitle).trim() || fallbackTitle;
    const language = String(parsed?.language || 'English').trim() || 'English';
    const concepts = Array.isArray(parsed?.concepts) ? parsed.concepts : [];
    const seen = new Set();

    return {
        title,
        language,
        concepts: concepts.map((concept) => {
            const term = sanitizeQuizSourceLine(concept?.term || concept?.concept || concept?.topic || '');
            const summary = sanitizeQuizSourceLine(concept?.summary || concept?.correctFact || concept?.explanation || '');
            const application = sanitizeQuizSourceLine(concept?.application || concept?.example || '');
            const confusion = sanitizeQuizSourceLine(concept?.confusion || concept?.misconception || '');
            const key = `${term}|${summary}`.toLowerCase();
            if (!term || !summary || seen.has(key)) return null;
            seen.add(key);
            return {
                term: term.slice(0, 120),
                summary: summary.slice(0, 220),
                application: application.slice(0, 220),
                confusion: confusion.slice(0, 220)
            };
        }).filter(Boolean).slice(0, 12)
    };
}

function questionQualityIssues(questions) {
    const issues = [];
    const bannedPatterns = [
        /key point #/i,
        /best matches key point/i,
        /chat history/i,
        /saved notes/i,
        /provided topic/i,
        /ui colors/i,
        /practice or verification/i,
        /\bcontent:\b/i,
        /\brole:\b/i
    ];

    if (!Array.isArray(questions) || questions.length < 8) {
        issues.push('not enough valid questions');
        return issues;
    }

    questions.forEach((question, index) => {
        const text = String(question?.question || '');
        const explanation = String(question?.explanation || '');
        const options = question?.options || {};
        const values = Object.values(options).map(value => String(value || '').trim());

        if (text.length < 16 || text.length > 220) {
            issues.push(`question ${index + 1} has poor length`);
        }
        if (bannedPatterns.some(pattern => pattern.test(text) || pattern.test(explanation) || values.some(value => pattern.test(value)))) {
            issues.push(`question ${index + 1} contains generic or fallback wording`);
        }
        if (values.length !== 4 || new Set(values.map(value => value.toLowerCase())).size < 4) {
            issues.push(`question ${index + 1} does not have four distinct options`);
        }
        if (values.some(value => value.length < 4 || value.length > 220)) {
            issues.push(`question ${index + 1} has malformed options`);
        }
        if (/[`#*_]{2,}/.test(text) || values.some(value => /[`#*_]{2,}/.test(value))) {
            issues.push(`question ${index + 1} contains formatting artifacts`);
        }
    });

    return [...new Set(issues)];
}

function buildFallbackQuizQuestionsFromConcepts(digest, source = 'custom', desiredCount = 10) {
    const concepts = Array.isArray(digest?.concepts) ? digest.concepts.filter(Boolean) : [];
    if (concepts.length === 0) return [];

    const fillerDistractors = [
        'It describes a different idea than the study material supports.',
        'It mixes up separate concepts from the study material.',
        'It does not match the explanation given in the study material.'
    ];

    const normalized = (text) => sanitizeQuizSourceLine(text).toLowerCase();
    const uniqueTexts = (values = [], exclude = []) => {
        const excluded = new Set(exclude.map(normalized).filter(Boolean));
        const seen = new Set();
        return values
            .map(value => sanitizeQuizSourceLine(value))
            .filter(Boolean)
            .filter((value) => {
                const key = normalized(value);
                if (!key || excluded.has(key) || seen.has(key)) return false;
                seen.add(key);
                return true;
            });
    };

    const takeDistractors = (candidates, correctAnswer, required = 3) => {
        const picks = uniqueTexts(candidates, [correctAnswer]).slice(0, required);
        for (const filler of fillerDistractors) {
            if (picks.length >= required) break;
            if (!picks.some(item => normalized(item) === normalized(filler))) {
                picks.push(filler);
            }
        }
        return picks.slice(0, required);
    };

    const buildOptionMap = (correctAnswer, distractors) => {
        const optionMap = {};
        [correctAnswer, ...distractors.slice(0, 3)].forEach((option, optionIndex) => {
            optionMap[QUIZ_OPTION_KEYS[optionIndex]] = option;
        });
        return optionMap;
    };

    const questions = [];
    let conceptIndex = 0;

    while (questions.length < desiredCount && concepts.length > 0) {
        const concept = concepts[conceptIndex % concepts.length];
        const peers = concepts.filter((_, index) => index !== (conceptIndex % concepts.length));
        const summary = sanitizeQuizSourceLine(concept.summary);
        const application = sanitizeQuizSourceLine(concept.application || concept.summary);
        const confusion = sanitizeQuizSourceLine(concept.confusion);
        const term = sanitizeQuizSourceLine(concept.term || `Concept ${conceptIndex + 1}`);

        const variants = [
            {
                question: `What does ${term} mean in this topic?`,
                correctAnswer: summary,
                distractors: takeDistractors(
                    [
                        confusion,
                        ...peers.flatMap(item => [item.summary, item.application, item.confusion])
                    ],
                    summary
                ),
                explanation: application || summary
            },
            {
                question: `Which example best shows ${term} in practice?`,
                correctAnswer: application || summary,
                distractors: takeDistractors(
                    [
                        confusion,
                        ...peers.flatMap(item => [item.application, item.summary, item.confusion])
                    ],
                    application || summary
                ),
                explanation: summary
            },
            {
                question: `Which statement about ${term} is accurate?`,
                correctAnswer: summary,
                distractors: takeDistractors(
                    [
                        confusion,
                        ...peers.flatMap(item => [item.confusion, item.summary, item.application])
                    ],
                    summary
                ),
                explanation: application || summary
            }
        ];

        for (const variant of variants) {
            if (questions.length >= desiredCount) break;
            if (!variant.correctAnswer || variant.distractors.length < 3) continue;

            questions.push({
                question: variant.question,
                options: buildOptionMap(variant.correctAnswer, variant.distractors),
                correct: 'A',
                explanation: variant.explanation || 'This answer matches the study material.'
            });
        }

        conceptIndex += 1;
        if (conceptIndex >= concepts.length && questions.length === 0) break;
    }

    return questions.slice(0, desiredCount);
}

function protectCodeSegments(content) {
    const codeBlocks = [];
    const inlineCodes = [];
    const codeToken = (index) => `CPXCB${index}ZXQ`;
    const inlineToken = (index) => `CPXIC${index}ZXQ`;

    const withCodeBlocks = String(content).replace(/```[\s\S]*?```/g, (match) => {
        const token = codeToken(codeBlocks.length);
        codeBlocks.push(match);
        return token;
    });

    const sanitized = withCodeBlocks.replace(/`[^`\n]+`/g, (match) => {
        const token = inlineToken(inlineCodes.length);
        inlineCodes.push(match);
        return token;
    });

    return { sanitized, codeBlocks, inlineCodes };
}

function normalizePlaceholderArtifacts(translatedText) {
    let text = String(translatedText || '');
    let inlineFallbackCounter = 0;
    let blockFallbackCounter = 0;
    const codeToken = (index) => `CPXCB${index}ZXQ`;
    const inlineToken = (index) => `CPXIC${index}ZXQ`;
    const canonicalize = (rawLabel, idx) => {
        const normalizedLabel = String(rawLabel || '').toUpperCase();
        const value = String(idx || '').trim();
        if (!value) return '';
        if (normalizedLabel.includes('INLINE') || normalizedLabel === 'CPXIC') {
            return inlineToken(value);
        }
        return codeToken(value);
    };

    // Normalize common malformed placeholder variants from LLM output.
    text = text
        .replace(/\[CODE_BLOCK_(\d+)\]/gi, (_, idx) => codeToken(idx))
        .replace(/\[INLINE_CODE_(\d+)\]/gi, (_, idx) => inlineToken(idx))
        .replace(/@@\s*CPIS_CODE_BLOCK_(\d+)\s*@@/gi, (_, idx) => codeToken(idx))
        .replace(/@@\s*CPIS_INLINE_CODE_(\d+)\s*@@/gi, (_, idx) => inlineToken(idx))
        .replace(/@@\s*CPXCB[_ -]?(\d+)(?:_TOKEN)?\s*@@/gi, (_, idx) => codeToken(idx))
        .replace(/@@\s*CPXIC[_ -]?(\d+)(?:_TOKEN)?\s*@@/gi, (_, idx) => inlineToken(idx))
        .replace(/<<<\s*CPIS_CODE_BLOCK_(\d+)\s*>>>/gi, (_, idx) => codeToken(idx))
        .replace(/<<<\s*CPIS_INLINE_CODE_(\d+)\s*>>>/gi, (_, idx) => inlineToken(idx))
        .replace(/<<<\s*CPXCB[_ -]?(\d+)(?:_TOKEN)?\s*>>>/gi, (_, idx) => codeToken(idx))
        .replace(/<<<\s*CPXIC[_ -]?(\d+)(?:_TOKEN)?\s*>>>/gi, (_, idx) => inlineToken(idx))
        .replace(/<+\s*(?:<+\s*)*CPIS_CODE_BLOCK[_ -]?(\d+)\s*>+/gi, (_, idx) => codeToken(idx))
        .replace(/<+\s*(?:<+\s*)*CPIS_INLINE_CODE[_ -]?(\d+)\s*>+/gi, (_, idx) => inlineToken(idx))
        .replace(/<+\s*(?:<+\s*)*CPXCB[_ -]?(\d+)(?:_TOKEN)?\s*>+/gi, (_, idx) => codeToken(idx))
        .replace(/<+\s*(?:<+\s*)*CPXIC[_ -]?(\d+)(?:_TOKEN)?\s*>+/gi, (_, idx) => inlineToken(idx))
        .replace(/\bCPXCB[_ -]?(\d+)(?:_TOKEN)?\b/gi, (_, idx) => codeToken(idx))
        .replace(/\bCPXIC[_ -]?(\d+)(?:_TOKEN)?\b/gi, (_, idx) => inlineToken(idx))
        .replace(
            /(?:@+\s*|<+\s*(?:<+\s*)*)?(CPIS_CODE_BLOCK|CPIS_INLINE_CODE|CPXCB|CPXIC)[_ -]?(\d+)(?:[_ -]?TOKEN)?(?:\s*@+|\s*>+)?/gi,
            (_, label, idx) => canonicalize(label, idx)
        )
        .replace(
            /\b(CPIS_CODE_BLOCK|CPIS_INLINE_CODE|CPXCB|CPXIC)[_ -]?(\d+)(?:[_ -]?TOKEN)?\b/gi,
            (_, label, idx) => canonicalize(label, idx)
        )
        .replace(/__+CODE(?:_| )?BLOCK[_ -]?(\d+)?__+/gi, (_, idx) => {
            const value = (idx !== undefined && idx !== '') ? idx : String(blockFallbackCounter++);
            return codeToken(value);
        })
        .replace(/__+INLINE(?:_| )?CODE[_ -]?(\d+)?__+/gi, (_, idx) => {
            const value = (idx !== undefined && idx !== '') ? idx : String(inlineFallbackCounter++);
            return inlineToken(value);
        })
        .replace(/__+CODE(?:_| )?BLOCK[_ -]?(\d+)?_*/gi, (_, idx) => {
            const value = (idx !== undefined && idx !== '') ? idx : String(blockFallbackCounter++);
            return codeToken(value);
        })
        .replace(/__+INLINE(?:_| )?CODE[_ -]?(\d+)?_*/gi, (_, idx) => {
            const value = (idx !== undefined && idx !== '') ? idx : String(inlineFallbackCounter++);
            return inlineToken(value);
        });

    return text;
}

function postProcessTranslatedText(text) {
    return String(text || '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        // Remove dangling marker punctuation left by translated placeholder wrappers.
        .replace(/(^|[\s(])@(?=[\s`])/g, '$1')
        .replace(/@(?=[\s)\].,;:!?]|$)/g, '')
        // Split stuck section headings like "...end.**Heading**: ..."
        .replace(/([^\n])(\*\*[^*\n]+?\*\*\s*:)/g, '$1\n\n$2')
        // Ensure fenced code blocks stay visually separated.
        .replace(/([^\n])(```)/g, '$1\n\n$2')
        .replace(/```([^\n]*)\n([\s\S]*?)```([^\n])/g, '```$1\n$2```\n\n$3')
        .replace(/\*\*([^*\n]+?)[ \t]+\*\*/g, '**$1**')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function restoreCodeSegments(translatedText, codeBlocks, inlineCodes) {
    let text = normalizePlaceholderArtifacts(translatedText);
    const codeToken = (index) => `CPXCB${index}ZXQ`;
    const inlineToken = (index) => `CPXIC${index}ZXQ`;

    codeBlocks.forEach((block, index) => {
        const token = codeToken(index);
        text = text.split(token).join(block);
    });

    let inlineFallbackCounter = 0;
    let blockFallbackCounter = 0;

    inlineCodes.forEach((inlineCode, index) => {
        const token = inlineToken(index);
        text = text.split(token).join(inlineCode);
    });

    // Best-effort fallback if a model returns malformed placeholder labels without numeric indexes.
    text = text
        .replace(/__+[^ \n]*INLINE[^ \n]*CODE[^ \n]*/gi, () => inlineCodes[inlineFallbackCounter++] || '')
        .replace(/__+[^ \n]*CODE[^ \n]*BLOCK[^ \n]*/gi, () => codeBlocks[blockFallbackCounter++] || '');

    // Drop any unreplaced technical placeholders to avoid user-visible artifacts.
    text = text
        .replace(/\bCPX(?:CB|IC)\d+ZXQ\b/g, '')
        .replace(/\bCPX(?:CB|IC)_\d+_TOKEN\b/g, '')
        .replace(/<<<CPX(?:CB|IC)_\d+>>>/g, '')
        .replace(/<<<CPIS_(?:CODE_BLOCK|INLINE_CODE)_\d+>>>/g, '')
        .replace(/<+\s*(?:<+\s*)*(?:CPX(?:CB|IC)|CPIS_(?:CODE_BLOCK|INLINE_CODE))[_ -]?\d+\s*>+/gi, '')
        .replace(/__+CODE(?:_| )?BLOCK[_ -]?\d*__+/gi, '')
        .replace(/__+INLINE(?:_| )?CODE[_ -]?\d*__+/gi, '')
        .replace(/\[(?:CODE_BLOCK|INLINE_CODE)_\d+\]/gi, '')
        .replace(/_TOKEN\b/gi, '');

    return postProcessTranslatedText(text);
}

exports.runCode = async (req, res) => {
    try {
        const { language, code, stdin } = req.body || {};
        if (!code || !String(code).trim()) {
            return res.status(400).json({ error: 'Code is required' });
        }

        let runtime;
        try {
            runtime = resolveCodeRuntime(language);
        } catch (error) {
            return res.status(400).json({ error: error.message });
        }

        const createBody = new URLSearchParams();
        createBody.set('source_code', String(code));
        createBody.set('language', runtime.paiza);
        createBody.set('input', String(stdin || ''));

        const createResponse = await fetch('https://api.paiza.io/runners/create?api_key=guest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: createBody.toString()
        });

        if (!createResponse.ok) {
            const detail = await createResponse.text();
            return res.status(502).json({
                error: 'Execution service failed',
                details: detail || `HTTP ${createResponse.status}`
            });
        }

        const created = await createResponse.json();
        if (!created?.id) {
            return res.status(502).json({
                error: 'Execution service failed',
                details: created?.error || 'No execution id returned'
            });
        }

        let details = created;
        let attempts = 0;
        while (details.status === 'running' && attempts < 15) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            const detailsResponse = await fetch(`https://api.paiza.io/runners/get_details?id=${encodeURIComponent(created.id)}&api_key=guest`);
            if (!detailsResponse.ok) {
                const detail = await detailsResponse.text();
                return res.status(502).json({
                    error: 'Execution polling failed',
                    details: detail || `HTTP ${detailsResponse.status}`
                });
            }
            details = await detailsResponse.json();
            attempts++;
        }

        if (details.status !== 'completed') {
            return res.status(504).json({
                error: 'Execution timed out',
                details: 'The code runner did not finish in time'
            });
        }

        const compileOutput = String(details.build_stdout || '').trim();
        const compileError = String(details.build_stderr || '').trim();
        const runOutput = String(details.stdout || '').trim();
        const runtimeError = String(details.stderr || '').trim();

        const output = [compileOutput, runOutput].filter(Boolean).join('\n').trim();
        const errorText = [compileError, runtimeError].filter(Boolean).join('\n').trim();
        const exitCodeRaw = details.exit_code ?? details.build_exit_code ?? '0';
        const exitCode = Number.isInteger(exitCodeRaw) ? exitCodeRaw : parseInt(String(exitCodeRaw), 10) || 0;
        const success = details.result === 'success' && !errorText && exitCode === 0;

        res.json({
            success,
            language: runtime.display,
            output: output || (success ? 'Execution succeeded (no stdout).' : ''),
            error: errorText,
            compileOutput,
            runOutput,
            exitCode,
            signal: null
        });
    } catch (error) {
        console.error('Run Code Error:', error);
        res.status(500).json({ error: 'Failed to execute code' });
    }
};

exports.analyzeCodeError = async (req, res) => {
    try {
        const { code, error, language, question, conversation, runtime, verifyOutput, expectedOutput, editorMeta } = req.body || {};
        if (!code || !String(code).trim()) {
            return res.status(400).json({ error: 'Code is required' });
        }

        let displayLanguage = String(language || 'the detected language');
        try {
            displayLanguage = resolveCodeRuntime(language).display;
        } catch (runtimeError) {
            // Keep the raw language value when it doesn't map to our runtime list.
        }

        const clip = (value, max = 2500) => String(value || '').slice(0, max);
        const userQuestion = String(question || '').trim();
        const runtimeError = clip(error || runtime?.error || '', 3000);
        const expected = clip(expectedOutput || '', 1500);
        const runtimeContext = {
            success: runtime?.success ?? null,
            exitCode: runtime?.exitCode ?? null,
            stdin: clip(runtime?.stdin || '', 1200),
            output: clip(runtime?.output || '', 4000),
            runOutput: clip(runtime?.runOutput || '', 4000),
            compileOutput: clip(runtime?.compileOutput || '', 2500),
            error: runtimeError
        };

        const shouldVerifyOutput = Boolean(verifyOutput || expected || runtimeContext.output || runtimeContext.error);
        const conversationSummary = Array.isArray(conversation)
            ? conversation.slice(-6).map(item => {
                const role = item?.role === 'user' ? 'User' : 'Assistant';
                return `${role}: ${String(item?.content || '').slice(0, 600)}`;
            }).join('\n')
            : '';

        const userId = req.user?.email || 'default';
        let ragContextBlock = '';
        let ragSources = [];
        let feedbackHints = '';

        try {
            const ragQuery = [
                userQuestion,
                runtimeError,
                runtimeContext.output,
                String(code).slice(0, 320)
            ].filter(Boolean).join('\n');

            const [sources, hints] = await Promise.all([
                ragService.retrieveContext(ragQuery, 2, userId),
                feedbackService.getFeedbackHints(userId)
            ]);

            ragSources = Array.isArray(sources) ? sources : [];
            feedbackHints = String(hints || '').trim();
            if (ragSources.length > 0) {
                const ragLines = ragSources.map((source, index) =>
                    `[Source ${index + 1} — ${source.sourceType}: "${source.title}" (relevance: ${source.score})]\n${clip(source.text, 500)}`
                );
                ragContextBlock = `\nRelevant user learning context:\n${ragLines.join('\n\n')}\n`;
            }
        } catch (ragError) {
            console.warn('Code analyze RAG retrieval failed:', ragError.message);
        }

        const fallbackRequest = shouldVerifyOutput
            ? `Review this ${displayLanguage} code and verify whether the latest runtime output is correct.`
            : `Review this ${displayLanguage} code and help improve correctness.`;

        const prompt = `You are an elite programming debugging mentor.
The user is coding in ${displayLanguage}. You can see the current editor code, runtime output, and recent chat context.

REQUIREMENTS:
1. Diagnose the issue or answer the question directly.
2. If runtime/output is provided, verify whether the output is correct for the given code and user goal.
3. If expected output is provided, compare against it explicitly.
4. Point to the exact problematic line(s) or pattern(s).
5. Provide corrected full code in ${displayLanguage} only when needed.
6. If code is already correct, clearly say so and suggest meaningful next test cases.
7. End with a short "Why this works" section.
8. Keep the response practical and concise.

${userQuestion ? `User request/context: ${userQuestion}` : `User request/context: ${fallbackRequest}`}
${conversationSummary ? `Recent conversation:\n${conversationSummary}\n` : ''}
${feedbackHints ? `User learning preferences:\n${feedbackHints}\n` : ''}
${ragContextBlock}
Editor metadata:
\`\`\`
${JSON.stringify({
    lineCount: editorMeta?.lineCount ?? null,
    characterCount: editorMeta?.characterCount ?? null
}, null, 2)}
\`\`\`

Code:
\`\`\`${String(language || '').toLowerCase()}
${clip(code, 18000)}
\`\`\`

Runtime snapshot:
\`\`\`
${JSON.stringify(runtimeContext, null, 2)}
\`\`\``;

        const reply = await bedrockService.generateMentorResponse(prompt);
        const fixedCodeMatch = String(reply).match(/```(?:[\w#+.-]+)?\n([\s\S]*?)```/);
        const correctedCode = fixedCodeMatch ? fixedCodeMatch[1].trim() : '';

        res.json({
            reply,
            correctedCode,
            language: displayLanguage,
            sources: ragSources.length > 0 ? ragSources : undefined,
            verifiedOutput: shouldVerifyOutput
        });
    } catch (error) {
        console.error('Analyze Code Error:', error);
        res.status(500).json({ error: 'Failed to analyze code error' });
    }
};

exports.chat = async (req, res) => {
    try {
        const { message, history } = req.body;
        const userId = req.user?.email;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        // ── RAG Pipeline (parallelized for speed) ─────────────────
        let sources = [];
        let contextBlock = '';
        let feedbackBlock = '';
        let conversationHistory = [];

        try {
            // Run retrieval and feedback fetch in parallel
            const [retrievedSources, feedbackHints] = await Promise.all([
                ragService.retrieveContext(message, 2, userId),
                feedbackService.getFeedbackHints(userId)
            ]);
            sources = retrievedSources;

            // Build RAG-augmented prompt components
            const ragData = ragService.buildRAGPrompt(message, history, sources, feedbackHints);
            contextBlock = ragData.contextBlock;
            feedbackBlock = ragData.feedbackBlock;
            conversationHistory = ragData.conversationHistory;
        } catch (ragError) {
            console.warn('RAG augmentation failed, falling back to basic chat:', ragError.message);
        }

        // ── Process Attachments (Summarization & Multimodal) ───────
        const { attachments } = req.body;
        let processedMessage = message;
        let imagesToBedrock = [];

        if (attachments && Array.isArray(attachments)) {
            for (const att of attachments) {
                if (att.type === 'file') {
                    const summarized = await bedrockService.summarizeText(att.content);
                    processedMessage += `\n\n[Context from attached file: ${att.name}]\n${summarized}`;
                } else if (att.type === 'image') {
                    imagesToBedrock.push({
                        format: att.format || 'png',
                        bytes: Buffer.from(att.content, 'base64')
                    });
                }
            }
        }

        // 2. Generate response with RAG context
        let responseText;
        const ragAddendum = contextBlock + feedbackBlock;

        if (ragAddendum.trim() || imagesToBedrock.length > 0) {
            responseText = await bedrockService.generateRAGResponse(
                ragAddendum, conversationHistory, processedMessage, imagesToBedrock
            );
        } else {
            responseText = await bedrockService.generateMentorResponse(processedMessage);
        }

        // 3. Auto-index this exchange into knowledge base (async, non-blocking)
        ragService.indexChatExchange('auto', message, responseText, '', userId).catch(() => { });

        // 4. Return response with sources
        res.json({
            reply: responseText,
            sources: sources.length > 0 ? sources : undefined
        });
    } catch (error) {
        console.error("AI Chat Error:", error);
        res.status(500).json({ error: 'Failed to generate AI response' });
    }
};

// ── Streaming Chat (SSE) ───────────────────────────────────────────────
exports.chatStream = async (req, res) => {
    try {
        const { message, history } = req.body;
        const userId = req.user?.email;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        // Set SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();

        // ── RAG Pipeline (parallelized) ───────────────────────────
        let sources = [];
        let contextBlock = '';
        let feedbackBlock = '';
        let conversationHistory = [];

        try {
            const [retrievedSources, feedbackHints] = await Promise.all([
                ragService.retrieveContext(message, 2, userId),
                feedbackService.getFeedbackHints(userId)
            ]);
            sources = retrievedSources;

            const ragData = ragService.buildRAGPrompt(message, history, sources, feedbackHints);
            contextBlock = ragData.contextBlock;
            feedbackBlock = ragData.feedbackBlock;
            conversationHistory = ragData.conversationHistory;
        } catch (ragError) {
            console.warn('RAG augmentation failed during stream:', ragError.message);
        }

        // Send sources metadata before streaming begins
        if (sources.length > 0) {
            res.write(`data: ${JSON.stringify({ sources })}

`);
        }

        const ragAddendum = contextBlock + feedbackBlock;

        // ── Process Attachments (Summarization & Multimodal) ───────
        const { attachments } = req.body;
        let processedMessage = message;
        let imagesToBedrock = [];

        if (attachments && Array.isArray(attachments)) {
            for (const att of attachments) {
                if (att.type === 'file') {
                    const summarized = await bedrockService.summarizeText(att.content);
                    processedMessage += `\n\n[Context from attached file: ${att.name}]\n${summarized}`;
                } else if (att.type === 'image') {
                    imagesToBedrock.push({
                        format: att.format || 'png',
                        bytes: Buffer.from(att.content, 'base64')
                    });
                }
            }
        }

        // Stream the response
        const fullText = await bedrockService.streamRAGResponse(
            ragAddendum, conversationHistory, processedMessage, res, imagesToBedrock
        );

        // Auto-index (non-blocking)
        ragService.indexChatExchange('auto', message, fullText, '', userId).catch(() => { });

        res.end();
    } catch (error) {
        console.error("AI Chat Stream Error:", error);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to stream AI response' });
        } else {
            res.end();
        }
    }
};

exports.tts = async (req, res) => {
    try {
        const { text, lang, provider } = req.body;

        if (!text) {
            return res.status(400).json({ error: 'Text to synthesize is required' });
        }

        let cleanText = sanitizeTextForTts(text, lang, provider);

        // Enforce length limit to keep API payloads stable.
        if (cleanText.length > 2400) {
            cleanText = cleanText.substring(0, 2400) + "... text truncated.";
        }
        if (!cleanText) {
            return res.status(400).json({ error: 'No speakable text found after cleanup' });
        }

        const {
            audioStream,
            providerUsed,
            requestedProvider,
            providerFallback
        } = await generateSpeechAudioWithProviderFallback(cleanText, lang, provider);

        // Collect stream into a buffer for API Gateway/Lambda compatibility
        const chunks = [];
        for await (const chunk of audioStream) {
            chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);

        // Send as base64 encoded JSON string to avoid API Gateway binary corruption
        res.json({
            audioBase64: buffer.toString('base64'),
            audioMime: providerUsed === 'sarvam' ? 'audio/wav' : 'audio/mpeg',
            provider: providerUsed,
            providerRequested: requestedProvider,
            providerFallback
        });
    } catch (error) {
        console.error("AI TTS Error:", error);
        return respondServiceError(res, error, 'Failed to generate speech audio');
    }
};

exports.getStackHealth = async (req, res) => {
    try {
        const checks = {
            s3: () => s3Service.checkSHealth(),
            dynamodb: () => dynamoService.checkDynamoHealth(),
            lambda: () => lambdaService.checkLambdaHealth(),
            apigateway: () => apigatewayService.checkApiGatewayHealth(),
            translate: () => translateService.checkTranslateHealth(),
            transcribe: () => transcribeService.checkTranscribeHealth(),
            bedrock: () => bedrockService.checkBedrockHealth(),
            polly: () => pollyService.checkPollyHealth(),
            sarvam: () => sarvamTTSService.checkSarvamHealth(),
            ses: () => sesService.checkSESHealth()
        };

        const healthEntries = await Promise.all(
            Object.entries(checks).map(async ([key, check]) => {
                try {
                    const result = await check();
                    if (result && typeof result === 'object') {
                        return [key, result];
                    }
                    return [key, { status: 'error', message: 'Invalid health response', service: key }];
                } catch (error) {
                    return [key, { status: 'error', message: error.message, service: key }];
                }
            })
        );

        const results = Object.fromEntries(healthEntries);
        const requiredServices = ['s3', 'dynamodb', 'bedrock', 'translate'];
        const optionalServices = ['transcribe', 'polly', 'sarvam', 'ses', 'lambda', 'apigateway'];

        const classifyStatus = (status) => {
            if (status === 'connected' || status === 'ready') return 'up';
            if (status === 'limited' || status === 'not_configured' || status === 'needs_verification') return 'warning';
            return 'down';
        };

        const requiredConnected = requiredServices
            .filter(key => classifyStatus(results[key]?.status) === 'up').length;

        const totalOperational = Object.values(results)
            .filter(result => classifyStatus(result?.status) !== 'down').length;

        const degradedServices = Object.entries(results)
            .filter(([, result]) => classifyStatus(result?.status) !== 'up')
            .map(([key, result]) => ({
                key,
                status: result?.status || 'unknown',
                message: result?.message || ''
            }));

        res.json({
            overallStatus: requiredConnected === requiredServices.length ? 'healthy' : 'degraded',
            totalServicesChecked: healthEntries.length,
            totalServicesConnected: totalOperational,
            requiredServicesChecked: requiredServices.length,
            requiredServicesConnected: requiredConnected,
            optionalServicesChecked: optionalServices.length,
            degradedServices,
            results
        });
    } catch (error) {
        console.error("Stack Health Check Error:", error);
        res.status(500).json({ error: 'Failed to perform stack health check' });
    }
};

exports.summarizeTitle = async (req, res) => {
    try {
        const { messages } = req.body;
        if (!messages || messages.length === 0) {
            return res.json({ title: 'New Conversation' });
        }

        const context = messages.slice(0, 4).map(m =>
            `${m.role === 'user' ? 'User' : 'AI'}: ${m.content?.substring(0, 200) || ''}`
        ).join('\n');

        const prompt = `Summarize the following conversation into a short title of 3-6 words. Examples: "Debugging Python Two Pointer", "Learning React Hooks", "Array Sum Algorithm Help". Return ONLY the title, no quotes, no explanation.\n\n${context}`;

        console.log("Generating title for chat...");
        const raw = await bedrockService.generateFastResponse(prompt, 64);
        console.log("Title AI raw response:", raw?.substring(0, 100));

        const cleanTitle = raw.trim().split('\n')[0]
            .replace(/["'.:!]/g, '')
            .replace(/^(Title|Here|The title|Summary)\s*:?\s*/i, '')
            .trim()
            .substring(0, 60);

        const finalTitle = cleanTitle || messages[0]?.content?.substring(0, 40) || 'Conversation';
        console.log("Generated title:", finalTitle);
        res.json({ title: finalTitle });
    } catch (error) {
        console.error("Summarize Title Error:", error.message);
        const fallback = req.body.messages?.[0]?.content?.substring(0, 40) || 'Conversation';
        res.json({ title: fallback });
    }
};

exports.translate = async (req, res) => {
    try {
        const { text, targetLang } = req.body;
        if (!text) return res.status(400).json({ error: "Text is required" });

        if (targetLang) {
            const validCode = String(targetLang || '').trim().toLowerCase();
            if (!TRANSLATION_LANGUAGE_MAP[validCode]) {
                return res.status(400).json({ error: 'Unsupported translation language' });
            }
            const translated = await translateService.doTranslation(text, 'auto', validCode);
            const speechText = buildSpeechFriendlyTranslation(text, translated, validCode) || translated;
            return res.json({ reply: translated, result: translated, speechText });
        } else {
            // Fallback for translating to requested default language trio.
            const [de, es, fr] = await Promise.all([
                translateService.doTranslation(text, 'auto', 'de'),
                translateService.doTranslation(text, 'auto', 'es'),
                translateService.doTranslation(text, 'auto', 'fr')
            ]);
            const result = `German:\n${de}\n\nSpanish:\n${es}\n\nFrench:\n${fr}`;
            return res.json({ reply: result });
        }
    } catch (error) {
        console.error("Translate Error:", error);
        res.status(500).json({ error: 'Failed to perform translations' });
    }
};

exports.saveNote = async (req, res) => {
    try {
        const note = req.body;
        if (!note.content && !note.contentJson) {
            return res.status(400).json({ error: "Content is required" });
        }
        const result = await dynamoService.saveNote(note, req.user?.email);
        ragService.invalidateUserLearningProfile(req.user?.email);
        res.json({ success: true, note: result });
    } catch (error) {
        console.error("Save Note Error:", error);
        res.status(500).json({ error: 'Failed to save note' });
    }
};

exports.getNotes = async (req, res) => {
    try {
        const notes = await dynamoService.getNotes(req.user?.email);
        res.json({ notes });
    } catch (error) {
        console.error("Get Notes Error:", error);
        res.status(500).json({ error: 'Failed to get notes' });
    }
};

exports.getNoteById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) return res.status(400).json({ error: 'Note id is required' });

        const note = await dynamoService.getNoteById(id, req.user?.email);
        if (!note) return res.status(404).json({ error: 'Note not found' });

        res.json({ note });
    } catch (error) {
        console.error("Get Note By ID Error:", error);
        return respondServiceError(res, error, 'Failed to get note');
    }
};

exports.updateNote = async (req, res) => {
    try {
        const { id } = req.params;
        const note = req.body || {};

        if (!id) return res.status(400).json({ error: 'Note id is required' });
        if (note.content === undefined && note.contentJson === undefined && note.title === undefined) {
            return res.status(400).json({ error: 'No note fields provided to update' });
        }

        const updated = await dynamoService.updateNote(id, note, req.user?.email);
        ragService.invalidateUserLearningProfile(req.user?.email);
        res.json({ success: true, note: updated });
    } catch (error) {
        console.error("Update Note Error:", error);
        return respondServiceError(res, error, 'Failed to update note');
    }
};

exports.upload = async (req, res) => {
    try {
        const { filename, content } = req.body;
        if (!filename) return res.status(400).json({ error: "Filename is required" });
        const result = await s3Service.uploadDiagnostic(filename, content || "Empty payload");
        res.json(result);
    } catch (error) {
        console.error("Upload Error:", error);
        res.status(500).json({ error: 'Failed to upload diagnostic file' });
    }
};

exports.transcribe = async (req, res) => {
    try {
        const { audio, mimeType } = req.body;

        if (!audio) {
            return res.status(400).json({ error: 'No audio data provided' });
        }

        const transcribeService = require('../services/transcribeService');
        const audioBuffer = Buffer.from(audio, 'base64');

        const result = await transcribeService.startTranscription(audioBuffer, mimeType || 'audio/webm');
        res.json(result);
    } catch (error) {
        console.error("Transcribe Error:", error);
        res.status(500).json({ error: 'Failed to start voice transcription' });
    }
};

exports.getTranscribeStatus = async (req, res) => {
    try {
        const { jobId } = req.params;
        const transcribeService = require('../services/transcribeService');
        const result = await transcribeService.getTranscriptionStatus(jobId);
        res.json(result);
    } catch (error) {
        console.error("Transcribe Status Error:", error);
        res.status(500).json({ error: 'Failed to fetch transcription status' });
    }
};

exports.saveChat = async (req, res) => {
    try {
        const chat = req.body;
        if (!chat) return res.status(400).json({ error: "Chat object is required" });
        const result = await dynamoService.saveChat(chat, req.user?.email);
        ragService.invalidateUserLearningProfile(req.user?.email);
        res.json({ success: true, chat: result });
    } catch (error) {
        console.error("Save Chat Error:", error);
        res.status(500).json({ error: 'Failed to save chat' });
    }
};

exports.getChats = async (req, res) => {
    try {
        const chats = await dynamoService.getChats(req.user?.email);
        res.json({ chats });
    } catch (error) {
        console.error("Get Chats Error:", error);
        res.status(500).json({ error: 'Failed to get chats' });
    }
};

exports.getChatById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) return res.status(400).json({ error: "Chat ID is required" });
        const chat = await dynamoService.getChatById(id, req.user?.email);
        if (!chat) return res.status(404).json({ error: "Chat not found" });
        res.json({ chat });
    } catch (error) {
        console.error("Get Chat By ID Error:", error);
        res.status(500).json({ error: 'Failed to get chat', details: error.message, name: error.name });
    }
};

exports.pinChat = async (req, res) => {
    try {
        const { id } = req.params;
        const { isPinned } = req.body;
        if (!id) return res.status(400).json({ error: "Chat ID is required" });
        await dynamoService.pinChat(id, Boolean(isPinned), req.user?.email);
        res.json({ success: true, pinnedState: isPinned });
    } catch (error) {
        console.error("Pin Chat Error:", error);
        return respondServiceError(res, error, 'Failed to pin chat');
    }
};

exports.deleteChat = async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) return res.status(400).json({ error: "Chat ID is required" });
        await dynamoService.deleteChat(id, req.user?.email);
        res.json({ success: true });
    } catch (error) {
        console.error("Delete Chat Error:", error);
        return respondServiceError(res, error, 'Failed to delete chat');
    }
};

exports.archiveChat = async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) return res.status(400).json({ error: "Chat ID is required" });
        await dynamoService.archiveChat(id, req.user?.email);
        res.json({ success: true });
    } catch (error) {
        console.error("Archive Chat Error:", error);
        return respondServiceError(res, error, 'Failed to archive chat');
    }
};

exports.analyzeImage = async (req, res) => {
    try {
        const { image, prompt, mediaType } = req.body;
        if (!image) return res.status(400).json({ error: "Image data is required" });
        const analysis = await bedrockService.analyzeImage(image, prompt || 'Analyze this image in detail.', mediaType || 'image/png');
        res.json({ reply: analysis });
    } catch (error) {
        console.error("Vision Analysis Error:", error);
        res.status(500).json({ error: 'Failed to analyze image' });
    }
};

exports.getAnalytics = async (req, res) => {
    try {
        const analytics = await dynamoService.getAnalytics(req.user?.email);
        res.json(analytics);
    } catch (error) {
        console.error("Analytics Error:", error);
        res.status(500).json({ error: 'Failed to get analytics' });
    }
};

exports.getDashboardActionCenter = async (req, res) => {
    try {
        const userId = req.user?.email;
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

        // Parallel fetch of relevant recent data
        const [chats, notes, flashcards, quizzes] = await Promise.all([
            dynamoService.getChats(userId),
            dynamoService.getNotes(userId),
            dynamoService.getFlashcards(userId),
            dynamoService.getQuizzes(userId)
        ]);

        // 1. Quests Evaluation (Simple gamification logic based on today's activity)
        let quizzesToday = 0;
        let flashcardsReviewedToday = 0;
        let chatsToday = 0;
        let notesToday = 0;

        quizzes.forEach(q => { if (new Date(q.createdAt).getTime() >= startOfDay) quizzesToday++; });
        // Count actual flashcard REVIEWS today, not deck creation
        flashcards.forEach(f => {
            const reviewTime = f.lastReviewedAt ? new Date(f.lastReviewedAt).getTime() : 0;
            if (reviewTime >= startOfDay) flashcardsReviewedToday++;
        });
        chats.forEach(c => { if (new Date(c.timestamp).getTime() >= startOfDay) chatsToday++; });
        notes.forEach(n => { if (new Date(n.timestamp).getTime() >= startOfDay) notesToday++; });

        const quests = [
            { id: 1, title: 'Complete 1 Quiz', target: 1, current: quizzesToday, isComplete: quizzesToday >= 1, actionType: 'quiz' },
            { id: 2, title: 'Review 5 Flashcards', target: 5, current: flashcardsReviewedToday, isComplete: flashcardsReviewedToday >= 5, actionType: 'flashcard' },
            { id: 3, title: 'Start a Chat Session', target: 1, current: chatsToday, isComplete: chatsToday >= 1, actionType: 'chat' },
            { id: 4, title: 'Save a Study Note', target: 1, current: notesToday, isComplete: notesToday >= 1, actionType: 'note' }
        ];

        // 2. Next Best Action Logic (AWS Bedrock AI-Driven)
        let nextAction = {
            title: "Start Learning",
            description: "Begin your cognitive journey by chatting with the AI Mentor.",
            type: "chat",
            link: "/ai-mentor"
        };

        try {
            // Aggregate user context for the LLM
            const recentChats = chats.slice(0, 3).map(c => c.title || 'Conversation');
            const recentNotesContext = notes.slice(0, 2).map(n => n.title || 'Note');
            const pendingQuizzes = quizzes.filter(q => q.status === 'pending' || q.status === 'in-progress').length;

            let contextText = `User has ${pendingQuizzes} pending quizzes. `;
            if (recentChats.length > 0) contextText += `Recent topics studied: ${recentChats.join(', ')}. `;
            if (recentNotesContext.length > 0) contextText += `Recent notes saved: ${recentNotesContext.join(', ')}. `;
            if (quizzesToday > 0) contextText += `Completed ${quizzesToday} quizzes today.`;

            const prompt = `You are an intelligent AI Mentor evaluating a student's platform activity.
Based on their recent footprint, suggest ONE single personalized "Next Best Action" for them to take right now on their dashboard.

Activity Context:
${contextText || "The user is completely new and has no recent activity."}

Return ONLY a valid JSON object matching this exact structure containing the recommendation:
{
  "title": "Short catchy action title (e.g., 'Resume Python Quiz', 'Review Data Structures')",
  "description": "One sentence explaining why they should do this based on their activity (e.g., 'You were recently learning about trees, test your knowledge.')",
  "type": "quiz" | "chat" | "explore",
  "link": "/quiz" | "/ai-mentor" | "/explore"
}

Do NOT wrap the result in markdown or backticks. Return RAW JSON.`;

            const rawLLMResponse = await bedrockService.generateFastResponse(prompt, 512);

            if (rawLLMResponse) {
                const cleanedResponse = rawLLMResponse.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
                const match = cleanedResponse.match(/\{[\s\S]*\}/);

                if (match) {
                    const parsedAction = JSON.parse(match[0]);
                    if (parsedAction.title && parsedAction.description && parsedAction.type && parsedAction.link) {
                        nextAction = parsedAction;
                    }
                }
            }
        } catch (llmError) {
            console.error("Failed to generate dynamic AI action, falling back to heuristics:", llmError.message);
            // Fallback logic in case Bedrock fails
            if (quizzes.some(q => q.status === 'pending')) {
                nextAction = { title: "Resume Quiz", description: "You have an unfinished assessment waiting.", type: "quiz", link: "/quiz" };
            } else if (chats.length > 0) {
                nextAction = { title: "Deepen Understanding", description: "Continue exploring your recent chat topics.", type: "chat", link: "/ai-mentor" };
            }
        }

        // 3. Recent Knowledge Bites — merge notes, quizzes, and flashcard decks
        const recentNotes = notes
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 3)
            .map(n => ({ id: n.id, title: n.title, type: 'note', timestamp: n.timestamp }));

        const recentQuizzes = quizzes
            .filter(q => q.status === 'completed')
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 3)
            .map(q => ({ id: q.id, title: q.title || 'Quiz', type: 'quiz', timestamp: q.createdAt }));

        // Get unique deck names with most recent creation
        const deckMap = {};
        flashcards.forEach(f => {
            const deck = f.deck || 'General';
            if (!deckMap[deck] || new Date(f.createdAt) > new Date(deckMap[deck].timestamp)) {
                deckMap[deck] = { id: f.id, title: deck, type: 'flashcard', timestamp: f.createdAt };
            }
        });
        const recentDecks = Object.values(deckMap)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 2);

        const recentBites = [...recentNotes, ...recentQuizzes, ...recentDecks]
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 4);

        res.json({
            quests,
            nextAction,
            recentBites
        });

    } catch (error) {
        console.error("Dashboard Action Center Error:", error);
        res.status(500).json({ error: 'Failed to get dashboard data' });
    }
};

exports.shareChat = async (req, res) => {
    try {
        const { id } = req.params;
        const token = await dynamoService.shareChat(id, req.user?.email);
        res.json({ success: true, token });
    } catch (error) {
        console.error("Share Chat Error:", error);
        return respondServiceError(res, error, 'Failed to share chat');
    }
};

exports.getSharedChat = async (req, res) => {
    try {
        const { token } = req.params;
        const chat = await dynamoService.getChatByToken(token);
        if (!chat) return res.status(404).json({ error: 'Shared chat not found' });
        res.json({ chat });
    } catch (error) {
        console.error("Get Shared Chat Error:", error);
        res.status(500).json({ error: 'Failed to get shared chat' });
    }
};

exports.generateFlashcards = async (req, res) => {
    try {
        const { text, deck } = req.body || {};
        if (!text) return res.status(400).json({ error: "Text content is required" });
        const userId = req.user?.email;
        const deckName = inferFlashcardDeck({ deck, text });

        const [profileContext, relatedLearning] = await Promise.all([
            ragService.getUserLearningProfile(userId).catch(() => ''),
            ragService.retrieveContext(String(text).slice(0, 512), 3, userId).catch(() => [])
        ]);

        const profileHint = profileContext
            ? `\n\nPersonalization context (adapt difficulty and focus accordingly):\n${profileContext}\n`
            : '';
        const relatedHint = relatedLearning.length > 0
            ? `\n\nRelevant prior learning context:\n${formatRetrievedLearningContext(relatedLearning)}\n`
            : '';

        const prompt = `Generate exactly 5 high-quality flashcards grounded in the SOURCE MATERIAL below.

Rules:
- Prioritize concepts explicitly present in the source material.
- Use the personalization context only to choose emphasis and difficulty, not to invent unrelated topics.
- Make the questions specific, clear, and useful for study.
- Answers should be concise but complete: 1-3 sentences max.
- Avoid vague cards like "What was discussed?"
- Return ONLY a valid JSON array of objects with "question" and "answer" fields.

Target deck/topic: ${deckName}.${profileHint}${relatedHint}

SOURCE MATERIAL:
${String(text).slice(0, 5000)}`;
        const raw = await bedrockService.generateFastResponse(prompt, 900, 0.1);

        let cards = parseFlashcardsPayload(raw);
        if (cards.length < 4) {
            const repairPrompt = `Convert the following into valid JSON only.
Return exactly a JSON array with 5 objects using this schema:
[{"question":"", "answer":""}]

Do not add markdown or explanation.
Content:
${String(raw || '').slice(0, 5000)}`;
            const repairedRaw = await bedrockService.generateFastResponse(repairPrompt, 900, 0);
            const repairedCards = parseFlashcardsPayload(repairedRaw);
            if (repairedCards.length > cards.length) {
                cards = repairedCards;
            }
        }

        const usedFallback = cards.length === 0;
        if (cards.length === 0) {
            cards = buildFallbackFlashcards(text, deckName);
        }

        const saved = await Promise.all(
            cards.slice(0, 5).map(card => dynamoService.saveFlashcard({ ...card, deck: card.deck || deckName }, userId))
        );
        ragService.invalidateUserLearningProfile(userId);

        res.json({ success: true, flashcards: saved, fallbackUsed: usedFallback });
    } catch (error) {
        console.error("Generate Flashcards Error:", error);
        res.status(500).json({ error: 'Failed to generate flashcards' });
    }
};

exports.getFlashcards = async (req, res) => {
    try {
        const flashcards = await dynamoService.getFlashcards(req.user?.email);
        res.json({ flashcards });
    } catch (error) {
        console.error("Get Flashcards Error:", error);
        res.status(500).json({ error: 'Failed to get flashcards' });
    }
};

exports.updateFlashcard = async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;
        const result = await dynamoService.updateFlashcard(id, updates, req.user?.email);
        ragService.invalidateUserLearningProfile(req.user?.email);
        res.json({ success: true, flashcard: result });
    } catch (error) {
        console.error("Update Flashcard Error:", error);
        return respondServiceError(res, error, 'Failed to update flashcard');
    }
};

exports.createFlashcard = async (req, res) => {
    try {
        const { question, answer, deck } = req.body;
        if (!question || !answer) return res.status(400).json({ error: "Question and answer are required" });
        const card = await dynamoService.saveFlashcard({ question, answer, deck: deck || 'General' }, req.user?.email);
        ragService.invalidateUserLearningProfile(req.user?.email);
        res.json({ success: true, flashcard: card });
    } catch (error) {
        console.error("Create Flashcard Error:", error);
        res.status(500).json({ error: 'Failed to create flashcard' });
    }
};

exports.deleteFlashcard = async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) return res.status(400).json({ error: "Flashcard ID is required" });
        await dynamoService.deleteFlashcard(id, req.user?.email);
        ragService.invalidateUserLearningProfile(req.user?.email);
        res.json({ success: true });
    } catch (error) {
        console.error("Delete Flashcard Error:", error);
        return respondServiceError(res, error, 'Failed to delete flashcard');
    }
};

exports.generateFlashcardsFromTopic = async (req, res) => {
    try {
        const { topic } = req.body;
        if (!topic) return res.status(400).json({ error: "Topic is required" });
        const userId = req.user?.email;

        const [profile, relatedLearning] = await Promise.all([
            ragService.getUserLearningProfile(userId).catch(() => ''),
            ragService.retrieveContext(topic, 4, userId).catch(() => [])
        ]);
        const profileHint = profile
            ? `\n\nPersonalization context:\n${profile}\nFocus flashcards on areas the user is weak in. Make mastered areas more challenging only when still relevant to the requested topic.\n`
            : '';
        const relatedHint = relatedLearning.length > 0
            ? `\n\nRelevant prior learning context:\n${formatRetrievedLearningContext(relatedLearning)}\n`
            : '';

        const prompt = `Generate exactly 5 flashcards about "${topic}".

Rules:
- Keep every card centered on the requested topic.
- Use personalization only to adjust emphasis and depth.
- Include a mix of definition, reasoning, and application when possible.
- Answers must be concise: 1-3 sentences.
- Return ONLY a valid JSON array with objects having "question" and "answer" fields.
${profileHint}${relatedHint}`;
        const raw = await bedrockService.generateFastResponse(prompt, 900, 0.1);

        let cards = parseFlashcardsPayload(raw);
        if (cards.length < 4) {
            const repairPrompt = `Convert the following into valid JSON only.
Return exactly a JSON array with 5 objects using this schema:
[{"question":"", "answer":""}]

Do not add markdown or explanation.
Content:
${String(raw || '').slice(0, 5000)}`;
            const repairedRaw = await bedrockService.generateFastResponse(repairPrompt, 900, 0);
            const repairedCards = parseFlashcardsPayload(repairedRaw);
            if (repairedCards.length > cards.length) {
                cards = repairedCards;
            }
        }

        const usedFallback = cards.length === 0;
        if (cards.length === 0) {
            cards = buildFallbackFlashcards(topic, topic);
        }

        const saved = await Promise.all(cards.map(c => dynamoService.saveFlashcard({ ...c, deck: c.deck || topic }, userId)));
        ragService.invalidateUserLearningProfile(userId);
        res.json({ success: true, flashcards: saved, fallbackUsed: usedFallback });
    } catch (error) {
        console.error("Generate Flashcards from Topic Error:", error);
        res.status(500).json({ error: 'Failed to generate flashcards' });
    }
};

exports.generateQuiz = async (req, res) => {
    try {
        const { source, topic, sourceTitle } = req.body || {};
        const userId = req.user?.email;
        let context = '';
        let title = '';
        let quizSource = source || 'custom';
        let usedFallback = false;

        // ── Fetch user learning profile + source content in parallel ──
        const profilePromise = ragService.getUserLearningProfile(userId).catch(() => '');

        if (source === 'history') {
            const summaries = await dynamoService.getChats(userId);
            if (!summaries || summaries.length === 0) {
                context = 'General programming fundamentals including variables, control flow, data structures, and debugging basics.';
                title = 'Starter Quiz';
                quizSource = 'custom';
            }
            if (!context) {
                const detailedChats = await Promise.all(
                    summaries.slice(0, 5).map(c => dynamoService.getChatById(c.id, userId))
                );
                context = detailedChats
                    .filter(Boolean)
                    .map(buildChatQuizStudyMaterial)
                    .join('\n\n');
                if (!context.trim()) {
                    context = 'General programming fundamentals including variables, control flow, data structures, and debugging basics.';
                    title = 'Starter Quiz';
                    quizSource = 'custom';
                } else {
                    title = 'Quiz from Chat History';
                }
            }
        } else if (source === 'notes') {
            const notes = await dynamoService.getNotes(userId);
            if (!notes || notes.length === 0) {
                context = 'General programming concepts: algorithms, complexity, code readability, and testing strategies.';
                title = 'Starter Quiz';
                quizSource = 'custom';
            }
            if (!context) {
                const detailedNotes = await Promise.all(
                    notes.slice(0, 5).map(note => dynamoService.getNoteById(note.id, userId))
                );
                context = detailedNotes
                    .filter(Boolean)
                    .map(buildNoteQuizStudyMaterial)
                    .join('\n\n');
                if (!context.trim()) {
                    context = 'General programming concepts: algorithms, complexity, code readability, and testing strategies.';
                    title = 'Starter Quiz';
                    quizSource = 'custom';
                } else {
                    title = 'Quiz from Saved Notes';
                }
            }
        } else {
            context = topic || 'General programming knowledge';
            if (!topic) return res.status(400).json({ error: "Topic is required" });
            const normalizedSourceTitle = String(sourceTitle || '').trim();
            if (/^\s*(user|assistant|mentor|system)\s*:/im.test(context)) {
                context = buildTranscriptQuizStudyMaterial(context, normalizedSourceTitle || 'Conversation');
            }
            if (normalizedSourceTitle) {
                title = `Quiz: ${normalizedSourceTitle.substring(0, 40)}${normalizedSourceTitle.length > 40 ? '...' : ''}`;
            } else {
                title = `Quiz: ${topic.substring(0, 40)}${topic.length > 40 ? '...' : ''}`;
            }
        }

        const cleanedSourceLines = collectMeaningfulSourceLines(context, 40);
        let sourceMaterial = cleanedSourceLines.length > 0
            ? cleanedSourceLines.map(line => `- ${line}`).join('\n')
            : String(context || '').slice(0, 5000);
        if (sourceMaterial.length > 3500) {
            try {
                sourceMaterial = await bedrockService.summarizeText(sourceMaterial);
            } catch (summaryError) {
                console.warn('Quiz source summarization skipped:', summaryError?.message || summaryError);
            }
        }
        const sourceLanguage = detectDominantQuizLanguage(sourceMaterial);

        // ── Await user profile (already started in parallel above) ──
        const [userProfile, relatedLearning] = await Promise.all([
            profilePromise,
            (quizSource === 'custom'
                ? ragService.retrieveContext(String(title || topic || context).slice(0, 512), 3, userId).catch(() => [])
                : Promise.resolve([]))
        ]);
        let personalizationBlock = '';
        if (userProfile) {
            personalizationBlock = `\n\nPERSONALIZATION INSTRUCTIONS:\n${userProfile}\n- Focus MORE questions on areas the student is weak in (scored <60%).\n- Make questions on mastered areas (scored ≥90%) more challenging or advanced.\n- Adapt difficulty to the student's overall quiz average.\n`;
        }
        const relatedBlock = relatedLearning.length > 0
            ? `\n\nRELEVANT PRIOR LEARNING CONTEXT:\n${formatRetrievedLearningContext(relatedLearning)}\n- Use this to improve emphasis and difficulty calibration, but keep the quiz grounded in the requested source material.\n`
            : '';

        const sourceLabel = inferQuizSourceLabel(quizSource);
        const digestPrompt = `Build a study digest from the following ${sourceLabel}.

Return ONLY valid JSON in this schema:
{
  "title": "short quiz title",
  "language": "${sourceLanguage}",
  "concepts": [
    {
      "term": "specific concept or skill",
      "summary": "one accurate sentence explaining it",
      "application": "one short sentence describing use, effect, or example",
      "confusion": "one believable but incorrect misunderstanding"
    }
  ]
}

Rules:
- Use the same natural language as the source material (${sourceLanguage}) unless standard technical terms are normally written in English.
- Extract 10 to 12 concepts explicitly supported by the source.
- Do not copy raw chat markers such as Role or Content.
- Do not output markdown.

SOURCE MATERIAL:
${sourceMaterial.slice(0, 6000)}`;

        let conceptDigest = { title, language: sourceLanguage, concepts: [] };
        try {
            let digestRaw = await bedrockService.generateFastResponse(digestPrompt, 1600, 0);
            conceptDigest = parseQuizConceptDigest(digestRaw, title);
            if (conceptDigest.concepts.length < 6) {
                digestRaw = await bedrockService.generateModelResponse({
                    prompt: digestPrompt,
                    maxTokens: 1800,
                    temperature: 0.1,
                    systemPrompt: STRICT_QUIZ_SYSTEM_PROMPT,
                    modelId: 'meta.llama3-70b-instruct-v1:0'
                });
                conceptDigest = parseQuizConceptDigest(digestRaw, title);
            }
            if (conceptDigest.title) {
                title = conceptDigest.title.substring(0, 80);
            }
        } catch (digestError) {
            console.error('Quiz concept digest generation failed:', digestError?.message || digestError);
        }

        const conceptBlock = conceptDigest.concepts.length > 0
            ? conceptDigest.concepts.map((concept, index) => {
                const lines = [
                    `${index + 1}. ${concept.term}: ${concept.summary}`
                ];
                if (concept.application) lines.push(`Application: ${concept.application}`);
                if (concept.confusion) lines.push(`Common confusion: ${concept.confusion}`);
                return lines.join('\n');
            }).join('\n\n')
            : sourceMaterial;
        const deterministicQuestions = buildFallbackQuizQuestionsFromConcepts(conceptDigest, quizSource, 10);

        const quizPrompt = `Create a 10-question multiple-choice quiz from the study digest below.${personalizationBlock}${relatedBlock}

Return ONLY a valid JSON object with this exact schema:
{
  "title": "3-6 word concise title",
  "questions": [
    {
      "question": "clear question text",
      "options": { "A": "...", "B": "...", "C": "...", "D": "..." },
      "correct": "A",
      "explanation": "one short sentence that explains why the answer is correct"
    }
  ]
}

Rules:
- Use the same natural language as the study digest (${conceptDigest.language || sourceLanguage}).
- Every question must be understandable on its own.
- Questions must test real understanding of the source material, not memory of chat formatting.
- Do not ask about "key points", "chat history", "saved notes", or "provided topic".
- Do not include filler distractors or joke answers.
- Keep distractors plausible but clearly wrong.
- Mix definition, reasoning, comparison, and application questions.
- Do not output markdown or any text outside JSON.

STUDY DIGEST:
${conceptBlock.slice(0, 7000)}`;

        let questions = [];
        let rawQuizOutput = '';
        let validationIssues = ['quiz not attempted yet'];

        try {
            rawQuizOutput = await bedrockService.generateModelResponse({
                prompt: quizPrompt,
                maxTokens: 1400,
                temperature: 0.1,
                systemPrompt: STRICT_QUIZ_SYSTEM_PROMPT,
                modelId: 'meta.llama3-8b-instruct-v1:0'
            });
            const parsedQuiz = parseQuizPayload(rawQuizOutput, title);
            if (parsedQuiz.title) {
                title = parsedQuiz.title.substring(0, 80);
            }
            questions = parsedQuiz.questions.slice(0, 10);
            validationIssues = questionQualityIssues(questions);

            const shouldAttemptRepair = validationIssues.length > 0
                && questions.length >= 6
                && validationIssues.length <= 8;

            if (shouldAttemptRepair) {
                const repairPrompt = `Fix the quiz below and return ONLY valid JSON in the required schema.

Problems to fix:
- ${validationIssues.join('\n- ')}

Rules:
- Keep the quiz grounded in the study digest.
- Use the same natural language as the study digest.
- Remove any generic wording or formatting artifacts.
- Ensure there are exactly 10 strong questions.

STUDY DIGEST:
${conceptBlock.slice(0, 6000)}

BROKEN QUIZ:
${String(rawQuizOutput || '').slice(0, 7000)}`;

                const repairedRaw = await bedrockService.generateModelResponse({
                    prompt: repairPrompt,
                    maxTokens: 1400,
                    temperature: 0,
                    systemPrompt: STRICT_QUIZ_SYSTEM_PROMPT,
                    modelId: 'meta.llama3-8b-instruct-v1:0'
                });
                const repairedQuiz = parseQuizPayload(repairedRaw, title);
                if (repairedQuiz.title) {
                    title = repairedQuiz.title.substring(0, 80);
                }
                const repairedQuestions = repairedQuiz.questions.slice(0, 10);
                const repairedIssues = questionQualityIssues(repairedQuestions);
                if (repairedIssues.length < validationIssues.length || repairedQuestions.length > questions.length) {
                    questions = repairedQuestions;
                    validationIssues = repairedIssues;
                }
            }
        } catch (modelError) {
            console.error('Quiz generation model error:', modelError?.message || modelError);
            questions = [];
            validationIssues = ['model generation failed'];
        }

        if (validationIssues.length > 0 && deterministicQuestions.length > 0) {
            usedFallback = true;
            const fallbackIssues = questionQualityIssues(deterministicQuestions);
            if (fallbackIssues.length === 0 || deterministicQuestions.length > questions.length) {
                questions = deterministicQuestions;
                validationIssues = fallbackIssues;
            }
        }

        if (validationIssues.length > 0 || questions.length < 8) {
            console.error('Quiz generation rejected:', validationIssues);
            return res.status(502).json({
                error: 'Unable to generate a high-quality quiz from this source right now. Please try again.'
            });
        }

        questions = questions.slice(0, 10);

        title = String(title || `Quiz: ${topic || 'Learning Context'}`).trim().substring(0, 80) || 'Learning Quiz';

        const quiz = await dynamoService.saveQuiz({
            title,
            source: quizSource,
            questions,
            total: questions.length,
            status: 'pending'
        }, userId);
        ragService.invalidateUserLearningProfile(userId);

        res.json({ success: true, quiz, fallbackUsed: usedFallback });
    } catch (error) {
        console.error("Generate Quiz Error:", error);
        res.status(500).json({ error: 'Failed to generate quiz' });
    }
};

exports.getQuizzes = async (req, res) => {
    try {
        const quizzes = await dynamoService.getQuizzes(req.user?.email);
        res.json({ quizzes });
    } catch (error) {
        console.error("Get Quizzes Error:", error);
        res.status(500).json({ error: 'Failed to get quizzes' });
    }
};

exports.getQuiz = async (req, res) => {
    try {
        const quiz = await dynamoService.getQuiz(req.params.id, req.user?.email);
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
        res.json({ quiz });
    } catch (error) {
        console.error("Get Quiz Error:", error);
        res.status(500).json({ error: 'Failed to get quiz' });
    }
};

exports.submitQuiz = async (req, res) => {
    try {
        const { id } = req.params;
        const { answers } = req.body;
        const userId = req.user?.email;

        const quiz = await dynamoService.getQuiz(id, userId);
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

        // Grade the quiz — convert keys to strings for reliable comparison
        let score = 0;
        const questions = quiz.questions || [];
        const total = questions.length || 1;
        const safeAnswers = answers || {};

        questions.forEach((q, i) => {
            const userAnswer = String(safeAnswers[String(i)] || safeAnswers[i] || '').trim().charAt(0).toUpperCase();
            const correctAnswer = String(q.correct || '').trim().charAt(0).toUpperCase();
            if (userAnswer && userAnswer === correctAnswer) {
                score++;
            }
        });

        // Safe percentage calculation
        const pct = total > 0 ? Math.round((score / total) * 100) : 0;

        // Get AI feedback
        let feedback = '';
        try {
            feedback = await bedrockService.generateFastResponse(
                `The student scored ${score}/${total} (${pct}%) on a quiz about "${quiz.title}". Give a brief 2-3 sentence motivational feedback and suggest what to study next. Be encouraging.`,
                256
            );
        } catch (e) {
            feedback = `You scored ${score}/${total} (${pct}%). Keep practicing!`;
        }

        // Save result + auto-index into RAG knowledge base (non-blocking)
        const [result] = await Promise.all([
            dynamoService.submitQuiz(id, safeAnswers, score, total, feedback, userId),
            ragService.indexQuizResult(id, { ...quiz, answers: safeAnswers }, score, total, userId).catch(() => { })
        ]);
        ragService.invalidateUserLearningProfile(userId);

        res.json({ success: true, score, total, percentage: pct, feedback, result });
    } catch (error) {
        console.error("Submit Quiz Error:", error);
        res.status(500).json({ error: 'Failed to submit quiz' });
    }
};

exports.updateQuizStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const result = await dynamoService.updateQuizStatus(id, status, req.user?.email);
        res.json({ success: true, result });
    } catch (error) {
        console.error("Update Quiz Status Error:", error);
        return respondServiceError(res, error, 'Failed to update quiz status');
    }
};

exports.saveQuizProgress = async (req, res) => {
    try {
        const { id } = req.params;
        const { answers, currentQuestion, status } = req.body;
        const result = await dynamoService.saveQuizProgress(id, answers, currentQuestion, req.user?.email, status);
        res.json({ success: true, result });
    } catch (error) {
        console.error("Save Quiz Progress Error:", error);
        return respondServiceError(res, error, 'Failed to save quiz progress');
    }
};

exports.deleteQuiz = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await dynamoService.deleteQuiz(id, req.user?.email);
        res.json({ success: true, result });
    } catch (error) {
        console.error("Delete Quiz Error:", error);
        res.status(500).json({ error: 'Failed to delete quiz' });
    }
};


// ── Quiz AI Comments (per-question motivational comments) ──────────────
exports.getQuizAIComments = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user?.email;

        const quiz = await dynamoService.getQuiz(id, userId);
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
        if (quiz.status !== 'completed') return res.status(400).json({ error: 'Quiz not yet completed' });

        const questions = quiz.questions || [];
        const answers = quiz.answers || {};
        const score = quiz.score ?? 0;
        const total = quiz.total || questions.length || 1;

        // Build a concise summary for the LLM
        const qSummary = questions.map((q, i) => {
            const userAns = String(answers[String(i)] || answers[i] || '').trim().charAt(0).toUpperCase();
            const correctAns = String(q.correct || '').trim().charAt(0).toUpperCase();
            const isCorrect = userAns && userAns === correctAns;
            return `Q${i + 1}: "${q.question?.substring(0, 80)}" | User: ${userAns || 'skipped'} | Correct: ${correctAns} | ${isCorrect ? 'CORRECT' : 'WRONG'}`;
        }).join('\n');

        const prompt = `You are a supportive AI mentor. A student just completed a quiz titled "${quiz.title}" and scored ${score}/${total}.

Here are the results:
${qSummary}

Generate a brief, personalized motivational comment for EACH question. For correct answers, praise the student. For wrong answers, give a gentle encouragement and a quick learning tip.

Return ONLY a valid JSON array matching this schema (one entry per question):
[{"questionIndex": 0, "comment": "motivational message", "tip": "optional learning tip or empty string"}]

Do NOT use markdown code fences. Return RAW JSON only.`;

        const raw = await bedrockService.generateFastResponse(prompt, 1024);
        let comments = [];
        try {
            const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').replace(/[\x00-\x1F\x7F]/g, ' ').trim();
            const match = cleaned.match(/\[[\s\S]*\]/);
            if (match) comments = JSON.parse(match[0]);
            comments = comments.filter(c => c && typeof c.questionIndex === 'number' && c.comment);
        } catch (e) {
            console.error('Failed to parse quiz AI comments:', e.message);
        }

        res.json({ success: true, comments });
    } catch (error) {
        console.error("Get Quiz AI Comments Error:", error);
        res.status(500).json({ error: 'Failed to generate AI comments' });
    }
};

// ── Analytics AI Insights (recommendations + motivation) ───────────────
exports.getAnalyticsAIInsights = async (req, res) => {
    try {
        const userId = req.user?.email;

        // Fetch user profile (cached, so fast if recently called)
        const userProfile = await ragService.getUserLearningProfile(userId);
        if (!userProfile) {
            return res.json({
                recommendation: { title: 'Start Learning', description: 'Begin your journey by chatting with the AI Mentor!', type: 'chat' },
                motivation: 'Every expert was once a beginner. Start today and build your knowledge base!',
                strengths: [],
                improvements: []
            });
        }

        const prompt = `You are an intelligent AI learning advisor analyzing a student's profile.

${userProfile}

Based on this data, generate:
1. A personalized study recommendation (what to do next)
2. A brief motivational message (2-3 sentences, specific to their journey)
3. Up to 3 strengths they're showing
4. Up to 3 areas for improvement

Return ONLY a valid JSON object matching this exact schema:
{
  "recommendation": {
    "title": "Short action title (e.g. 'Deep Dive into Recursion')",
    "description": "One sentence explaining why (e.g. 'Your quiz score on recursion was 40%, more practice will help.')",
    "type": "quiz" | "chat" | "flashcard"
  },
  "motivation": "2-3 sentence personalized motivational message",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement area 1", "improvement area 2"]
}

Do NOT use markdown code fences. Return RAW JSON.`;

        const raw = await bedrockService.generateFastResponse(prompt, 512);
        let insights = null;
        try {
            const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').replace(/[\x00-\x1F\x7F]/g, ' ').trim();
            const match = cleaned.match(/\{[\s\S]*\}/);
            if (match) insights = JSON.parse(match[0]);
        } catch (e) {
            console.error('Failed to parse analytics AI insights:', e.message);
        }

        if (!insights || !insights.recommendation) {
            insights = {
                recommendation: { title: 'Keep Going!', description: 'Continue exploring topics to strengthen your skills.', type: 'chat' },
                motivation: 'You\'re building a solid foundation. Keep up the consistent learning!',
                strengths: ['Active learner'],
                improvements: ['Try more quizzes to test your knowledge']
            };
        }

        res.json(insights);
    } catch (error) {
        console.error("Analytics AI Insights Error:", error);
        res.status(500).json({ error: 'Failed to generate AI insights' });
    }
};

// ── Feedback (Closed-Loop Learning) ────────────────────────────────────

exports.submitFeedback = async (req, res) => {
    try {
        const { chatId, messageId, rating, messageContent } = req.body;
        if (!rating || !['up', 'down'].includes(rating)) {
            return res.status(400).json({ error: 'Rating must be "up" or "down"' });
        }
        const result = await feedbackService.saveFeedback({
            chatId: chatId || '',
            messageId: messageId || '',
            rating,
            messageContent: messageContent || ''
        }, req.user?.email);
        res.json({ success: true, feedback: result });
    } catch (error) {
        console.error("Submit Feedback Error:", error);
        res.status(500).json({ error: 'Failed to submit feedback' });
    }
};

exports.getFeedbackStats = async (req, res) => {
    try {
        const stats = await feedbackService.getFeedbackStats(req.user?.email);
        res.json(stats);
    } catch (error) {
        console.error("Get Feedback Stats Error:", error);
        res.status(500).json({ error: 'Failed to get feedback stats' });
    }
};

// ── n8n Automation Endpoints ──────────────────────────────────────────
const automationService = require('../services/automationService');

exports.confirmFlashcardGeneration = async (req, res) => {
    try {
        const { userId, chatId } = req.params;

        // Get the full chat to extract message content
        const chat = await dynamoService.getChatById(chatId, userId);
        if (!chat) {
            return res.send('<html><body style="background:#0f0f1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="text-align:center;"><h1>❌ Chat not found</h1><p>This conversation may have been deleted.</p></div></body></html>');
        }

        const text = chat.messages?.map(m => `${m.role}: ${m.content}`).join('\n') || '';
        const prompt = `Generate exactly 5 flashcards from the following conversation. Return ONLY a valid JSON array with objects having "question" and "answer" fields. No markdown, no explanation, just the JSON array:\n\n${text.substring(0, 3000)}`;

        const raw = await bedrockService.generateFastResponse(prompt, 512);
        let cards = parseFlashcardsPayload(raw);
        if (cards.length === 0) cards = buildFallbackFlashcards(text, chat.title || 'Auto-Generated');

        for (const card of cards.slice(0, 5)) {
            await dynamoService.saveFlashcard({ ...card, deck: chat.title || 'Auto-Generated' }, userId);
        }
        ragService.invalidateUserLearningProfile(userId);

        res.send(`<html><body style="background:#0f0f1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="text-align:center;"><h1>✅ ${cards.length} Flashcards Created!</h1><p>From "${chat.title}"</p><p style="color:#a78bfa;">You can review them in your CPIS Dashboard.</p><a href="${getFrontendAppUrl()}/dashboard" style="display:inline-block;margin-top:16px;padding:12px 32px;background:#7c3aed;color:#fff;border-radius:12px;text-decoration:none;font-weight:700;">Go to Dashboard →</a></div></body></html>`);
    } catch (error) {
        console.error("Confirm Flashcard Generation Error:", error);
        res.send('<html><body style="background:#0f0f1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="text-align:center;"><h1>❌ Error generating flashcards</h1><p>Please try again later.</p></div></body></html>');
    }
};

exports.confirmQuizGeneration = async (req, res) => {
    try {
        const { userId } = req.params;
        // Get this week's topics
        const data = await automationService.aggregateWeeklyTopics(userId);
        const topic = data.weekTopics.join(', ') || 'General Programming';

        const prompt = `Generate exactly 10 multiple-choice quiz questions about: ${topic}.

Return ONLY a valid JSON object using this exact schema:
{
  "title": "3-6 word concise title",
  "questions": [
    {
      "question": "question text",
      "options": { "A": "...", "B": "...", "C": "...", "D": "..." },
      "correct": "A",
      "explanation": "one short sentence"
    }
  ]
}`;
        const raw = await bedrockService.generateFastResponse(prompt, 2048, 0.1);

        let questions = [];
        let quizTitle = `Weekly Quiz: ${topic.substring(0, 40)}`;
        let conceptDigest = { title: quizTitle, language: 'English', concepts: [] };
        const parsedQuiz = parseQuizPayload(raw, quizTitle);
        if (parsedQuiz.title) {
            quizTitle = parsedQuiz.title.substring(0, 80);
        }
        questions = parsedQuiz.questions;

        if (questions.length < 6) {
            const repairedRaw = await bedrockService.generateFastResponse(
                `Convert the following into valid JSON only using this schema:
{"title":"short title","questions":[{"question":"","options":{"A":"","B":"","C":"","D":""},"correct":"A","explanation":""}]}
Content:
${String(raw || '').slice(0, 5000)}`,
                2048,
                0
            );
            const repairedQuiz = parseQuizPayload(repairedRaw, quizTitle);
            if (repairedQuiz.title) {
                quizTitle = repairedQuiz.title.substring(0, 80);
            }
            if (repairedQuiz.questions.length > questions.length) {
                questions = repairedQuiz.questions;
            }
        }

        if (questions.length < 8) {
            try {
                const digestRaw = await bedrockService.generateModelResponse({
                    prompt: `Create a grounded study digest for this topic and return only JSON:
{"title":"short quiz title","language":"English","concepts":[{"term":"","summary":"","application":"","confusion":""}]}
Topic: ${topic}`,
                    maxTokens: 1800,
                    temperature: 0.1,
                    systemPrompt: STRICT_QUIZ_SYSTEM_PROMPT,
                    modelId: 'meta.llama3-70b-instruct-v1:0'
                });
                conceptDigest = parseQuizConceptDigest(digestRaw, quizTitle);
            } catch (digestError) {
                console.error('Automation quiz digest generation failed:', digestError?.message || digestError);
            }
        }

        const issues = questionQualityIssues(questions);
        if ((issues.length > 0 || questions.length < 8) && conceptDigest.concepts.length > 0) {
            questions = buildFallbackQuizQuestionsFromConcepts(conceptDigest, 'custom').slice(0, 10);
        } else {
            questions = questions.slice(0, 10);
        }

        if (questionQualityIssues(questions).length > 0 || questions.length < 8) {
            return res.send('<html><body style="background:#0f0f1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="text-align:center;"><h1>❌ Error generating quiz</h1><p>Please try again later.</p></div></body></html>');
        }

        await dynamoService.saveQuiz({
            title: quizTitle,
            source: 'n8n-automation',
            questions,
            total: questions.length,
            status: 'pending'
        }, userId);
        ragService.invalidateUserLearningProfile(userId);

        res.send(`<html><body style="background:#0f0f1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="text-align:center;"><h1>✅ Quiz Created!</h1><p>${questions.length} questions on: ${topic.substring(0, 60)}</p><p style="color:#a78bfa;">Head to your Dashboard to take it.</p><a href="${getFrontendAppUrl()}/dashboard" style="display:inline-block;margin-top:16px;padding:12px 32px;background:#7c3aed;color:#fff;border-radius:12px;text-decoration:none;font-weight:700;">Take Quiz →</a></div></body></html>`);
    } catch (error) {
        console.error("Confirm Quiz Generation Error:", error);
        res.send('<html><body style="background:#0f0f1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="text-align:center;"><h1>❌ Error generating quiz</h1><p>Please try again later.</p></div></body></html>');
    }
};

exports.getAutomationStatus = async (req, res) => {
    try {
        const users = await dynamoService.getAllUsers();
        const status = automationService.getAutomationStatus();
        res.json({ ...status, trackedUsers: users.length });
    } catch (error) {
        console.error("Automation Status Error:", error);
        res.status(500).json({ error: 'Failed to get automation status' });
    }
};

// Manual trigger for testing (can be removed in production)
exports.triggerAutomation = async (req, res) => {
    try {
        const { workflow } = req.params;
        let result;
        switch (workflow) {
            case 'daily-summary': result = await automationService.triggerDailySummary(); break;
            case 'inactivity': result = await automationService.triggerInactivityAlert(); break;
            case 'feedback-digest': result = await automationService.triggerFeedbackDigest(); break;
            case 'quiz-suggestion': result = await automationService.triggerQuizSuggestion(); break;
            default: return res.status(400).json({ error: 'Unknown workflow' });
        }
        res.json({ success: true, workflow, result });
    } catch (error) {
        console.error("Trigger Automation Error:", error);
        res.status(500).json({ error: 'Failed to trigger automation' });
    }
};

// ── AWS SES Management ────────────────────────────────────────────────

exports.verifySESEmail = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: 'Email is required' });
        const result = await sesService.verifyEmail(email);
        res.json(result);
    } catch (error) {
        console.error("SES Verify Error:", error);
        res.status(500).json({ error: 'Failed to verify email' });
    }
};

exports.getSESHealth = async (req, res) => {
    try {
        const health = await sesService.checkSESHealth();
        res.json(health);
    } catch (error) {
        console.error("SES Health Error:", error);
        res.status(500).json({ error: 'Failed to check SES health' });
    }
};

// ── Peer Insights ──────────────────────────────────────────────────────

exports.createPeerPost = async (req, res) => {
    try {
        const { title, content, tags } = req.body;
        if (!title || !content) return res.status(400).json({ error: 'Title and content are required' });
        const displayName = req.user?.name || req.user?.email?.split('@')?.[0] || 'Anonymous';
        const result = await dynamoService.savePeerPost({ title, content, tags: tags || [] }, req.user?.email, displayName);
        res.json({ success: true, post: result });
    } catch (error) {
        console.error("Create Peer Post Error:", error);
        res.status(500).json({ error: 'Failed to create peer post' });
    }
};

exports.getPeerPosts = async (req, res) => {
    try {
        const posts = await dynamoService.getPeerPosts();
        res.json({ posts });
    } catch (error) {
        console.error("Get Peer Posts Error:", error);
        res.status(500).json({ error: 'Failed to get peer posts' });
    }
};

exports.ratePeerPost = async (req, res) => {
    try {
        const { id } = req.params;
        const { vote } = req.body;
        if (vote !== 1 && vote !== -1) return res.status(400).json({ error: 'Vote must be 1 (upvote) or -1 (downvote)' });
        const result = await dynamoService.ratePeerPost(id, req.user?.email, vote);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error("Rate Peer Post Error:", error);
        res.status(500).json({ error: 'Failed to vote on post' });
    }
};

exports.commentOnPeerPost = async (req, res) => {
    try {
        const { id } = req.params;
        const { comment } = req.body;
        if (!comment) return res.status(400).json({ error: 'Comment text is required' });
        const displayName = req.user?.name || req.user?.email?.split('@')?.[0] || 'Anonymous';
        const result = await dynamoService.commentOnPeerPost(id, req.user?.email, displayName, comment);
        res.json({ success: true, comment: result });
    } catch (error) {
        console.error("Comment on Peer Post Error:", error);
        res.status(500).json({ error: 'Failed to add comment' });
    }
};

exports.votePeerComment = async (req, res) => {
    try {
        const { id, commentId } = req.params;
        const { vote } = req.body;
        if (vote !== 1 && vote !== -1) return res.status(400).json({ error: 'Vote must be 1 or -1' });
        const result = await dynamoService.votePeerComment(id, commentId, req.user?.email, vote);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error("Vote Peer Comment Error:", error);
        res.status(500).json({ error: 'Failed to vote on comment' });
    }
};

exports.editPeerComment = async (req, res) => {
    try {
        const { id, commentId } = req.params;
        const { text } = req.body;
        if (!text?.trim()) return res.status(400).json({ error: 'Comment text is required' });
        const result = await dynamoService.editPeerComment(id, commentId, req.user?.email, text.trim());
        res.json({ success: true, comment: result });
    } catch (error) {
        console.error("Edit Peer Comment Error:", error);
        if (error.message === 'Not authorized to edit this comment') {
            return res.status(403).json({ error: error.message });
        }
        res.status(500).json({ error: 'Failed to edit comment' });
    }
};

exports.getPeerAnalytics = async (req, res) => {
    try {
        const data = await dynamoService.getPeerAnalytics(req.user?.email);
        res.json(data);
    } catch (error) {
        console.error("Peer Analytics Error:", error);
        res.status(500).json({ error: 'Failed to get peer analytics' });
    }
};

exports.getLandingInsights = async (_req, res) => {
    try {
        const snapshot = await dynamoService.getCachedPlatformSnapshot();
        res.json(snapshot);
    } catch (error) {
        console.error("Landing Insights Error:", error);
        res.status(500).json({ error: 'Failed to get landing insights' });
    }
};
