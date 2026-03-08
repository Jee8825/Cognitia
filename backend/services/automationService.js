const cron = require('node-cron');
const dynamoService = require('./dynamoService');
const feedbackService = require('./feedbackService');
const emailTemplates = require('./emailTemplates');
const sesService = require('./sesService');

/**
 * Automation Service — Scheduled workflows + AWS SES email delivery.
 * Aggregates data from DynamoDB and sends premium HTML emails via SES.
 */

// ── Send Email via SES ────────────────────────────────────────────────
async function sendAutomationEmail(to, subject, htmlBody) {
    if (!to) {
        console.log('[Automation] No destination email provided, skipping.');
        return null;
    }
    return await sesService.sendEmail(to, subject, htmlBody);
}

// ── Data Aggregation Functions ────────────────────────────────────────

async function aggregateDailySummary(userId) {
    const today = new Date().toISOString().split('T')[0];

    const [chats, flashcards, quizzes, feedbackStats] = await Promise.all([
        dynamoService.getChats(userId),
        dynamoService.getFlashcards(userId),
        dynamoService.getQuizzes(userId),
        feedbackService.getFeedbackStats(userId)
    ]);

    const todayChats = chats.filter(c => c.timestamp?.startsWith(today));
    const todayFlashcards = flashcards.filter(f => f.createdAt?.startsWith(today));
    const todayQuizzes = quizzes.filter(q => q.createdAt?.startsWith(today));

    const legacyTodayChats = todayChats.filter(chat => !chat.messageCount);
    const legacyMessageCounts = {};
    if (legacyTodayChats.length > 0) {
        const detailed = await Promise.all(
            legacyTodayChats.map(chat => dynamoService.getChatById(chat.id, userId))
        );
        detailed.forEach(chat => {
            if (!chat) return;
            legacyMessageCounts[chat.id] = Array.isArray(chat.messages) ? chat.messages.length : 0;
        });
    }

    let totalMessages = 0;
    todayChats.forEach(c => { totalMessages += c.messageCount || legacyMessageCounts[c.id] || 0; });

    const topTopics = todayChats.map(c => c.title || 'General').slice(0, 5);

    // Calculate streak
    const now = new Date();
    let streak = 0;
    for (let i = 0; i < 30; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dayStr = d.toISOString().split('T')[0];
        if (chats.some(c => c.timestamp?.startsWith(dayStr))) streak++;
        else break;
    }

    return {
        date: today, totalChats: chats.length, newChats: todayChats.length,
        totalMessages, streak, topTopics, quizzesTaken: todayQuizzes.length,
        flashcardsCreated: todayFlashcards.length, satisfactionRate: feedbackStats.satisfactionRate
    };
}

async function checkInactivity(userId) {
    const chats = await dynamoService.getChats(userId);
    if (chats.length === 0) return { isInactive: true, daysSinceActive: 999, streak: 0, totalChats: 0 };

    const lastActive = new Date(chats[0].timestamp);
    const daysSince = Math.floor((new Date() - lastActive) / (1000 * 60 * 60 * 24));
    return { isInactive: daysSince >= 2, daysSinceActive: daysSince, streak: 0, totalChats: chats.length };
}

