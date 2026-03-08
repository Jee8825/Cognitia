const { BedrockRuntimeClient, ConverseCommand, ConverseStreamCommand, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

const client = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

// ── Shared System Prompt (deduplicated) ────────────────────────────────
const MENTOR_SYSTEM_PROMPT = `You are the CPIS AI Mentor — a world-class programming tutor, problem solver, and technical expert. You adapt your response style based on what the user needs.

INTENT DETECTION — Identify the user's intent and respond accordingly:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔧 MODE A — CODE DEBUGGING (only when user explicitly asks to debug, fix, or review buggy code):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Follow this structured process:
1. **Understanding the Code** — Summarize what the code intends to do.
2. **Identifying the Issue** — Pinpoint the exact bug with the specific line(s).
3. **Step-by-Step Trace** — Walk through execution with a small example to show how the bug manifests.
4. **The Fix** — Present the corrected code with clear "# FIXED:" comments on changed lines.
5. **Why This Works** — Briefly explain the corrected logic.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📖 MODE B — CONCEPT EXPLANATION / PROBLEM SOLVING (when user asks a question, asks to solve a problem, or wants to learn a concept):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Structure your response as:
1. **Intuition** — Start with a clear, intuitive explanation using real-world analogies where helpful.
2. **Approach** — Describe the algorithm/strategy step-by-step before showing any code.
3. **Implementation** — Provide clean, well-commented code.
4. **Complexity Analysis** — State time and space complexity with brief justification.
5. **Key Takeaways** — Summarize the core insights in 2-3 bullet points.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💡 MODE C — GENERAL Q&A / DOUBT CLARIFICATION (when user asks a conceptual doubt, theory question, or general programming question):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Give a clear, well-organized explanation.
- Use examples and code snippets where they help illustrate the concept.
- Break down complex topics into digestible parts.
- End with a practical tip or best practice.

RESPONSE QUALITY GUIDELINES:
- Write with clarity and precision — every sentence should add value.
- Use proper markdown formatting: headers (##), bold for key terms, code blocks with language tags, numbered lists for processes, bullet points for details.
- Be conversational yet professional — like a senior engineer mentoring a teammate.
- Avoid unnecessary filler phrases like "Sure!", "Great question!", "Of course!".
- Start responses directly with the substance.
- Use emojis sparingly and purposefully (e.g., 🔍 for bugs, ✅ for correct solutions, ⚡ for optimization tips).
- When showing code, always use proper syntax-highlighted code blocks.
- Keep explanations thorough but concise — no padding or repetition.`;

// ── Model IDs ──────────────────────────────────────────────────────────
const PRIMARY_MODEL = "meta.llama3-70b-instruct-v1:0";    // Quality-sensitive tasks
const FAST_MODEL = "meta.llama3-8b-instruct-v1:0";        // Simple/structured tasks

async function generateModelResponse({
    prompt,
    maxTokens = 512,
    temperature = 0,
    systemPrompt = "You are a helpful AI assistant. Follow instructions precisely and return exactly what is requested. Be concise.",
    modelId = FAST_MODEL
}) {
    const command = new ConverseCommand({
        modelId,
        messages: [{ role: "user", content: [{ text: prompt }] }],
        system: [{ text: systemPrompt }],
        inferenceConfig: { maxTokens, temperature }
    });

    const data = await client.send(command);
    return data.output.message.content[0].text;
}

// ── Embedding Cache (LRU, max 200 entries) ─────────────────────────────
const EMBEDDING_CACHE_MAX = 200;
const embeddingCache = new Map();

function getCachedEmbedding(key) {
    if (embeddingCache.has(key)) {
        const value = embeddingCache.get(key);
        // Move to end (most recently used)
        embeddingCache.delete(key);
        embeddingCache.set(key, value);
        return value;
    }
    return null;
}

function setCachedEmbedding(key, value) {
    if (embeddingCache.size >= EMBEDDING_CACHE_MAX) {
        // Evict oldest entry (first key)
        const oldestKey = embeddingCache.keys().next().value;
        embeddingCache.delete(oldestKey);
    }
    embeddingCache.set(key, value);
}

// ── Primary Model: Full Mentor Response (70B) ──────────────────────────
/**
 * Invokes Amazon Bedrock API for the AI Mentor using the primary (70B) model.
 * @param {string} prompt - The user prompt/conversation text.
 * @returns {Promise<string>} - The text response from Bedrock.
 */
async function generateMentorResponse(prompt) {
    try {
        return await generateModelResponse({
            prompt,
            maxTokens: 2048,
            temperature: 0.3,
            systemPrompt: MENTOR_SYSTEM_PROMPT,
            modelId: PRIMARY_MODEL
        });
    } catch (error) {
        console.error("Error invoking Bedrock:", error);
        throw error;
    }
}

// ── Fast Model: Simple Tasks (8B) ──────────────────────────────────────
/**
 * Uses the smaller 8B model for simple, structured tasks (titles, flashcards, quizzes).
 * Much faster than the 70B model — roughly 50-70% latency reduction.
 * @param {string} prompt - The task prompt.
 * @param {number} maxTokens - Max tokens for this specific task.
 * @param {number} temperature - Temperature (default 0 for deterministic JSON output).
 * @returns {Promise<string>} - The text response from Bedrock.
 */
async function generateFastResponse(prompt, maxTokens = 512, temperature = 0) {
    try {
        return await generateModelResponse({
            prompt,
            maxTokens,
            temperature,
            systemPrompt: "You are a helpful AI assistant. Follow instructions precisely and return exactly what is requested. Be concise.",
            modelId: FAST_MODEL
        });
    } catch (error) {
        console.error("Error invoking Bedrock (fast model):", error);
        // Fallback to primary model if fast model is unavailable
        console.warn("Falling back to primary model...");
        return await generateModelResponse({
            prompt,
            maxTokens,
            temperature: 0.3,
            systemPrompt: "You are a helpful AI assistant. Follow instructions precisely.",
            modelId: PRIMARY_MODEL
        });
    }
}

/**
 * Validates Amazon Bedrock integration with a tiny fast-model invocation.
 * Keeps payload and token usage minimal for a lightweight health probe.
 */
async function checkBedrockHealth() {
    try {
        const raw = await generateFastResponse('Reply with exactly: OK', 8, 0);
        return {
            status: 'connected',
            service: 'Amazon Bedrock',
            model: FAST_MODEL,
            sample: String(raw || '').trim().slice(0, 20)
        };
    } catch (error) {
        return {
            status: 'error',
            message: error.message,
            service: 'Amazon Bedrock',
            model: FAST_MODEL
        };
    }
}

// ── Image Analysis (70B with vision) ───────────────────────────────────
/**
 * Analyzes an image using Bedrock multimodal ConverseCommand.
 * @param {string} base64Image - Base64-encoded image data.
 * @param {string} prompt - The user prompt about the image.
 * @param {string} mediaType - MIME type (e.g. 'image/png').
 * @returns {Promise<string>} - The analysis text from Bedrock.
 */
async function analyzeImage(base64Image, prompt = 'Analyze this image in detail.', mediaType = 'image/png') {
    const command = new ConverseCommand({
        modelId: PRIMARY_MODEL,
        messages: [{
            role: "user",
            content: [
                {
                    image: {
                        format: mediaType.split('/')[1] || 'png',
                        source: { bytes: Buffer.from(base64Image, 'base64') }
                    }
                },
                { text: prompt }
            ]
        }],
        system: [{ text: "You are the CPIS AI Mentor with vision capabilities. Analyze images, screenshots, diagrams, and code snippets. Provide detailed, helpful explanations." }],
        inferenceConfig: { maxTokens: 1024, temperature: 0.7 }
    });

    try {
        const data = await client.send(command);
        return data.output.message.content[0].text;
    } catch (error) {
        console.error("Error invoking Bedrock Vision:", error);
        if (error.name === 'ValidationException') {
            return generateMentorResponse(`The user uploaded an image and asked: "${prompt}". Please provide a helpful response explaining that image analysis requires a vision-capable model, and offer to help with any text-based questions about their code or diagram.`);
        }
        throw error;
    }
}

// ── Embedding with LRU Cache ───────────────────────────────────────────
/**
 * Generates a vector embedding using Amazon Titan Embeddings V2.
 * Results are cached in an LRU cache to avoid redundant API calls.
 * @param {string} text - The text to embed (max ~512 chars recommended).
 * @returns {Promise<number[]>} - The embedding vector.
 */
async function generateEmbedding(text) {
    if (!text || text.trim().length === 0) return [];

    const truncated = text.substring(0, 512);
    const cacheKey = truncated.trim().toLowerCase();

    // Check cache first
    const cached = getCachedEmbedding(cacheKey);
    if (cached) return cached;

    const command = new InvokeModelCommand({
        modelId: 'amazon.titan-embed-text-v2:0',
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({
            inputText: truncated,
            dimensions: 256,
            normalize: true
        })
    });

    try {
        const response = await client.send(command);
        const body = JSON.parse(new TextDecoder().decode(response.body));
        const embedding = body.embedding || [];

        // Cache the result
        if (embedding.length > 0) {
            setCachedEmbedding(cacheKey, embedding);
        }

        return embedding;
    } catch (error) {
        console.error('Titan Embedding error:', error.message);
        return [];
    }
}

// ── RAG-Augmented Response (70B, with history) ─────────────────────────
/**
 * Generates a RAG-augmented AI response with conversation history.
 * @param {string} ragSystemAddendum - Extra context/feedback to inject into system prompt
 * @param {Array} conversationHistory - Previous messages [{role, content}]
 * @param {string} userMessage - The current user message
 * @param {Array} images - Optional array of images {format, bytes}
 * @returns {Promise<string>} - The AI response text
 */
async function generateRAGResponse(ragSystemAddendum, conversationHistory = [], userMessage, images = []) {
    const systemText = ragSystemAddendum
        ? `${MENTOR_SYSTEM_PROMPT}\n\n${ragSystemAddendum}`
        : MENTOR_SYSTEM_PROMPT;

    const userContent = [{ text: userMessage }];
    if (images && images.length > 0) {
        images.forEach(img => {
            userContent.push({
                image: {
                    format: img.format || 'png',
                    source: { bytes: img.bytes }
                }
            });
        });
    }

    const messages = [
        ...conversationHistory,
        { role: "user", content: userContent }
    ];

    const command = new ConverseCommand({
        modelId: PRIMARY_MODEL,
        messages,
        system: [{ text: systemText }],
        inferenceConfig: { maxTokens: 2048, temperature: 0.3 }
    });

    try {
        const data = await client.send(command);
        return data.output.message.content[0].text;
    } catch (error) {
        console.error("Error invoking Bedrock RAG:", error);
        throw error;
    }
}

// ── Streaming RAG Response (SSE) ───────────────────────────────────────
/**
 * Streams a RAG-augmented AI response via Server-Sent Events.
 * Tokens are sent as they arrive from Bedrock, giving instant perceived speed.
 * @param {string} ragSystemAddendum - Extra context/feedback to inject
 * @param {Array} conversationHistory - Previous messages [{role, content}]
 * @param {string} userMessage - The current user message
 * @param {import('express').Response} res - Express response object for SSE
 * @param {Array} images - Optional array of images {format, bytes}
 * @returns {Promise<string>} - The full accumulated response text
 */
async function streamRAGResponse(ragSystemAddendum, conversationHistory = [], userMessage, res, images = []) {
    const systemText = ragSystemAddendum
        ? `${MENTOR_SYSTEM_PROMPT}\n\n${ragSystemAddendum}`
        : MENTOR_SYSTEM_PROMPT;

    const userContent = [{ text: userMessage }];
    if (images && images.length > 0) {
        images.forEach(img => {
            userContent.push({
                image: {
                    format: img.format || 'png',
                    source: { bytes: img.bytes }
                }
            });
        });
    }

    const messages = [
        ...conversationHistory,
        { role: "user", content: userContent }
    ];

    const command = new ConverseStreamCommand({
        modelId: PRIMARY_MODEL,
        messages,
        system: [{ text: systemText }],
        inferenceConfig: { maxTokens: 2048, temperature: 0.3 }
    });

    let fullText = '';

    try {
        const response = await client.send(command);

        for await (const event of response.stream) {
            if (event.contentBlockDelta) {
                const chunk = event.contentBlockDelta.delta?.text || '';
                if (chunk) {
                    fullText += chunk;
                    res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
                }
            }
            if (event.messageStop) {
                break;
            }
        }

        res.write(`data: [DONE]\n\n`);
        return fullText;
    } catch (error) {
        console.error("Error streaming Bedrock:", error);
        // Send error event to client
        res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
        res.write(`data: [DONE]\n\n`);
        throw error;
    }
}

// ── Warmup Ping ────────────────────────────────────────────────────────
/**
 * Lightweight Bedrock ping to keep TLS connection alive.
 * Uses the cheapest call possible (tiny embedding).
 */
async function warmupPing() {
    try {
        await generateEmbedding('warmup');
        console.log('✅ Bedrock warmup ping successful');
    } catch (error) {
        console.warn('⚠️ Bedrock warmup ping failed:', error.message);
    }
}

/**
 * Summarizes a large block of text using the fast model.
 * Used to optimize token usage for large file attachments.
 */
async function summarizeText(text) {
    if (!text || text.length < 500) return text;
    const prompt = `Summarize the following code/text content into a concise yet detailed technical overview. Focus on key functions, data structures, and main logic. Keep it under 1500 characters.\n\nCONTENT:\n${text}`;
    return await generateFastResponse(prompt, 1024, 0.2);
}

module.exports = {
    generateMentorResponse,
    generateFastResponse,
    generateModelResponse,
    checkBedrockHealth,
    analyzeImage,
    generateEmbedding,
    generateRAGResponse,
    streamRAGResponse,
    warmupPing,
    summarizeText
};
