const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const verifyToken = require('../middleware/authMiddleware');
const requireAdmin = require('../middleware/adminMiddleware');

// POST /api/ai/chat - Generate text response
router.post('/chat', verifyToken, aiController.chat);

// POST /api/ai/code/run - Execute code in a sandbox runtime
router.post('/code/run', verifyToken, aiController.runCode);

// POST /api/ai/code/analyze - Analyze code, runtime output, and debugging context with AI
router.post('/code/analyze', verifyToken, aiController.analyzeCodeError);

// POST /api/ai/chat/stream - Stream text response via SSE
router.post('/chat/stream', verifyToken, aiController.chatStream);

// POST /api/ai/tts - Generate audio response
router.post('/tts', verifyToken, aiController.tts);

// GET /api/ai/health/stack - Batch check all AWS integrations
router.get('/health/stack', verifyToken, aiController.getStackHealth);

// GET /api/ai/landing - Public platform snapshot for landing pages
router.get('/landing', aiController.getLandingInsights);

// POST /api/ai/translate
router.post('/translate', verifyToken, aiController.translate);

// GET /api/ai/notes
router.get('/notes', verifyToken, aiController.getNotes);

// GET /api/ai/notes/:id
router.get('/notes/:id', verifyToken, aiController.getNoteById);

// POST /api/ai/notes
router.post('/notes', verifyToken, aiController.saveNote);

// PUT /api/ai/notes/:id
router.put('/notes/:id', verifyToken, aiController.updateNote);

// POST /api/ai/upload
router.post('/upload', verifyToken, aiController.upload);

// POST /api/ai/transcribe (Simulated Voice Input)
router.post('/transcribe', verifyToken, aiController.transcribe);

// GET /api/ai/transcribe/status/:jobId
router.get('/transcribe/status/:jobId', verifyToken, aiController.getTranscribeStatus);

// GET /api/ai/chats
router.get('/chats', verifyToken, aiController.getChats);

// GET /api/ai/chats/:id
router.get('/chats/:id', verifyToken, aiController.getChatById);

// POST /api/ai/chats
router.post('/chats', verifyToken, aiController.saveChat);

// POST /api/ai/summarize-title
router.post('/summarize-title', verifyToken, aiController.summarizeTitle);

// PUT /api/ai/chats/:id/pin
router.put('/chats/:id/pin', verifyToken, aiController.pinChat);

// DELETE /api/ai/chats/:id
router.delete('/chats/:id', verifyToken, aiController.deleteChat);

// PUT /api/ai/chats/:id/archive
router.put('/chats/:id/archive', verifyToken, aiController.archiveChat);

// POST /api/ai/vision (Image Analysis)
router.post('/vision', verifyToken, aiController.analyzeImage);

// GET /api/ai/analytics
router.get('/analytics', verifyToken, aiController.getAnalytics);

// GET /api/ai/analytics/ai-insights — AI recommendations and motivation
router.get('/analytics/ai-insights', verifyToken, aiController.getAnalyticsAIInsights);

// GET /api/ai/dashboard/action-center
router.get('/dashboard/action-center', verifyToken, aiController.getDashboardActionCenter);

// POST /api/ai/chats/:id/share
router.post('/chats/:id/share', verifyToken, aiController.shareChat);

// GET /api/ai/shared/:token
router.get('/shared/:token', aiController.getSharedChat); // Kept public for sharing

// POST /api/ai/flashcards/generate
router.post('/flashcards/generate', verifyToken, aiController.generateFlashcards);

// GET /api/ai/flashcards
router.get('/flashcards', verifyToken, aiController.getFlashcards);

// PUT /api/ai/flashcards/:id
router.put('/flashcards/:id', verifyToken, aiController.updateFlashcard);

// POST /api/ai/flashcards (Create single flashcard manually)
router.post('/flashcards', verifyToken, aiController.createFlashcard);

