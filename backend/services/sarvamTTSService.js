const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Readable, PassThrough } = require('stream');

// Create temp directory for Sarvam TTS cache to avoid repeated API calls
const CACHE_DIR = path.join(os.tmpdir(), 'cpis_sarvam_cache');
if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
}

const SARVAM_MAX_CHUNK_CHARS = 450;
const SARVAM_REQUEST_TIMEOUT_MS = 20000;
const SARVAM_RETRY_LIMIT = 2;
const SARVAM_CONCURRENCY = 2;

/**
 * Synthesizes Indian regional language text to a speech audio stream using Sarvam AI.
 * Includes explicit caching.
 * @param {string} text - The text to synthesize.
 * @param {string} lang - The language name (e.g., 'Tamil', 'Hindi').
 * @returns {Promise<Readable>} - Node.js readable stream of the audio data.
 */
function extractWavData(buffer) {
    let dataOffset = 44;
    for (let i = 12; i < Math.min(buffer.length - 4, 100); i++) {
        if (buffer[i] === 0x64 && buffer[i + 1] === 0x61 && buffer[i + 2] === 0x74 && buffer[i + 3] === 0x61) { // 'data'
            dataOffset = i + 8;
            break;
        }
    }
    return { header: buffer.slice(0, dataOffset), data: buffer.slice(dataOffset) };
}

function mergeWavBuffers(buffers) {
    if (!buffers || buffers.length === 0) return Buffer.alloc(0);
    if (buffers.length === 1) return buffers[0];

    let totalDataLen = 0;
    const dataChunks = [];
    const firstExtract = extractWavData(buffers[0]);
    let newHeader = Buffer.from(firstExtract.header);

    for (const buf of buffers) {
        let extract = extractWavData(buf);
        dataChunks.push(extract.data);
        totalDataLen += extract.data.length;
    }

    // Update RIFF chunk size (totalDataLen + newHeader.length - 8 bytes)
    if (newHeader.length >= 8) {
        newHeader.writeUInt32LE(totalDataLen + newHeader.length - 8, 4);
    }
    // Update data subchunk size
    for (let i = 12; i < newHeader.length - 4; i++) {
        if (newHeader[i] === 0x64 && newHeader[i + 1] === 0x61 && newHeader[i + 2] === 0x74 && newHeader[i + 3] === 0x61) {
            newHeader.writeUInt32LE(totalDataLen, i + 4);
            break;
        }
    }

    return Buffer.concat([newHeader, ...dataChunks]);
}

function splitOversizedSegment(segment, maxLen) {
    const trimmed = String(segment || '').trim();
    if (!trimmed) return [];
    if (trimmed.length <= maxLen) return [trimmed];

    const words = trimmed.split(/\s+/).filter(Boolean);
    const pieces = [];
    let current = '';

    for (const word of words) {
        // Fallback for very long single tokens.
        if (word.length > maxLen) {
            if (current) {
                pieces.push(current.trim());
                current = '';
            }
            for (let i = 0; i < word.length; i += maxLen) {
                pieces.push(word.slice(i, i + maxLen));
            }
            continue;
        }

        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length > maxLen) {
            if (current) pieces.push(current.trim());
            current = word;
        } else {
            current = candidate;
        }
    }

    if (current) pieces.push(current.trim());
    return pieces;
}

