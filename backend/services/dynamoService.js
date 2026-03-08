const { DynamoDBClient, ListTablesCommand, PutItemCommand, ScanCommand, QueryCommand, CreateTableCommand, UpdateItemCommand, DeleteItemCommand, GetItemCommand } = require('@aws-sdk/client-dynamodb');
const crypto = require('crypto');

const TABLE_NAME = 'CPIS_Notes';
const CHATS_TABLE_NAME = 'CPIS_Chats';

const client = new DynamoDBClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

const PLATFORM_SNAPSHOT_TTL_MS = Math.max(
    0,
    parseInt(process.env.LANDING_SNAPSHOT_TTL_MS || '300000', 10)
);

const platformSnapshotCache = {
    value: null,
    expiresAt: 0,
    pending: null,
    revision: 0
};

function invalidatePlatformSnapshotCache() {
    platformSnapshotCache.value = null;
    platformSnapshotCache.expiresAt = 0;
    platformSnapshotCache.revision += 1;
}

function normalizeUserId(userId = 'default') {
    return String(userId || 'default').toLowerCase();
}

function serviceError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function scanAllItems(params) {
    let lastEvaluatedKey;
    const items = [];

    do {
        const response = await client.send(new ScanCommand({
            ...params,
            ...(lastEvaluatedKey ? { ExclusiveStartKey: lastEvaluatedKey } : {})
        }));
        if (response.Items?.length) {
            items.push(...response.Items);
        }
        lastEvaluatedKey = response.LastEvaluatedKey;
    } while (lastEvaluatedKey);

    return items;
}

async function ensureItemOwnership(tableName, id, userId, resourceName) {
    const normalizedUserId = normalizeUserId(userId);
    const response = await client.send(new GetItemCommand({
        TableName: tableName,
        Key: { id: { S: String(id) } }
    }));

    if (!response.Item) {
        throw serviceError(404, `${resourceName} not found`);
    }

    const ownerId = normalizeUserId(response.Item.userId?.S || '');
    if (ownerId !== normalizedUserId) {
        throw serviceError(403, `Not authorized to modify this ${resourceName.toLowerCase()}`);
    }

    return response.Item;
}

/**
 * Validates Amazon DynamoDB integration by listing tables.
 * @returns {Promise<Object>} - DynamoDB health check data
 */
async function checkDynamoHealth() {
    try {
        const command = new ListTablesCommand({});
        const response = await client.send(command);
        return {
            status: "connected",
            tableCount: response.TableNames ? response.TableNames.length : 0,
            tables: response.TableNames || [],
            service: "Amazon DynamoDB"
        };
    } catch (error) {
        console.error("Error pinging DynamoDB:", error);
        return {
            status: "error",
            message: error.message,
            service: "Amazon DynamoDB"
        };
    }
}

/**
 * Ensures a specific table exists
 */
async function createTable(tableName) {
    try {
        const command = new CreateTableCommand({
            TableName: tableName,
            KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
            AttributeDefinitions: [
                { AttributeName: 'id', AttributeType: 'S' },
                { AttributeName: 'userId', AttributeType: 'S' }
            ],
            GlobalSecondaryIndexes: [
                {
                    IndexName: 'UserIdIndex',
                    KeySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }],
                    Projection: { ProjectionType: 'ALL' }
                }
            ],
            BillingMode: 'PAY_PER_REQUEST'
        });
        await client.send(command);
        console.log(`Created DynamoDB table: ${tableName}`);
    } catch (error) {
        if (error.name !== 'ResourceInUseException') {
            console.error(`Error creating table ${tableName}:`, error);
        }
    }
}

// Ensure table exists on startup
createTable(TABLE_NAME);
createTable(CHATS_TABLE_NAME);

