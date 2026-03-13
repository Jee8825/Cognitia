import React, { useState, useEffect, useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft, Settings, MessageSquare, Menu, Send,
    MoreHorizontal, Paperclip, Languages, Code2,
    HelpCircle, Pin, FileAudio, Bookmark, X, BookOpen, PanelLeftClose, PanelRightClose,
    Camera, HandMetal, Mic, ChevronRight, ChevronDown, Volume2, Share2, Image, Layers, CheckCircle, Trash2, Archive, AlertTriangle,
    ThumbsUp, ThumbsDown, Database
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import SignLanguageCamera from '../components/SignLanguageCamera';
import { fetchWithAuth } from '../utils/fetchWithAuth';
import { useSmartBackNavigation } from '../hooks/useSmartBackNavigation';

const TRANSLATE_LANGS = [
    { code: 'ta', label: 'Tamil' },
    { code: 'te', label: 'Telugu' },
    { code: 'hi', label: 'Hindi' },
    { code: 'ml', label: 'Malayalam' },
    { code: 'kn', label: 'Kannada' },
    { code: 'bn', label: 'Bengali' },
    { code: 'mr', label: 'Marathi' },
    { code: 'gu', label: 'Gujarati' },
    { code: 'de', label: 'German' },
    { code: 'es', label: 'Spanish' },
    { code: 'fr', label: 'French' },
];

const TTS_PROVIDER_OPTIONS = [
    { key: 'auto', label: 'Auto' },
    { key: 'polly', label: 'AWS Polly' },
    { key: 'sarvam', label: 'Sarvam' }
];

const SARVAM_LANGUAGE_KEYS = new Set([
    'hindi', 'hi',
    'tamil', 'ta',
    'telugu', 'te',
    'malayalam', 'ml',
    'kannada', 'kn',
    'bengali', 'bn',
    'marathi', 'mr',
    'gujarati', 'gu'
]);

function splitLongSegment(segment, maxChars) {
    const text = String(segment || '').trim();
    if (!text) return [];
    if (text.length <= maxChars) return [text];

    const words = text.split(/\s+/).filter(Boolean);
    const pieces = [];
    let current = '';

    words.forEach(word => {
        if (word.length > maxChars) {
            if (current) {
                pieces.push(current.trim());
                current = '';
            }
            for (let i = 0; i < word.length; i += maxChars) {
                pieces.push(word.slice(i, i + maxChars));
            }
            return;
        }

        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length > maxChars) {
            if (current) pieces.push(current.trim());
            current = word;
        } else {
            current = candidate;
        }
    });

    if (current) pieces.push(current.trim());
    return pieces;
}

