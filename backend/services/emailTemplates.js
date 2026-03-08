/**
 * Premium HTML Email Templates for n8n Automation.
 * Dark gradient design with stats cards, progress bars, and CTAs.
 */

function normalizeUrl(url, fallback) {
    const value = String(url || '').trim();
    const selected = value || fallback;
    return String(selected || '').replace(/\/+$/, '');
}

const BACKEND_API_BASE_URL = normalizeUrl(process.env.BACKEND_URL, 'http://localhost:5050');
const FRONTEND_APP_URL = normalizeUrl(
    process.env.FRONTEND_APP_URL,
    process.env.CORS_ALLOWED_ORIGIN || 'http://localhost:5173'
);

// ── Shared Styles ─────────────────────────────────────────────────────
function wrapEmail(title, bodyContent) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f1a;font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:24px 16px;">

<!-- Header -->
<div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%);border-radius:20px 20px 0 0;border-bottom:3px solid #7c3aed;">
    <div style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#a78bfa);width:56px;height:56px;border-radius:16px;line-height:56px;font-size:28px;margin-bottom:12px;">✨</div>
    <h1 style="color:#ffffff;font-size:24px;font-weight:800;margin:8px 0 4px;letter-spacing:-0.5px;">${title}</h1>
    <p style="color:#94a3b8;font-size:13px;margin:0;">CPIS AI Mentor • Cognitive Programming Intelligence System</p>
</div>

<!-- Body -->
<div style="background:#1e1e2e;padding:28px 24px;border-radius:0 0 20px 20px;">
${bodyContent}
</div>

<!-- Footer -->
<div style="text-align:center;padding:20px;color:#64748b;font-size:11px;">
    <p style="margin:4px 0;">Powered by CPIS AI Mentor • n8n Automation</p>
    <p style="margin:4px 0;">This is an automated insight from your learning journey 🚀</p>
</div>

</div>
</body>
</html>`;
}

function statCard(emoji, label, value, color = '#7c3aed') {
    return `<div style="display:inline-block;width:47%;background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:16px;margin:4px 1%;text-align:center;border:1px solid #333355;">
    <div style="font-size:24px;margin-bottom:4px;">${emoji}</div>
    <div style="color:${color};font-size:28px;font-weight:800;letter-spacing:-1px;">${value}</div>
    <div style="color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">${label}</div>
</div>`;
}

function ctaButton(text, url, color = '#7c3aed') {
    return `<div style="text-align:center;margin:24px 0 8px;">
    <a href="${url}" style="display:inline-block;background:linear-gradient(135deg,${color},${color}cc);color:#ffffff;padding:14px 36px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14px;letter-spacing:0.3px;box-shadow:0 4px 15px ${color}40;">
        ${text}
    </a>
</div>`;
}

function progressBar(percentage, color = '#7c3aed') {
    return `<div style="background:#262640;border-radius:10px;height:8px;overflow:hidden;margin:8px 0;">
    <div style="background:linear-gradient(90deg,${color},${color}cc);width:${Math.min(percentage, 100)}%;height:100%;border-radius:10px;"></div>
