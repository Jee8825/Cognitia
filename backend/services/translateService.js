const { TranslateClient, TranslateTextCommand } = require('@aws-sdk/client-translate');
const crypto = require('crypto');

const client = new TranslateClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

// ── LRU Memory Cache for Translations ──
const CACHE_MAX_SIZE = 1000;
const translationCache = new Map();

function getCachedTranslation(key) {
    if (translationCache.has(key)) {
        const val = translationCache.get(key);
        // Refresh position for LRU
        translationCache.delete(key);
        translationCache.set(key, val);
        return val;
    }
    return null;
}

function setCachedTranslation(key, val) {
    if (translationCache.size >= CACHE_MAX_SIZE) {
        // Evict oldest (first inserted in Map iterator)
        const oldestKey = translationCache.keys().next().value;
        translationCache.delete(oldestKey);
    }
    translationCache.set(key, val);
}

/**
 * Validates Amazon Translate integration by performing a basic translation test.
 * @returns {Promise<Object>} - Translate health check data
 */
async function checkTranslateHealth() {
    try {
        const command = new TranslateTextCommand({
            Text: "Hello, world",
            SourceLanguageCode: "en",
            TargetLanguageCode: "es"
        });
        const response = await client.send(command);
        return {
            status: "connected",
            testTranslation: response.TranslatedText, // Expect "Hola, mundo"
            service: "Amazon Translate"
        };
    } catch (error) {
        console.error("Error pinging Translate:", error);
        return {
            status: "error",
            message: error.message,
            service: "Amazon Translate"
        };
    }
}

/**
 * Performs translation on the provided text using Amazon Translate.
 * @param {string} text - The source text.
 * @param {string} sourceCode - Source language code.
 * @param {string} targetCode - Target language code.
 * @returns {Promise<string>} - The translated text.
 */
async function doTranslation(text, sourceCode = 'en', targetCode = 'es') {
    if (!text || text.trim() === '') return text;

    // Generate deterministic cache key
    const cacheKey = crypto.createHash('sha256').update(`${sourceCode}_${targetCode}_${text}`).digest('hex');
    const cached = getCachedTranslation(cacheKey);
    if (cached) {
        console.log(`[Translate Cache Hit] Memory resolved translation: ${sourceCode} -> ${targetCode}`);
        return cached;
    }

    try {
        console.log(`[Translate Cache Miss] Fetching from AWS Translate: ${sourceCode} -> ${targetCode}...`);

        // Protect code blocks and technical terms from translation
        const placeholders = [];
        let protectedText = text;

        // 1. Protect fenced code blocks (```...```)
        protectedText = protectedText.replace(/```[\s\S]*?```/g, (match) => {
            const idx = placeholders.length;
            placeholders.push(match);
            return ` CPXCB${idx}TOKEN `;
        });

        // 2. Protect inline code (`...`)
        protectedText = protectedText.replace(/`[^`]+`/g, (match) => {
            const idx = placeholders.length;
            placeholders.push(match);
            return ` CPXIC${idx}TOKEN `;
        });

        // 3. Protect common programming terms and symbols
        const techTerms = /\b(height\[.\]|height|min|max|area|current_area|len|self|def|class|return|import|from|for|while|if|else|elif|int|str|float|List|True|False|None|i\s*\+?=|j\s*\+?=|i\s*-?=|j\s*-?=|O\(n[²]?\)|O\(log\s*n\)|O\(1\)|O\(n\s*log\s*n\))\b/g;
        protectedText = protectedText.replace(techTerms, (match) => {
            const idx = placeholders.length;
            placeholders.push(match);
            return ` CPXTCH${idx}TOKEN `;
        });

        // Translate only the natural language parts
        const command = new TranslateTextCommand({
            Text: protectedText,
            SourceLanguageCode: sourceCode,
            TargetLanguageCode: targetCode
        });
        const response = await client.send(command);
        let translated = response.TranslatedText;

        // Restore all protected content (using case-insensitive regex in case AWS lowercases tokens)
        translated = translated.replace(/CPXCB(\d+)TOKEN/gi, (_, idx) => `\n${placeholders[parseInt(idx)]}\n`);
        translated = translated.replace(/CPXIC(\d+)TOKEN/gi, (_, idx) => placeholders[parseInt(idx)]);
        translated = translated.replace(/CPXTCH(\d+)TOKEN/gi, (_, idx) => placeholders[parseInt(idx)]);

        // Write safely to RAM Cache
        setCachedTranslation(cacheKey, translated);

        return translated;
    } catch (error) {
        console.error("Error performing Translation:", error);
        throw error;
    }
}

module.exports = {
    checkTranslateHealth,
    doTranslation
};