function normalizeTtsSegment(segment) {
    return String(segment || '')
        .replace(/\r\n/g, '\n')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s*[-_=~*`]{4,}\s*$/gm, ' ')
        .replace(/\|/g, ' ')
        .replace(/[_=*#~`]+/g, ' ')
        .replace(/[•▪◦●]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function segmentSpeechKey(segment) {
    return String(segment || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

function isSarvamSupportedLanguage(lang) {
    return SARVAM_LANGUAGE_KEYS.has(String(lang || 'English').trim().toLowerCase());
}

function isPollySupportedLanguage(lang) {
    return new Set([
        'english', 'en', 'en-us', 'en-in',
        'hindi', 'hi', 'hi-in',
        'german', 'de', 'de-de',
        'spanish', 'es', 'es-es',
        'french', 'fr', 'fr-fr'
    ]).has(String(lang || 'English').trim().toLowerCase());
}

function getTtsProviderLabel(provider) {
    if (provider === 'sarvam') return 'Sarvam';
    if (provider === 'polly') return 'AWS Polly';
    return 'Auto';
}

function splitTextForTts(text, maxChars = 850) {
    const normalized = String(text || '')
        .replace(/\r\n/g, '\n')
        .replace(/^\s*[-_=~*`]{4,}\s*$/gm, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!normalized) return [];

    const segments = normalized
        .split(/(?<=[।!?.])\s+|\n{2,}/g)
        .map(item => normalizeTtsSegment(item))
        .filter(item => item && /[\p{L}\p{N}]/u.test(item));

    const boundedSegments = [];
    segments.forEach(segment => {
        if (segment.length <= maxChars) boundedSegments.push(segment);
        else boundedSegments.push(...splitLongSegment(segment, maxChars));
    });

    const chunks = [];
    let current = '';

    boundedSegments.forEach(segment => {
        const candidate = current ? `${current} ${segment}` : segment;
        if (candidate.length > maxChars) {
            if (current) chunks.push(current.trim());
            current = segment;
        } else {
            current = candidate;
        }
    });

    if (current) chunks.push(current.trim());

    // Avoid repeated speech loops from duplicated segments.
    const deduped = [];
    let previousKey = '';
    for (const chunk of chunks) {
        const key = segmentSpeechKey(chunk);
        if (!key || key === previousKey) continue;
        deduped.push(chunk);
        previousKey = key;
    }
    return deduped.slice(0, 24);
}

// Simple markdown to HTML renderer for AI responses
const renderMarkdown = (text) => {
    if (!text) return '';
    const cleaned = String(text)
        .replace(/\bCPX(?:CB|IC)\d+ZXQ\b/g, '')
        .replace(/\bCPX(?:CB|IC)_\d+_TOKEN\b/g, '')
        .replace(/@@CPX(?:CB|IC)_\d+@@/g, '')
        .replace(/<<<CPX(?:CB|IC)_\d+>>>/g, '')
        .replace(/<<<CPIS_(?:CODE_BLOCK|INLINE_CODE)_\d+>>>/g, '')
        .replace(/<+\s*(?:<+\s*)*(?:CPX(?:CB|IC)|CPIS_(?:CODE_BLOCK|INLINE_CODE))[_ -]?\d+\s*>+/gi, '')
        .replace(/\[(?:INLINE_CODE|CODE_BLOCK)_\d+\]/gi, '')
        .replace(/__+INLINE(?:_| )?CODE[_ -]?\d*_*/gi, '')
        .replace(/__+CODE(?:_| )?BLOCK[_ -]?\d*_*/gi, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    let html = cleaned
        // Escape HTML first
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        // Code blocks (``` ... ```)
        .replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
            const label = lang ? `<div style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">${lang}</div>` : '';
            return `<pre style="background:var(--md-code-bg,#0b1220);color:var(--md-code-fg,#dbeafe);border:1px solid var(--md-code-border,#1e293b);border-radius:12px;padding:14px;margin:10px 0;overflow-x:auto;font-size:13px;line-height:1.65;font-family:monospace"><code>${label}${code}</code></pre>`;
        })
        // Inline code
        .replace(/`([^`]+)`/g, '<code style="background:var(--md-inline-code-bg,#eef2ff);color:var(--md-inline-code-fg,#4338ca);padding:1px 6px;border-radius:5px;font-size:12px;font-family:monospace;border:1px solid var(--md-inline-code-border,#c7d2fe)">$1</code>')
        // Bold
        .replace(/\*\*(.+?)\*\*/g, '<strong style="font-weight:700;color:var(--md-strong,#0f172a)">$1</strong>')
        .replace(/__(.+?)__/g, '<strong style="font-weight:700;color:var(--md-strong,#0f172a)">$1</strong>')
        // Italic
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        // Headers
        .replace(/^### (.+)$/gm, '<h3 style="font-size:15px;font-weight:800;color:var(--md-heading,#1f2937);margin:10px 0 4px">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 style="font-size:17px;font-weight:800;color:var(--md-heading,#111827);margin:10px 0 4px">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 style="font-size:19px;font-weight:900;color:var(--md-heading,#0f172a);margin:10px 0 4px">$1</h1>')
        .replace(/^\*\*([^*\n][^*\n]+)\*\*:?$/gm, '<h4 style="font-size:14px;font-weight:800;color:var(--md-heading,#1f2937);margin:10px 0 4px">$1</h4>')
        // Bullet points
        .replace(/^[*-] (.+)$/gm, '<div style="display:flex;gap:8px;margin-left:12px;align-items:flex-start"><span style="font-weight:700;color:var(--md-bullet,#475569)">•</span><span>$1</span></div>')
        // Numbered lists
        .replace(/^(\d+)\. (.+)$/gm, '<div style="display:flex;gap:8px;margin-left:12px;align-items:flex-start"><span style="font-weight:700;color:var(--md-bullet,#334155)">$1.</span><span>$2</span></div>')
    // Fix tables first before line breaks
    html = html
        // Table header row: | Heading | Heading |
        .replace(/^\|(.+)\|[ \t]*\r?\n\|(?:[-: ]+\|)+[ \t]*(?:\r?\n|$)/gm, (match, p1) => {
            const cells = p1.split('|').map(s => `<th style="border:1px solid var(--md-table-border,#e2e8f0);padding:8px 12px;text-align:left;background:var(--md-table-header-bg,#f8fafc);font-weight:600">${s.trim()}</th>`).join('');
            return `<div style="overflow-x:auto;margin:12px 0"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>${cells}</tr></thead><tbody>\n`;
        })
        // Table body row: | Data | Data |
        .replace(/^\|(.+)\|[ \t]*(?=\r?\n|$)/gm, (match, p1) => {
            if (!match.includes('---')) { // Skip separator rows if any slipped through
                const cells = p1.split('|').map(s => `<td style="border:1px solid var(--md-table-border,#e2e8f0);padding:8px 12px">${s.trim()}</td>`).join('');
                return `<tr>${cells}</tr>\n`;
            }
            return '';
        })
        // Close table body
        .replace(/(<\/tr>\n)(?!<tr>)/g, '$1</tbody></table></div>\n');

    html = html
        // Line breaks (but not inside <pre> or <table> blocks)
        .replace(/\n/g, '<br/>');

    // Clean up extra <br/> around block elements
    html = html.replace(/<br\/>\s*<(pre|h[1-3]|div|table|thead|tbody|tr)/g, '<$1');
    html = html.replace(/<\/(pre|h[1-3]|div|table|thead|tbody|tr)>\s*<br\/>/g, '</$1>');

    // Clean up empty table rows that might have been created by separators
    html = html.replace(/<tr>\s*<\/tr>/g, '');

    // Replace [ICON:Name] with Lucide React SVG paths
    html = html.replace(/\[ICON:([^\]]+)\]/g, (match, iconName) => {
        const icons = {
            'Brain': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-purple-600 inline-block mr-2" style="vertical-align:-4px"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"/><path d="M17.599 6.5a3 3 0 0 0 .399-1.375"/></svg>',
            'FileText': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-blue-500 inline-block mr-2" style="vertical-align:-4px"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/></svg>',
            'RefreshCw': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-emerald-500 inline-block mr-2" style="vertical-align:-4px"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
            'AlertTriangle': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-amber-500 inline-block mr-2" style="vertical-align:-4px"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
            'Link': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-indigo-500 inline-block mr-2" style="vertical-align:-4px"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
            'Zap': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-yellow-500 inline-block mr-2" style="vertical-align:-4px"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
        };
        return icons[iconName] || '';
    });

    return html;
};

export default function AIMentor() {
    const navigate = useNavigate();
    const location = useLocation();
    const { goBackOrFallback } = useSmartBackNavigation('/dashboard');
    const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
    const [isExplanationOpen, setIsExplanationOpen] = useState(window.innerWidth >= 1024);
    const [isOptionsOpen, setIsOptionsOpen] = useState(false);

    // Submenu state for language/code pickers
    const [showTranslatePicker, setShowTranslatePicker] = useState(false);
    const [translateMessageId, setTranslateMessageId] = useState(null);

    // AI Chat State
    const [chatId, setChatId] = useState(Date.now().toString());
    const [messages, setMessages] = useState([]);
    const [savedChats, setSavedChats] = useState([]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    // Explanation Panel State
    const [activeExplanation, setActiveExplanation] = useState(null);
    const [isExplanationLoading, setIsExplanationLoading] = useState(false);
    const [isSavingNote, setIsSavingNote] = useState(false);
    const [noteSaved, setNoteSaved] = useState(false);

    // Sign Language State
    const [isSignLanguageMode, setIsSignLanguageMode] = useState(false);

    // Audio State
    const [playingAudioId, setPlayingAudioId] = useState(null);
    const [ttsProvider, setTtsProvider] = useState(() => {
        if (typeof window === 'undefined') return 'auto';
        const storedProvider = window.localStorage.getItem('cpis_tts_provider');
        return ['auto', 'polly', 'sarvam'].includes(storedProvider) ? storedProvider : 'auto';
    });
    const [lastVoiceProvider, setLastVoiceProvider] = useState(null);
    const audioRef = React.useRef(new Audio());
    const audioSessionRef = useRef(0);
    const audioAbortRef = useRef(null);

    // File Upload State
    const [isUploading] = useState(false);
    const [pendingAttachments, setPendingAttachments] = useState([]); // [{ id, type, name, content, format, preview }]
    const fileInputRef = React.useRef(null);
    const imageInputRef = React.useRef(null);

    // Voice Transcription State
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const lastEnterRef = useRef(0);
    const enterTimerRef = useRef(null);

    // Toast state
    const [toast, setToast] = useState(null);
    const [confirmModal, setConfirmModal] = useState(null);

    // Feedback state (closed-loop learning)
    const [feedbackGiven, setFeedbackGiven] = useState({}); // { messageId: 'up'|'down' }
    const mentorMsgCount = useRef(0); // track AI response count for showing feedback every 5th

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const resolveRequestedTtsProvider = (lang) => {
        if (ttsProvider === 'sarvam') {
            return isSarvamSupportedLanguage(lang) ? 'sarvam' : 'polly';
        }
        if (ttsProvider === 'polly') {
            if (isPollySupportedLanguage(lang)) return 'polly';
            return isSarvamSupportedLanguage(lang) ? 'sarvam' : 'polly';
        }
        return ttsProvider;
    };

    const handleSelectTtsProvider = (nextProvider) => {
        setTtsProvider(nextProvider);
        showToast(`Voice engine set to ${getTtsProviderLabel(nextProvider)}.`, 'info');
    };

    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLocalMediaHost = hostname === 'localhost' || hostname === '127.0.0.1';
    const isSecureMediaContext = typeof window !== 'undefined'
        ? (window.isSecureContext || isLocalMediaHost)
        : false;

    const ensureSecureMediaContext = (featureLabel) => {
        if (isSecureMediaContext) return true;
        showToast(`${featureLabel} requires HTTPS. Open the secure frontend URL to use this feature.`, 'error');
        return false;
    };

    const stopAudioPlayback = () => {
        audioSessionRef.current += 1;
        if (audioAbortRef.current) {
            audioAbortRef.current.abort();
            audioAbortRef.current = null;
        }
        if (window.speechSynthesis?.speaking) {
            window.speechSynthesis.cancel();
        }
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.removeAttribute('src');
        }
        setPlayingAudioId(null);
    };

    useEffect(() => {
        return () => {
            stopAudioPlayback();
        };
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        window.localStorage.setItem('cpis_tts_provider', ttsProvider);
    }, [ttsProvider]);

    // Resizable Panels State
    const [sidebarWidth, setSidebarWidth] = useState(288); // 18rem = 288px
    const [explanationWidth, setExplanationWidth] = useState(400);
    const [isDraggingSidebar, setIsDraggingSidebar] = useState(false);
    const [isDraggingExplanation, setIsDraggingExplanation] = useState(false);

    // AWS Stack Health State
    const [stackHealth, setStackHealth] = useState(null);

    // Fetch stack health & saved chats on load, and load a preloaded chat if navigating from Learn page
    useEffect(() => {
        fetchWithAuth('/api/ai/health/stack')
            .then(res => res.json())
            .then(data => setStackHealth(data))
            .catch(err => console.error("Failed to fetch stack health:", err));

        fetchWithAuth('/api/ai/chats')
            .then(res => res.json())
            .then(data => setSavedChats(data.chats || []))
            .catch(err => console.error("Failed to fetch chats:", err));

        // If navigated with a preloaded chat from Learn page
        if (location.state?.loadChat) {
            const c = location.state.loadChat;
            setChatId(c.id);
            if (c.messages && c.messages.length > 0) {
                setMessages(c.messages);
            } else {
                // Must fetch the full chat details because the listing api doesn't return messages
                fetchWithAuth(`/api/ai/chats/${c.id}`)
                    .then(res => res.json())
                    .then(data => {
                        if (data.chat && data.chat.messages) {
                            setMessages(data.chat.messages);
                        }
                    })
                    .catch(e => console.error("Failed to fetch preloaded chat history", e));
            }
        }

        // If navigated with a quick-start prompt from Learn page
        if (location.state?.initialPrompt) {
            setInputValue(location.state.initialPrompt + (location.state.initialPrompt.includes('code') ? ':\n\n' : ' '));
            // Clear the state so it doesn't re-trigger on refresh
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    // Track generated title per chat session
    const chatTitleRef = useRef('');

    // Auto-scroll state
    const [showScrollButton, setShowScrollButton] = useState(false);
    const scrollContainerRef = useRef(null);

    const stackServiceItems = [
        { key: 's3', label: `S3 (${stackHealth?.results?.s3?.bucketCount || 0})` },
        { key: 'dynamodb', label: 'DynamoDB' },
        { key: 'lambda', label: 'Lambda' },
        { key: 'apigateway', label: 'API Gateway' },
        { key: 'translate', label: 'Translate' },
        { key: 'transcribe', label: 'Transcribe' },
        { key: 'bedrock', label: 'Bedrock' },
        { key: 'polly', label: 'Polly' },
        { key: 'sarvam', label: 'Sarvam' },
        { key: 'ses', label: 'SES' }
    ];

    const getServiceStatusTone = (status) => {
        if (status === 'connected' || status === 'ready') {
            return 'bg-emerald-500';
        }
        if (status === 'limited' || status === 'not_configured' || status === 'needs_verification') {
            return 'bg-amber-500';
        }
        return 'bg-rose-500';
    };

    // Auto-save chat to DynamoDB whenever messages change
    useEffect(() => {
        if (messages.length === 0) return;
        const debounce = setTimeout(async () => {
            try {
                // Generate AI title after first AI response (user + assistant = 2 messages)
                if (messages.length >= 2 && !chatTitleRef.current) {
                    try {
                        const titleRes = await fetchWithAuth('/api/ai/summarize-title', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ messages: messages.slice(0, 4) })
                        });
                        const titleData = await titleRes.json();
                        chatTitleRef.current = titleData.title || messages[0]?.content?.substring(0, 40);
                    } catch {
                        chatTitleRef.current = messages[0]?.content?.substring(0, 40) || 'Conversation';
                    }
                }

                const title = chatTitleRef.current || messages[0]?.content?.substring(0, 40) || 'Conversation';

                await fetchWithAuth('/api/ai/chats', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: chatId, title, messages, timestamp: new Date().toISOString() })
                });

                // Refresh sidebar chat list locally without network roundtrips to prevent race conditions reviving deleted chats
                setSavedChats(prev => {
                    const exists = prev.find(c => c.id === chatId);
                    let updatedList;
                    if (exists) {
                        updatedList = prev.map(c => c.id === chatId ? { ...c, title, timestamp: new Date().toISOString(), messageCount: messages.length } : c);
                    } else {
                        updatedList = [{ id: chatId, title, timestamp: new Date().toISOString(), messageCount: messages.length }, ...prev];
                    }
                    // Sort by latest timestamp descending
                    return updatedList.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
                });
            } catch (err) {
                console.error('Auto-save failed:', err);
            }
        }, 1500);
        return () => clearTimeout(debounce);
    }, [messages, chatId]);

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (isDraggingSidebar) {
                let newWidth = e.clientX;
                if (newWidth < 240) newWidth = 240;
                if (newWidth > 600) newWidth = 600;
                setSidebarWidth(newWidth);
            } else if (isDraggingExplanation) {
                let newWidth = window.innerWidth - e.clientX;
                if (newWidth < 300) newWidth = 300;
                if (newWidth > 800) newWidth = 800;
                setExplanationWidth(newWidth);
            }
        };

        const handleMouseUp = () => {
            setIsDraggingSidebar(false);
            setIsDraggingExplanation(false);
        };

        if (isDraggingSidebar || isDraggingExplanation) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'col-resize';
        } else {
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
        };
    }, [isDraggingSidebar, isDraggingExplanation]);

    const resizeImage = (file, maxWidth = 1024, maxHeight = 1024) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new window.Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > maxWidth) {
                            height *= maxWidth / width;
                            width = maxWidth;
                        }
                    } else {
                        if (height > maxHeight) {
                            width *= maxHeight / height;
                            height = maxHeight;
                        }
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL(file.type));
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    };

    const handleSendMessage = async () => {
        if (!inputValue.trim() || isLoading) return;

        const currentInput = inputValue;
        const currentAttachments = [...pendingAttachments];

        const userMsg = { id: Date.now().toString(), role: 'user', content: currentInput };
        const mentorMsgId = (Date.now() + 1).toString();

        setMessages(prev => [...prev, userMsg]);
        setInputValue('');
        setPendingAttachments([]);
        setIsLoading(true);

        // Stop any active transcription
        if (isTranscribing) {
            window.speechRecognitionInstance?.stop();
            setIsTranscribing(false);
        }

        try {
            const response = await fetchWithAuth('/api/ai/chat/stream', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    message: userMsg.content,
                    history: messages,
                    attachments: currentAttachments.map(a => ({
                        type: a.type,
                        name: a.name,
                        content: a.type === 'image' ? a.content.split(',')[1] : a.content,
                        format: a.format
                    }))
                })
            });

            if (!response.ok) throw new Error('Stream request failed');

            // Add empty mentor message that we'll progressively fill
            let streamedSources = [];
            setMessages(prev => [...prev, {
                id: mentorMsgId, role: 'mentor', content: '', sources: []
            }]);

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let accumulated = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const text = decoder.decode(value, { stream: true });
                const lines = text.split('\n');

                for (const line of lines) {
                    if (!line.startsWith('data: ')) continue;
                    const payload = line.slice(6);

                    if (payload === '[DONE]') break;

                    try {
                        const parsed = JSON.parse(payload);

                        if (parsed.sources) {
                            streamedSources = parsed.sources;
                            continue;
                        }

                        if (parsed.chunk) {
                            accumulated += parsed.chunk;
                            // Update the mentor message in-place
                            setMessages(prev => prev.map(msg =>
                                msg.id === mentorMsgId
                                    ? { ...msg, content: accumulated, sources: streamedSources }
                                    : msg
                            ));
                        }

                        if (parsed.error) {
                            console.warn('Stream error from server:', parsed.error);
                        }
                    } catch {
                        // Skip malformed SSE lines
                    }
                }
            }

            mentorMsgCount.current += 1;

            // Final update to ensure sources are attached
            if (streamedSources.length > 0) {
                setMessages(prev => prev.map(msg =>
                    msg.id === mentorMsgId
                        ? { ...msg, sources: streamedSources }
                        : msg
                ));
            }
        } catch (error) {
            console.error("Chat stream error, falling back to non-stream:", error);
            // Fallback to non-streaming endpoint
            try {
                const response = await fetchWithAuth('/api/ai/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: userMsg.content,
                        history: messages,
                        attachments: currentAttachments.map(a => ({
                            type: a.type,
                            name: a.name,
                            content: a.type === 'image' ? a.content.split(',')[1] : a.content,
                            format: a.format
                        }))
                    })
                });
                if (!response.ok) throw new Error('Fallback failed');
                const data = await response.json();
                setMessages(prev => {
                    // Remove the empty streaming placeholder if it exists
                    const filtered = prev.filter(m => m.id !== mentorMsgId);
                    return [...filtered, {
                        id: mentorMsgId, role: 'mentor',
                        content: data.reply, sources: data.sources || []
                    }];
                });
                mentorMsgCount.current += 1;
            } catch (fallbackError) {
                console.error("Fallback also failed:", fallbackError);
                setMessages(prev => {
                    const filtered = prev.filter(m => m.id !== mentorMsgId);
                    return [...filtered, {
                        id: mentorMsgId, role: 'mentor',
                        content: "Sorry, I am having trouble connecting to Cognitia AI right now. Please check the backend."
                    }];
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); // Always prevent to manage the "Double Enter" window

            const now = Date.now();
            if (now - lastEnterRef.current < 400) {
                // Double enter detected - SEND IMMEDIATELY
                if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
                handleSendMessage();
                lastEnterRef.current = 0;
            } else {
                // First enter - START WINDOW
                lastEnterRef.current = now;
                if (enterTimerRef.current) clearTimeout(enterTimerRef.current);

                enterTimerRef.current = setTimeout(() => {
                    // Only one enter detected - INSERT NEWLINE
                    setInputValue(prev => prev + '\n');
                    lastEnterRef.current = 0;
                }, 250);
            }
        } else if (e.key === 'Enter' && e.shiftKey) {
            // Shift+Enter still works for immediate newline
            lastEnterRef.current = 0;
            if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
        }
    };

    const handlePlayAudio = async (text, messageId, forceLang = null) => {
        let sessionId = null;
        try {
            // Check if currently playing this exact message via Polly
            if (playingAudioId === messageId && !audioRef.current.paused) {
                stopAudioPlayback();
                return;
            }
            // Check if currently playing via Web Speech API
            if (playingAudioId === messageId && window.speechSynthesis.speaking) {
                stopAudioPlayback();
                return;
            }

            // Stop any in-flight playback before starting a fresh session.
            stopAudioPlayback();
            sessionId = audioSessionRef.current;

            setPlayingAudioId(messageId);
            const langToUse = forceLang || activeExplanation?.lang || 'English';
            const requestedProvider = resolveRequestedTtsProvider(langToUse);
            const isEnglishVoice = String(langToUse).toLowerCase() === 'english';
            const segmentLimit = isEnglishVoice ? 1200 : 850;
            const segments = splitTextForTts(text, segmentLimit);

            if (!segments.length) {
                throw new Error('No valid text content found for TTS');
            }

            if (ttsProvider === 'sarvam' && requestedProvider !== 'sarvam') {
                showToast(`Sarvam supports Indian languages. Using AWS Polly for ${langToUse}.`, 'info');
            }
            if (ttsProvider === 'polly' && requestedProvider !== 'polly') {
                showToast(`AWS Polly does not support ${langToUse}. Using Sarvam instead.`, 'warning');
            }

            const controller = new AbortController();
            audioAbortRef.current = controller;
            let fallbackNoticeShown = false;
            let retryNoticeShown = false;

            const playAudioBase64 = (audioBase64, mimeType = 'audio/mpeg') => new Promise((resolve, reject) => {
                if (audioSessionRef.current !== sessionId) {
                    resolve();
                    return;
                }

                const binaryString = window.atob(audioBase64);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }

                const blob = new Blob([bytes], { type: mimeType });
                const url = URL.createObjectURL(blob);
                audioRef.current.src = url;
                audioRef.current.loop = false;

                const cleanup = () => {
                    audioRef.current.onended = null;
                    audioRef.current.onerror = null;
                    audioRef.current.onpause = null;
                    URL.revokeObjectURL(url);
                };

                audioRef.current.onended = () => {
                    cleanup();
                    resolve();
                };
                audioRef.current.onerror = () => {
                    cleanup();
                    reject(new Error('Failed to play generated audio'));
                };
                audioRef.current.onpause = () => {
                    if (audioSessionRef.current !== sessionId) {
                        cleanup();
                        resolve();
                    }
                };

                const playPromise = audioRef.current.play();
                if (playPromise !== undefined) {
                    playPromise.catch(err => {
                        cleanup();
                        reject(err);
                    });
                }
            });

            for (let i = 0; i < segments.length; i++) {
                if (audioSessionRef.current !== sessionId) break;

                let data = null;
                let effectiveProvider = requestedProvider;
                let response = await fetchWithAuth('/api/ai/tts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ text: segments[i], lang: langToUse, provider: effectiveProvider }),
                    signal: controller.signal
                });

                data = await response.json().catch(() => ({}));

                if (!response.ok && effectiveProvider !== 'polly' && isPollySupportedLanguage(langToUse)) {
                    effectiveProvider = 'polly';
                    response = await fetchWithAuth('/api/ai/tts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ text: segments[i], lang: langToUse, provider: 'polly' }),
                        signal: controller.signal
                    });
                    data = await response.json().catch(() => ({}));

                    if (response.ok && !retryNoticeShown) {
                        retryNoticeShown = true;
                        showToast('Primary voice engine failed for this segment. Retried with AWS Polly.', 'warning');
                    }
                }

                if (!response.ok) {
                    throw new Error(data?.error || `TTS failed on segment ${i + 1}`);
                }
                if (!data.audioBase64) {
                    throw new Error(`Invalid audio response format on segment ${i + 1}`);
                }

                setLastVoiceProvider(data.provider || requestedProvider);
                if (data.providerFallback && !fallbackNoticeShown) {
                    fallbackNoticeShown = true;
                    showToast('Sarvam voice was unavailable for this segment. Switched to AWS Polly.', 'warning');
                }
                await playAudioBase64(data.audioBase64, data.audioMime || 'audio/mpeg');
            }
        } catch (error) {
            if (error?.name !== 'AbortError') {
                console.error("Audio error:", error);
                showToast('Voice playback failed. Check the selected voice engine and backend health.', 'error');
            }
        } finally {
            if (sessionId && audioSessionRef.current === sessionId) {
                audioAbortRef.current = null;
                setPlayingAudioId(null);
            }
        }
    };

    const handleGesture = (gesture) => {
        // Map common MediaPipe categories to useful text
        const map = {
            'Thumb_Up': 'Yes! 👍',
            'Thumb_Down': 'No! 👎',
            'Open_Palm': 'Stop! ✋',
            'Closed_Fist': 'Ready ✊',
            'Victory': 'Peace ✌️',
            'ILoveYou': 'I love you 🤟',
            'Letter_A': 'A',
            'Letter_B': 'B',
            'Letter_C': 'C',
            'Letter_D': 'D',
            'Letter_E': 'E',
            'Letter_F': 'F',
            'Letter_G': 'G',
            'Letter_H': 'H',
            'Letter_I': 'I',
            'Letter_L': 'L',
            'Letter_O': 'O',
            'Letter_P': 'P',
            'Letter_Q': 'Q',
            'Letter_R': 'R',
            'Letter_S': 'S',
            'Letter_U': 'U',
            'Letter_V': 'V',
            'Letter_W': 'W',
            'Letter_X': 'X',
            'Letter_Y': 'Y',
            'Number_3': '3',
            'Number_5': '5',
            'Number_6': '6',
            'Number_7': '7',
            'Number_8': '8',
            'Action_Space': 'SPACE',
            'Action_Backspace': 'BACKSPACE'
        };
        const textToAppend = map[gesture] || gesture;

        setInputValue(prev => {
            if (textToAppend === 'BACKSPACE') {
                return prev ? prev.slice(0, -1) : '';
            }
            if (textToAppend === 'SPACE') {
                // don't append multiple spaces
                return prev && prev[prev.length - 1] !== ' ' ? `${prev} ` : prev;
            }
            if (!prev) return textToAppend;
            if (textToAppend.length === 1 && prev.length > 0 && prev[prev.length - 1] !== ' ') {
                return `${prev}${textToAppend}`;
            }
            return `${prev} ${textToAppend}`;
        });
    };

    const handleAction = async (actionType, content) => {
        setIsExplanationOpen(true);
        setIsExplanationLoading(true);
        setActiveExplanation({ type: actionType, sourceText: content, result: '' });

        let prompt = '';
        if (actionType === 'translate') {
            prompt = `Translate the following text into German, Spanish, and French. Present it clearly:\n\n${content}`;
        } else if (actionType === 'explain') {
            prompt = `You are a patient senior engineer breaking down a concept for a junior developer. Given the following AI response (which may contain code and explanations), produce a DEEP DIVE breakdown that adds genuine value beyond the original response.

Structure your response EXACTLY like this:

## [ICON:Brain] Core Concept in One Line
One sentence that captures the fundamental idea.

## [ICON:FileText] Line-by-Line Code Walkthrough
Go through EVERY important line of code and explain what it does and WHY — not just what, but the reasoning behind each decision. Use inline code formatting.

## [ICON:RefreshCw] Visual Dry Run
Pick a concrete example. Show ONE row per iteration. Do NOT put raw code like \`nums[left] <= nums[mid]\` in columns — use plain English reasoning instead. You MUST format this as a strict standard Markdown table:

| Iteration | \`left\` | \`right\` | \`mid\` | \`nums[mid]\` | What Happened (plain English) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | 0 | 6 | 3 | 7 | Left half [4,5,6,7] is sorted. Target 0 is NOT in [4..7], so search right half → left=4 |

Max 5 rows. End with one sentence stating the final answer.

## [ICON:AlertTriangle] Common Mistakes & Edge Cases
List 3-4 specific pitfalls beginners fall into with this pattern, and how to avoid them.

## [ICON:Link] When to Use This Pattern
Explain real-world scenarios where this technique applies, and when NOT to use it.

## [ICON:Zap] Quick Reference
A concise cheat-sheet summary (5 bullet points max) that a student can glance at for revision.

IMPORTANT RULES: 
1. Do NOT repeat the original explanation. Add NEW insights. Be specific, not generic.
2. You MUST use the exact literal strings like \`[ICON:Brain]\` in your headings. DO NOT use actual emojis anywhere in your response.

Original AI response to break down:
${content}`;

        } else if (actionType === 'asl') {
            // Instant local render for ASL simulated spelling
            setIsExplanationLoading(false);
            setActiveExplanation({ type: actionType, sourceText: content, result: content });
            return;
        }

        try {
            const endpoint = actionType === 'translate'
                ? '/api/ai/translate'
                : '/api/ai/chat';

            const body = actionType === 'translate'
                ? { text: content } // Note: actionType='translate' handles the default prompt legacy logic if ever called directly
                : { message: prompt, history: [] };

            const response = await fetchWithAuth(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (!response.ok) throw new Error('Action Failed');
            const data = await response.json();
            setActiveExplanation({ type: actionType, sourceText: content, result: data.reply || data.result });
        } catch (error) {
            console.error("Action error:", error);
            setActiveExplanation({ type: actionType, sourceText: content, result: "Failed to load response." });
        } finally {
            setIsExplanationLoading(false);
        }
    };

    const handleSaveNote = async () => {
        if (!activeExplanation || isSavingNote) return;
        setIsSavingNote(true);
        try {
            const response = await fetchWithAuth('/api/ai/notes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: `AI Mentor - ${activeExplanation.type.toUpperCase()}`,
                    content: activeExplanation.result
                })
            });
            if (!response.ok) throw new Error("Save Failed");

            setNoteSaved(true);
            showToast('Note saved successfully!');
            setTimeout(() => setNoteSaved(false), 2000);
        } catch (error) {
            console.error("Save Note Error:", error);
            showToast('Failed to save note. Please check connection.', 'error');
        } finally {
            setIsSavingNote(false);
        }
    };

    const handleHeaderTranslate = async (langCode, langLabel) => {
        setIsOptionsOpen(false);
        setShowTranslatePicker(false);
        if (messages.length === 0) return;
        const lastMessage = [...messages].reverse().find(m => m.role === 'mentor');
        const contentToProcess = lastMessage ? lastMessage.content : messages.map(m => m.content).join('\n');
        setIsExplanationLoading(true);
        setIsExplanationOpen(true);
        setActiveExplanation({ type: 'translate', lang: langLabel, sourceText: contentToProcess, result: '', speechText: '' });
        try {
            const response = await fetchWithAuth('/api/ai/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: contentToProcess, targetLang: langCode })
            });

            if (!response.ok) {
                throw new Error(`API returned status: ${response.status}`);
            }

            const data = await response.json();
            setActiveExplanation({
                type: 'translate',
                sourceText: contentToProcess,
                result: data.reply || data.result,
                speechText: data.speechText || data.reply || data.result,
                lang: langLabel
            });
        } catch (error) {
            console.error("Header Translate Error:", error);
            setActiveExplanation({ type: 'translate', sourceText: contentToProcess, result: 'Translation failed.', speechText: 'Translation failed.' });
        } finally {
            setIsExplanationLoading(false);
        }
    };

    const handleMessageTranslate = async (langCode, langLabel, content) => {
        setTranslateMessageId(null);
        setIsExplanationLoading(true);
        setIsExplanationOpen(true);
        setActiveExplanation({ type: 'translate', lang: langLabel, sourceText: content, result: '', speechText: '' });
        try {
            const response = await fetchWithAuth('/api/ai/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: content, targetLang: langCode })
            });

            if (!response.ok) {
                throw new Error(`API returned status: ${response.status}`);
            }

            const data = await response.json();
            setActiveExplanation({
                type: 'translate',
                sourceText: content,
                result: data.reply || data.result,
                speechText: data.speechText || data.reply || data.result,
                lang: langLabel
            });
        } catch (error) {
            console.error("Message Translate Error:", error);
            setActiveExplanation({ type: 'translate', sourceText: content, result: 'Translation failed.', speechText: 'Translation failed.' });
        } finally {
            setIsExplanationLoading(false);
        }
    };

    const handleHeaderReadAloud = () => {
        setIsOptionsOpen(false);
        const lastMentorMessage = [...messages].reverse().find(m => m.role === 'mentor');
        if (lastMentorMessage) {
            handlePlayAudio(lastMentorMessage.content, lastMentorMessage.id, 'English');
        } else {
            showToast('No mentor message to read aloud yet.', 'error');
        }
    };

    const handlePinConversation = async () => {
        setIsOptionsOpen(false);
        if (messages.length === 0) return;
        try {
            await fetchWithAuth(`/api/ai/chats/${chatId}/pin`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isPinned: true })
            });
            // Refresh chat list
            const res = await fetchWithAuth('/api/ai/chats');
            const data = await res.json();
            setSavedChats(data.chats || []);
            showToast('Conversation pinned to dashboard!');
        } catch (err) {
            console.error('Pin failed:', err);
            showToast('Failed to pin conversation.', 'error');
        }
    };

    const handleGenerateQuiz = async () => {
        setIsOptionsOpen(false);
        if (messages.length === 0) return;
        const text = messages.map(m => `${m.role}: ${m.content}`).join('\n');
        const sourceTitle = chatTitleRef.current || messages[0]?.content?.substring(0, 40) || 'Conversation';
        showToast('Forging your quiz...', 'warning');
        try {
            const res = await fetchWithAuth('/api/ai/quiz/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ source: 'custom', topic: text, sourceTitle }),
                timeoutMs: 45000
            });
            let data = {};
            try {
                data = await res.json();
            } catch {
                data = {};
            }
            if (res.ok && data.success && data.quiz) {
                showToast('Quiz generated successfully!');
                navigate('/dashboard', { state: { activeQuiz: true, quizData: data.quiz } });
            } else {
                throw new Error(data.error || `Failed to generate quiz (${res.status})`);
            }
        } catch (err) {
            console.error('Quiz generation failed:', err);
            showToast(err.message || 'Failed to generate quiz.', 'error');
        }
    };

    const handleLoadChat = async (chat) => {
        setChatId(chat.id);
        chatTitleRef.current = chat.title || ''; // Fix title leakage across chat sessions
        if (window.innerWidth < 1024) setIsSidebarOpen(false);
        setActiveExplanation(null);

        // If the chat object already has messages (e.g. from location.state pre-load), use them immediately
        if (chat.messages && chat.messages.length > 0) {
            setMessages(chat.messages);
            return;
        }

        // Otherwise, lazy-load the messages from the backend
        try {
            setIsLoading(true);
            setMessages([]); // Clear while loading
            const res = await fetchWithAuth(`/api/ai/chats/${chat.id}`);
            const data = await res.json();
            if (data.chat && data.chat.messages) {
                chatTitleRef.current = data.chat.title || chat.title || ''; // Double ensure title is synced with history
                setMessages(data.chat.messages);
            }
        } catch (err) {
            console.error("Failed to load chat history:", err);
            showToast('Failed to load chat history', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const handleNewChat = () => {
        setChatId(Date.now().toString());
        setMessages([]);
        setActiveExplanation(null);
        chatTitleRef.current = ''; // Reset title for new chat
    };

    const handleDeleteChat = async (e, id) => {
        e.stopPropagation();
        setConfirmModal({
            title: 'Delete Conversation',
            message: 'This conversation will be permanently deleted. This action cannot be undone.',
            icon: 'delete',
            confirmText: 'Delete',
            confirmColor: 'bg-red-500 hover:bg-red-600',
            onConfirm: async () => {
                try {
                    await fetchWithAuth(`/api/ai/chats/${id}`, { method: 'DELETE' });
                    setSavedChats(prev => prev.filter(c => c.id !== id));
                    if (chatId === id) { setChatId(Date.now().toString()); setMessages([]); chatTitleRef.current = ''; }
                    showToast('Conversation deleted');
                } catch (err) { console.error('Delete failed:', err); showToast('Failed to delete', 'error'); }
                setConfirmModal(null);
            }
        });
    };

    const handleArchiveChat = async (e, id) => {
        e.stopPropagation();
        setConfirmModal({
            title: 'Archive Conversation',
            message: 'This conversation will be archived and hidden from your chat list.',
            icon: 'archive',
            confirmText: 'Archive',
            confirmColor: 'bg-amber-500 hover:bg-amber-600',
            onConfirm: async () => {
                try {
                    await fetchWithAuth(`/api/ai/chats/${id}/archive`, { method: 'PUT' });
                    setSavedChats(prev => prev.filter(c => c.id !== id));
                    if (chatId === id) { setChatId(Date.now().toString()); setMessages([]); chatTitleRef.current = ''; }
                    showToast('Conversation archived');
                } catch (err) { console.error('Archive failed:', err); showToast('Failed to archive', 'error'); }
                setConfirmModal(null);
            }
        });
    };

    const handlePlayExplanationAudio = () => {
        if (!activeExplanation?.result) return;
        handlePlayAudio(activeExplanation.speechText || activeExplanation.result, 'explanation-panel');
    };

    const handleOpenCodeStudio = () => {
        const latestMentor = [...messages].reverse().find(msg => msg.role === 'mentor');
        const seedPrompt = activeExplanation?.result || latestMentor?.content || '';
        navigate('/ai-mentor/code-studio', {
            state: {
                seedPrompt,
                sourceText: activeExplanation?.sourceText || ''
            }
        });
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const resizedDataUrl = await resizeImage(file);
            setPendingAttachments(prev => [...prev, {
                id: Date.now().toString(),
                type: 'image',
                name: file.name,
                content: resizedDataUrl,
                format: file.type.split('/')[1] || 'png',
                preview: resizedDataUrl
            }]);
        } catch (err) {
            console.error('Image processing error:', err);
            showToast('Failed to process image', 'error');
        }
        if (imageInputRef.current) imageInputRef.current.value = '';
    };

    const handleShareChat = async () => {
        setIsOptionsOpen(false);
        if (messages.length === 0) return;
        try {
            const res = await fetchWithAuth(`/api/ai/chats/${chatId}/share`, { method: 'POST' });
            const data = await res.json();
            const url = `${window.location.origin}/shared/${data.token}`;
            await navigator.clipboard.writeText(url);
            showToast('Link copied to clipboard!');
        } catch (err) {
            console.error('Share failed:', err);
        }
    };

    const handleGenerateFlashcards = async () => {
        setIsOptionsOpen(false);
        if (messages.length === 0) return;
        const text = messages.map(m => `${m.role}: ${m.content}`).join('\n');
        const deck = chatTitleRef.current || messages[0]?.content?.substring(0, 40) || 'Conversation';
        showToast('Generating flashcards...', 'warning');
        try {
            const res = await fetchWithAuth('/api/ai/flashcards/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, deck })
            });
            let data = {};
            try {
                data = await res.json();
            } catch {
                data = {};
            }
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to generate flashcards (${res.status})`);
            }
            showToast(`${data.flashcards?.length || 0} flashcards created! Navigating to Explore...`);
            setTimeout(() => {
                navigate('/dashboard', { state: { activeNav: 'explore' } });
            }, 1000);
        } catch (err) {
            console.error('Flashcard generation failed:', err);
            showToast(err.message || 'Flashcard generation failed', 'error');
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const textContent = await file.text();
            setPendingAttachments(prev => [...prev, {
                id: Date.now().toString(),
                type: 'file',
                name: file.name,
                content: textContent,
                format: 'text'
            }]);
        } catch (error) {
            console.error("File read error", error);
            showToast('Failed to read file', 'error');
        } finally {
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleRecording = async () => {
        if (isRecording) {
            mediaRecorderRef.current?.stop();
            setIsRecording(false);
            return;
        }

        if (!ensureSecureMediaContext('Microphone')) {
            return;
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            showToast('Microphone API is unavailable in this browser.', 'error');
            return;
        }

        try {
            console.log('Starting MediaRecorder fallback...');
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };

            mediaRecorder.onstop = async () => {
                console.log('MediaRecorder stopped. Preparing to send to backend...');
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = async () => {
                    const base64Audio = reader.result.split(',')[1];
                    showToast('Transcribing audio via cloud...', 'info');
                    try {
                        const response = await fetchWithAuth('/api/ai/transcribe', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({ audio: base64Audio, mimeType: 'audio/webm' })
                        });
                        const data = await response.json();

                        if (data.success && data.jobId) {
                            const jobId = data.jobId;
                            let attempts = 0;
                            const pollInterval = setInterval(async () => {
                                attempts++;
                                if (attempts > 30) {
                                    clearInterval(pollInterval);
                                    showToast('Transcription timed out.', 'error');
                                    setIsRecording(false);
                                    return;
                                }

                                try {
                                    const statusResponse = await fetchWithAuth(`/api/ai/transcribe/status/${jobId}`);
                                    const statusData = await statusResponse.json();

                                    if (statusData.status === 'COMPLETED') {
                                        clearInterval(pollInterval);
                                        setInputValue(prev => prev + (prev && !prev.endsWith(' ') ? ' ' : '') + statusData.text);
                                        showToast('Voice processed!', 'success');
                                        setIsRecording(false);
                                    } else if (statusData.status === 'FAILED') {
                                        clearInterval(pollInterval);
                                        showToast('Cloud transcription failed.', 'error');
                                        setIsRecording(false);
                                    }
                                } catch (err) {
                                    console.error('Polling error:', err);
                                }
                            }, 2000);
                        } else {
                            showToast(data.message || 'Failed to start transcription.', 'error');
                            setIsRecording(false);
                        }
                    } catch (err) {
                        console.error('Backend transcribe error:', err);
                        showToast('Voice processing failed.', 'error');
                        setIsRecording(false);
                    }
                };
                reader.readAsDataURL(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
            showToast('Cloud Recording active...', 'info');
        } catch (err) {
            console.error('MediaRecorder error:', err);
            if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
                showToast(isSecureMediaContext ? 'Microphone permission denied. Enable it in browser site settings.' : 'Microphone requires HTTPS.', 'error');
            } else {
                showToast('Microphone access failed. Check your device and browser settings.', 'error');
            }
        }
    };

    const handleTranscribe = async () => {
        if (isTranscribing) {
            window.speechRecognitionInstance?.stop();
            setIsTranscribing(false);
            return;
        }

        if (isRecording) {
            setTimeout(() => handleRecording(), 300);
            return;
        }

        if (!ensureSecureMediaContext('Microphone')) {
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setTimeout(() => handleRecording(), 300);
            return;
        }

        const recognition = new SpeechRecognition();
        window.speechRecognitionInstance = recognition;

        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.interimResults = true;

        recognition.onstart = () => {
            setIsTranscribing(true);
            showToast('Listening...', 'info');
        };

        recognition.onresult = (event) => {
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    setInputValue(prev => prev + (prev && !prev.endsWith(' ') ? ' ' : '') + transcript);
                }
            }
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            setIsTranscribing(false);

            if (event.error === 'network') {
                showToast('Google Voice unavailable. Switching to Cloud Recording...', 'warning');
                setTimeout(() => handleRecording(), 300);
            } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                showToast('Microphone permission blocked. Enable it in browser site settings.', 'error');
            } else if (event.error !== 'aborted') {
                showToast(`Voice error: ${event.error}`, 'error');
            }
        };

        recognition.onend = () => {
            setIsTranscribing(false);
        };

        try {
            recognition.start();
        } catch (err) {
            console.error('Recognition start error:', err);
            setTimeout(() => handleRecording(), 300);
        }
    };

    const handleToggleSignLanguage = () => {
        if (isSignLanguageMode) {
            setIsSignLanguageMode(false);
            return;
        }
        if (!ensureSecureMediaContext('Camera')) {
            return;
        }
        if (!navigator.mediaDevices?.getUserMedia) {
            showToast('Camera API is unavailable in this browser.', 'error');
            return;
        }
        setIsSignLanguageMode(true);
    };

    // Auto-scroll mechanics
    // Auto-scroll mechanics with custom easing for premium feel
    const scrollToBottom = () => {
        if (!scrollContainerRef.current) return;

        const container = scrollContainerRef.current;
        const targetScrollTop = container.scrollHeight - container.clientHeight;
        const startScrollTop = container.scrollTop;
        const distance = targetScrollTop - startScrollTop;
        const duration = 800; // ms
        let startTime = null;

        const easeInOutCubic = (t) => {
            return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        };

        const animation = (currentTime) => {
            if (startTime === null) startTime = currentTime;
            const timeElapsed = currentTime - startTime;
            const progress = Math.min(timeElapsed / duration, 1);

            container.scrollTop = startScrollTop + (distance * easeInOutCubic(progress));

            if (timeElapsed < duration) {
                requestAnimationFrame(animation);
            }
        };

        requestAnimationFrame(animation);
    };

    useEffect(() => {
        if (!showScrollButton) {
            scrollToBottom();
        }
    }, [messages, isTranscribing, isLoading, showScrollButton]);

    const handleScroll = (e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.target;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
        setShowScrollButton(!isNearBottom);
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="h-screen w-full bg-[#fafafa] dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-sans flex overflow-hidden selection:bg-indigo-200 dark:selection:bg-indigo-800 fixed inset-0 z-0 relative transition-colors duration-500"
        >
            {/* Ambient Backgrounds */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-200/30 dark:bg-indigo-900/25 rounded-full pointer-events-none -z-10" aria-hidden="true" />
            <div className="absolute bottom-[-10%] right-[10%] w-[50%] h-[50%] bg-purple-200/25 dark:bg-purple-900/20 rounded-full pointer-events-none -z-10" aria-hidden="true" />
            {/* Sliding Panel (Sidebar) */}
            <AnimatePresence>
                {isSidebarOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsSidebarOpen(false)}
                            className="absolute inset-0 liquid-glass liquid-glass z-40 lg:hidden"
                        />
                        <motion.div
                            initial={window.innerWidth < 1024 ? { x: '-100%' } : { width: 0, opacity: 0 }}
                            animate={window.innerWidth < 1024 ? { x: 0 } : { width: sidebarWidth, opacity: 1 }}
                            exit={window.innerWidth < 1024 ? { x: '-100%' } : { width: 0, opacity: 0 }}
                            transition={{ duration: isDraggingSidebar ? 0 : 0.4, ease: "easeInOut" }}
                            className="absolute lg:relative h-full bg-white dark:bg-slate-900 theme-border-r shadow-[4px_0_24px_rgba(0,0,0,0.02)] dark:shadow-[4px_0_24px_rgba(0,0,0,0.15)] flex flex-col z-50 shrink-0 overflow-hidden"
                        >
                            <div style={{ width: window.innerWidth < 1024 ? 288 : sidebarWidth }} className="h-full flex flex-col shrink-0">
                                <div className="p-4 flex items-center justify-between theme-border-b shrink-0">
                                    <button
                                        onClick={() => goBackOrFallback('/dashboard')}
                                        className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white text-sm font-semibold transition-colors shrink-0"
                                    >
                                        <ArrowLeft className="w-4 h-4" /> <span className="truncate">Dashboard</span>
                                    </button>
                                    <button
                                        onClick={() => setIsSidebarOpen(false)}
                                        className="p-2 text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white rounded-lg transition-colors shrink-0"
                                    >
                                        <PanelLeftClose className="w-4 h-4 hidden lg:block" />
                                        <X className="w-4 h-4 lg:hidden" />
                                    </button>
                                </div>

                                <div className="p-4 flex-1 overflow-y-auto slim-scrollbar">
                                    <button onClick={handleNewChat} className="w-full flex items-center justify-center gap-2 py-3 bg-purple-50 dark:liquid-glass text-purple-700 dark:text-purple-300 font-semibold rounded-xl hover:bg-purple-100 dark:hover:liquid-glass transition-colors border border-purple-100 dark:border-purple-800/50 mb-6">
                                        <MessageSquare className="w-4 h-4" /> New Chat
                                    </button>

                                    <div className="space-y-6">
                                        {savedChats.filter(c => c.isPinned).length > 0 && (
                                            <div>
                                                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-3 px-2 flex items-center gap-1"><Pin className="w-3 h-3" /> Pinned</h3>
                                                <div className="flex flex-col gap-1">
                                                    {savedChats.filter(c => c.isPinned).map(chat => (
                                                        <div key={chat.id} className="group flex items-center gap-1 rounded-lg transition-colors hover:bg-slate-50 dark:hover:bg-slate-800">
                                                            <button onClick={() => handleLoadChat(chat)} className={`flex-1 text-left px-3 py-2 text-sm font-medium rounded-lg truncate transition-colors ${chat.id === chatId ? 'bg-purple-50 dark:liquid-glass text-purple-700 dark:text-purple-300' : 'text-slate-600 dark:text-slate-400'}`}>
                                                                📌 {chat.title}
                                                            </button>
                                                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
                                                                <button onClick={(e) => handleArchiveChat(e, chat.id)} className="p-1 text-slate-400 hover:text-amber-500 rounded transition-colors" title="Archive">
                                                                    <Archive className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button onClick={(e) => handleDeleteChat(e, chat.id)} className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors" title="Delete">
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        <div>
                                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-2">Previous Chats</h3>
                                            <div className="flex flex-col gap-1">
                                                {savedChats.length === 0 ? (
                                                    <p className="text-xs text-slate-400 px-3 py-2 italic">No saved chats yet.</p>
                                                ) : savedChats.filter(c => !c.isPinned).map(chat => (
                                                    <div key={chat.id} className="group flex items-center gap-1 rounded-lg transition-colors hover:bg-slate-50 dark:hover:bg-slate-800">
                                                        <button onClick={() => handleLoadChat(chat)} className={`flex-1 text-left px-3 py-2 text-sm font-medium rounded-lg truncate transition-colors ${chat.id === chatId ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200' : 'text-slate-600 dark:text-slate-400'}`}>
                                                            {chat.title}
                                                        </button>
                                                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
                                                            <button onClick={(e) => handleArchiveChat(e, chat.id)} className="p-1 text-slate-400 hover:text-amber-500 rounded transition-colors" title="Archive">
                                                                <Archive className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button onClick={(e) => handleDeleteChat(e, chat.id)} className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors" title="Delete">
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Stack Health Widget */}
                                {stackHealth && (
                                    <div className="mx-4 mb-4 p-3 bg-slate-50 dark:bg-slate-800 theme-border rounded-xl relative overflow-hidden shrink-0 mt-2">
                                        <div className="absolute top-0 right-0 p-1 opacity-20">
                                            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </div>
                                        <div className="flex items-center justify-between mb-2 relative z-10">
                                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">Cloud + Voice Health</h4>
                                            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${stackHealth.overallStatus === 'healthy' ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400' : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400'}`}>
                                                <div className={`w-1.5 h-1.5 rounded-full ${stackHealth.overallStatus === 'healthy' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></div>
                                                {stackHealth.overallStatus === 'healthy' ? 'ONLINE' : 'DEGRADED'}
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2 relative z-10">
                                            {stackHealth.totalServicesConnected || 0}/{stackHealth.totalServicesChecked || 0} services operational
                                        </p>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2 relative z-10">
                                            Voice: {getTtsProviderLabel(ttsProvider)} selected{lastVoiceProvider ? ` • Last used ${getTtsProviderLabel(lastVoiceProvider)}` : ''}
                                        </p>
                                        <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[10px] relative z-10">
                                            {stackServiceItems.map((service) => (
                                                <div key={service.key} className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${getServiceStatusTone(stackHealth.results?.[service.key]?.status)}`}></span>
                                                    {service.label}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="p-4 theme-border-t flex items-center gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0">
                                    <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">J</span>
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Jee</p>
                                        <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Settings</p>
                                    </div>
                                    <Settings className="w-4 h-4 text-slate-400 dark:text-slate-500 ml-auto" />
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* Main Wrapper */}
            <div className="flex-1 flex flex-col md:flex-row h-full relative z-10 w-full overflow-hidden bg-transparent">

                {/* Premium Resizer Handle for Sidebar */}
                {isSidebarOpen && (
                    <div
                        onMouseDown={() => setIsDraggingSidebar(true)}
                        className="hidden lg:flex w-2 relative cursor-col-resize z-40 shrink-0 group items-center justify-center -ml-1 mr-1"
                    >
                        <div className="absolute inset-y-0 -left-2 -right-2 bg-transparent"></div>
                        <div className={`w-1 h-8 rounded-full transition-all duration-300 delay-75 ${isDraggingSidebar ? 'bg-purple-500 scale-y-[1.5]' : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-purple-400 group-hover:scale-y-[1.5] group-hover:shadow-[0_0_12px_rgba(168,85,247,0.4)]'}`}></div>
                    </div>
                )}

                {/* Center Column: LLM Chat Area */}
                <div className="flex-1 flex flex-col h-full bg-transparent relative z-10 w-full min-w-0">

                    {/* Header bar */}
                    <header className="h-16 px-4 md:px-6 flex items-center justify-between theme-border-b liquid-glass dark:liquid-glass liquid-glass shrink-0 z-20">
                        <div className="flex items-center gap-3">
                            {!isSidebarOpen && (
                                <button
                                    onClick={() => setIsSidebarOpen(true)}
                                    className="p-2 -ml-2 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                >
                                    <Menu className="w-5 h-5" />
                                </button>
                            )}
                            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
                                AI Mentor
                                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-purple-100 dark:liquid-glass text-purple-600 dark:text-purple-300">v2.0</span>
                            </h2>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Explanation toggle */}
                            {!isExplanationOpen && (
                                <button
                                    onClick={() => setIsExplanationOpen(true)}
                                    className="p-2 flex text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors group relative"
                                >
                                    <BookOpen className="w-5 h-5" />
                                    <span className="absolute -bottom-8 right-0 px-2 py-1 bg-slate-800 text-white text-[10px] font-bold rounded opacity-0 shadow-lg group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[150]">Open Explanation</span>
                                </button>
                            )}

                            <div className="relative">
                                <button
                                    onClick={() => setIsOptionsOpen(!isOptionsOpen)}
                                    className="p-2 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                >
                                    <MoreHorizontal className="w-5 h-5" />
                                </button>

                                {/* Flyout Options Menu based on sketch */}
                                <AnimatePresence>
                                    {isOptionsOpen && (
                                        <>
                                            <div
                                                className="fixed inset-0 z-40"
                                                onClick={() => setIsOptionsOpen(false)}
                                            ></div>
                                            <motion.div
                                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                                className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)] theme-border py-2 z-[100] flex flex-col"
                                            >
                                                {/* Translate Language with Sub-picker */}
                                                <div className="relative">
                                                    <button
                                                        onClick={() => setShowTranslatePicker(!showTranslatePicker)}
                                                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors w-full text-left"
                                                    >
                                                        <span className="flex items-center gap-3"><Languages className="w-4 h-4 text-slate-400" /> Translate Language</span>
                                                        <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showTranslatePicker ? 'rotate-90' : ''}`} />
                                                    </button>
                                                    {showTranslatePicker && (
                                                        <div className="px-2 pb-1">
                                                            <div className="rounded-xl border border-slate-200 bg-white/95 p-1 shadow-[0_12px_28px_rgba(15,23,42,0.14)] backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)] grid grid-cols-2 gap-1">
                                                                {TRANSLATE_LANGS.map(l => (
                                                                    <button key={l.code} onClick={() => handleHeaderTranslate(l.code, l.label)} className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 px-2.5 py-1.5 rounded-lg transition-colors text-left">
                                                                        {l.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="px-4 pt-1 pb-2">
                                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Voice Engine</div>
                                                    <div className="grid grid-cols-1 gap-1">
                                                        {TTS_PROVIDER_OPTIONS.map((option) => (
                                                            <button
                                                                key={option.key}
                                                                onClick={() => handleSelectTtsProvider(option.key)}
                                                                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${ttsProvider === option.key
                                                                    ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                                                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                                    }`}
                                                            >
                                                                <span>{option.label}</span>
                                                                {ttsProvider === option.key ? (
                                                                    <CheckCircle className="w-4 h-4" />
                                                                ) : (
                                                                    <span className="text-[10px] text-slate-400">
                                                                        {option.key === 'sarvam' ? 'Indian langs' : option.key === 'auto' ? 'Recommended' : 'Forced'}
                                                                    </span>
                                                                )}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                                                        Auto uses Sarvam for Indian languages and AWS Polly otherwise.
                                                    </p>
                                                </div>

                                                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1 mx-4"></div>

                                                <button
                                                    onClick={handleHeaderReadAloud}
                                                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors w-full text-left"
                                                >
                                                    <Volume2 className="w-4 h-4 text-slate-400" /> Read Aloud
                                                </button>

                                                <button
                                                    onClick={handleGenerateQuiz}
                                                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors w-full text-left"
                                                >
                                                    <HelpCircle className="w-4 h-4 text-slate-400" /> Quiz on conversation
                                                </button>
                                                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1 mx-4"></div>
                                                <button
                                                    onClick={handlePinConversation}
                                                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-purple-50 dark:hover:liquid-glass hover:text-purple-700 dark:hover:text-purple-400 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors w-full text-left"
                                                >
                                                    <Pin className="w-4 h-4 text-purple-400" /> Pin conversation
                                                </button>
                                                <button
                                                    onClick={handleShareChat}
                                                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 dark:hover:liquid-glass hover:text-blue-700 dark:hover:text-blue-400 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors w-full text-left"
                                                >
                                                    <Share2 className="w-4 h-4 text-blue-400" /> Share session
                                                </button>
                                                <button
                                                    onClick={handleGenerateFlashcards}
                                                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-700 dark:hover:text-emerald-400 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors w-full text-left"
                                                >
                                                    <Layers className="w-4 h-4 text-emerald-400" /> Generate Flashcards
                                                </button>
                                            </motion.div>
                                        </>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </header>

                    {/* Chat History Area */}
                    <div
                        ref={scrollContainerRef}
                        onScroll={handleScroll}
                        className="flex-1 overflow-y-auto px-4 md:px-8 py-6 slim-scrollbar flex flex-col gap-6 relative scroll-smooth"
                    >

                        {messages.length === 0 ? (
                            /* Intro Message & Quick Actions */
                            <div className="flex flex-col items-center justify-center h-full text-center px-4 max-w-2xl mx-auto w-full">
                                <div className="w-16 h-16 rounded-[2rem] bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mb-6 shadow-[0_8px_30px_rgba(99,102,241,0.3)]">
                                    <SparklesIcon className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-900 dark:from-slate-100 dark:via-indigo-300 dark:to-slate-100 mb-4 tracking-tight">How can I help you today?</h3>
                                <p className="text-slate-500 dark:text-slate-400 font-medium mb-10 text-lg">Ask a question, request a code refactor, or get explanations for complex concepts.</p>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg mx-auto">
                                    <button onClick={() => setInputValue("Review my code:\n\n")} className="flex items-center gap-4 p-4 rounded-2xl theme-border liquid-glass dark:liquid-glass hover:bg-white dark:hover:bg-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgba(99,102,241,0.1)] transition-all duration-300 text-left group liquid-glass">
                                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:liquid-glass flex items-center justify-center shrink-0 group-hover:bg-blue-100 dark:group-hover:liquid-glass group-hover:scale-110 transition-all"><Code2 className="w-5 h-5 text-blue-600 dark:text-blue-400" /></div>
                                        <div><span className="block font-bold text-sm text-slate-800 dark:text-slate-100">Review Code</span><span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Paste code for optimization</span></div>
                                    </button>
                                    <button onClick={() => setInputValue("Explain the concept of: ")} className="flex items-center gap-4 p-4 rounded-2xl theme-border liquid-glass dark:liquid-glass hover:bg-white dark:hover:bg-slate-800 hover:border-purple-300 dark:hover:border-purple-700 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgba(168,85,247,0.1)] transition-all duration-300 text-left group liquid-glass">
                                        <div className="w-10 h-10 rounded-xl bg-purple-50 dark:liquid-glass flex items-center justify-center shrink-0 group-hover:bg-purple-100 dark:group-hover:liquid-glass group-hover:scale-110 transition-all"><BookOpen className="w-5 h-5 text-purple-600 dark:text-purple-400" /></div>
                                        <div><span className="block font-bold text-sm text-slate-800 dark:text-slate-100">Explain Concept</span><span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Break down complex topics</span></div>
                                    </button>
                                    <button onClick={() => setInputValue("Help me debug this error:\n\n")} className="flex items-center gap-4 p-4 rounded-2xl theme-border liquid-glass dark:liquid-glass hover:bg-white dark:hover:bg-slate-800 hover:border-amber-300 dark:hover:border-amber-700 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgba(245,158,11,0.1)] transition-all duration-300 text-left group liquid-glass">
                                        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center shrink-0 group-hover:bg-amber-100 dark:group-hover:bg-amber-900/50 group-hover:scale-110 transition-all"><AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" /></div>
                                        <div><span className="block font-bold text-sm text-slate-800 dark:text-slate-100">Debug Issue</span><span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Find and fix errors</span></div>
                                    </button>
                                    <button onClick={() => setInputValue("Translate this text:\n\n")} className="flex items-center gap-4 p-4 rounded-2xl theme-border liquid-glass dark:liquid-glass hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgba(16,185,129,0.1)] transition-all duration-300 text-left group liquid-glass">
                                        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center shrink-0 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/50 group-hover:scale-110 transition-all"><Languages className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /></div>
                                        <div><span className="block font-bold text-sm text-slate-800 dark:text-slate-100">Translate</span><span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Convert language instantly</span></div>
                                    </button>
                                </div>
                            </div>
                        ) : (
                            messages.map((msg) => (
                                <motion.div
                                    key={msg.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start max-w-3xl'} will-change-transform`}
                                >
                                    {msg.role === 'mentor' && (
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-100 dark:from-purple-900/40 to-blue-50 dark:to-blue-900/20 theme-border flex items-center justify-center shrink-0 mt-1">
                                            <SparklesIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                                        </div>
                                    )}

                                    <div className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'} group`}>
                                        <div className={`px-5 py-4 rounded-[1.5rem] md:text-[15px] leading-relaxed relative ${msg.role === 'user'
                                            ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-tr-sm shadow-[0_4px_20px_rgba(99,102,241,0.2)]'
                                            : 'liquid-glass liquid-glass dark:liquid-glass theme-border text-slate-800 dark:text-slate-200 rounded-tl-sm shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)]'
                                            }`}>
                                            <div className="prose prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                                            {msg.imagePreview && (
                                                <img src={msg.imagePreview} alt="Upload" className="mt-3 max-w-[250px] rounded-xl border border-white/20 shadow-md" />
                                            )}
                                        </div>

                                        {/* Action Buttons for Mentor Messages (Inline Below Bubble) */}
                                        {msg.role === 'mentor' && (
                                            <div className={`flex items-center gap-1 mt-1 transition-all opacity-0 group-hover:opacity-100 focus-within:opacity-100 ${translateMessageId === msg.id ? 'opacity-100' : ''}`}>
                                                <button
                                                    onClick={() => handlePlayAudio(msg.content, msg.id, 'English')}
                                                    className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all flex items-center justify-center"
                                                    title={`Read Aloud (${getTtsProviderLabel(ttsProvider)})`}
                                                >
                                                    <FileAudio className={`w-4 h-4 ${playingAudioId === msg.id ? 'text-indigo-600 animate-pulse' : ''}`} />
                                                </button>

                                                <div className="relative">
                                                    <button
                                                        onClick={() => setTranslateMessageId(translateMessageId === msg.id ? null : msg.id)}
                                                        className={`p-1.5 rounded-lg transition-all flex items-center justify-center ${translateMessageId === msg.id ? 'bg-blue-50 dark:liquid-glass text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:liquid-glass'}`}
                                                        title="Translate"
                                                    >
                                                        <Languages className="w-4 h-4" />
                                                    </button>
                                                    {translateMessageId === msg.id && (
                                                        <div className="absolute left-0 bottom-full mb-2 w-52 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-[0_16px_40px_rgba(15,23,42,0.22)] backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-[0_16px_40px_rgba(0,0,0,0.5)] z-[120]">
                                                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider mb-2 px-1">Select Language</div>
                                                            <div className="grid grid-cols-2 gap-1">
                                                                {TRANSLATE_LANGS.map(l => (
                                                                    <button
                                                                        key={l.code}
                                                                        onClick={() => handleMessageTranslate(l.code, l.label, msg.content)}
                                                                        className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 px-2.5 py-1.5 rounded-lg transition-colors text-left"
                                                                    >
                                                                        {l.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                <button
                                                    onClick={() => handleAction('explain', msg.content)}
                                                    className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-all flex items-center justify-center"
                                                    title="Explain Concept"
                                                >
                                                    <BookOpen className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleAction('asl', msg.content)}
                                                    className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:liquid-glass rounded-lg transition-all flex items-center justify-center"
                                                    title="Learn Sign Language"
                                                >
                                                    <HandMetal className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}

                                        {/* RAG Source Pills */}
                                        {msg.role === 'mentor' && msg.sources && msg.sources.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-1">
                                                <Database className="w-3 h-3 text-slate-400 mt-0.5" />
                                                {msg.sources.map((src, i) => (
                                                    <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 dark:liquid-glass text-purple-600 dark:text-purple-400 text-[10px] font-semibold rounded-full border border-purple-100 dark:border-purple-800/50">
                                                        {src.sourceType === 'chat' ? '💬' : src.sourceType === 'note' ? '📝' : '🃏'}
                                                        {src.title?.substring(0, 20) || src.sourceType}
                                                        <span className="text-purple-400">({Math.round(src.score * 100)}%)</span>
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {/* Feedback Buttons — shown every 5th AI response, auto-hides */}
                                        {msg.role === 'mentor' && !feedbackGiven[msg.id] && (() => {
                                            // Count how many mentor messages are before this one
                                            const mentorIndex = messages.filter(m => m.role === 'mentor').findIndex(m => m.id === msg.id);
                                            const isEvery5th = mentorIndex >= 0 && (mentorIndex + 1) % 5 === 0;
                                            if (!isEvery5th) return null;
                                            return (
                                                <motion.div
                                                    initial={{ opacity: 0, y: 4 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    className="flex items-center gap-2 mt-1"
                                                >
                                                    <span className="text-[10px] text-slate-400 font-medium">Helpful?</span>
                                                    <button
                                                        onClick={() => {
                                                            setFeedbackGiven(prev => ({ ...prev, [msg.id]: 'up' }));
                                                            fetchWithAuth('/api/ai/feedback', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({ chatId, messageId: msg.id, rating: 'up', messageContent: msg.content?.substring(0, 200) })
                                                            }).catch(() => { });
                                                        }}
                                                        className="p-1 text-slate-300 dark:text-slate-600 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-md transition-all hover:scale-110"
                                                        title="Good response"
                                                    >
                                                        <ThumbsUp className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setFeedbackGiven(prev => ({ ...prev, [msg.id]: 'down' }));
                                                            fetchWithAuth('/api/ai/feedback', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({ chatId, messageId: msg.id, rating: 'down', messageContent: msg.content?.substring(0, 200) })
                                                            }).catch(() => { });
                                                        }}
                                                        className="p-1 text-slate-300 dark:text-slate-600 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-all hover:scale-110"
                                                        title="Needs improvement"
                                                    >
                                                        <ThumbsDown className="w-3.5 h-3.5" />
                                                    </button>
                                                </motion.div>
                                            );
                                        })()}

                                        {/* Feedback confirmation */}
                                        {msg.role === 'mentor' && feedbackGiven[msg.id] && (
                                            <motion.span
                                                initial={{ opacity: 0, scale: 0.8 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                className={`text-[10px] font-semibold mt-1 flex items-center gap-1 ${feedbackGiven[msg.id] === 'up' ? 'text-emerald-500' : 'text-red-400'
                                                    }`}
                                            >
                                                {feedbackGiven[msg.id] === 'up' ? <ThumbsUp className="w-3 h-3" /> : <ThumbsDown className="w-3 h-3" />}
                                                {feedbackGiven[msg.id] === 'up' ? 'Thanks!' : 'Noted — I\'ll improve'}
                                            </motion.span>
                                        )}
                                    </div>
                                </motion.div>
                            ))
                        )}

                        {isLoading && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4 justify-start max-w-3xl will-change-transform">
                                <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 theme-border flex items-center justify-center shrink-0 mt-1">
                                    <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce"></div>
                                </div>
                                <div className="px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 theme-border text-slate-700 dark:text-slate-300 rounded-tl-sm shadow-sm flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                    <span className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                    <span className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                                </div>
                            </motion.div>
                        )}
                    </div>

                    {/* Auto-Scroll Down Button */}
                    <AnimatePresence>
                        {showScrollButton && (
                            <motion.button
                                initial={{ opacity: 0, y: 20, scale: 0.8 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 20, scale: 0.8 }}
                                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                onClick={scrollToBottom}
                                className="absolute bottom-36 left-1/2 -translate-x-1/2 p-3 rounded-full liquid-glass dark:bg-slate-800/95 liquid-glass shadow-[0_8px_32px_rgba(30,27,75,0.12)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)] border border-indigo-100 dark:border-indigo-900/50 text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:shadow-[0_12px_40px_rgba(30,27,75,0.16)] hover:-translate-y-1 transition-all z-20 group flex items-center justify-center cursor-pointer"
                                title="Scroll to latest message"
                            >
                                <ChevronDown className="w-5 h-5 group-hover:animate-bounce" />
                            </motion.button>
                        )}
                    </AnimatePresence>

                    {/* Input Area */}
                    <div className="p-4 md:p-6 bg-transparent shrink-0 relative z-20">
                        {isSignLanguageMode && (
                            <div className="absolute bottom-full right-4 sm:right-8 mb-4 w-[calc(100%-2rem)] sm:w-[400px] h-[250px] sm:h-[300px] shadow-[0_20px_60px_rgba(0,0,0,0.2)] z-50 rounded-3xl theme-border bg-black overflow-hidden">
                                <SignLanguageCamera
                                    onGestureDetect={handleGesture}
                                    onClose={() => setIsSignLanguageMode(false)}
                                />
                            </div>
                        )}

                        <div className="w-full max-w-3xl mx-auto relative flex flex-col liquid-glass liquid-glass dark:liquid-glass theme-border rounded-[2rem] p-2 shadow-[0_8px_30px_rgba(0,0,0,0.06)] focus-within:shadow-[0_8px_40px_rgba(99,102,241,0.15)] focus-within:liquid-glass dark:focus-within:liquid-glass transition-all duration-300 will-change-transform">
                            {/* Attachment Bar */}
                            <AnimatePresence>
                                {pendingAttachments.length > 0 && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="flex flex-wrap gap-2 px-4 pt-2 pb-1 overflow-hidden"
                                    >
                                        {pendingAttachments.map(att => (
                                            <motion.div
                                                key={att.id}
                                                layout
                                                initial={{ scale: 0.8, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                className="relative group bg-white/50 dark:bg-slate-800/50 backdrop-blur-md theme-border rounded-xl p-1.5 pr-8 flex items-center gap-2"
                                            >
                                                {att.type === 'image' ? (
                                                    <img src={att.preview} alt={att.name} className="w-8 h-8 rounded-lg object-cover" />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                                                        <Layers className="w-4 h-4" />
                                                    </div>
                                                )}
                                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate max-w-[100px]">{att.name}</span>
                                                <button
                                                    onClick={() => setPendingAttachments(prev => prev.filter(a => a.id !== att.id))}
                                                    className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-red-500 transition-colors"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </motion.div>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <textarea
                                value={inputValue}
                                onChange={(e) => setInputValue(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Message AI Mentor..."
                                className="w-full max-h-48 min-h-[44px] bg-transparent resize-none outline-none py-3 px-4 text-slate-800 dark:text-slate-200 font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 slim-scrollbar leading-relaxed"
                                rows="1"
                                disabled={isLoading}
                            ></textarea>

                            <div className="flex items-center justify-between px-2 pb-1 pt-2">
                                <div className="flex items-center gap-1">
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        onChange={handleFileUpload}
                                        accept=".txt,.json,.md,.csv,.js"
                                    />
                                    <input
                                        type="file"
                                        ref={imageInputRef}
                                        className="hidden"
                                        onChange={handleImageUpload}
                                        accept="image/*"
                                    />
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploading || isLoading}
                                        className={`p-2 rounded-xl transition-colors shrink-0 ${isUploading ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 animate-pulse' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                        title="Attach file"
                                    >
                                        <Paperclip className="w-5 h-5" />
                                    </button>
                                    <button
                                        onClick={() => imageInputRef.current?.click()}
                                        disabled={isLoading}
                                        className="p-2 rounded-xl transition-colors shrink-0 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                        title="Upload Image"
                                    >
                                        <Image className="w-5 h-5" />
                                    </button>
                                    <button
                                        onClick={handleTranscribe}
                                        disabled={isLoading}
                                        className={`p-2 rounded-xl transition-colors shrink-0 ${isTranscribing || isRecording ? 'text-red-500 bg-red-50 dark:bg-red-900/30 animate-pulse' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                        title={isTranscribing || isRecording ? "Stop Voice" : (isSecureMediaContext ? "Voice Transcribe" : "Voice requires HTTPS")}
                                    >
                                        <Mic className="w-5 h-5" />
                                    </button>
                                    <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block"></div>
                                    <button
                                        onClick={handleToggleSignLanguage}
                                        className={`p-2 rounded-xl transition-colors flex items-center gap-2 text-xs font-bold ${isSignLanguageMode ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                        title={isSecureMediaContext ? "Sign Language Camera" : "Camera requires HTTPS"}
                                    >
                                        <Camera className="w-4 h-4" /><span className="hidden sm:inline"> ASL</span>
                                    </button>
                                </div>

                                <button
                                    onClick={handleSendMessage}
                                    disabled={isLoading || !inputValue.trim()}
                                    className="p-2.5 bg-slate-900 dark:bg-white text-white dark:text-black rounded-xl shadow-md hover:bg-black dark:hover:bg-slate-200 disabled:opacity-30 disabled:hover:bg-slate-900 disabled:cursor-not-allowed transition-all duration-300 shrink-0"
                                >
                                    <Send className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        <p className="text-center text-[10px] font-medium text-slate-400 mt-3 mix-blend-multiply">AI Mentor can make mistakes. Consider verifying important information.</p>
                    </div>

                </div>

                {/* Premium Resizer Handle for Explanation column */}
                {isExplanationOpen && (
                    <div
                        onMouseDown={() => setIsDraggingExplanation(true)}
                        className="hidden lg:flex w-2 relative cursor-col-resize z-40 shrink-0 group items-center justify-center -mr-1 ml-1"
                    >
                        <div className="absolute inset-y-0 -left-2 -right-2 bg-transparent"></div>
                        <div className={`w-1 h-8 rounded-full transition-all duration-300 delay-75 ${isDraggingExplanation ? 'bg-purple-500 scale-y-[1.5]' : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-purple-400 group-hover:scale-y-[1.5] group-hover:shadow-[0_0_12px_rgba(168,85,247,0.4)]'}`}></div>
                    </div>
                )}

                <AnimatePresence>
                    {isExplanationOpen && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: isDraggingExplanation ? 0 : 0.3, ease: "easeInOut" }}
                            className="fixed inset-0 z-[150] lg:static lg:h-full lg:shrink-0 lg:overflow-hidden lg:theme-border-l liquid-glass dark:liquid-glass liquid-glass flex"
                        >
                            <div
                                className="flex flex-col h-full shadow-[-8px_0_30px_rgba(0,0,0,0.03)] shrink-0 w-full lg:w-[var(--expl-width)]"
                                style={{ '--expl-width': `${explanationWidth}px` }}
                            >
                                <header className="p-4 theme-border-b bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shrink-0 relative z-[100]">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => setIsExplanationOpen(false)}
                                                className="lg:hidden p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1"
                                            >
                                                <ArrowLeft className="w-4 h-4" />
                                            </button>
                                            <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 uppercase tracking-widest text-xs">
                                                <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" /> ARTIFACTS
                                            </h3>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                onClick={handleOpenCodeStudio}
                                                className="p-2 rounded-lg transition-colors group relative text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                            >
                                                <Code2 className="w-4 h-4" />
                                                <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-800 text-white text-[10px] font-bold rounded opacity-0 shadow-lg group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[150]">
                                                    Open Code Studio
                                                </span>
                                            </button>
                                            {/* Audio / Save in notes options from sketch */}
                                            <button
                                                onClick={handlePlayExplanationAudio}
                                                className={`p-2 rounded-lg transition-colors group relative ${playingAudioId === 'explanation-panel' ? 'text-purple-600 bg-purple-50 dark:liquid-glass animate-pulse' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                            >
                                                <Volume2 className="w-4 h-4" />
                                                <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-800 text-white text-[10px] font-bold rounded opacity-0 shadow-lg group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[150]">{playingAudioId === 'explanation-panel' ? 'Playing...' : 'Listen to this'}</span>
                                            </button>
                                            <button
                                                onClick={handleSaveNote}
                                                disabled={isSavingNote || noteSaved}
                                                className={`p-2 rounded-lg transition-colors group relative ${noteSaved ? 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/30' : 'text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:liquid-glass'}`}
                                            >
                                                {isSavingNote ? (
                                                    <div className="w-4 h-4 border-2 border-slate-200 dark:border-slate-700 border-t-purple-500 rounded-full animate-spin"></div>
                                                ) : (
                                                    <Bookmark className={`w-4 h-4 ${noteSaved ? 'fill-emerald-500' : ''}`} />
                                                )}
                                                <span className="absolute -bottom-8 right-0 px-2 py-1 bg-slate-800 text-white text-[10px] font-bold rounded opacity-0 shadow-lg group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[150]">
                                                    {noteSaved ? 'Saved!' : 'Save to Notes'}
                                                </span>
                                            </button>
                                            <button
                                                onClick={() => setIsExplanationOpen(false)}
                                                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors ml-1 relative group"
                                            >
                                                <PanelRightClose className="w-4 h-4" />
                                                <span className="absolute -bottom-8 right-0 px-2 py-1 bg-slate-800 text-white text-[10px] font-bold rounded opacity-0 shadow-lg group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[150]">
                                                    Close Panel
                                                </span>
                                            </button>
                                        </div>
                                    </div>
                                </header>

                                <div className="flex-1 p-6 overflow-y-auto slim-scrollbar">
                                    {isExplanationLoading ? (
                                        <div className="w-full h-full border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center py-20 gap-4 bg-slate-50/50 dark:liquid-glass">
                                            <div className="w-10 h-10 border-4 border-slate-100 dark:border-slate-700 border-t-purple-500 rounded-full animate-spin"></div>
                                            <p className="text-sm font-medium text-slate-500 text-center">
                                                {activeExplanation?.type === 'translate' ? `Translating to ${activeExplanation?.lang || 'regional language'}...` : activeExplanation?.type === 'code' ? `Converting to ${activeExplanation?.lang || 'code'}...` : 'Generating deep dive breakdown...'}
                                            </p>
                                        </div>
                                    ) : activeExplanation ? (
                                        <motion.div
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="flex flex-col gap-5 h-full"
                                        >
                                            <div className="flex items-center gap-2 mb-2">
                                                {activeExplanation.type === 'translate' ?
                                                    <Languages className="w-5 h-5 text-blue-500" /> :
                                                    activeExplanation.type === 'code' ?
                                                        <Code2 className="w-5 h-5 text-amber-500" /> :
                                                        <BookOpen className="w-5 h-5 text-emerald-500" />
                                                }
                                                <h4 className="font-semibold text-slate-800 dark:text-slate-100">
                                                    {activeExplanation.type === 'translate' ? `${activeExplanation.lang || 'Regional'} Translation` : activeExplanation.type === 'code' ? `${activeExplanation.lang || 'Code'} Conversion` : 'Deep Dive Breakdown'}
                                                </h4>
                                            </div>

                                            {activeExplanation.type === 'translate' ? (
                                                <div className="flex flex-col gap-4">
                                                    <div className="rounded-2xl border border-blue-100 dark:border-blue-800/40 bg-gradient-to-br from-blue-50/70 dark:from-blue-900/30 to-indigo-50/50 dark:to-indigo-900/20 p-4 shadow-sm">
                                                        <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 mb-2">
                                                            Translated ({activeExplanation.lang || 'Regional'})
                                                        </p>
                                                        <div
                                                            className="text-[14px] text-slate-800 dark:text-slate-200 leading-relaxed"
                                                            dangerouslySetInnerHTML={{ __html: renderMarkdown(activeExplanation.result) }}
                                                        />
                                                    </div>

                                                    <div className="rounded-2xl theme-border bg-white dark:bg-slate-800 p-4 shadow-sm">
                                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Original Context</p>
                                                        <div
                                                            className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed"
                                                            dangerouslySetInnerHTML={{ __html: renderMarkdown(activeExplanation.sourceText) }}
                                                        />
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="bg-slate-50 dark:bg-slate-800 theme-border rounded-xl p-4 text-[14px] text-slate-700 dark:text-slate-300 leading-relaxed shadow-sm" dangerouslySetInnerHTML={{ __html: renderMarkdown(activeExplanation.result) }} />

                                                    <div className="mt-auto pt-6 theme-border-t">
                                                        <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Original Context</p>
                                                        <div className="bg-slate-50 dark:bg-slate-800 theme-border rounded-lg p-3">
                                                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-4 italic">"{activeExplanation.sourceText}"</p>
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </motion.div>
                                    ) : (
                                        <div className="w-full h-full border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center text-center p-8 bg-slate-50/50 dark:liquid-glass">
                                            <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 shadow-sm theme-border flex items-center justify-center mb-4">
                                                <BookOpen className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                                            </div>
                                            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Contextual Learning</h3>
                                            <p className="text-xs text-slate-500 leading-relaxed max-w-[200px] mx-auto">
                                                Hover over any Mentor response and click <Languages className="w-3 h-3 inline mx-1" /> Translate or <BookOpen className="w-3 h-3 inline mx-1" /> Explain to break it down here.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

            </div>

            {/* Confirm Modal */}
            <AnimatePresence>
                {confirmModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[200] flex items-center justify-center"
                        onClick={() => setConfirmModal(null)}
                    >
                        <div className="absolute inset-0 liquid-glass liquid-glass" />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                            className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl theme-border p-6 max-w-sm w-full mx-4"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${confirmModal.icon === 'delete' ? 'bg-red-50 dark:bg-red-900/30' : 'bg-amber-50 dark:bg-amber-900/30'}`}>
                                    {confirmModal.icon === 'delete'
                                        ? <Trash2 className="w-5 h-5 text-red-500" />
                                        : <Archive className="w-5 h-5 text-amber-500" />
                                    }
                                </div>
                                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{confirmModal.title}</h3>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-6">{confirmModal.message}</p>
                            <div className="flex items-center gap-3 justify-end">
                                <button
                                    onClick={() => setConfirmModal(null)}
                                    className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmModal.onConfirm}
                                    className={`px-4 py-2 text-sm font-semibold text-white rounded-xl transition-colors shadow-sm ${confirmModal.confirmColor}`}
                                >
                                    {confirmModal.confirmText}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Toast notification */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 30, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 30, scale: 0.95 }}
                        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl shadow-2xl text-sm font-semibold flex items-center gap-2.5 border ${toast.type === 'error' ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800' :
                            toast.type === 'warning' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' :
                                'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            }`}
                    >
                        {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> :
                            toast.type === 'warning' ? <AlertTriangle className="w-4 h-4" /> :
                                <CheckCircle className="w-4 h-4" />}
                        {toast.message}
                    </motion.div>
                )}
            </AnimatePresence>

        </motion.div>
    );
}

function SparklesIcon(props) {
    return (
        <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        </svg>
    )
}