</div>`;
}

function sectionTitle(text) {
    return `<h2 style="color:#e2e8f0;font-size:16px;font-weight:700;margin:24px 0 12px;padding-bottom:8px;border-bottom:1px solid #333355;">${text}</h2>`;
}

// ── Template 1: Daily Learning Summary ────────────────────────────────
function dailySummaryEmail(data) {
    const {
        totalChats = 0, totalMessages = 0, newChats = 0,
        streak = 0, topTopics = [], quizzesTaken = 0,
        flashcardsCreated = 0, satisfactionRate = 100, date = ''
    } = data;

    const body = `
    <p style="color:#cbd5e1;font-size:14px;line-height:1.6;margin:0 0 20px;">
        Here's your learning snapshot for <strong style="color:#a78bfa;">${date || 'today'}</strong>. You're making great progress! 💪
    </p>

    <!-- Stats Grid -->
    <div style="text-align:center;margin:16px 0;">
        ${statCard('💬', 'Messages', totalMessages, '#7c3aed')}
        ${statCard('🔥', 'Day Streak', streak, '#f97316')}
        ${statCard('📝', 'New Chats', newChats, '#06b6d4')}
        ${statCard('🧠', 'Flashcards', flashcardsCreated, '#10b981')}
    </div>

    ${sectionTitle('📊 Satisfaction Rate')}
    <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#e2e8f0;font-size:22px;font-weight:800;">${satisfactionRate}%</span>
        <span style="color:#94a3b8;font-size:12px;">based on your feedback</span>
    </div>
    ${progressBar(satisfactionRate, satisfactionRate >= 70 ? '#10b981' : '#f97316')}

    ${topTopics.length > 0 ? `
    ${sectionTitle('🎯 Topics Covered Today')}
    <div style="margin:8px 0;">
        ${topTopics.slice(0, 5).map(t => `<span style="display:inline-block;background:#262640;color:#a78bfa;padding:6px 14px;border-radius:20px;font-size:12px;font-weight:600;margin:3px 4px 3px 0;border:1px solid #7c3aed40;">${t}</span>`).join('')}
    </div>` : ''}

    ${quizzesTaken > 0 ? `
    ${sectionTitle('📋 Quizzes')}
    <p style="color:#cbd5e1;font-size:13px;">You completed <strong style="color:#7c3aed;">${quizzesTaken}</strong> quiz${quizzesTaken > 1 ? 'zes' : ''} today. Keep testing your knowledge!</p>
    ` : ''}

    <div style="background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:16px;margin:20px 0;border-left:4px solid #7c3aed;">
        <p style="color:#a78bfa;font-size:12px;font-weight:700;margin:0 0 6px;text-transform:uppercase;">💡 Keep Going</p>
        <p style="color:#cbd5e1;font-size:13px;margin:0;line-height:1.5;">Consistency is the key to mastery. You're building neural pathways with every session. Come back tomorrow to keep your streak alive!</p>
    </div>`;

    return wrapEmail('📊 Your Daily Learning Summary', body);
}

// ── Template 2: Inactivity Alert ──────────────────────────────────────
function inactivityEmail(data) {
    const { daysSinceActive = 2, streak = 0, totalChats = 0 } = data;

    const body = `
    <div style="text-align:center;margin:8px 0 24px;">
        <div style="font-size:48px;margin-bottom:8px;">🌟</div>
        <p style="color:#cbd5e1;font-size:16px;line-height:1.6;margin:0;">
            Hey! We noticed you haven't been around for <strong style="color:#f97316;">${daysSinceActive} days</strong>.
        </p>
        <p style="color:#94a3b8;font-size:14px;margin:8px 0 0;">Your AI mentor is here and ready to help whenever you are.</p>
    </div>

    <div style="background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:20px;margin:16px 0;text-align:center;border:1px solid #333355;">
        <div style="color:#f97316;font-size:14px;font-weight:700;margin-bottom:8px;">⚡ Your Progress So Far</div>
        <div style="color:#e2e8f0;font-size:36px;font-weight:800;">${totalChats}</div>
        <div style="color:#94a3b8;font-size:12px;text-transform:uppercase;letter-spacing:1px;">conversations completed</div>
        ${streak > 0 ? `<p style="color:#f97316;font-size:13px;margin:12px 0 0;">Don't lose your ${streak}-day streak! 🔥</p>` : ''}
    </div>

    <div style="background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:16px;margin:16px 0;border-left:4px solid #06b6d4;">
        <p style="color:#06b6d4;font-size:12px;font-weight:700;margin:0 0 6px;text-transform:uppercase;">💭 Quick Ideas to Get Started</p>
        <ul style="color:#cbd5e1;font-size:13px;margin:0;padding-left:16px;line-height:1.8;">
            <li>Ask about a data structure you've been curious about</li>
            <li>Share a code snippet for review</li>
            <li>Take a quick quiz to refresh your memory</li>
        </ul>
    </div>

    ${ctaButton('🚀 Resume Learning', `${FRONTEND_APP_URL}/ai-mentor`, '#7c3aed')}`;

    return wrapEmail('🌟 We Miss You!', body);
}

// ── Template 3: Flashcard Suggestion ──────────────────────────────────
function flashcardSuggestionEmail(data) {
    const { userId = 'default', chatTitle = 'your recent conversation', chatId = '', messageCount = 0, topicSnippet = '' } = data;

    const body = `
    <div style="text-align:center;margin:8px 0 20px;">
        <p style="color:#cbd5e1;font-size:15px;line-height:1.6;margin:0;">
            Your conversation <strong style="color:#10b981;">"${chatTitle}"</strong> had <strong style="color:#a78bfa;">${messageCount} messages</strong> — that's great depth!
        </p>
    </div>

    <div style="background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:20px;margin:16px 0;border:1px solid #333355;">
        <div style="color:#10b981;font-size:13px;font-weight:700;margin-bottom:8px;">📚 Why Flashcards?</div>
        <p style="color:#cbd5e1;font-size:13px;margin:0;line-height:1.6;">
            Research shows <strong style="color:#a78bfa;">spaced repetition</strong> improves long-term retention by up to 200%. Converting key concepts from your conversation into flashcards locks them into memory.
        </p>
    </div>

    ${topicSnippet ? `
    <div style="background:#262640;border-radius:12px;padding:14px;margin:12px 0;border-left:4px solid #a78bfa;">
        <p style="color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;margin:0 0 6px;">Topic Preview</p>
        <p style="color:#cbd5e1;font-size:13px;margin:0;font-style:italic;">"${topicSnippet.substring(0, 150)}..."</p>
    </div>` : ''}

    <p style="color:#94a3b8;font-size:13px;text-align:center;margin:16px 0 0;">Would you like me to generate flashcards from this conversation?</p>

    ${ctaButton('✅ Yes, Generate Flashcards', `${BACKEND_API_BASE_URL}/api/ai/n8n/confirm-flashcards/${encodeURIComponent(userId)}/${chatId}`, '#10b981')}
    
    <p style="color:#64748b;font-size:11px;text-align:center;margin:8px 0 0;">No action needed if you'd rather skip this one.</p>`;

    return wrapEmail('🃏 Flashcard Suggestion', body);
}

