const dynamoService = require('./dynamoService');

/**
 * Feedback Service — Closed-Loop Learning.
 * Stores user feedback (👍/👎) and aggregates it into preference
 * hints that are injected into future AI prompts.
 */

/**
 * Saves user feedback on an AI response.
 * @param {Object} feedback - { chatId, messageId, rating: 'up'|'down', messageContent }
 */
async function saveFeedback(feedback, userId = 'default') {
    return await dynamoService.saveFeedback({
        chatId: feedback.chatId,
        messageId: feedback.messageId,
        rating: feedback.rating, // 'up' or 'down'
        messageContent: (feedback.messageContent || '').substring(0, 200), // Store snippet for analysis
        timestamp: new Date().toISOString()
    }, userId);
}

/**
 * Generates aggregated preference hints from all feedback.
 * Returns a string that can be injected into the AI system prompt.
 * @returns {Promise<string>} - Preference summary
 */
async function getFeedbackHints(userId = 'default') {
    try {
        const allFeedback = await dynamoService.getAllFeedback(userId);
        if (!allFeedback || allFeedback.length === 0) return '';

        const upCount = allFeedback.filter(f => f.rating === 'up').length;
        const downCount = allFeedback.filter(f => f.rating === 'down').length;
        const total = upCount + downCount;

        if (total === 0) return '';

        const satisfactionRate = Math.round((upCount / total) * 100);

        // Analyze what kinds of responses got thumbs down
        const downResponses = allFeedback
            .filter(f => f.rating === 'down' && f.messageContent)
            .slice(-5) // Last 5 negative feedback items
            .map(f => f.messageContent);

        let hints = `User satisfaction: ${satisfactionRate}% (${upCount} positive, ${downCount} negative out of ${total} ratings).`;

        if (downCount > upCount) {
            hints += ' The user has been mostly unsatisfied — try a different approach: simpler language, more examples, shorter responses.';
        } else if (satisfactionRate >= 80) {
            hints += ' The user is generally satisfied — keep using your current style.';
        }

        if (downResponses.length > 0) {
            hints += `\nRecent responses the user disliked (adjust to avoid similar patterns):\n- ${downResponses.join('\n- ')}`;
        }

        return hints;
    } catch (error) {
        console.error('getFeedbackHints error:', error.message);
        return '';
    }
}

/**
 * Returns feedback statistics for the frontend.
 * @returns {Promise<Object>}
 */
async function getFeedbackStats(userId = 'default') {
    try {
        const allFeedback = await dynamoService.getAllFeedback(userId);
        const upCount = allFeedback.filter(f => f.rating === 'up').length;
        const downCount = allFeedback.filter(f => f.rating === 'down').length;
        return {
            total: allFeedback.length,
            up: upCount,
            down: downCount,
            satisfactionRate: allFeedback.length > 0
                ? Math.round((upCount / allFeedback.length) * 100)
                : 100
        };
    } catch (error) {
        console.error('getFeedbackStats error:', error.message);
        return { total: 0, up: 0, down: 0, satisfactionRate: 100 };
    }
}

module.exports = {
    saveFeedback,
    getFeedbackHints,
    getFeedbackStats
};
