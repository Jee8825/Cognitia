const bedrockService = require('./bedrockService');
const dynamoService = require('./dynamoService');

/**
 * RAG Service — Retrieval-Augmented Generation using DynamoDB Array Hack.
 * Generates embeddings via Bedrock Titan, stores in DynamoDB, retrieves
 * via cosine similarity for context-augmented AI responses.
 */

// ── Cosine Similarity ──────────────────────────────────────────────────
/**
 * Computes cosine similarity between two vectors.
 * @param {number[]} a - First vector
 * @param {number[]} b - Second vector
 * @returns {number} Similarity score between -1 and 1
 */
function cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length || a.length === 0) return 0;
    let dotProduct = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    return denominator === 0 ? 0 : dotProduct / denominator;
}

// ── Index Content ──────────────────────────────────────────────────────
/**
 * Indexes a piece of content into the knowledge base with its embedding.
 * @param {string} text - The text content to index
 * @param {string} sourceType - 'chat' | 'note' | 'flashcard'
 * @param {string} sourceId - The ID of the source item
 * @param {string} title - A short label for the source
 */
async function indexContent(text, sourceType, sourceId, title, userId = 'default') {
    try {
        if (!text || text.trim().length < 10) return null;

        // Truncate to first 512 chars for embedding (keeps cost low)
        const truncated = text.substring(0, 512);
        const embedding = await bedrockService.generateEmbedding(truncated);
        if (!embedding || embedding.length === 0) return null;

        return await dynamoService.saveKnowledgeItem({
            text: truncated,
            embedding,
            sourceType,
            sourceId,
            title: title || sourceType
        }, userId);
    } catch (error) {
        console.error('RAG indexContent error:', error.message);
        return null;
    }
}

// ── Retrieve Context ───────────────────────────────────────────────────
/**
 * Retrieves the top-K most relevant knowledge items for a given query.
 * @param {string} query - The user's message
 * @param {number} topK - Number of results to return (default: 3)
 * @returns {Promise<Array>} - Top matching items with scores
 */
async function retrieveContext(query, topK = 2, userId = 'default') {
    try {
        if (!query || query.trim().length < 3) return [];

        // Generate embedding for the query
        const queryEmbedding = await bedrockService.generateEmbedding(query.substring(0, 512));
        if (!queryEmbedding || queryEmbedding.length === 0) return [];

        // Scan all knowledge items from DynamoDB
        const allItems = await dynamoService.scanKnowledgeBase(userId);
        if (!allItems || allItems.length === 0) return [];

        // Compute similarity scores
        const scored = allItems
            .map(item => ({
                ...item,
                score: cosineSimilarity(queryEmbedding, item.embedding)
            }))
            .filter(item => item.score > 0.3) // Minimum relevance threshold
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);

        return scored.map(item => ({
            text: item.text,
            sourceType: item.sourceType,
            sourceId: item.sourceId,
            title: item.title,
            score: Math.round(item.score * 100) / 100
        }));
    } catch (error) {
        console.error('RAG retrieveContext error:', error.message);
        return [];
    }
}

// ── Build RAG Prompt ───────────────────────────────────────────────────
/**
 * Constructs a RAG-augmented prompt with conversation history,
 * retrieved context, and feedback-based preferences.
 * @param {string} userMessage - The current user message
 * @param {Array} history - Previous messages in converstion [{role, content}]
 * @param {Array} retrievedContext - Items from retrieveContext()
 * @param {string} feedbackHints - Aggregated user preferences from feedback
 * @returns {Object} - { systemPrompt, conversationMessages }
 */
function buildRAGPrompt(userMessage, history = [], retrievedContext = [], feedbackHints = '') {
    // Build the context block from retrieved documents
    let contextBlock = '';
    if (retrievedContext.length > 0) {
        const contextLines = retrievedContext.map((ctx, i) =>
            `[Source ${i + 1} — ${ctx.sourceType}: "${ctx.title}" (relevance: ${ctx.score})]:\n${ctx.text}`
        );
        contextBlock = `\n\nRELEVANT KNOWLEDGE FROM PREVIOUS SESSIONS:\n${contextLines.join('\n\n')}\n\nUse the above context to give a more personalized, informed response. Reference specific past learning when relevant.`;
    }

    // Build feedback preference block
    let feedbackBlock = '';
    if (feedbackHints && feedbackHints.trim()) {
        feedbackBlock = `\n\nUSER LEARNING PREFERENCES (from feedback):\n${feedbackHints}\nAdapt your teaching style accordingly.`;
    }

    // Construct trimmed conversation history (last 6 messages max to stay within token limits)
    const trimmedHistory = (history || []).slice(-6).map(msg => ({
        role: msg.role === 'mentor' ? 'assistant' : 'user',
        content: [{ text: msg.content }]
    }));

    return {
        contextBlock,
        feedbackBlock,
        conversationHistory: trimmedHistory
    };
}