// DELETE /api/ai/flashcards/:id
router.delete('/flashcards/:id', verifyToken, aiController.deleteFlashcard);

// POST /api/ai/flashcards/topic (Generate flashcards from topic)
router.post('/flashcards/topic', verifyToken, aiController.generateFlashcardsFromTopic);
// POST /api/ai/quiz/generate
router.post('/quiz/generate', verifyToken, aiController.generateQuiz);

// GET /api/ai/quiz
router.get('/quiz', verifyToken, aiController.getQuizzes);

// GET /api/ai/quiz/:id
router.get('/quiz/:id', verifyToken, aiController.getQuiz);

// POST /api/ai/quiz/:id/submit
router.post('/quiz/:id/submit', verifyToken, aiController.submitQuiz);

// PUT /api/ai/quiz/:id/status
router.put('/quiz/:id/status', verifyToken, aiController.updateQuizStatus);

// PUT /api/ai/quiz/:id/progress
router.put('/quiz/:id/progress', verifyToken, aiController.saveQuizProgress);

// DELETE /api/ai/quiz/:id
router.delete('/quiz/:id', verifyToken, aiController.deleteQuiz);

// GET /api/ai/quiz/:id/ai-comments — AI-generated per-question comments
router.get('/quiz/:id/ai-comments', verifyToken, aiController.getQuizAIComments);

// POST /api/ai/feedback — Submit feedback (closed-loop learning)
router.post('/feedback', verifyToken, aiController.submitFeedback);

// GET /api/ai/feedback/stats — Get feedback statistics
router.get('/feedback/stats', verifyToken, aiController.getFeedbackStats);

// ── Automation Routes (AWS SES) ──────────────────────────────────────
// GET /api/ai/n8n/confirm-flashcards/:userId/:chatId — Email CTA: generate flashcards
router.get('/n8n/confirm-flashcards/:userId/:chatId', aiController.confirmFlashcardGeneration);

// GET /api/ai/n8n/confirm-quiz/:userId — Email CTA: generate weekly quiz
router.get('/n8n/confirm-quiz/:userId', aiController.confirmQuizGeneration);

// GET /api/ai/n8n/status — Automation health check
router.get('/n8n/status', verifyToken, requireAdmin, aiController.getAutomationStatus);

// POST /api/ai/n8n/trigger/:workflow — Manual trigger for testing
router.post('/n8n/trigger/:workflow', verifyToken, requireAdmin, aiController.triggerAutomation);

// POST /api/ai/ses/verify — Verify an email address with SES
router.post('/ses/verify', verifyToken, requireAdmin, aiController.verifySESEmail);

// GET /api/ai/ses/health — Check SES configuration
router.get('/ses/health', verifyToken, requireAdmin, aiController.getSESHealth);

// ── Peer Insights Routes ──────────────────────────────────────────────
// POST /api/ai/peer-posts — Create a peer post
router.post('/peer-posts', verifyToken, aiController.createPeerPost);

// GET /api/ai/peer-posts — List all peer posts
router.get('/peer-posts', verifyToken, aiController.getPeerPosts);

// POST /api/ai/peer-posts/:id/rate — Rate a peer post
router.post('/peer-posts/:id/rate', verifyToken, aiController.ratePeerPost);

// POST /api/ai/peer-posts/:id/comment — Comment on a peer post
router.post('/peer-posts/:id/comment', verifyToken, aiController.commentOnPeerPost);

// POST /api/ai/peer-posts/:id/comment/:commentId/vote — Vote on a comment
router.post('/peer-posts/:id/comment/:commentId/vote', verifyToken, aiController.votePeerComment);

// PUT /api/ai/peer-posts/:id/comment/:commentId — Edit a comment
router.put('/peer-posts/:id/comment/:commentId', verifyToken, aiController.editPeerComment);

// GET /api/ai/peer-analytics — Get peer comparison analytics
router.get('/peer-analytics', verifyToken, aiController.getPeerAnalytics);

module.exports = router;