async function aggregateWeeklyFeedback(userId) {
    const allFeedback = await dynamoService.getAllFeedback(userId);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekFeedback = allFeedback.filter(f => new Date(f.timestamp) >= weekAgo);

    const upCount = weekFeedback.filter(f => f.rating === 'up').length;
    const downCount = weekFeedback.filter(f => f.rating === 'down').length;
    const total = upCount + downCount;

    const downContent = weekFeedback
        .filter(f => f.rating === 'down' && f.messageContent).slice(0, 3)
        .map(f => f.messageContent.substring(0, 80));

    const now = new Date();
    const weekRange = `${weekAgo.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

    return {
        totalFeedback: total, upCount, downCount,
        satisfactionRate: total > 0 ? Math.round((upCount / total) * 100) : 100,
        improvementAreas: downContent.length > 0
            ? `Responses that needed improvement: ${downContent.join('; ')}`
            : 'No negative feedback this week — great work!',
        weekRange
    };
}

async function aggregateWeeklyTopics(userId) {
    const chats = await dynamoService.getChats(userId);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekChats = chats.filter(c => new Date(c.timestamp) >= weekAgo);
    const now = new Date();
    const weekRange = `${weekAgo.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

    return {
        weekTopics: [...new Set(weekChats.map(c => c.title || 'General'))].slice(0, 8),
        totalChatsThisWeek: weekChats.length,
        weekRange
    };
}

// ── Workflow Triggers (SES Direct) ────────────────────────────────────

async function triggerDailySummary() {
    console.log('[Automation] ⏰ Running Daily Learning Summary for all users...');
    const users = await dynamoService.getAllUsers();
    const results = [];
    for (const user of users) {
        if (!user.email) continue;
        const data = await aggregateDailySummary(user.email);
        const result = await sendAutomationEmail(
            user.email,
            `📊 Your Daily Learning Summary — ${data.date}`,
            emailTemplates.dailySummaryEmail(data)
        );
        results.push(result);
    }
    return results;
}

async function triggerInactivityAlert() {
    console.log('[Automation] ⏰ Checking inactivity for all users...');
    const users = await dynamoService.getAllUsers();
    const results = [];
    for (const user of users) {
        if (!user.email) continue;
        const data = await checkInactivity(user.email);
        if (!data.isInactive) continue;
        const result = await sendAutomationEmail(
            user.email,
            '🌟 We miss you! Come back to learn',
            emailTemplates.inactivityEmail(data)
        );
        results.push(result);
    }
    return results;
}

async function triggerFlashcardSuggestion(email, chatId, chatTitle, messageCount, topicSnippet) {
    if (!email) return null;
    console.log(`[Automation] 🃏 Suggesting flashcards to ${email} for: ${chatTitle}`);
    return await sendAutomationEmail(
        email,
        `🃏 Generate flashcards from "${chatTitle}"?`,
        emailTemplates.flashcardSuggestionEmail({ userId: email, chatId, chatTitle, messageCount, topicSnippet })
    );
}

async function triggerFeedbackDigest() {
    console.log('[Automation] ⏰ Running Weekly Feedback Digest for all users...');
    const users = await dynamoService.getAllUsers();
    const results = [];
    for (const user of users) {
        if (!user.email) continue;
        const data = await aggregateWeeklyFeedback(user.email);
        if (data.totalFeedback === 0) continue;
        const result = await sendAutomationEmail(
            user.email,
            `📊 Weekly Feedback Digest — ${data.weekRange}`,
            emailTemplates.feedbackDigestEmail(data)
        );
        results.push(result);
    }
    return results;
}

async function triggerQuizSuggestion() {
    console.log('[Automation] ⏰ Running Quiz Suggestion for all users...');
    const users = await dynamoService.getAllUsers();
    const results = [];
    for (const user of users) {
        if (!user.email) continue;
        const data = await aggregateWeeklyTopics(user.email);
        if (data.totalChatsThisWeek === 0) continue;
        const result = await sendAutomationEmail(
            user.email,
            '🎯 Weekly Quiz: Test your knowledge!',
            emailTemplates.quizSuggestionEmail({ ...data, userId: user.email })
        );
        results.push(result);
    }
    return results;
}

// ── Cron Schedule Initialization ──────────────────────────────────────
function initSchedules() {
    console.log('[Automation] 🔄 Initializing schedules (AWS SES)...');

    // 1. Daily Learning Summary — 8 PM IST
    cron.schedule('0 20 * * *', async () => {
        try { await triggerDailySummary(); } catch (e) { console.error('[Automation] Daily summary error:', e.message); }
    }, { timezone: 'Asia/Kolkata' });
    console.log('[Automation]   ✅ Daily Summary — 8:00 PM IST');

    // 2. Inactivity Check — 10 AM IST
    cron.schedule('0 10 * * *', async () => {
        try { await triggerInactivityAlert(); } catch (e) { console.error('[Automation] Inactivity error:', e.message); }
    }, { timezone: 'Asia/Kolkata' });
    console.log('[Automation]   ✅ Inactivity Alert — 10:00 AM IST');

    // 3. Flashcard Suggestion — event-driven from chat controller

    // 4. Feedback Digest — Sunday 7 PM IST
    cron.schedule('0 19 * * 0', async () => {
        try { await triggerFeedbackDigest(); } catch (e) { console.error('[Automation] Feedback digest error:', e.message); }
    }, { timezone: 'Asia/Kolkata' });
    console.log('[Automation]   ✅ Feedback Digest — Sunday 7:00 PM IST');

    // 5. Quiz Suggestion — Friday 6 PM IST
    cron.schedule('0 18 * * 5', async () => {
        try { await triggerQuizSuggestion(); } catch (e) { console.error('[Automation] Quiz suggestion error:', e.message); }
    }, { timezone: 'Asia/Kolkata' });
    console.log('[Automation]   ✅ Quiz Suggestion — Friday 6:00 PM IST');

    console.log('[Automation] 🚀 All schedules active (SES direct)!');
}

function getAutomationStatus() {
    return {
        status: 'active',
        emailService: 'AWS SES',
        userEmail: process.env.USER_EMAIL ? '✅ ' + process.env.USER_EMAIL : '❌ not set',
        schedules: {
            dailySummary: '8:00 PM IST daily',
            inactivityCheck: '10:00 AM IST daily',
            flashcardSuggestion: 'Event-driven (chat > 5 messages)',
            feedbackDigest: 'Sunday 7:00 PM IST',
            quizSuggestion: 'Friday 6:00 PM IST'
        }
    };
}

module.exports = {
    initSchedules, getAutomationStatus,
    triggerDailySummary, triggerInactivityAlert, triggerFlashcardSuggestion,
    triggerFeedbackDigest, triggerQuizSuggestion,
    aggregateDailySummary, checkInactivity, aggregateWeeklyFeedback, aggregateWeeklyTopics
};