// ── Auto-Index Chat Messages ───────────────────────────────────────────
/**
 * Indexes the latest exchange (user + AI response) into the knowledge base.
 * Called after each successful chat response.
 * @param {string} chatId - The chat ID
 * @param {string} userMessage - What the user asked
 * @param {string} aiResponse - What the AI responded
 * @param {string} chatTitle - The chat title
 */
async function indexChatExchange(chatId, userMessage, aiResponse, chatTitle, userId = 'default') {
    try {
        // Combine the exchange for richer context
        const combined = `Q: ${userMessage}\nA: ${aiResponse.substring(0, 300)}`;
        await indexContent(combined, 'chat', chatId, chatTitle || 'Chat', userId);
    } catch (error) {
        console.error('RAG indexChatExchange error:', error.message);
    }
}

// ── Auto-Index Quiz Results ────────────────────────────────────────────
/**
 * Indexes a completed quiz into the knowledge base so future RAG
 * retrievals include quiz history (what they got right/wrong).
 */
async function indexQuizResult(quizId, quiz, score, total, userId = 'default') {
    try {
        const pct = total > 0 ? Math.round((score / total) * 100) : 0;
        const weakTopics = (quiz.questions || [])
            .filter((q, i) => {
                const ua = String(quiz.answers?.[i] || '').charAt(0).toUpperCase();
                return ua !== String(q.correct || '').charAt(0).toUpperCase();
            })
            .map(q => q.question?.substring(0, 80))
            .slice(0, 3);

        const summary = `Quiz "${quiz.title}" completed: ${score}/${total} (${pct}%).` +
            (weakTopics.length > 0 ? ` Struggled with: ${weakTopics.join('; ')}` : ' Perfect score!');

        await indexContent(summary, 'quiz', quizId, quiz.title || 'Quiz', userId);
    } catch (error) {
        console.error('RAG indexQuizResult error:', error.message);
    }
}

// ── User Learning Profile ──────────────────────────────────────────────
// In-memory cache for user profiles (TTL 2 min) — avoids repeated DB scans on rapid requests
const _profileCache = new Map();
const PROFILE_CACHE_TTL = 2 * 60 * 1000; // 2 minutes

function normalizeProfileCacheKey(userId = 'default') {
    return String(userId || 'default').toLowerCase();
}

function dedupeLabels(labels = [], max = 6) {
    const seen = new Set();
    const unique = [];

    for (const label of labels) {
        const normalized = String(label || '').replace(/\s+/g, ' ').trim();
        if (!normalized) continue;
        const key = normalized.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(normalized);
        if (unique.length >= max) break;
    }

    return unique;
}

function summarizeQuestionFocus(quizzes = [], predicate, max = 6) {
    const labels = [];

    quizzes.forEach((quiz) => {
        (quiz.questions || []).forEach((question, index) => {
            const correct = String(question?.correct || '').trim().charAt(0).toUpperCase();
            const answer = String(quiz.answers?.[String(index)] || quiz.answers?.[index] || '').trim().charAt(0).toUpperCase();
            if (!predicate(answer, correct, question, quiz)) return;

            const label = String(question?.question || '')
                .replace(/\s+/g, ' ')
                .replace(/^[Ww]hat\s+is\s+/, '')
                .replace(/^[Ww]hich\s+/, '')
                .replace(/^[Hh]ow\s+does\s+/, '')
                .replace(/^[Ww]hy\s+does\s+/, '')
                .trim()
                .replace(/[?.!]+$/, '');

            if (label) {
                labels.push(label.length > 90 ? `${label.slice(0, 87)}...` : label);
            }
        });
    });

    return dedupeLabels(labels, max);
}

function invalidateUserLearningProfile(userId = 'default') {
    _profileCache.delete(normalizeProfileCacheKey(userId));
}

/**
 * Aggregates the user's entire learning footprint into a concise profile string.
 * Used to personalize quiz/flashcard/chat generation.
 * All DB calls run in parallel via Promise.allSettled so one failure won't block others.
 * Results are cached for 2 minutes to eliminate redundant scans.
 *
 * @param {string} userId - The user's email/ID
 * @returns {Promise<string>} - A concise profile string for LLM injection
 */