// ── Template 4: Weekly Feedback Digest ────────────────────────────────
function feedbackDigestEmail(data) {
    const {
        totalFeedback = 0, upCount = 0, downCount = 0,
        satisfactionRate = 100, weekTopTopics = [],
        improvementAreas = '', weekRange = ''
    } = data;

    const body = `
    <p style="color:#cbd5e1;font-size:14px;line-height:1.6;margin:0 0 20px;">
        Here's how your AI Mentor performed this week <span style="color:#94a3b8;">(${weekRange})</span>:
    </p>

    <div style="text-align:center;margin:16px 0;">
        ${statCard('👍', 'Positive', upCount, '#10b981')}
        ${statCard('👎', 'To Improve', downCount, '#ef4444')}
    </div>

    ${sectionTitle('📈 Satisfaction Trend')}
    <div style="text-align:center;margin:8px 0;">
        <span style="color:${satisfactionRate >= 70 ? '#10b981' : '#f97316'};font-size:40px;font-weight:800;">${satisfactionRate}%</span>
    </div>
    ${progressBar(satisfactionRate, satisfactionRate >= 70 ? '#10b981' : '#f97316')}
    <p style="color:#94a3b8;font-size:12px;text-align:center;margin:4px 0;">
        ${satisfactionRate >= 80 ? '🎉 Excellent! The AI mentor is well-tuned to your style.' :
            satisfactionRate >= 60 ? '📊 Good progress. The system is adapting to your preferences.' :
                '🔧 Your feedback is being used to improve future responses.'}
    </p>

    ${totalFeedback > 0 ? `
    ${sectionTitle('🔍 This Week in Numbers')}
    <div style="background:#262640;border-radius:12px;padding:16px;margin:8px 0;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
            <span style="color:#94a3b8;font-size:13px;">Total Ratings</span>
            <span style="color:#e2e8f0;font-size:13px;font-weight:700;">${totalFeedback}</span>
        </div>
        <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;font-size:13px;">Closed-Loop Adjustments</span>
            <span style="color:#a78bfa;font-size:13px;font-weight:700;">Active ✅</span>
        </div>
    </div>` : ''}

    ${improvementAreas ? `
    <div style="background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:16px;margin:16px 0;border-left:4px solid #f97316;">
        <p style="color:#f97316;font-size:12px;font-weight:700;margin:0 0 6px;text-transform:uppercase;">🎯 Areas Being Improved</p>
        <p style="color:#cbd5e1;font-size:13px;margin:0;line-height:1.6;">${improvementAreas}</p>
    </div>` : ''}`;

    return wrapEmail('📊 Weekly Feedback Digest', body);
}

// ── Template 5: Quiz Suggestion ───────────────────────────────────────
function quizSuggestionEmail(data) {
    const { userId = 'default', weekTopics = [], totalChatsThisWeek = 0, weekRange = '' } = data;

    const body = `
    <div style="text-align:center;margin:8px 0 20px;">
        <p style="color:#cbd5e1;font-size:15px;line-height:1.6;margin:0;">
            You covered <strong style="color:#7c3aed;">${totalChatsThisWeek} conversations</strong> this week.
            Time to test your knowledge! 🧠
        </p>
    </div>

    ${weekTopics.length > 0 ? `
    ${sectionTitle('📚 Topics This Week')}
    <div style="margin:8px 0 16px;">
        ${weekTopics.slice(0, 8).map((t, i) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;${i < weekTopics.length - 1 ? 'border-bottom:1px solid #262640;' : ''}">
            <span style="background:#7c3aed30;color:#a78bfa;width:24px;height:24px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;">${i + 1}</span>
            <span style="color:#cbd5e1;font-size:13px;">${t}</span>
        </div>`).join('')}
    </div>` : ''}

    <div style="background:linear-gradient(135deg,#262640,#1a1a30);border-radius:14px;padding:16px;margin:16px 0;border-left:4px solid #7c3aed;">
        <p style="color:#a78bfa;font-size:12px;font-weight:700;margin:0 0 6px;text-transform:uppercase;">🎯 Why Quiz Yourself?</p>
        <p style="color:#cbd5e1;font-size:13px;margin:0;line-height:1.5;">Active recall through quizzing is the #1 way to solidify learning. A 10-question quiz takes just 5 minutes but boosts retention by 50%!</p>
    </div>

    <p style="color:#94a3b8;font-size:13px;text-align:center;margin:16px 0 0;">Would you like a quiz on this week's topics?</p>

    ${ctaButton('🎯 Yes, Generate Quiz', `${BACKEND_API_BASE_URL}/api/ai/n8n/confirm-quiz/${encodeURIComponent(userId)}`, '#7c3aed')}
    
    <p style="color:#64748b;font-size:11px;text-align:center;margin:8px 0 0;">No action needed if you'd rather skip.</p>`;

    return wrapEmail('🎯 Weekly Quiz Challenge', body);
}

module.exports = {
    dailySummaryEmail,
    inactivityEmail,
    flashcardSuggestionEmail,
    feedbackDigestEmail,
    quizSuggestionEmail
};