function parseJsonSafely(value, fallback) {
    if (!value || typeof value !== 'string') return fallback;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function formatNoteItem(item, options = {}) {
    const includeFull = Boolean(options.includeFull);
    const preview = item.preview?.S || item.content?.S || '';
    const timestamp = item.timestamp?.S || '';
    const updatedAt = item.updatedAt?.S || timestamp;

    const result = {
        id: item.id?.S,
        title: item.title?.S || 'Untitled',
        content: preview,
        preview,
        timestamp,
        updatedAt,
        noteType: item.noteType?.S || 'plain'
    };

    if (includeFull) {
        result.content = item.content?.S || '';
        result.contentJson = item.contentJson?.S || '';
        result.attachments = parseJsonSafely(item.attachments?.S, []);
    }

    return result;
}

/**
 * Saves a new note to DynamoDB.
 * @param {Object} note - The note object to be stored.
 * @param {string} userId - The unique identifier of the user (e.g. email)
 */
async function saveNote(note, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const id = Date.now().toString();
    const timestamp = new Date().toISOString();
    const rawContent = String(note.content || '');
    const preview = String(note.preview || rawContent).trim();
    const item = {
        id: { S: id },
        userId: { S: normalizedUserId },
        title: { S: note.title || 'Learning Note' },
        content: { S: rawContent },
        timestamp: { S: timestamp },
        updatedAt: { S: timestamp }
    };

    if (preview) {
        item.preview = { S: preview };
    }
    if (note.contentJson) {
        item.contentJson = { S: String(note.contentJson) };
    }
    if (note.noteType) {
        item.noteType = { S: String(note.noteType) };
    }
    if (note.attachments !== undefined) {
        item.attachments = { S: JSON.stringify(note.attachments || []) };
    }

    const command = new PutItemCommand({
        TableName: TABLE_NAME,
        Item: item
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return {
        id,
        title: item.title.S,
        content: item.content.S,
        preview,
        timestamp,
        updatedAt: timestamp,
        noteType: item.noteType?.S || 'plain',
        contentJson: item.contentJson?.S || '',
        attachments: parseJsonSafely(item.attachments?.S, [])
    };
}

/**
 * Retrieves all notes from DynamoDB for a specific user.
 * @returns {Promise<Array>} - List of saved notes.
 */
async function getNotes(userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'UserIdIndex',
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': { S: normalizedUserId } }
    });
    const response = await client.send(command);
    if (!response.Items) return [];

    return response.Items.map(item => formatNoteItem(item)).sort(
        (a, b) => new Date(b.updatedAt || b.timestamp) - new Date(a.updatedAt || a.timestamp)
    );
}

async function getNoteById(id, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const response = await client.send(new GetItemCommand({
        TableName: TABLE_NAME,
        Key: { id: { S: String(id) } }
    }));

    if (!response.Item) return null;

    const ownerId = normalizeUserId(response.Item.userId?.S || '');
    if (ownerId !== normalizedUserId) return null;

    return formatNoteItem(response.Item, { includeFull: true });
}

async function updateNote(id, note, userId = 'default') {
    const existingItem = await ensureItemOwnership(TABLE_NAME, id, userId, 'Note');
    const existing = formatNoteItem(existingItem, { includeFull: true });
    const normalizedUserId = normalizeUserId(userId);
    const now = new Date().toISOString();

    const nextTitle = note.title !== undefined ? String(note.title || 'Learning Note') : existing.title;
    const nextContent = note.content !== undefined ? String(note.content || '') : String(existing.content || '');
    const nextPreview = note.preview !== undefined
        ? String(note.preview || '')
        : String(nextContent || existing.preview || '');
    const nextContentJson = note.contentJson !== undefined
        ? String(note.contentJson || '')
        : String(existing.contentJson || '');
    const nextNoteType = note.noteType !== undefined
        ? String(note.noteType || '')
        : String(existing.noteType || 'plain');
    const nextAttachments = note.attachments !== undefined
        ? (note.attachments || [])
        : (existing.attachments || []);

    const item = {
        id: { S: String(id) },
        userId: { S: normalizedUserId },
        title: { S: nextTitle },
        content: { S: nextContent },
        timestamp: { S: existing.timestamp || now },
        updatedAt: { S: now }
    };

    if (nextPreview) {
        item.preview = { S: nextPreview };
    }
    if (nextContentJson) {
        item.contentJson = { S: nextContentJson };
    }
    if (nextNoteType) {
        item.noteType = { S: nextNoteType };
    }
    if (nextAttachments !== undefined) {
        item.attachments = { S: JSON.stringify(nextAttachments) };
    }

    await client.send(new PutItemCommand({
        TableName: TABLE_NAME,
        Item: item
    }));
    invalidatePlatformSnapshotCache();

    return {
        id: String(id),
        title: nextTitle,
        content: nextContent,
        preview: nextPreview,
        timestamp: existing.timestamp || now,
        updatedAt: now,
        noteType: nextNoteType || 'plain',
        contentJson: nextContentJson,
        attachments: Array.isArray(nextAttachments) ? nextAttachments : []
    };
}

/**
 * Saves a chat session to DynamoDB. This overwrites if the ID already exists.
 * @param {Object} chat - The chat object (id, title, messages, isPinned)
 * @param {string} userId - The user ID
 */
async function saveChat(chat, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const id = chat.id || Date.now().toString();
    const messageCount = Array.isArray(chat.messages)
        ? chat.messages.length
        : parseInt(chat.messageCount || '0', 10) || 0;
    const item = {
        id: { S: id },
        userId: { S: normalizedUserId },
        title: { S: chat.title || 'Conversation' },
        timestamp: { S: chat.timestamp || new Date().toISOString() },
        isPinned: { BOOL: chat.isPinned || false },
        messageCount: { N: String(messageCount) }
    };

    // Store messages as a JSON string to avoid complex nested DynamoDB attributes
    if (chat.messages) {
        item.messages = { S: JSON.stringify(chat.messages) };
    }

    const command = new PutItemCommand({
        TableName: CHATS_TABLE_NAME,
        Item: item
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, ...chat };
}

/**
 * Retrieves all chats from DynamoDB for a specific user.
 * @returns {Promise<Array>} - List of saved chats.
 */
async function getChats(userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new QueryCommand({
        TableName: CHATS_TABLE_NAME,
        IndexName: 'UserIdIndex',
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': { S: normalizedUserId } },
        // We do NOT fetch the 'messages' attribute to keep the sidebar blazing fast
        ProjectionExpression: 'id, title, #ts, isPinned, isArchived, shareToken, messageCount',
        ExpressionAttributeNames: { '#ts': 'timestamp' }
    });
    const response = await client.send(command);
    if (!response.Items) return [];

    return response.Items.map(item => ({
        id: item.id?.S,
        title: item.title?.S || 'Conversation',
        timestamp: item.timestamp?.S || '',
        isPinned: item.isPinned?.BOOL || false,
        isArchived: item.isArchived?.BOOL || false,
        shareToken: item.shareToken?.S || '',
        messageCount: parseInt(item.messageCount?.N || '0', 10)
    })).filter(c => !c.isArchived).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

/**
 * Retrieves a single chat and its full message history.
 * @param {string} id - The chat ID
 * @param {string} userId - The user ID
 * @returns {Promise<Object|null>}
 */
async function getChatById(id, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new GetItemCommand({
        TableName: CHATS_TABLE_NAME,
        Key: { id: { S: String(id) } }
    });

    const response = await client.send(command);
    if (!response.Item || normalizeUserId(response.Item.userId?.S) !== normalizedUserId) return null;

    let messages = [];
    try {
        if (response.Item.messages?.S) {
            messages = JSON.parse(response.Item.messages.S);
        }
    } catch (e) { console.error("Could not parse messages JSON", e); }

    return {
        id: response.Item.id?.S,
        title: response.Item.title?.S || 'Conversation',
        messages: messages,
        timestamp: response.Item.timestamp?.S || '',
        isPinned: response.Item.isPinned?.BOOL || false,
        isArchived: response.Item.isArchived?.BOOL || false,
        shareToken: response.Item.shareToken?.S || '',
        messageCount: parseInt(response.Item.messageCount?.N || String(messages.length), 10)
    };
}

/**
 * Pins or unpins a chat in DynamoDB
 * @param {string} id - The chat ID
 * @param {boolean} isPinned - Pin state
 */
async function pinChat(id, isPinned, userId = 'default') {
    await ensureItemOwnership(CHATS_TABLE_NAME, id, userId, 'Chat');
    const command = new UpdateItemCommand({
        TableName: CHATS_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: 'SET isPinned = :p',
        ExpressionAttributeValues: {
            ':p': { BOOL: isPinned }
        },
        ReturnValues: 'ALL_NEW'
    });
    const response = await client.send(command);
    invalidatePlatformSnapshotCache();
    return response.Attributes;
}

async function deleteChat(id, userId = 'default') {
    await ensureItemOwnership(CHATS_TABLE_NAME, id, userId, 'Chat');
    const command = new DeleteItemCommand({
        TableName: CHATS_TABLE_NAME,
        Key: { id: { S: String(id) } }
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, deleted: true };
}

async function archiveChat(id, userId = 'default') {
    await ensureItemOwnership(CHATS_TABLE_NAME, id, userId, 'Chat');
    const command = new UpdateItemCommand({
        TableName: CHATS_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: 'SET isArchived = :a',
        ExpressionAttributeValues: { ':a': { BOOL: true } },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, archived: true };
}

/**
 * Computes learning analytics from CPIS_Chats and other tables.
 */
async function getAnalytics(userId = 'default') {
    const chats = await getChats(userId);
    const legacyChats = chats.filter(chat => !chat.messageCount);
    const legacyMessageCounts = {};

    if (legacyChats.length > 0) {
        const detailed = await Promise.all(
            legacyChats.map(chat => getChatById(chat.id, userId))
        );
        detailed.forEach(chat => {
            if (!chat) return;
            legacyMessageCounts[chat.id] = Array.isArray(chat.messages) ? chat.messages.length : 0;
        });
    }

    const totalChats = chats.length;
    let totalMessages = 0;
    const topicCounts = {};
    const dailyCounts = {};
    let pinnedCount = 0;

    const now = new Date();
    // Initialize last 7 days
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        dailyCounts[d.toISOString().split('T')[0]] = 0;
    }

    chats.forEach(chat => {
        const msgCount = chat.messageCount || legacyMessageCounts[chat.id] || 0;
        totalMessages += msgCount;
        if (chat.isPinned) pinnedCount++;

        // Extract topic from first message
        const topic = chat.title?.split(' ').slice(0, 3).join(' ') || 'General';
        topicCounts[topic] = (topicCounts[topic] || 0) + msgCount;

        // Daily counts
        if (chat.timestamp) {
            const day = chat.timestamp.split('T')[0];
            if (dailyCounts[day] !== undefined) {
                dailyCounts[day] += msgCount;
            }
        }
    });

    // Fetch other metrics
    let totalNotes = 0;
    let totalFlashcards = 0;
    let totalQuizzes = 0;
    let recentActivityLast7Days = 0;
    let averageQuizScore = 0;

    try {
        const notes = await getNotes(userId);
        totalNotes = notes.length;
        notes.forEach(note => {
            if (note.timestamp && new Date(note.timestamp) >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)) {
                recentActivityLast7Days++;
            }
        });

        const flashcards = await getFlashcards(userId);
        totalFlashcards = flashcards.length;

        const quizzes = await getQuizzes(userId);
        totalQuizzes = quizzes.length;

        let validScores = 0;
        let scoreSum = 0;
        quizzes.forEach(quiz => {
            if (quiz.createdAt && new Date(quiz.createdAt) >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)) {
                recentActivityLast7Days++;
            }
            if (quiz.score !== undefined && quiz.score >= 0 && quiz.total > 0) {
                scoreSum += (quiz.score / quiz.total) * 100;
                validScores++;
            }
        });
        if (validScores > 0) {
            averageQuizScore = Math.round(scoreSum / validScores);
        }

    } catch (err) {
        console.error("Error fetching additional analytics metrics:", err);
    }

    // Sort topics by count
    const topTopics = Object.entries(topicCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, value]) => ({ name: name.substring(0, 20), value }));

    const dailyData = Object.entries(dailyCounts)
        .map(([date, messages]) => ({
            name: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
            date: date,
            messages
        }));

    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 6);
    recentActivityLast7Days += chats.filter(chat => {
        if (!chat.timestamp) return false;
        return new Date(chat.timestamp) >= weekAgo;
    }).length;

    // Compute streak
    let streak = 0;
    const sortedDays = Object.entries(dailyCounts).sort((a, b) => b[0].localeCompare(a[0]));
    for (const [, count] of sortedDays) {
        if (count > 0) streak++;
        else break;
    }

    return {
        totalChats,
        totalMessages,
        pinnedCount,
        streak,
        dailyData,
        topTopics,
        recentActivityLast7Days,
        totalNotes,
        totalFlashcards,
        totalQuizzes,
        averageQuizScore
    };
}