async function getUserLearningProfile(userId = 'default') {
    try {
        const cacheKey = normalizeProfileCacheKey(userId);
        // Check cache first
        const cached = _profileCache.get(cacheKey);
        if (cached && Date.now() - cached.ts < PROFILE_CACHE_TTL) {
            return cached.profile;
        }

        // Parallel fetch — allSettled ensures partial failures don't block
        const [chatsRes, quizzesRes, flashcardsRes, notesRes, feedbackRes] = await Promise.allSettled([
            dynamoService.getChats(userId),
            dynamoService.getQuizzes(userId),
            dynamoService.getFlashcards(userId),
            dynamoService.getNotes(userId),
            dynamoService.getAllFeedback(userId)
        ]);

        const chats = chatsRes.status === 'fulfilled' ? chatsRes.value : [];
        const quizzes = quizzesRes.status === 'fulfilled' ? quizzesRes.value : [];
        const flashcards = flashcardsRes.status === 'fulfilled' ? flashcardsRes.value : [];
        const notes = notesRes.status === 'fulfilled' ? notesRes.value : [];
        const feedback = feedbackRes.status === 'fulfilled' ? feedbackRes.value : [];

        const parts = [];

        // ── Chat Topics ──
        if (chats.length > 0) {
            const recentTopics = chats
                .slice(0, 8)
                .map(c => c.title || 'General')
                .filter(Boolean);
            parts.push(`RECENT STUDY TOPICS: ${recentTopics.join(', ')}.`);
        }

        // ── Quiz Performance ──
        if (quizzes.length > 0) {
            const completed = quizzes.filter(q => q.status === 'completed' && q.total > 0);
            if (completed.length > 0) {
                const avgPct = Math.round(
                    completed.reduce((sum, q) => sum + (q.score / q.total) * 100, 0) / completed.length
                );
                parts.push(`QUIZ PERFORMANCE: ${completed.length} quizzes completed, avg score ${avgPct}%.`);

                // Identify weak areas from recent low-scoring quizzes
                const weak = completed
                    .filter(q => (q.score / q.total) < 0.6)
                    .slice(-3)
                    .map(q => q.title);
                if (weak.length > 0) {
                    parts.push(`WEAK AREAS (scored <60%): ${weak.join(', ')}.`);
                }

                const weakQuestionFocus = summarizeQuestionFocus(
                    completed.slice(-8),
                    (answer, correct) => !answer || answer !== correct
                );
                if (weakQuestionFocus.length > 0) {
                    parts.push(`RECENT CONCEPTS TO REINFORCE: ${weakQuestionFocus.join('; ')}.`);
                }

                // Identify strong areas
                const strong = completed
                    .filter(q => (q.score / q.total) >= 0.9)
                    .slice(-3)
                    .map(q => q.title);
                if (strong.length > 0) {
                    parts.push(`MASTERED AREAS (scored ≥90%): ${strong.join(', ')}.`);
                }

                const strongQuestionFocus = summarizeQuestionFocus(
                    completed.slice(-8),
                    (answer, correct) => Boolean(answer) && answer === correct
                );
                if (strongQuestionFocus.length > 0) {
                    parts.push(`RECENTLY MASTERED CONCEPTS: ${strongQuestionFocus.join('; ')}.`);
                }
            }

            const pending = quizzes.filter(q => q.status === 'pending' || q.status === 'in-progress');
            if (pending.length > 0) {
                parts.push(`PENDING QUIZZES: ${pending.length} unfinished.`);
            }
        }

        // ── Flashcard Topics ──
        if (flashcards.length > 0) {
            parts.push(`FLASHCARDS: ${flashcards.length} cards created.`);
            const deckNames = dedupeLabels(flashcards.map(card => card.deck || 'General'), 6);
            if (deckNames.length > 0) {
                parts.push(`FLASHCARD DECKS: ${deckNames.join(', ')}.`);
            }
            const dueCards = flashcards.filter(card => !card.nextReview || new Date(card.nextReview) <= new Date());
            if (dueCards.length > 0) {
                parts.push(`FLASHCARDS DUE NOW: ${dueCards.length}.`);
            }
        }

        // ── Notes Summary ──
        if (notes.length > 0) {
            const noteTitles = notes.slice(0, 5).map(n => n.title || 'Untitled').join(', ');
            parts.push(`NOTES: ${notes.length} saved (${noteTitles}).`);
        }

        // ── Feedback Summary ──
        if (feedback.length > 0) {
            const upCount = feedback.filter(f => f.rating === 'up').length;
            const downCount = feedback.filter(f => f.rating === 'down').length;
            if (upCount + downCount > 0) {
                const sat = Math.round((upCount / (upCount + downCount)) * 100);
                parts.push(`SATISFACTION: ${sat}% (${upCount}👍 ${downCount}👎).`);
            }
        }

        const profile = parts.length > 0
            ? `USER LEARNING PROFILE:\n${parts.join('\n')}`
            : '';

        // Cache the profile
        _profileCache.set(cacheKey, { profile, ts: Date.now() });

        return profile;
    } catch (error) {
        console.error('getUserLearningProfile error:', error.message);
        return '';
    }
}

module.exports = {
    cosineSimilarity,
    indexContent,
    retrieveContext,
    buildRAGPrompt,
    indexChatExchange,
    indexQuizResult,
    getUserLearningProfile,
    invalidateUserLearningProfile
};