function chunkText(text, maxLen = SARVAM_MAX_CHUNK_CHARS) {
    const normalized = String(text || '')
        .replace(/\r\n/g, '\n')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s*[-_=~*`]{4,}\s*$/gm, ' ')
        .replace(/^\s*\|(?:\s*[:\-]+)+\s*\|\s*$/gm, ' ')
        .replace(/\|/g, ' ')
        .replace(/[_=*#~`]+/g, ' ')
        .replace(/[•▪◦●]/g, ' ')
        .replace(/\t/g, ' ')
        .replace(/[ ]{2,}/g, ' ')
        .trim();

    if (!normalized) return [];

    // Split by sentence boundaries / paragraph breaks first.
    const roughSegments = normalized
        .split(/(?<=[।!?\.])\s+|\n{2,}/g)
        .map(s => s.replace(/\s+/g, ' ').trim())
        .filter(s => /[\p{L}\p{N}]/u.test(s))
        .filter(Boolean);

    const segments = [];
    roughSegments.forEach(segment => {
        if (segment.length <= maxLen) {
            segments.push(segment);
            return;
        }
        segments.push(...splitOversizedSegment(segment, maxLen));
    });

    const chunks = [];
    let current = '';

    for (const segment of segments) {
        if (!segment) continue;
        const candidate = current ? `${current} ${segment}` : segment;
        if (candidate.length > maxLen) {
            if (current) chunks.push(current.trim());
            current = segment;
        } else {
            current = candidate;
        }
    }

    if (current) chunks.push(current.trim());
    return chunks.filter(Boolean).map(chunk => chunk.slice(0, maxLen));
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchSarvamChunk(textChunk, languageCode, speaker, model, apiKey, attempt = 0) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), SARVAM_REQUEST_TIMEOUT_MS);

    let response;
    try {
        response = await fetch('https://api.sarvam.ai/text-to-speech', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'API-Subscription-Key': apiKey,
                'Connection': 'keep-alive'
            },
            body: JSON.stringify({
                inputs: [textChunk],
                target_language_code: languageCode,
                speaker: speaker,
                model: model,
                speech_sample_rate: 24000,
                enable_preprocessing: true,
                pace: 1.0
            }),
            signal: controller.signal
        });
    } catch (error) {
        clearTimeout(timeout);
        const canRetry = attempt < SARVAM_RETRY_LIMIT;
        if (canRetry) {
            await sleep(300 * (attempt + 1));
            return fetchSarvamChunk(textChunk, languageCode, speaker, model, apiKey, attempt + 1);
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }

    if (!response.ok) {
        const errorText = await response.text();
        const retryableStatus = [408, 409, 425, 429, 500, 502, 503, 504];
        if (attempt < SARVAM_RETRY_LIMIT && retryableStatus.includes(response.status)) {
            await sleep(300 * (attempt + 1));
            return fetchSarvamChunk(textChunk, languageCode, speaker, model, apiKey, attempt + 1);
        }
        throw new Error(`Sarvam API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    if (!data.audios || !data.audios[0]) {
        throw new Error('Invalid response format from Sarvam API.');
    }

    return Buffer.from(data.audios[0], 'base64');
}

async function generateSpeechAudio(text, lang) {
    // Map language names to Sarvam BCP-47 codes
    const normalizedLang = (lang || '').toLowerCase();
    let languageCode = 'hi-IN'; // Default Fallback

    let speaker = 'kavitha';
    if (normalizedLang.includes('hindi')) { languageCode = 'hi-IN'; speaker = 'pooja'; }
    else if (normalizedLang.includes('tamil')) { languageCode = 'ta-IN'; speaker = 'kavitha'; }
    else if (normalizedLang.includes('telugu')) { languageCode = 'te-IN'; speaker = 'shruti'; }
    else if (normalizedLang.includes('malayalam')) { languageCode = 'ml-IN'; speaker = 'roopa'; }
    else if (normalizedLang.includes('kannada')) { languageCode = 'kn-IN'; speaker = 'suhani'; }
    else if (normalizedLang.includes('bengali')) { languageCode = 'bn-IN'; speaker = 'priya'; }
    else if (normalizedLang.includes('marathi')) { languageCode = 'mr-IN'; speaker = 'neha'; }
    else if (normalizedLang.includes('gujarati')) { languageCode = 'gu-IN'; speaker = 'simran'; }
    else { languageCode = 'hi-IN'; speaker = 'pooja'; }

    const model = 'bulbul:v3';

    // Check main cache
    const hash = crypto.createHash('sha256').update(JSON.stringify({ text, speaker, model, languageCode })).digest('hex');
    const cacheFilePath = path.join(CACHE_DIR, `${hash}.wav`);

    if (fs.existsSync(cacheFilePath)) {
        console.log(`[Sarvam Cache Hit] Serving full audio from ${cacheFilePath}`);
        return fs.createReadStream(cacheFilePath);
    }

    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) throw new Error('SARVAM_API_KEY environment variable is not set');

    console.log(`[Sarvam Cache Miss] Chunking text for ${languageCode}... Total Length: ${text.length}`);

    // Split text into strictly bounded chunks for reliable synthesis.
    const textChunks = chunkText(text, SARVAM_MAX_CHUNK_CHARS);
    if (textChunks.length === 0) {
        throw new Error('No valid text chunks generated for Sarvam TTS');
    }
    console.log(`[Sarvam] Split into ${textChunks.length} chunks`);

    try {
        // Limited concurrency reduces total latency while staying gentle on API limits.
        const audioBuffers = new Array(textChunks.length);
        let cursor = 0;

        const worker = async () => {
            while (true) {
                const chunkIndex = cursor++;
                if (chunkIndex >= textChunks.length) return;

                const chunk = textChunks[chunkIndex];
                console.log(`[Sarvam] Fetching chunk ${chunkIndex + 1}/${textChunks.length}... Length: ${chunk.length}`);
                audioBuffers[chunkIndex] = await fetchSarvamChunk(chunk, languageCode, speaker, model, apiKey);
            }
        };

        const workerCount = Math.min(SARVAM_CONCURRENCY, textChunks.length);
        await Promise.all(Array.from({ length: workerCount }, worker));

        const finalMergedBuffer = mergeWavBuffers(audioBuffers);

        // Write to cache asynchronously
        fs.writeFile(cacheFilePath, finalMergedBuffer, (err) => {
            if (err) console.error('Error writing Sarvam cache:', err);
        });

        const passThrough = new PassThrough();
        passThrough.end(finalMergedBuffer);
        return passThrough;

    } catch (error) {
        console.error("Error invoking Sarvam TTS:", error);
        throw error;
    }
}

module.exports = {
    generateSpeechAudio,
    async checkSarvamHealth() {
        const apiKey = process.env.SARVAM_API_KEY;
        if (!apiKey) {
            return {
                status: 'not_configured',
                message: 'SARVAM_API_KEY environment variable is not set',
                service: 'Sarvam TTS'
            };
        }

        try {
            const stream = await generateSpeechAudio('स्वास्थ्य जांच', 'Hindi');
            let bytesRead = 0;
            for await (const chunk of stream) {
                bytesRead += chunk.length;
                if (bytesRead >= 32) break;
            }

            return {
                status: bytesRead > 0 ? 'connected' : 'error',
                service: 'Sarvam TTS',
                model: 'bulbul:v3'
            };
        } catch (error) {
            return {
                status: 'error',
                message: error.message,
                service: 'Sarvam TTS'
            };
        }
    }
};
