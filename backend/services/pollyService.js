const { PollyClient, SynthesizeSpeechCommand } = require('@aws-sdk/client-polly');
const { Readable, PassThrough } = require('stream');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const client = new PollyClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

// Create temp directory for Polly cache
const CACHE_DIR = path.join(os.tmpdir(), 'cpis_polly_cache');
if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function resolveVoiceConfig(lang = 'English') {
    const normalized = String(lang || 'English').trim().toLowerCase();
    // English default voice keeps playback natural for general mentor responses.
    const fallback = { voiceId: 'Joanna', languageCode: 'en-US', preferredEngines: ['neural', 'standard'] };

    if (normalized === 'hindi' || normalized === 'hi') {
        return { voiceId: 'Aditi', languageCode: 'hi-IN', preferredEngines: ['neural', 'standard'] };
    }
    if (normalized.includes('tamil') || normalized === 'ta') {
        return { voiceId: 'Kajal', languageCode: 'en-IN', preferredEngines: ['neural', 'standard'] };
    }
    if (normalized.includes('telugu') || normalized === 'te' || normalized.includes('malayalam') || normalized === 'ml' || normalized.includes('kannada') || normalized === 'kn' || normalized.includes('bengali') || normalized === 'bn' || normalized.includes('marathi') || normalized === 'mr' || normalized.includes('gujarati') || normalized === 'gu') {
        return { voiceId: 'Kajal', languageCode: 'en-IN', preferredEngines: ['neural', 'standard'] };
    }

    // New requested languages for translation + voice-over with expressive neural voices.
    if (normalized.includes('german') || normalized === 'de' || normalized === 'de-de') {
        return { voiceId: 'Vicki', languageCode: 'de-DE', preferredEngines: ['neural', 'standard'] };
    }
    if (normalized.includes('spanish') || normalized === 'es' || normalized === 'es-es') {
        return { voiceId: 'Lucia', languageCode: 'es-ES', preferredEngines: ['neural', 'standard'] };
    }
    if (normalized.includes('french') || normalized === 'fr' || normalized === 'fr-fr') {
        return { voiceId: 'Lea', languageCode: 'fr-FR', preferredEngines: ['neural', 'standard'] };
    }

    return fallback;
}

async function synthesizeWithEngineFallback(text, voiceConfig) {
    let lastError = null;
    for (const engine of voiceConfig.preferredEngines) {
        try {
            const command = new SynthesizeSpeechCommand({
                Text: text,
                OutputFormat: 'mp3',
                VoiceId: voiceConfig.voiceId,
                Engine: engine,
                LanguageCode: voiceConfig.languageCode
            });
            const response = await client.send(command);
            return { response, engineUsed: engine };
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError || new Error('Failed to synthesize speech');
}

/**
 * Synthesizes text to speech using Amazon Polly.
 * Includes explicit caching to reduce repeated API calls.
 * @param {string} text - The text to synthesize.
 * @param {string} lang - Language label/code.
 * @returns {Promise<Readable>} - Node.js readable stream of MP3 audio.
 */
async function generateSpeechAudio(text, lang = 'English') {
    const voiceConfig = resolveVoiceConfig(lang);

    // Generate unique SHA-256 cache key based on text + selected voice profile.
    const hash = crypto.createHash('sha256')
        .update(JSON.stringify({ text, voiceId: voiceConfig.voiceId, languageCode: voiceConfig.languageCode, preferredEngines: voiceConfig.preferredEngines }))
        .digest('hex');
    const cacheFilePath = path.join(CACHE_DIR, `${hash}.mp3`);

    // Cache hit: Serve directly from disk
    if (fs.existsSync(cacheFilePath)) {
        console.log(`[Polly Cache Hit] Serving audio from ${cacheFilePath}`);
        return fs.createReadStream(cacheFilePath);
    }

    // Cache miss: Generate from AWS
    console.log(`[Polly Cache Miss] Invoking AWS Polly for voice ${voiceConfig.voiceId} (${voiceConfig.languageCode})...`);

    try {
        const { response, engineUsed } = await synthesizeWithEngineFallback(text, voiceConfig);
        console.log(`[Polly] Synthesized with engine: ${engineUsed}`);

        // response.AudioStream is a web-stream in aws-sdk v3. Convert to Node readable stream.
        const sourceStream = Readable.from(response.AudioStream);

        // Bifurcate the stream: one branch goes to the user (Express res.pipe), one branch writes to cache
        const passThrough = new PassThrough();
        const writeStream = fs.createWriteStream(cacheFilePath);

        // Pipe original stream through PassThrough
        sourceStream.pipe(passThrough);
        // Fork a parallel stream aggressively to the hard-drive cache
        sourceStream.pipe(writeStream);

        // In case of writing error, just delete the file to avoid corrupted cache entries
        writeStream.on('error', (err) => {
            console.error('Error writing Polly cache:', err);
            try { if (fs.existsSync(cacheFilePath)) fs.unlinkSync(cacheFilePath); } catch (e) { }
        });

        return passThrough;
    } catch (error) {
        console.error("Error invoking Polly:", error);
        throw error;
    }
}

/**
 * Validates Amazon Polly integration with a tiny synthesis probe.
 */
async function checkPollyHealth() {
    try {
        const command = new SynthesizeSpeechCommand({
            Text: 'health check',
            OutputFormat: 'mp3',
            VoiceId: 'Joanna',
            Engine: 'neural'
        });
        const response = await client.send(command);
        return {
            status: response.AudioStream ? 'connected' : 'error',
            service: 'Amazon Polly',
            voice: 'Joanna'
        };
    } catch (error) {
        return {
            status: 'error',
            message: error.message,
            service: 'Amazon Polly'
        };
    }
}

module.exports = {
    generateSpeechAudio,
    checkPollyHealth
};