/**
 * Generates a share token for a chat and stores it.
 */
async function shareChat(id, userId = 'default') {
    await ensureItemOwnership(CHATS_TABLE_NAME, id, userId, 'Chat');
    const token = crypto.randomBytes(12).toString('base64url');
    const command = new UpdateItemCommand({
        TableName: CHATS_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: 'SET shareToken = :t',
        ExpressionAttributeValues: { ':t': { S: token } },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    return token;
}

/**
 * Finds a chat by its share token.
 */
async function getChatByToken(token) {
    if (!token) return null;

    let match = null;
    let lastEvaluatedKey;

    do {
        const response = await client.send(new ScanCommand({
            TableName: CHATS_TABLE_NAME,
            FilterExpression: 'shareToken = :t',
            ExpressionAttributeValues: { ':t': { S: token } },
            ...(lastEvaluatedKey ? { ExclusiveStartKey: lastEvaluatedKey } : {})
        }));

        if (response.Items?.length) {
            match = response.Items[0];
            break;
        }

        lastEvaluatedKey = response.LastEvaluatedKey;
    } while (lastEvaluatedKey);

    if (!match) return null;

    let messages = [];
    try { if (match.messages?.S) messages = JSON.parse(match.messages.S); } catch (e) { }

    return {
        id: match.id?.S,
        title: match.title?.S || 'Shared Conversation',
        messages,
        timestamp: match.timestamp?.S || '',
        isPinned: match.isPinned?.BOOL || false
    };
}

// ---- Flashcards ----
const FLASHCARDS_TABLE_NAME = 'CPIS_Flashcards';
createTable(FLASHCARDS_TABLE_NAME);

async function saveFlashcard(card, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const id = card.id || Date.now().toString() + Math.random().toString(36).substring(2, 6);
    const item = {
        id: { S: id },
        userId: { S: normalizedUserId },
        question: { S: card.question || '' },
        answer: { S: card.answer || '' },
        difficulty: { S: card.difficulty || 'new' },
        nextReview: { S: card.nextReview || new Date().toISOString() },
        interval: { N: String(card.interval || 1) },
        deck: { S: card.deck || 'General' },
        createdAt: { S: card.createdAt || new Date().toISOString() }
    };
    await client.send(new PutItemCommand({ TableName: FLASHCARDS_TABLE_NAME, Item: item }));
    invalidatePlatformSnapshotCache();
    return { id, question: card.question, answer: card.answer, difficulty: 'new', deck: card.deck || 'General', nextReview: item.nextReview.S, interval: 1, createdAt: item.createdAt.S };
}

async function getFlashcards(userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new QueryCommand({
        TableName: FLASHCARDS_TABLE_NAME,
        IndexName: 'UserIdIndex',
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': { S: normalizedUserId } }
    });
    const response = await client.send(command);
    if (!response.Items) return [];
    return response.Items.map(item => ({
        id: item.id?.S,
        question: item.question?.S || '',
        answer: item.answer?.S || '',
        difficulty: item.difficulty?.S || 'new',
        nextReview: item.nextReview?.S || '',
        interval: parseInt(item.interval?.N || '1'),
        deck: item.deck?.S || 'General',
        createdAt: item.createdAt?.S || '',
        lastReviewedAt: item.lastReviewedAt?.S || ''
    })).sort((a, b) => new Date(a.nextReview) - new Date(b.nextReview));
}

async function updateFlashcard(id, updates, userId = 'default') {
    await ensureItemOwnership(FLASHCARDS_TABLE_NAME, id, userId, 'Flashcard');
    let updateExpr = 'SET';
    const exprValues = {};
    const exprNames = {};
    const parts = [];

    if (updates.difficulty !== undefined) {
        parts.push(' difficulty = :d');
        exprValues[':d'] = { S: updates.difficulty };
    }
    if (updates.nextReview !== undefined) {
        parts.push(' nextReview = :n');
        exprValues[':n'] = { S: updates.nextReview };
    }
    if (updates.interval !== undefined) {
        parts.push(' #intv = :i');
        exprValues[':i'] = { N: String(updates.interval) };
        exprNames['#intv'] = 'interval';
    }

    // Always track when a card was last reviewed (for daily quest tracking)
    parts.push(' lastReviewedAt = :lr');
    exprValues[':lr'] = { S: new Date().toISOString() };

    const command = new UpdateItemCommand({
        TableName: FLASHCARDS_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: updateExpr + parts.join(','),
        ExpressionAttributeValues: exprValues,
        ...(Object.keys(exprNames).length > 0 ? { ExpressionAttributeNames: exprNames } : {}),
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, ...updates };
}

async function deleteFlashcard(id, userId = 'default') {
    await ensureItemOwnership(FLASHCARDS_TABLE_NAME, id, userId, 'Flashcard');
    const command = new DeleteItemCommand({
        TableName: FLASHCARDS_TABLE_NAME,
        Key: { id: { S: String(id) } }
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, deleted: true };
}

// ---- Knowledge Base (RAG) ----
const KNOWLEDGE_TABLE_NAME = 'CPIS_KnowledgeBase';
createTable(KNOWLEDGE_TABLE_NAME);

async function saveKnowledgeItem(item, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    const command = new PutItemCommand({
        TableName: KNOWLEDGE_TABLE_NAME,
        Item: {
            id: { S: id },
            userId: { S: normalizedUserId },
            text: { S: item.text || '' },
            embedding: { S: JSON.stringify(item.embedding || []) },
            sourceType: { S: item.sourceType || 'unknown' },
            sourceId: { S: item.sourceId || '' },
            title: { S: item.title || '' },
            createdAt: { S: new Date().toISOString() }
        }
    });
    await client.send(command);
    return { id, ...item };
}

async function scanKnowledgeBase(userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new QueryCommand({
        TableName: KNOWLEDGE_TABLE_NAME,
        IndexName: 'UserIdIndex',
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': { S: normalizedUserId } }
    });
    const response = await client.send(command);
    if (!response.Items) return [];
    return response.Items.map(item => {
        let embedding = [];
        try { embedding = JSON.parse(item.embedding?.S || '[]'); } catch (e) { }
        return {
            id: item.id?.S,
            text: item.text?.S || '',
            embedding,
            sourceType: item.sourceType?.S || '',
            sourceId: item.sourceId?.S || '',
            title: item.title?.S || '',
            createdAt: item.createdAt?.S || ''
        };
    });
}

// ---- Feedback (Closed-Loop Learning) ----
const FEEDBACK_TABLE_NAME = 'CPIS_Feedback';
createTable(FEEDBACK_TABLE_NAME);

async function saveFeedback(feedback, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    const command = new PutItemCommand({
        TableName: FEEDBACK_TABLE_NAME,
        Item: {
            id: { S: id },
            userId: { S: normalizedUserId },
            chatId: { S: feedback.chatId || '' },
            messageId: { S: feedback.messageId || '' },
            rating: { S: feedback.rating || 'up' },
            messageContent: { S: feedback.messageContent || '' },
            timestamp: { S: feedback.timestamp || new Date().toISOString() }
        }
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, ...feedback };
}

async function getAllFeedback(userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new QueryCommand({
        TableName: FEEDBACK_TABLE_NAME,
        IndexName: 'UserIdIndex',
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': { S: normalizedUserId } }
    });
    const response = await client.send(command);
    if (!response.Items) return [];
    return response.Items.map(item => ({
        id: item.id?.S,
        chatId: item.chatId?.S || '',
        messageId: item.messageId?.S || '',
        rating: item.rating?.S || 'up',
        messageContent: item.messageContent?.S || '',
        timestamp: item.timestamp?.S || ''
    })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

// ---- Quizzes ----
const QUIZZES_TABLE_NAME = 'CPIS_Quizzes';
createTable(QUIZZES_TABLE_NAME);

async function saveQuiz(quiz, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const id = quiz.id || Date.now().toString();
    const item = {
        id: { S: id },
        userId: { S: normalizedUserId },
        title: { S: quiz.title || 'Untitled Quiz' },
        source: { S: quiz.source || 'custom' },
        questions: { S: JSON.stringify(quiz.questions || []) },
        answers: { S: JSON.stringify(quiz.answers || {}) },
        score: { N: String(quiz.score ?? -1) },
        total: { N: String(quiz.total || 0) },
        status: { S: quiz.status || 'pending' },
        feedback: { S: quiz.feedback || '' },
        createdAt: { S: quiz.createdAt || new Date().toISOString() }
    };
    await client.send(new PutItemCommand({ TableName: QUIZZES_TABLE_NAME, Item: item }));
    invalidatePlatformSnapshotCache();
    return { id, ...quiz };
}

async function getQuizzes(userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const command = new QueryCommand({
        TableName: QUIZZES_TABLE_NAME,
        IndexName: 'UserIdIndex',
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': { S: normalizedUserId } }
    });
    const response = await client.send(command);
    if (!response.Items) return [];
    return response.Items.map(item => {
        let questions = [];
        try { questions = JSON.parse(item.questions?.S || '[]'); } catch (e) { }
        let answers = {};
        try { answers = JSON.parse(item.answers?.S || '{}'); } catch (e) { }
        return {
            id: item.id?.S,
            title: item.title?.S || '',
            source: item.source?.S || '',
            questions,
            answers,
            score: parseInt(item.score?.N ?? '-1'),
            total: parseInt(item.total?.N || '0'),
            status: item.status?.S || 'pending',
            feedback: item.feedback?.S || '',
            currentQuestion: parseInt(item.currentQuestion?.N || '0'),
            createdAt: item.createdAt?.S || ''
        };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function getQuiz(id, userId = 'default') {
    const normalizedUserId = normalizeUserId(userId);
    const response = await client.send(new GetItemCommand({
        TableName: QUIZZES_TABLE_NAME,
        Key: { id: { S: String(id) } }
    }));

    if (!response.Item) return null;
    if (normalizeUserId(response.Item.userId?.S) !== normalizedUserId) return null;

    let questions = [];
    try { questions = JSON.parse(response.Item.questions?.S || '[]'); } catch (e) { }

    let answers = {};
    try { answers = JSON.parse(response.Item.answers?.S || '{}'); } catch (e) { }

    return {
        id: response.Item.id?.S,
        title: response.Item.title?.S || '',
        source: response.Item.source?.S || '',
        questions,
        answers,
        score: parseInt(response.Item.score?.N ?? '-1', 10),
        total: parseInt(response.Item.total?.N || '0', 10),
        status: response.Item.status?.S || 'pending',
        feedback: response.Item.feedback?.S || '',
        currentQuestion: parseInt(response.Item.currentQuestion?.N || '0', 10),
        createdAt: response.Item.createdAt?.S || ''
    };
}

async function submitQuiz(id, answers, score, total, feedback, userId = 'default') {
    await ensureItemOwnership(QUIZZES_TABLE_NAME, id, userId, 'Quiz');
    const command = new UpdateItemCommand({
        TableName: QUIZZES_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: 'SET #ans = :a, #sc = :s, #ttl = :t, #st = :st, #fb = :f',
        ExpressionAttributeValues: {
            ':a': { S: JSON.stringify(answers) },
            ':s': { N: String(score) },
            ':t': { N: String(total) },
            ':st': { S: 'completed' },
            ':f': { S: feedback || '' }
        },
        ExpressionAttributeNames: { '#st': 'status', '#ttl': 'total', '#ans': 'answers', '#sc': 'score', '#fb': 'feedback' },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, score, total, status: 'completed' };
}

async function updateQuizStatus(id, status, userId = 'default') {
    await ensureItemOwnership(QUIZZES_TABLE_NAME, id, userId, 'Quiz');
    const command = new UpdateItemCommand({
        TableName: QUIZZES_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: 'SET #st = :s',
        ExpressionAttributeValues: { ':s': { S: status } },
        ExpressionAttributeNames: { '#st': 'status' },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, status };
}

async function saveQuizProgress(id, answers, currentQuestion, userId = 'default', status = 'pending') {
    await ensureItemOwnership(QUIZZES_TABLE_NAME, id, userId, 'Quiz');
    const safeStatus = status === 'later' ? 'later' : 'pending';
    const command = new UpdateItemCommand({
        TableName: QUIZZES_TABLE_NAME,
        Key: { id: { S: String(id) } },
        UpdateExpression: 'SET #ans = :a, #cq = :cq, #st = :st',
        ExpressionAttributeValues: {
            ':a': { S: JSON.stringify(answers || {}) },
            ':cq': { N: String(currentQuestion || 0) },
            ':st': { S: safeStatus }
        },
        ExpressionAttributeNames: { '#ans': 'answers', '#cq': 'currentQuestion', '#st': 'status' },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, status: safeStatus };
}

async function deleteQuiz(id, userId = 'default') {
    await ensureItemOwnership(QUIZZES_TABLE_NAME, id, userId, 'Quiz');
    const command = new DeleteItemCommand({
        TableName: QUIZZES_TABLE_NAME,
        Key: { id: { S: String(id) } }
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, deleted: true };
}

// ---- Users ----
const USERS_TABLE_NAME = 'CPIS_Users';
createTable(USERS_TABLE_NAME);

async function createUser(user) {
    const id = String(user.email).toLowerCase();
    const command = new PutItemCommand({
        TableName: USERS_TABLE_NAME,
        Item: {
            id: { S: id },
            email: { S: id },
            name: { S: user.name || '' },
            password: { S: user.password }, // Make sure to hash password before passing!
            createdAt: { S: new Date().toISOString() }
        }
    });
    await client.send(command);
    invalidatePlatformSnapshotCache();
    return { id, name: user.name, email: id };
}

async function getUserById(id) {
    const command = new GetItemCommand({
        TableName: USERS_TABLE_NAME,
        Key: { id: { S: String(id).toLowerCase() } }
    });
    const response = await client.send(command);
    if (!response.Item) return null;
    return {
        id: response.Item.id?.S,
        email: response.Item.email?.S,
        name: response.Item.name?.S,
        password: response.Item.password?.S,
        createdAt: response.Item.createdAt?.S,
        preferences: response.Item.preferences?.S ? JSON.parse(response.Item.preferences.S) : {
            dailySummary: true,
            inactivityAlert: true,
            feedbackDigest: true,
            quizSuggestion: true
        }
    };
}

async function updateUserPreferences(id, preferences) {
    const command = new UpdateItemCommand({
        TableName: USERS_TABLE_NAME,
        Key: { id: { S: String(id).toLowerCase() } },
        UpdateExpression: 'SET preferences = :p',
        ExpressionAttributeValues: { ':p': { S: JSON.stringify(preferences) } },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(command);
    return preferences;
}

async function getAllUsers() {
    const items = await scanAllItems({ TableName: USERS_TABLE_NAME });
    if (!items.length) return [];
    return items.map(item => ({
        id: item.id?.S,
        email: item.email?.S,
        name: item.name?.S
    }));
}

// ---- Peer Posts (Knowledge Sharing) ----
const PEER_POSTS_TABLE_NAME = 'CPIS_PeerPosts';
createTable(PEER_POSTS_TABLE_NAME);

async function savePeerPost(post, userId = 'default', userName = 'Anonymous') {
    const normalizedUserId = normalizeUserId(userId);
    const safeUserName = String(userName || '').trim() || 'Anonymous';
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    const item = {
        id: { S: id },
        userId: { S: normalizedUserId },
        userName: { S: safeUserName },
        title: { S: post.title || 'Untitled Post' },
        content: { S: post.content || '' },
        tags: { S: JSON.stringify(post.tags || []) },
        ratings: { S: JSON.stringify([]) },
        comments: { S: JSON.stringify([]) },
        avgRating: { N: '0' },
        totalRatings: { N: '0' },
        createdAt: { S: new Date().toISOString() }
    };
    await client.send(new PutItemCommand({ TableName: PEER_POSTS_TABLE_NAME, Item: item }));
    invalidatePlatformSnapshotCache();
    return { id, userId: normalizedUserId, userName: safeUserName, title: post.title, content: post.content, tags: post.tags || [], ratings: [], comments: [], avgRating: 0, totalRatings: 0, createdAt: item.createdAt.S };
}

async function getPeerPosts() {
    const items = await scanAllItems({ TableName: PEER_POSTS_TABLE_NAME });
    if (!items.length) return [];
    return items.map(item => {
        let tags = [], ratings = [], comments = [];
        try { tags = JSON.parse(item.tags?.S || '[]'); } catch (e) { }
        try { ratings = JSON.parse(item.ratings?.S || '[]'); } catch (e) { }
        try { comments = JSON.parse(item.comments?.S || '[]'); } catch (e) { }
        return {
            id: item.id?.S,
            userId: normalizeUserId(item.userId?.S || ''),
            userName: item.userName?.S || 'Anonymous',
            title: item.title?.S || 'Untitled',
            content: item.content?.S || '',
            tags,
            ratings,
            comments,
            avgRating: parseFloat(item.avgRating?.N || '0'),
            totalRatings: parseInt(item.totalRatings?.N || '0'),
            createdAt: item.createdAt?.S || ''
        };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function ratePeerPost(postId, userId, vote) {
    const normalizedUserId = normalizeUserId(userId);
    // vote: 1 (upvote) or -1 (downvote). Same vote again = remove (toggle)
    const getCmd = new GetItemCommand({ TableName: PEER_POSTS_TABLE_NAME, Key: { id: { S: String(postId) } } });
    const response = await client.send(getCmd);
    if (!response.Item) throw new Error('Post not found');

    let ratings = [];
    try { ratings = JSON.parse(response.Item.ratings?.S || '[]'); } catch (e) { }

    const existing = ratings.findIndex(r => normalizeUserId(r.userId) === normalizedUserId);
    if (existing >= 0) {
        if (ratings[existing].rating === vote) {
            // Toggle off — remove the vote
            ratings.splice(existing, 1);
        } else {
            // Switch direction
            ratings[existing].rating = vote;
            ratings[existing].timestamp = new Date().toISOString();
        }
    } else {
        ratings.push({ userId: normalizedUserId, rating: vote, timestamp: new Date().toISOString() });
    }

    const voteScore = ratings.reduce((sum, r) => sum + r.rating, 0);

    const updateCmd = new UpdateItemCommand({
        TableName: PEER_POSTS_TABLE_NAME,
        Key: { id: { S: String(postId) } },
        UpdateExpression: 'SET ratings = :r, avgRating = :a, totalRatings = :t',
        ExpressionAttributeValues: {
            ':r': { S: JSON.stringify(ratings) },
            ':a': { N: String(voteScore) },
            ':t': { N: String(ratings.length) }
        },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(updateCmd);
    invalidatePlatformSnapshotCache();
    return { postId, voteScore, totalVotes: ratings.length };
}

async function commentOnPeerPost(postId, userId, userName, comment) {
    const normalizedUserId = normalizeUserId(userId);
    const safeUserName = String(userName || '').trim() || 'Anonymous';
    const getCmd = new GetItemCommand({ TableName: PEER_POSTS_TABLE_NAME, Key: { id: { S: String(postId) } } });
    const response = await client.send(getCmd);
    if (!response.Item) throw new Error('Post not found');

    let comments = [];
    try { comments = JSON.parse(response.Item.comments?.S || '[]'); } catch (e) { }

    const newComment = {
        id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
        userId: normalizedUserId,
        userName: safeUserName,
        text: comment,
        votes: [],
        voteScore: 0,
        timestamp: new Date().toISOString()
    };
    comments.push(newComment);

    const updateCmd = new UpdateItemCommand({
        TableName: PEER_POSTS_TABLE_NAME,
        Key: { id: { S: String(postId) } },
        UpdateExpression: 'SET comments = :c',
        ExpressionAttributeValues: { ':c': { S: JSON.stringify(comments) } },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(updateCmd);
    invalidatePlatformSnapshotCache();
    return newComment;
}

async function votePeerComment(postId, commentId, userId, vote) {
    const normalizedUserId = normalizeUserId(userId);
    const getCmd = new GetItemCommand({ TableName: PEER_POSTS_TABLE_NAME, Key: { id: { S: String(postId) } } });
    const response = await client.send(getCmd);
    if (!response.Item) throw new Error('Post not found');

    let comments = [];
    try { comments = JSON.parse(response.Item.comments?.S || '[]'); } catch (e) { }

    const comment = comments.find(c => c.id === commentId);
    if (!comment) throw new Error('Comment not found');

    if (!comment.votes) comment.votes = [];
    const existing = comment.votes.findIndex(v => normalizeUserId(v.userId) === normalizedUserId);
    if (existing >= 0) {
        if (comment.votes[existing].vote === vote) {
            comment.votes.splice(existing, 1);
        } else {
            comment.votes[existing].vote = vote;
        }
    } else {
        comment.votes.push({ userId: normalizedUserId, vote });
    }
    comment.voteScore = comment.votes.reduce((sum, v) => sum + v.vote, 0);

    const updateCmd = new UpdateItemCommand({
        TableName: PEER_POSTS_TABLE_NAME,
        Key: { id: { S: String(postId) } },
        UpdateExpression: 'SET comments = :c',
        ExpressionAttributeValues: { ':c': { S: JSON.stringify(comments) } },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(updateCmd);
    invalidatePlatformSnapshotCache();
    return { commentId, voteScore: comment.voteScore };
}

async function editPeerComment(postId, commentId, userId, newText) {
    const normalizedUserId = normalizeUserId(userId);
    const getCmd = new GetItemCommand({ TableName: PEER_POSTS_TABLE_NAME, Key: { id: { S: String(postId) } } });
    const response = await client.send(getCmd);
    if (!response.Item) throw new Error('Post not found');

    let comments = [];
    try { comments = JSON.parse(response.Item.comments?.S || '[]'); } catch (e) { }

    const comment = comments.find(c => c.id === commentId);
    if (!comment) throw new Error('Comment not found');
    if (normalizeUserId(comment.userId) !== normalizedUserId) throw new Error('Not authorized to edit this comment');

    comment.text = newText;
    comment.edited = true;
    comment.editedAt = new Date().toISOString();

    const updateCmd = new UpdateItemCommand({
        TableName: PEER_POSTS_TABLE_NAME,
        Key: { id: { S: String(postId) } },
        UpdateExpression: 'SET comments = :c',
        ExpressionAttributeValues: { ':c': { S: JSON.stringify(comments) } },
        ReturnValues: 'ALL_NEW'
    });
    await client.send(updateCmd);
    invalidatePlatformSnapshotCache();
    return comment;
}

/**
 * Aggregates analytics across ALL users for peer comparison.
 */
async function getPeerAnalytics(currentUserId = 'default') {
    const normalizedCurrentUserId = normalizeUserId(currentUserId);
    // Get all users
    const allUsers = await getAllUsers();
    const userCount = Math.max(allUsers.length, 1);

    // Get all chats (all users) — unfiltered scan
    const allChatItems = await scanAllItems({
        TableName: CHATS_TABLE_NAME,
        ProjectionExpression: 'userId, title, #ts, messageCount, messages',
        ExpressionAttributeNames: { '#ts': 'timestamp' }
    });
    const allChats = allChatItems.map(item => {
        let msgCount = parseInt(item.messageCount?.N || '0', 10);
        if (!msgCount && item.messages?.S) {
            try {
                const parsed = JSON.parse(item.messages.S);
                msgCount = Array.isArray(parsed) ? parsed.length : 0;
            } catch (e) {
                msgCount = 0;
            }
        }
        return {
            userId: normalizeUserId(item.userId?.S || 'default'),
            messageCount: msgCount,
            timestamp: item.timestamp?.S || '',
            title: item.title?.S || ''
        };
    });

    // Per-user stats
    const userStats = {};
    allChats.forEach(chat => {
        if (!userStats[chat.userId]) {
            userStats[chat.userId] = { totalMessages: 0, topics: {}, activeDays: new Set() };
        }
        const msgCount = chat.messageCount || 0;
        userStats[chat.userId].totalMessages += msgCount;

        // Topic extraction
        const topic = chat.title?.split(' ').slice(0, 2).join(' ') || 'General';
        userStats[chat.userId].topics[topic] = (userStats[chat.userId].topics[topic] || 0) + msgCount;

        // Active days
        if (chat.timestamp) {
            userStats[chat.userId].activeDays.add(chat.timestamp.split('T')[0]);
        }
    });

    // Compute streaks for each user
    const userStreaks = {};
    Object.entries(userStats).forEach(([uid, stats]) => {
        const days = Array.from(stats.activeDays).sort().reverse();
        let streak = 0;
        const today = new Date();
        for (let i = 0; i < days.length; i++) {
            const expected = new Date(today);
            expected.setDate(expected.getDate() - i);
            if (days[i] === expected.toISOString().split('T')[0]) {
                streak++;
            } else {
                break;
            }
        }
        userStreaks[uid] = streak;
    });

    // Current user stats
    const myStats = userStats[normalizedCurrentUserId] || { totalMessages: 0, topics: {}, activeDays: new Set() };
    const myMessages = myStats.totalMessages;

    // Percentile: how many users have fewer messages
    const allMessageCounts = Object.values(userStats).map(s => s.totalMessages);
    const belowMe = allMessageCounts.filter(c => c < myMessages).length;
    const percentile = Math.round((belowMe / Math.max(allMessageCounts.length, 1)) * 100);

    // Skill radar: top 6 topics across community vs user
    const communityTopics = {};
    Object.values(userStats).forEach(stats => {
        Object.entries(stats.topics).forEach(([topic, count]) => {
            communityTopics[topic] = (communityTopics[topic] || 0) + count;
        });
    });
    const topCommunityTopics = Object.entries(communityTopics)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name]) => name);

    const radarData = topCommunityTopics.map(topic => {
        const communityAvg = Math.round((communityTopics[topic] || 0) / userCount);
        const userVal = myStats.topics[topic] || 0;
        return { subject: topic.substring(0, 15), user: userVal, community: communityAvg };
    });

    // Streak leaderboard (anonymized, top 10)
    const streakEntries = Object.entries(userStreaks)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
    const leaderboard = streakEntries.map(([uid, streak], i) => ({
        rank: i + 1,
        name: uid === normalizedCurrentUserId ? 'You' : `Learner #${i + 1}`,
        streak,
        isCurrentUser: uid === normalizedCurrentUserId,
        totalMessages: userStats[uid]?.totalMessages || 0
    }));

    // Top contributors from peer posts
    const posts = await getPeerPosts();
    const contributorMap = {};
    posts.forEach(post => {
        const normalizedPostUserId = normalizeUserId(post.userId);
        if (!contributorMap[normalizedPostUserId]) {
            contributorMap[normalizedPostUserId] = { userName: post.userName, postCount: 0, totalRating: 0, ratingCount: 0 };
        }
        contributorMap[normalizedPostUserId].postCount++;
        contributorMap[normalizedPostUserId].totalRating += post.avgRating * post.totalRatings;
        contributorMap[normalizedPostUserId].ratingCount += post.totalRatings;
    });
    const topContributors = Object.entries(contributorMap)
        .map(([uid, data]) => ({
            userId: uid,
            userName: data.userName,
            postCount: data.postCount,
            avgRating: data.ratingCount > 0 ? Math.round((data.totalRating / data.ratingCount) * 10) / 10 : 0
        }))
        .sort((a, b) => b.postCount - a.postCount || b.avgRating - a.avgRating)
        .slice(0, 5);

    // Learning paths: user topics over time vs community popular order
    const myTopics = Object.entries(myStats.topics)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, value]) => ({ name: name.substring(0, 15), value }));
    const communityPath = Object.entries(communityTopics)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, value]) => ({ name: name.substring(0, 15), value: Math.round(value / userCount) }));

    return {
        percentile,
        myMessages,
        totalUsers: userCount,
        radarData,
        leaderboard,
        topContributors,
        myStreak: userStreaks[normalizedCurrentUserId] || 0,
        myTopics,
        communityPath
    };
}

function parseIsoDate(value) {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isOnOrAfter(value, threshold) {
    const parsed = parseIsoDate(value);
    return Boolean(parsed && parsed >= threshold);
}

function deriveTopicLabel(rawTitle) {
    const cleaned = String(rawTitle || '')
        .replace(/[_-]+/g, ' ')
        .replace(/[^\w\s+#.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) return 'General learning';

    const words = cleaned.split(' ').filter(Boolean).slice(0, 3);
    return words.join(' ');
}

function toPublicName(rawName, index) {
    const cleaned = String(rawName || '')
        .split('@')[0]
        .replace(/[^\w\s'-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) return `Learner ${index}`;
    return cleaned.split(' ').slice(0, 2).join(' ');
}

async function getPlatformSnapshot() {
    const now = new Date();
    const last7Days = new Date(now.getTime() - (6 * 24 * 60 * 60 * 1000));

    const [
        users,
        chatItems,
        noteItems,
        flashcardItems,
        quizItems,
        feedbackItems,
        posts
    ] = await Promise.all([
        getAllUsers(),
        scanAllItems({
            TableName: CHATS_TABLE_NAME,
            ProjectionExpression: 'id, userId, title, #ts, messageCount, messages',
            ExpressionAttributeNames: { '#ts': 'timestamp' }
        }),
        scanAllItems({
            TableName: TABLE_NAME,
            ProjectionExpression: 'id, noteType, updatedAt, #ts',
            ExpressionAttributeNames: { '#ts': 'timestamp' }
        }),
        scanAllItems({
            TableName: FLASHCARDS_TABLE_NAME,
            ProjectionExpression: 'id, deck, createdAt, lastReviewedAt'
        }),
        scanAllItems({
            TableName: QUIZZES_TABLE_NAME,
            ProjectionExpression: 'id, title, score, #ttl, createdAt, #st',
            ExpressionAttributeNames: {
                '#ttl': 'total',
                '#st': 'status'
            }
        }),
        scanAllItems({
            TableName: FEEDBACK_TABLE_NAME,
            ProjectionExpression: 'id, rating, #ts',
            ExpressionAttributeNames: { '#ts': 'timestamp' }
        }),
        getPeerPosts()
    ]);

    const topicCounts = {};
    let totalMessages = 0;
    let chatsLast7Days = 0;

    chatItems.forEach((item) => {
        let messageCount = parseInt(item.messageCount?.N || '0', 10);
        if (!messageCount && item.messages?.S) {
            try {
                const parsedMessages = JSON.parse(item.messages.S);
                messageCount = Array.isArray(parsedMessages) ? parsedMessages.length : 0;
            } catch {
                messageCount = 0;
            }
        }

        totalMessages += messageCount;

        const topic = deriveTopicLabel(item.title?.S);
        topicCounts[topic] = (topicCounts[topic] || 0) + messageCount;

        if (isOnOrAfter(item.timestamp?.S || item.ts?.S, last7Days)) {
            chatsLast7Days++;
        }
    });

    const notesLast7Days = noteItems.filter(
        (item) => isOnOrAfter(item.updatedAt?.S || item.timestamp?.S, last7Days)
    ).length;

    const flashcardsLast7Days = flashcardItems.filter(
        (item) => isOnOrAfter(item.lastReviewedAt?.S || item.createdAt?.S, last7Days)
    ).length;

    const quizzesLast7Days = quizItems.filter(
        (item) => isOnOrAfter(item.createdAt?.S, last7Days)
    ).length;

    let completedQuizCount = 0;
    let completedQuizScoreSum = 0;
    quizItems.forEach((item) => {
        const score = parseInt(item.score?.N ?? '-1', 10);
        const total = parseInt(item.total?.N || '0', 10);
        if (score >= 0 && total > 0) {
            completedQuizCount += 1;
            completedQuizScoreSum += (score / total) * 100;
        }
    });

    const averageQuizScore = completedQuizCount > 0
        ? Math.round(completedQuizScoreSum / completedQuizCount)
        : 0;

    let totalComments = 0;
    let totalRatings = 0;
    let peerPostsLast7Days = 0;
    const contributorMap = {};

    posts.forEach((post) => {
        const commentCount = Array.isArray(post.comments) ? post.comments.length : 0;
        const ratingCount = Array.isArray(post.ratings) ? post.ratings.length : 0;
        totalComments += commentCount;
        totalRatings += ratingCount;

        if (isOnOrAfter(post.createdAt, last7Days)) {
            peerPostsLast7Days += 1;
        }

        const userId = normalizeUserId(post.userId || '');
        if (!contributorMap[userId]) {
            contributorMap[userId] = {
                userName: post.userName,
                posts: 0,
                comments: 0,
                reactions: 0
            };
        }

        contributorMap[userId].posts += 1;
        contributorMap[userId].comments += commentCount;
        contributorMap[userId].reactions += Math.max(0, Number(post.avgRating || 0));
    });

    const positiveFeedback = feedbackItems.filter((item) => item.rating?.S === 'up').length;
    const feedbackLast7Days = feedbackItems.filter((item) => isOnOrAfter(item.timestamp?.S, last7Days)).length;
    const positiveFeedbackRate = feedbackItems.length > 0
        ? Math.round((positiveFeedback / feedbackItems.length) * 100)
        : 0;

    const topTopics = Object.entries(topicCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([name, value]) => ({ name, value }));

    const topContributors = Object.values(contributorMap)
        .sort((a, b) => (b.posts - a.posts) || (b.comments - a.comments) || (b.reactions - a.reactions))
        .slice(0, 3)
        .map((entry, index) => ({
            name: toPublicName(entry.userName, index + 1),
            postCount: entry.posts,
            commentCount: entry.comments,
            impactScore: entry.posts * 3 + entry.comments + entry.reactions
        }));

    const studyAssets = noteItems.length + flashcardItems.length + quizItems.length;
    const communitySignals = posts.length + totalComments + feedbackItems.length;
    const mostActiveTopic = topTopics[0]?.name || 'General learning';

    return {
        generatedAt: now.toISOString(),
        totals: {
            learners: users.length,
            chats: chatItems.length,
            notes: noteItems.length,
            flashcards: flashcardItems.length,
            quizzes: quizItems.length,
            peerPosts: posts.length,
            totalMessages,
            totalComments,
            totalRatings,
            feedbackCount: feedbackItems.length,
            studyAssets,
            communitySignals,
            averageQuizScore
        },
        heroMetrics: [
            {
                id: 'learners',
                label: 'Learners onboarded',
                value: users.length,
                helper: 'Profiles created in DynamoDB'
            },
            {
                id: 'assets',
                label: 'Study assets saved',
                value: studyAssets,
                helper: 'Notes, flashcards, and quizzes with persistent history'
            },
            {
                id: 'community',
                label: 'Community signals',
                value: communitySignals,
                helper: 'Peer posts, comments, and closed-loop feedback'
            },
            {
                id: 'quiz-score',
                label: 'Avg quiz accuracy',
                value: averageQuizScore,
                unit: '%',
                helper: 'Completed quizzes only'
            }
        ],
        featureCards: [
            {
                id: 'mentor',
                title: 'AI Mentor Chat',
                metricValue: chatItems.length,
                metricLabel: 'saved conversations',
                description: `${totalMessages} mentor messages stored across real learner sessions.`
            },
            {
                id: 'notes',
                title: 'Note Studio',
                metricValue: noteItems.length,
                metricLabel: 'persistent notes',
                description: `${notesLast7Days} notes were updated in the last 7 days.`
            },
            {
                id: 'practice',
                title: 'Quiz and Recall',
                metricValue: flashcardItems.length + quizItems.length,
                metricLabel: 'practice items',
                description: `${averageQuizScore}% average accuracy across completed quizzes.`
            },
            {
                id: 'community',
                title: 'Peer Insights',
                metricValue: posts.length,
                metricLabel: 'knowledge posts',
                description: `${totalComments} discussion comments and ${totalRatings} reactions from the learning community.`
            }
        ],
        recentActivity: {
            chats: chatsLast7Days,
            notes: notesLast7Days,
            flashcards: flashcardsLast7Days,
            quizzes: quizzesLast7Days,
            peerPosts: peerPostsLast7Days,
            feedback: feedbackLast7Days,
            total: chatsLast7Days + notesLast7Days + flashcardsLast7Days + quizzesLast7Days + peerPostsLast7Days + feedbackLast7Days
        },
        topTopics,
        topContributors,
        sentiment: {
            positiveFeedbackRate,
            totalFeedback: feedbackItems.length
        },
        narrative: {
            mostActiveTopic,
            summary: `${studyAssets} learning artifacts and ${communitySignals} community signals are already shaping the product.`,
            subsummary: `Current platform momentum is strongest around ${mostActiveTopic.toLowerCase()}.`
        }
    };
}

async function getCachedPlatformSnapshot(options = {}) {
    const forceRefresh = Boolean(options.forceRefresh);
    const now = Date.now();

    if (!forceRefresh && platformSnapshotCache.value && platformSnapshotCache.expiresAt > now) {
        return platformSnapshotCache.value;
    }

    if (!forceRefresh && platformSnapshotCache.pending) {
        return platformSnapshotCache.pending;
    }

    const requestRevision = platformSnapshotCache.revision;
    const pendingSnapshot = getPlatformSnapshot()
        .then((snapshot) => {
            if (requestRevision === platformSnapshotCache.revision) {
                platformSnapshotCache.value = snapshot;
                platformSnapshotCache.expiresAt = Date.now() + PLATFORM_SNAPSHOT_TTL_MS;
            }
            return snapshot;
        })
        .finally(() => {
            if (platformSnapshotCache.pending === pendingSnapshot) {
                platformSnapshotCache.pending = null;
            }
        });

    platformSnapshotCache.pending = pendingSnapshot;

    return platformSnapshotCache.pending;
}

module.exports = {
    checkDynamoHealth,
    saveNote,
    getNotes,
    getNoteById,
    updateNote,
    saveChat,
    getChats,
    pinChat,
    getAnalytics,
    shareChat,
    getChatByToken,
    saveFlashcard,
    getFlashcards,
    updateFlashcard,
    saveQuiz,
    getQuizzes,
    getQuiz,
    submitQuiz,
    updateQuizStatus,
    saveQuizProgress,
    deleteQuiz,
    deleteChat,
    getChatById,
    archiveChat,
    deleteFlashcard,
    // RAG & Feedback
    saveKnowledgeItem,
    scanKnowledgeBase,
    saveFeedback,
    getAllFeedback,
    // Users
    createUser,
    getUserById,
    getAllUsers,
    updateUserPreferences,
    // Peer Insights
    savePeerPost,
    getPeerPosts,
    ratePeerPost,
    commentOnPeerPost,
    votePeerComment,
    editPeerComment,
    getPeerAnalytics,
    getPlatformSnapshot,
    getCachedPlatformSnapshot,
    invalidatePlatformSnapshotCache
};
