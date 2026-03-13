import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    ArrowLeft,
    AlertTriangle,
    AlertCircle,
    Bold,
    Bot,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Circle,
    Copy,
    Eraser,
    Highlighter,
    Image,
    Italic,
    Languages,
    Loader2,
    Minus,
    Palette,
    Paperclip,
    PenLine,
    Pencil,
    Plus,
    RefreshCw,
    Save,
    Send,
    Settings,
    Square,
    Sparkles,
    StickyNote,
    Type,
    Trash2,
    Underline,
    UserCircle,
    X
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../utils/fetchWithAuth';
import { ErrorBoundary } from '../components/ErrorBoundary';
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
    { code: 'fr', label: 'French' }
];

const TOOL_OPTIONS = [
    { id: 'text', label: 'Text', icon: Type },
    { id: 'pen', label: 'Pen', icon: PenLine },
    { id: 'pencil', label: 'Pencil', icon: Pencil },
    { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
    { id: 'eraser', label: 'Eraser', icon: Eraser },
    { id: 'line', label: 'Line', icon: Minus },
    { id: 'rect', label: 'Rectangle', icon: Square },
    { id: 'ellipse', label: 'Ellipse', icon: Circle }
];

const BLOCK_TYPES = [
    { id: 'paragraph', label: 'Paragraph' },
    { id: 'heading', label: 'Heading' },
    { id: 'subheading', label: 'Subheading' },
    { id: 'todo', label: 'Todo' },
    { id: 'quote', label: 'Quote' },
    { id: 'bullet', label: 'Bullet' },
    { id: 'numbered', label: 'Numbered' },
    { id: 'code', label: 'Code' },
    { id: 'callout', label: 'Callout' },
    { id: 'divider', label: 'Divider' }
];

const MAX_EMBEDDED_FILE_BYTES = 250 * 1024;

function createId(prefix = 'id') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultBlock() {
    return {
        id: createId('block'),
        type: 'paragraph',
        text: '',
        checked: false,
        style: {
            bold: false,
            italic: false,
            underline: false,
            color: '#334155',
            fontSize: 16,
            align: 'left'
        }
    };
}

function defaultDocument() {
    return {
        version: 1,
        blocks: [defaultBlock()],
        drawings: [],
        stickyNotes: [],
        attachments: [],
        aiMessages: []
    };
}

function renderMarkdown(text) {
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

    return cleaned
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
            const label = lang ? `<div style="font-size:11px;font-weight:700;color:var(--md-bullet);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">${lang}</div>` : '';
            return `<pre style="background:var(--md-code-bg);color:var(--md-code-fg);border:1px solid var(--md-code-border);border-radius:14px;padding:14px;overflow-x:auto;margin:12px 0;font-size:12px;line-height:1.6"><code>${label}${code}</code></pre>`;
        })
        .replace(/^### (.+)$/gm, '<h3 style="font-size:14px;font-weight:800;color:var(--md-heading);margin:10px 0 6px">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 style="font-size:15px;font-weight:800;color:var(--md-heading);margin:12px 0 8px">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 style="font-size:16px;font-weight:900;color:var(--md-heading);margin:12px 0 8px">$1</h1>')
        .replace(/^\*\*([^*\n][^*\n]+)\*\*:?$/gm, '<h4 style="font-size:13px;font-weight:800;color:var(--md-heading);margin:10px 0 4px">$1</h4>')
        .replace(/^[*-] (.+)$/gm, '<div style="display:flex;gap:8px;align-items:flex-start;margin:4px 0 4px 10px"><span style="font-weight:700;color:var(--md-bullet)">•</span><span>$1</span></div>')
        .replace(/^(\d+)\. (.+)$/gm, '<div style="display:flex;gap:8px;align-items:flex-start;margin:4px 0 4px 10px"><span style="font-weight:700;color:var(--md-bullet)">$1.</span><span>$2</span></div>')
        .replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight:700;color:var(--md-strong)">$1</strong>')
        .replace(/`([^`]+)`/g, '<code style="background:var(--md-inline-code-bg);color:var(--md-inline-code-fg);border:1px solid var(--md-inline-code-border);border-radius:6px;padding:1px 6px;font-size:12px">$1</code>')
        .replace(/\n/g, '<br/>');
}

function parseDocumentFromNote(note) {
    const fallback = defaultDocument();
    if (!note) return fallback;

    if (note.contentJson) {
        try {
            const parsed = JSON.parse(note.contentJson);
            return {
                version: parsed.version || 1,
                blocks: Array.isArray(parsed.blocks) && parsed.blocks.length ? parsed.blocks : fallback.blocks,
                drawings: Array.isArray(parsed.drawings) ? parsed.drawings : [],
                stickyNotes: Array.isArray(parsed.stickyNotes) ? parsed.stickyNotes : [],
                attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
                aiMessages: Array.isArray(parsed.aiMessages) ? parsed.aiMessages : []
            };
        } catch {
            return {
                ...fallback,
                blocks: [{
                    ...defaultBlock(),
                    text: String(note.content || note.preview || '')
                }]
            };
        }
    }

    return {
        ...fallback,
        blocks: [{
            ...defaultBlock(),
            text: String(note.content || note.preview || '')
        }]
    };
}

function buildPreview(blocks, attachments) {
    const text = blocks
        .map(block => String(block.text || '').trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (text) return text.slice(0, 280);
    if (attachments.length) return `Attachments: ${attachments.slice(0, 3).map(item => item.name).join(', ')}`;
    return 'Untitled note';
}

function toPath(points = []) {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y} L ${points[0].x + 0.1} ${points[0].y + 0.1}`;
    const [first, ...rest] = points;
    return `M ${first.x} ${first.y} ${rest.map(point => `L ${point.x} ${point.y}`).join(' ')}`;
}

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function readApiResponse(response) {
    const text = await response.text();
    if (!text) return { data: {}, text: '', isJson: true };

    try {
        const parsed = JSON.parse(text);
        return { data: parsed, text, isJson: true };
    } catch {
        return { data: { raw: text }, text, isJson: false };
    }
}

function resolveApiError(response, payload, fallbackMessage) {
    if (payload?.error) return String(payload.error);
    if (payload?.message) return String(payload.message);
    if (payload?.raw && String(payload.raw).trim().startsWith('<!DOCTYPE')) {
        return 'Deployed backend route is missing or returned HTML instead of JSON.';
    }
    return `${fallbackMessage} (HTTP ${response.status})`;
}

function truncateText(value, max = 220) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    if (text.length <= max) return text;
    return `${text.slice(0, max)}...`;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    let line = '';
    let lineIndex = 0;
    for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && line) {
            ctx.fillText(line, x, y + (lineHeight * lineIndex));
            lineIndex += 1;
            if (lineIndex >= maxLines) break;
            line = word;
        } else {
            line = testLine;
        }
    }

    if (line && lineIndex < maxLines) {
        ctx.fillText(line, x, y + (lineHeight * lineIndex));
    }
}

function buildCanvasSnapshotBase64({ title, tool, drawings, stickyNotes, blocks }) {
    const width = 1000;
    const height = 560;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Base surface
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#f8fafc');
    gradient.addColorStop(1, '#eef2ff');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Grid
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    for (let y = 0; y < height; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    // Drawings
    drawings.forEach((shape) => {
        ctx.lineWidth = Number(shape.width || 2);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = shape.color || '#2563eb';
        if (shape.tool === 'highlighter') {
            ctx.globalAlpha = 0.42;
        } else {
            ctx.globalAlpha = 1;
        }

        if (shape.kind === 'stroke') {
            const points = Array.isArray(shape.points) ? shape.points : [];
            if (!points.length) return;
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
            ctx.stroke();
            return;
        }

        const x = Math.min(shape.x1, shape.x2);
        const y = Math.min(shape.y1, shape.y2);
        const w = Math.abs(shape.x2 - shape.x1);
        const h = Math.abs(shape.y2 - shape.y1);
        ctx.beginPath();
        if (shape.shape === 'line') {
            ctx.moveTo(shape.x1, shape.y1);
            ctx.lineTo(shape.x2, shape.y2);
        } else if (shape.shape === 'ellipse') {
            ctx.ellipse(x + (w / 2), y + (h / 2), w / 2, h / 2, 0, 0, Math.PI * 2);
        } else {
            const radius = 10;
            ctx.moveTo(x + radius, y);
            ctx.lineTo(x + w - radius, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
            ctx.lineTo(x + w, y + h - radius);
            ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
            ctx.lineTo(x + radius, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
            ctx.lineTo(x, y + radius);
            ctx.quadraticCurveTo(x, y, x + radius, y);
        }
        ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Sticky notes
    stickyNotes.forEach((sticky) => {
        const x = Number(sticky.x || 0);
        const y = Number(sticky.y || 0);
        const w = 170;
        const h = 120;
        ctx.fillStyle = sticky.color || '#fde68a';
        ctx.strokeStyle = 'rgba(161,98,7,0.35)';
        ctx.lineWidth = 1;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 12px Space Grotesk, sans-serif';
        ctx.fillText('Sticky', x + 8, y + 16);
        ctx.font = '12px Space Grotesk, sans-serif';
        drawWrappedText(ctx, sticky.text || '', x + 8, y + 34, w - 16, 15, 5);
    });

    // Header meta
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.fillRect(0, 0, width, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px Space Grotesk, sans-serif';
    ctx.fillText(`Note Studio Canvas • ${truncateText(title || 'Untitled Note', 70)}`, 14, 21);
    ctx.font = '12px Space Grotesk, sans-serif';
    ctx.fillText(`Tool: ${tool} • Drawings: ${drawings.length} • Sticky Notes: ${stickyNotes.length} • Blocks: ${blocks.length}`, 14, 40);

    return canvas.toDataURL('image/png').split(',')[1] || '';
}

export default function NoteStudio() {
    const navigate = useNavigate();
    const location = useLocation();
    const { goBackOrFallback } = useSmartBackNavigation('/dashboard?tab=notes');
    const fileInputRef = useRef(null);
    const boardRef = useRef(null);
    const aiMessagesEndRef = useRef(null);

    const stateNote = location.state?.note || null;
    const query = useMemo(() => new URLSearchParams(location.search), [location.search]);
    const initialNoteId = location.state?.noteId || stateNote?.id || query.get('id') || '';

    // Auto-scroll state for AI Panel
    const [showAiScrollButton, setShowAiScrollButton] = useState(false);
    const [showAiScrollTopButton, setShowAiScrollTopButton] = useState(false);
    const aiScrollContainerRef = useRef(null);

    const [noteId, setNoteId] = useState(initialNoteId);
    const [title, setTitle] = useState(stateNote?.title || 'Untitled Note');
    const [blocks, setBlocks] = useState([defaultBlock()]);
    const [drawings, setDrawings] = useState([]);
    const [stickyNotes, setStickyNotes] = useState([]);
    const [attachments, setAttachments] = useState([]);
    const [selectedBlockId, setSelectedBlockId] = useState(null);

    const [tool, setTool] = useState('text');
    const [drawColor, setDrawColor] = useState('#2563eb');
    const [drawWidth, setDrawWidth] = useState(4);
    const [draftDrawing, setDraftDrawing] = useState(null);
    const [draggingSticky, setDraggingSticky] = useState(null);

    const [isLoadingNote, setIsLoadingNote] = useState(Boolean(initialNoteId));
    const [isSaving, setIsSaving] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const [toast, setToast] = useState(null);

    const [isAiPanelOpen, setIsAiPanelOpen] = useState(true);
    const [aiInput, setAiInput] = useState('');
    const [isAskingAi, setIsAskingAi] = useState(false);
    const [aiMessages, setAiMessages] = useState([
        {
            id: createId('assistant'),
            role: 'assistant',
            content: 'Note Studio is ready. I can help summarize, reformat, generate structured notes, and suggest better explanations from your current canvas.'
        }
    ]);
    const [recentActions, setRecentActions] = useState([]);
    const [currentActivity, setCurrentActivity] = useState('Reviewing note');

    const [translatePanel, setTranslatePanel] = useState({ open: false, messageId: null, lang: 'hi' });
    const [isTranslating, setIsTranslating] = useState(false);
    const [translationError, setTranslationError] = useState('');
    const [translationCache, setTranslationCache] = useState(() => {
        try {
            const raw = sessionStorage.getItem('noteStudioTranslationCache');
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    });
    const [supportsNoteDetailRoute, setSupportsNoteDetailRoute] = useState(true);
    const [supportsNoteUpdateRoute, setSupportsNoteUpdateRoute] = useState(true);
    const compatibilityToastRef = useRef({ detail: false, update: false });

    const selectedBlock = useMemo(
        () => blocks.find(block => block.id === selectedBlockId) || blocks[0] || null,
        [blocks, selectedBlockId]
    );

    const pushToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 2800);
    };

    const trackAction = useCallback((action, detail = '') => {
        const normalizedAction = String(action || '').trim();
        const normalizedDetail = String(detail || '').trim();
        if (!normalizedAction) return;

        setCurrentActivity(normalizedDetail ? `${normalizedAction}: ${normalizedDetail}` : normalizedAction);
        setRecentActions(prev => ([
            {
                id: createId('act'),
                action: normalizedAction,
                detail: normalizedDetail,
                at: new Date().toISOString()
            },
            ...prev
        ]).slice(0, 20));
    }, []);

    const markDirty = () => setDirty(true);

    useEffect(() => {
        try {
            sessionStorage.setItem('noteStudioTranslationCache', JSON.stringify(translationCache));
        } catch {
            // Ignore storage quota errors.
        }
    }, [translationCache]);

    useEffect(() => {
        let mounted = true;

        const applyNote = (note) => {
            const doc = parseDocumentFromNote(note);
            setNoteId(note.id || '');
            setTitle(note.title || 'Untitled Note');
            setBlocks(doc.blocks);
            setDrawings(doc.drawings);
            setStickyNotes(doc.stickyNotes);
            setAttachments(doc.attachments);
            if (doc.aiMessages.length) {
                setAiMessages(doc.aiMessages);
            }
            setSelectedBlockId(doc.blocks[0]?.id || null);
            setLastSavedAt(note.updatedAt || note.timestamp || null);
            setDirty(false);
        };

        const tryLoadByListing = async () => {
            const listResponse = await fetchWithAuth('/api/ai/notes');
            const parsedList = await readApiResponse(listResponse);
            if (!listResponse.ok) {
                throw new Error(resolveApiError(listResponse, parsedList.data, 'Failed to list notes'));
            }

            const notes = Array.isArray(parsedList.data?.notes) ? parsedList.data.notes : [];
            const fromList = notes.find(note => String(note.id) === String(initialNoteId));
            return fromList || null;
        };

        const loadNote = async () => {
            if (!initialNoteId) {
                if (stateNote) applyNote(stateNote);
                setIsLoadingNote(false);
                return;
            }

            setIsLoadingNote(true);
            try {
                if (supportsNoteDetailRoute) {
                    const response = await fetchWithAuth(`/api/ai/notes/${initialNoteId}`);
                    const parsed = await readApiResponse(response);
                    if (response.ok) {
                        if (!mounted) return;
                        applyNote(parsed.data?.note || {});
                        return;
                    }

                    if (response.status === 404) {
                        setSupportsNoteDetailRoute(false);
                        setSupportsNoteUpdateRoute(false);
                    } else {
                        throw new Error(resolveApiError(response, parsed.data, 'Failed to load note'));
                    }
                }

                const fromList = await tryLoadByListing();
                if (!mounted) return;

                if (fromList) {
                    applyNote(fromList);
                } else if (stateNote) {
                    applyNote(stateNote);
                } else {
                    setNoteId('');
                    pushToast('This note could not be found. Starting a new note instead.', 'warning');
                }

                if (!compatibilityToastRef.current.detail) {
                    compatibilityToastRef.current.detail = true;
                    pushToast('Using compatibility mode: direct note detail endpoint is unavailable on this backend.', 'warning');
                }
            } catch (error) {
                if (!mounted) return;
                pushToast(error.message || 'Failed to load note', 'error');
            } finally {
                if (mounted) setIsLoadingNote(false);
            }
        };

        loadNote();
        return () => { mounted = false; };
    }, [initialNoteId, stateNote, supportsNoteDetailRoute]);

    useEffect(() => {
        if (!draggingSticky) return undefined;

        const onMove = (event) => {
            if (!boardRef.current) return;
            const rect = boardRef.current.getBoundingClientRect();
            const nextX = Math.min(Math.max(event.clientX - rect.left - draggingSticky.dx, 0), rect.width - 170);
            const nextY = Math.min(Math.max(event.clientY - rect.top - draggingSticky.dy, 0), rect.height - 120);
            setStickyNotes(prev => prev.map(item => (
                item.id === draggingSticky.id ? { ...item, x: nextX, y: nextY } : item
            )));
            setDirty(true);
        };

        const onUp = () => setDraggingSticky(null);

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [draggingSticky]);

    const persistNote = useCallback(async (options = {}) => {
        const preview = buildPreview(blocks, attachments);
        const payloadDoc = {
            version: 1,
            blocks,
            drawings,
            stickyNotes,
            attachments,
            aiMessages
        };

        const serialized = JSON.stringify(payloadDoc);
        const serializedSize = new TextEncoder().encode(serialized).length;
        if (serializedSize > 340000) {
            if (!options.silent) {
                pushToast('Note is too large to save. Remove some attachments or drawings.', 'error');
            }
            return;
        }

        if (options.silent && noteId && !supportsNoteUpdateRoute) {
            return;
        }

        setIsSaving(true);
        try {
            const payload = {
                title: title.trim() || 'Untitled Note',
                content: preview,
                preview,
                noteType: 'studio',
                contentJson: serialized
            };

            const createNewVersion = async () => {
                const createResponse = await fetchWithAuth('/api/ai/notes', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                const parsedCreate = await readApiResponse(createResponse);
                if (!createResponse.ok) {
                    throw new Error(resolveApiError(createResponse, parsedCreate.data, 'Failed to save note'));
                }
                return parsedCreate.data;
            };

            let data;
            if (noteId && supportsNoteUpdateRoute) {
                const response = await fetchWithAuth(`/api/ai/notes/${noteId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                const parsed = await readApiResponse(response);

                if (response.ok) {
                    data = parsed.data;
                } else if (response.status === 404) {
                    setSupportsNoteUpdateRoute(false);
                    if (!compatibilityToastRef.current.update && !options.silent) {
                        compatibilityToastRef.current.update = true;
                        pushToast('Backend update route is unavailable. Saving as a new note version instead.', 'warning');
                    }

                    if (options.silent) {
                        setDirty(true);
                        return;
                    }
                    data = await createNewVersion();
                } else {
                    throw new Error(resolveApiError(response, parsed.data, 'Failed to update note'));
                }
            } else {
                data = await createNewVersion();
            }

            const saved = data?.note || {};
            if (saved.id && String(saved.id) !== String(noteId || '')) {
                setNoteId(saved.id);
                navigate(`/notes/studio?id=${saved.id}`, { replace: true, state: { noteId: saved.id } });
            }
            setLastSavedAt(saved.updatedAt || new Date().toISOString());
            setDirty(false);
            if (!options.silent) pushToast('Note saved successfully.');
        } catch (error) {
            pushToast(error.message || 'Failed to save note', 'error');
        } finally {
            setIsSaving(false);
        }
    }, [aiMessages, attachments, blocks, drawings, navigate, noteId, stickyNotes, supportsNoteUpdateRoute, title]);

    useEffect(() => {
        if (!dirty || isLoadingNote || (noteId && !supportsNoteUpdateRoute)) return undefined;
        const timer = setTimeout(() => {
            persistNote({ silent: true });
        }, 1700);
        return () => clearTimeout(timer);
    }, [dirty, isLoadingNote, noteId, persistNote, supportsNoteUpdateRoute]);

    const manualSaveLabel = noteId && !supportsNoteUpdateRoute ? 'Save New Version' : 'Save';

    const updateBlock = (blockId, updater) => {
        setBlocks(prev => prev.map(block => (
            block.id === blockId
                ? (typeof updater === 'function' ? updater(block) : { ...block, ...updater })
                : block
        )));
        markDirty();
    };

    const deleteBlock = (blockId) => {
        setBlocks(prev => {
            if (prev.length === 1) return prev;
            const next = prev.filter(block => block.id !== blockId);
            setSelectedBlockId(next[0]?.id || null);
            return next;
        });
        trackAction('Removed block');
        markDirty();
    };

    const addBlock = (type = 'paragraph') => {
        const next = { ...defaultBlock(), id: createId('block'), type };
        setBlocks(prev => [...prev, next]);
        setSelectedBlockId(next.id);
        trackAction('Added block', type);
        markDirty();
    };

    const applyStyleToSelectedBlock = (patch) => {
        if (!selectedBlock?.id) return;
        updateBlock(selectedBlock.id, block => ({
            ...block,
            style: { ...(block.style || {}), ...patch }
        }));
        trackAction('Updated text style', Object.keys(patch || {}).join(', '));
    };

    const handleToolSelect = (nextTool) => {
        setTool(nextTool);
        trackAction('Switched tool', nextTool);
    };

    const pointFromEvent = (event) => {
        if (!boardRef.current) return { x: 0, y: 0 };
        const rect = boardRef.current.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(event.clientX - rect.left, rect.width)),
            y: Math.max(0, Math.min(event.clientY - rect.top, rect.height))
        };
    };

    const beginDrawing = (event) => {
        if (!['pen', 'pencil', 'highlighter', 'eraser', 'line', 'rect', 'ellipse'].includes(tool)) return;
        setCurrentActivity(`Drawing with ${tool}`);
        const point = pointFromEvent(event);
        const color = tool === 'eraser' ? '#ffffff' : drawColor;
        const widthMap = { pen: drawWidth, pencil: Math.max(1, drawWidth - 1), highlighter: drawWidth + 8, eraser: drawWidth + 10 };
        const width = widthMap[tool] || drawWidth;
        const draftBase = {
            id: createId('draw'),
            tool,
            color,
            width
        };

        if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
            setDraftDrawing({
                ...draftBase,
                kind: 'shape',
                shape: tool,
                x1: point.x,
                y1: point.y,
                x2: point.x,
                y2: point.y
            });
        } else {
            setDraftDrawing({
                ...draftBase,
                kind: 'stroke',
                points: [point]
            });
        }
    };

    const moveDrawing = (event) => {
        if (!draftDrawing) return;
        const point = pointFromEvent(event);
        setDraftDrawing(prev => {
            if (!prev) return prev;
            if (prev.kind === 'stroke') {
                return { ...prev, points: [...prev.points, point] };
            }
            return { ...prev, x2: point.x, y2: point.y };
        });
    };

    const endDrawing = () => {
        if (!draftDrawing) return;
        setDrawings(prev => [...prev, draftDrawing]);
        trackAction('Added drawing', draftDrawing.shape || draftDrawing.tool || 'stroke');
        setDraftDrawing(null);
        setDirty(true);
    };

    const addStickyNote = () => {
        const next = {
            id: createId('sticky'),
            text: 'Quick idea...',
            x: 22 + (stickyNotes.length * 18),
            y: 20 + (stickyNotes.length * 16),
            color: '#fde68a'
        };
        setStickyNotes(prev => [...prev, next]);
        trackAction('Added sticky note');
        setDirty(true);
    };

    const removeStickyNote = (stickyId) => {
        setStickyNotes(prev => prev.filter(item => item.id !== stickyId));
        trackAction('Removed sticky note');
        setDirty(true);
    };

    const openFilePicker = () => {
        if (!fileInputRef.current) return;
        fileInputRef.current.value = '';
        fileInputRef.current.click();
    };

    const handleAttachmentSelect = async (event) => {
        const selectedFiles = Array.from(event.target.files || []);
        if (!selectedFiles.length) return;

        const created = [];
        for (const file of selectedFiles) {
            const base = {
                id: createId('file'),
                name: file.name,
                type: file.type || 'application/octet-stream',
                size: file.size,
                createdAt: new Date().toISOString(),
                dataUrl: '',
                tooLarge: false
            };

            if (file.size > MAX_EMBEDDED_FILE_BYTES) {
                created.push({ ...base, tooLarge: true });
                continue;
            }

            try {
                const dataUrl = await fileToDataUrl(file);
                created.push({ ...base, dataUrl });
            } catch {
                created.push(base);
            }
        }

        if (created.some(item => item.tooLarge)) {
            pushToast('Some files were attached as metadata only due to size limits.', 'warning');
        }

        setAttachments(prev => [...prev, ...created]);
        trackAction('Attached files', `${created.length} file(s)`);
        setDirty(true);
    };

    const removeAttachment = (attachmentId) => {
        setAttachments(prev => prev.filter(item => item.id !== attachmentId));
        trackAction('Removed attachment', attachmentId);
        setDirty(true);
    };

    const askAi = async () => {
        const prompt = String(aiInput || '').trim();
        if (!prompt || isAskingAi) return;

        const userMessage = { id: createId('user'), role: 'user', content: prompt };
        setAiMessages(prev => [...prev, userMessage]);
        setAiInput('');
        setIsAskingAi(true);
        trackAction('Asked AI', truncateText(prompt, 80));

        const contextSummary = buildPreview(blocks, attachments);
        const historyPayload = aiMessages.slice(-8).map(message => ({
            role: message.role === 'assistant' ? 'mentor' : 'user',
            content: message.content
        }));

        const canvasContext = {
            title: title || 'Untitled Note',
            currentTool: tool,
            currentActivity,
            selectedBlockType: selectedBlock?.type || 'none',
            blockCount: blocks.length,
            drawingCount: drawings.length,
            stickyCount: stickyNotes.length,
            attachmentCount: attachments.length,
            recentActions: recentActions.slice(0, 12).map(item => ({
                action: item.action,
                detail: item.detail,
                at: item.at
            })),
            blocks: blocks.slice(0, 20).map(block => ({
                id: block.id,
                type: block.type,
                checked: Boolean(block.checked),
                text: truncateText(block.text || '', block.type === 'code' ? 700 : 350)
            })),
            stickyNotes: stickyNotes.slice(0, 20).map(item => ({
                text: truncateText(item.text || '', 120),
                x: Math.round(item.x || 0),
                y: Math.round(item.y || 0)
            })),
            drawings: drawings.slice(0, 30).map(item => ({
                tool: item.tool || item.shape || 'stroke',
                kind: item.kind || '',
                color: item.color || '',
                width: Number(item.width || 0)
            })),
            attachments: attachments.slice(0, 12).map(item => ({
                name: item.name,
                type: item.type,
                size: item.size
            }))
        };

        try {
            let visionSummary = '';
            if (drawings.length > 0 || stickyNotes.length > 0) {
                try {
                    const snapshotBase64 = buildCanvasSnapshotBase64({
                        title,
                        tool,
                        drawings,
                        stickyNotes,
                        blocks
                    });

                    if (snapshotBase64) {
                        const visionResponse = await fetchWithAuth('/api/ai/vision', {
                            method: 'POST',
                            body: JSON.stringify({
                                image: snapshotBase64,
                                mediaType: 'image/png',
                                prompt: `Analyze this Note Studio canvas and summarize:
1) what the user is currently doing
2) visual structure/layout of drawings and notes
3) likely user intent.
Keep the response concise and practical.`
                            })
                        });
                        const parsedVision = await readApiResponse(visionResponse);
                        if (visionResponse.ok) {
                            visionSummary = String(parsedVision.data?.reply || '').trim();
                        }
                    }
                } catch (visionError) {
                    console.warn('Canvas vision analysis failed:', visionError?.message || visionError);
                }
            }

            const response = await fetchWithAuth('/api/ai/chat', {
                method: 'POST',
                body: JSON.stringify({
                    message: `You are helping in Note Studio.
Current note title: ${title || 'Untitled'}
Current note summary: ${contextSummary || 'No content yet'}
Live canvas context (JSON):
${JSON.stringify(canvasContext, null, 2)}
${visionSummary ? `Visual canvas analysis:\n${visionSummary}\n` : ''}
User request: ${prompt}`,
                    history: historyPayload
                })
            });
            const parsed = await readApiResponse(response);
            if (!response.ok) throw new Error(resolveApiError(response, parsed.data, 'AI request failed'));

            setAiMessages(prev => [...prev, {
                id: createId('assistant'),
                role: 'assistant',
                content: parsed.data?.reply || 'No response from AI.'
            }]);
            setDirty(true);
        } catch (error) {
            pushToast(error.message || 'AI request failed', 'error');
        } finally {
            setIsAskingAi(false);
        }
    };

    const insertAiMessageAsBlock = (message) => {
        if (!message?.content) return;
        addBlock('paragraph');
        setBlocks(prev => {
            const next = [...prev];
            next[next.length - 1] = {
                ...next[next.length - 1],
                text: message.content
            };
            return next;
        });
        trackAction('Inserted AI response into note');
        setDirty(true);
        pushToast('Inserted AI response into canvas.');
    };

    // Smooth scroll for AI panel
    const aiScrollToBottom = () => {
        if (!aiScrollContainerRef.current) return;
        aiScrollContainerRef.current.scrollTo({
            top: aiScrollContainerRef.current.scrollHeight,
            behavior: 'smooth'
        });
    };

    const aiScrollToTop = () => {
        if (!aiScrollContainerRef.current) return;
        aiScrollContainerRef.current.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    };

    useEffect(() => {
        if (!showAiScrollButton && isAiPanelOpen) {
            aiScrollToBottom();
        }
    }, [aiMessages, isAskingAi, isAiPanelOpen, showAiScrollButton]);

    const handleAiScroll = (e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.target;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
        const isNearTop = scrollTop < 150;
        setShowAiScrollButton(!isNearBottom);
        setShowAiScrollTopButton(!isNearTop && scrollHeight > clientHeight * 1.5);
    };

    const requestTranslation = async (messageId, langCode, options = {}) => {
        const key = `${messageId}:${langCode}`;
        if (!options.force && translationCache[key]) {
            setTranslationError('');
            return;
        }

        const message = aiMessages.find(item => item.id === messageId);
        if (!message?.content) {
            setTranslationError('Message content not found.');
            return;
        }

        setIsTranslating(true);
        setTranslationError('');
        try {
            const response = await fetchWithAuth('/api/ai/translate', {
                method: 'POST',
                body: JSON.stringify({
                    text: message.content,
                    targetLang: langCode
                })
            });
            const parsed = await readApiResponse(response);
            if (!response.ok) throw new Error(resolveApiError(response, parsed.data, 'Translation failed'));
            const translated = String(parsed.data?.reply || parsed.data?.result || '').trim();
            if (!translated) throw new Error('Translation returned empty text');

            setTranslationCache(prev => ({ ...prev, [key]: translated }));
        } catch (error) {
            console.error("DEBUG Translation Error:", error);
            setTranslationError(error.message || 'Translation failed');
            pushToast(error.message || 'Translation failed', 'error');
        } finally {
            setIsTranslating(false);
        }
    };

    const openTranslateView = async (messageId) => {
        const lang = translatePanel.lang || 'hi';
        setTranslatePanel({ open: true, messageId, lang });
        await requestTranslation(messageId, lang);
    };

    const changeTranslationLanguage = async (langCode) => {
        if (!translatePanel.messageId) return;
        setTranslatePanel(prev => ({ ...prev, lang: langCode }));
        await requestTranslation(translatePanel.messageId, langCode);
    };

    const translatedKey = `${translatePanel.messageId || ''}:${translatePanel.lang || 'hi'}`;
    const translatedText = translationCache[translatedKey] || '';
    const translationSource = aiMessages.find(item => item.id === translatePanel.messageId);
    const selectedTranslateLabel = TRANSLATE_LANGS.find(lang => lang.code === translatePanel.lang)?.label || 'Language';

    const handleEditorKeyDown = (event, block) => {
        if (block.type !== 'code') return;
        const currentText = String(block.text || '');
        const target = event.currentTarget;
        const start = target.selectionStart;
        const end = target.selectionEnd;

        if (event.key === 'Tab') {
            event.preventDefault();
            const indent = '    ';
            const nextText = `${currentText.slice(0, start)}${indent}${currentText.slice(end)}`;
            updateBlock(block.id, { text: nextText });
            requestAnimationFrame(() => {
                target.selectionStart = target.selectionEnd = start + indent.length;
            });
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            const beforeCursor = currentText.slice(0, start);
            const currentLine = beforeCursor.split('\n').pop() || '';
            const indentMatch = currentLine.match(/^\s*/);
            const indent = indentMatch ? indentMatch[0] : '';
            const insertion = `\n${indent}`;
            const nextText = `${currentText.slice(0, start)}${insertion}${currentText.slice(end)}`;
            updateBlock(block.id, { text: nextText });
            requestAnimationFrame(() => {
                const caretPos = start + insertion.length;
                target.selectionStart = target.selectionEnd = caretPos;
            });
        }
    };

    const renderBlock = (block, index) => {
        const style = block.style || {};
        const textStyle = {
            fontWeight: style.bold ? 700 : 500,
            fontStyle: style.italic ? 'italic' : 'normal',
            textDecoration: style.underline ? 'underline' : 'none',
            color: style.color || '#334155',
            fontSize: style.fontSize || 16,
            textAlign: style.align || 'left'
        };

        if (block.type === 'divider') {
            return (
                <div key={block.id} className="py-3">
                    <div className="h-px w-full bg-slate-200 dark:bg-slate-700" />
                </div>
            );
        }

        return (
            <div key={block.id} className="rounded-xl theme-border bg-white dark:bg-slate-900 p-3 transition-colors duration-300">
                <div className="flex items-center gap-2 mb-2">
                    <select
                        value={block.type}
                        onChange={(event) => {
                            const nextType = event.target.value;
                            updateBlock(block.id, { type: nextType });
                            trackAction('Changed block type', nextType);
                        }}
                        className="text-[11px] font-semibold uppercase tracking-wide px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 theme-border text-slate-700 dark:text-slate-300"
                    >
                        {BLOCK_TYPES.map(type => (
                            <option key={type.id} value={type.id}>{type.label}</option>
                        ))}
                    </select>
                    <button
                        onClick={() => deleteBlock(block.id)}
                        className="ml-auto w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600 border border-rose-100 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors flex items-center justify-center"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                    </button>
                </div>

                <div className="flex items-start gap-2">
                    {(block.type === 'bullet' || block.type === 'numbered') && (
                        <span className="text-sm text-slate-400 pt-2 w-6 shrink-0 text-center">
                            {block.type === 'bullet' ? '•' : `${index + 1}.`}
                        </span>
                    )}
                    {block.type === 'todo' && (
                        <input
                            type="checkbox"
                            checked={Boolean(block.checked)}
                            onChange={(event) => {
                                const checked = event.target.checked;
                                updateBlock(block.id, { checked });
                                trackAction('Updated todo', checked ? 'checked' : 'unchecked');
                            }}
                            className="mt-2 w-4 h-4 accent-indigo-600"
                        />
                    )}

                    <textarea
                        value={block.text || ''}
                        onFocus={() => {
                            setSelectedBlockId(block.id);
                            setCurrentActivity(`Editing ${block.type} block`);
                        }}
                        onChange={(event) => updateBlock(block.id, { text: event.target.value })}
                        onKeyDown={(event) => handleEditorKeyDown(event, block)}
                        rows={block.type === 'code'
                            ? Math.max(6, String(block.text || '').split('\n').length)
                            : Math.max(1, String(block.text || '').split('\n').length)}
                        placeholder={block.type === 'code' ? 'Write code, pseudocode, or structured notes...' : 'Start typing...'}
                        spellCheck={block.type !== 'code'}
                        autoCapitalize="off"
                        autoCorrect="off"
                        className={block.type === 'code'
                            ? 'w-full outline-none resize-none font-mono rounded-lg border border-slate-700 bg-slate-900 text-slate-100 p-3 text-sm leading-6 shadow-inner caret-cyan-300'
                            : 'w-full outline-none resize-none bg-transparent text-sm leading-7 p-1'}
                        style={block.type === 'code' ? undefined : textStyle}
                    />
                </div>
            </div>
        );
    };

    const renderDrawing = (shape) => {
        if (!shape) return null;
        if (shape.kind === 'stroke') {
            return (
                <path
                    key={shape.id}
                    d={toPath(shape.points)}
                    fill="none"
                    stroke={shape.color}
                    strokeWidth={shape.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={shape.tool === 'highlighter' ? 0.45 : 1}
                />
            );
        }

        const x = Math.min(shape.x1, shape.x2);
        const y = Math.min(shape.y1, shape.y2);
        const width = Math.abs(shape.x2 - shape.x1);
        const height = Math.abs(shape.y2 - shape.y1);
        if (shape.shape === 'line') {
            return (
                <line
                    key={shape.id}
                    x1={shape.x1}
                    y1={shape.y1}
                    x2={shape.x2}
                    y2={shape.y2}
                    stroke={shape.color}
                    strokeWidth={shape.width}
                    strokeLinecap="round"
                />
            );
        }
        if (shape.shape === 'ellipse') {
            return (
                <ellipse
                    key={shape.id}
                    cx={x + (width / 2)}
                    cy={y + (height / 2)}
                    rx={width / 2}
                    ry={height / 2}
                    fill="transparent"
                    stroke={shape.color}
                    strokeWidth={shape.width}
                />
            );
        }
        return (
            <rect
                key={shape.id}
                x={x}
                y={y}
                width={width}
                height={height}
                fill="transparent"
                stroke={shape.color}
                strokeWidth={shape.width}
                rx="8"
            />
        );
    };

    return (
        <ErrorBoundary>
            <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex flex-col h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-sans overflow-hidden transition-colors duration-500 relative will-change-transform"
                onMouseUp={endDrawing}
                onMouseMove={moveDrawing}
            >
                {/* Header */}
                <header className="h-16 shrink-0 theme-border-b liquid-glass dark:liquid-glass liquid-glass flex items-center justify-between px-4 md:px-8 z-50 transition-colors duration-500">
                    <div className="flex items-center gap-4">
                        <button onClick={() => goBackOrFallback('/dashboard?tab=notes')} className="p-2 -ml-2 rounded-xl text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div className="flex flex-col">
                            <h1 className="text-lg md:text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                Note Studio
                            </h1>
                            <span className="text-[10px] md:text-xs font-semibold text-slate-400 dark:text-slate-500 hidden sm:flex items-center gap-1.5 uppercase tracking-wider">
                                Write, sketch, attach files, and collaborate with AI in one canvas <Sparkles className="w-3 h-3 text-amber-400" />
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40 rounded-lg shadow-sm transition-colors duration-500">
                            <PenLine className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                            <span className="text-xs font-bold text-amber-700 dark:text-amber-500">Notion-style notes + whiteboard workspace</span>
                        </div>
                    </div>
                </header>
                {/* Main Content Workspace */}
                <div className="flex-1 flex min-h-0 relative z-0">

                    {/* Left Panel: AI Assistant */}
                    <div className={`shrink-0 h-full theme-border-r liquid-glass dark:liquid-glass liquid-glass flex flex-col transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] will-change-transform z-20 ${isAiPanelOpen ? 'w-full md:w-[380px] lg:w-[420px] translate-x-0 absolute md:static' : 'w-0 -translate-x-full absolute overflow-hidden'
                        }`}>
                        <div className="h-14 shrink-0 theme-border-b flex items-center justify-between px-5 liquid-glass dark:liquid-glass liquid-glass transition-colors duration-500">
                            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                <Bot className="w-5 h-5 text-indigo-500" /> Studio Assistant
                            </h3>
                            <div className="flex items-center gap-1">
                                <button className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                    <Settings className="w-4 h-4" />
                                </button>
                                <button onClick={() => setIsAiPanelOpen(false)} className="md:hidden p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        <div
                            ref={aiScrollContainerRef}
                            onScroll={handleAiScroll}
                            className="flex-1 min-h-0 overflow-y-auto slim-scrollbar p-5 space-y-6 bg-slate-50/30 dark:bg-slate-950/30 scroll-smooth relative transition-colors duration-500"
                        >
                            {translatePanel.open ? (
                                <div className="h-full flex flex-col relative animate-in fade-in slide-in-from-right-4 duration-300">
                                    <div className="flex items-center justify-between gap-2 mb-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-lg bg-blue-100 dark:liquid-glass flex items-center justify-center">
                                                <Languages className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                                            </div>
                                            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Translation</p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <select
                                                value={translatePanel.lang}
                                                onChange={(event) => changeTranslationLanguage(event.target.value)}
                                                className="h-8 px-2 rounded-lg bg-white dark:bg-slate-800 theme-border text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none hover:border-slate-300 dark:hover:border-slate-600 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40 transition-all cursor-pointer"
                                            >
                                                {TRANSLATE_LANGS.map(lang => (
                                                    <option key={lang.code} value={lang.code}>{lang.label}</option>
                                                ))}
                                            </select>
                                            <button
                                                onClick={() => requestTranslation(translatePanel.messageId, translatePanel.lang, { force: true })}
                                                disabled={isTranslating}
                                                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 theme-border text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-center disabled:opacity-50"
                                                title="Refresh Translation"
                                            >
                                                <RefreshCw className={`w-3.5 h-3.5 ${isTranslating ? 'animate-spin text-blue-600 dark:text-blue-400' : ''}`} />
                                            </button>
                                            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />
                                            <button
                                                onClick={() => setTranslatePanel(prev => ({ ...prev, open: false }))}
                                                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 theme-border text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-center"
                                                title="Close Translation"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1 scrollbar-hide">
                                        {isTranslating ? (
                                            <div className="h-40 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-3">
                                                <Loader2 className="w-5 h-5 animate-spin text-blue-500 dark:text-blue-400" />
                                                <span className="text-xs font-medium">Translating to {selectedTranslateLabel}...</span>
                                            </div>
                                        ) : translationError ? (
                                            <div className="p-4 rounded-xl bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800/30 text-orange-700 dark:text-orange-400 text-sm flex items-start gap-2">
                                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                                {translationError}
                                            </div>
                                        ) : translatedText ? (
                                            <div className="space-y-4">
                                                <div className="group relative rounded-2xl theme-border hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
                                                    <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button className="p-1.5 rounded-md text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="Copy Original">
                                                            <Copy className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 mb-3">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                                                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Original Text</p>
                                                    </div>
                                                    <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-h-32 overflow-y-auto slim-scrollbar prose prose-sm prose-slate dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: renderMarkdown(translationSource?.content || '') }} />
                                                </div>
                                                <div className="relative rounded-2xl border border-blue-200 dark:border-blue-800/50 bg-gradient-to-br from-blue-50/80 to-indigo-50/50 dark:from-blue-900/20 dark:to-indigo-900/20 p-5 shadow-sm">
                                                    <div className="absolute top-0 right-0 p-2">
                                                        <button className="p-1.5 rounded-md text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-100 dark:hover:liquid-glass transition-colors" title="Copy Translation">
                                                            <Copy className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 mb-3">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                                                        <p className="text-[10px] font-bold uppercase tracking-widest text-blue-700 dark:text-blue-400">{selectedTranslateLabel} Translation</p>
                                                    </div>
                                                    <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium prose prose-sm prose-slate dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: renderMarkdown(translatedText) }} />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="h-40 flex items-center justify-center text-sm text-slate-400 dark:text-slate-500">
                                                No cached translation found.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {/* Premium Context Status Card */}
                                    <div className="rounded-2xl border border-indigo-100/60 dark:border-indigo-800/40 bg-white dark:liquid-glass p-4 shadow-[0_4px_20px_rgba(99,102,241,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.2)] relative overflow-hidden group/status">
                                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/40 to-transparent dark:from-indigo-900/20 pointer-events-none opacity-50 group-hover/status:opacity-100 transition-opacity" />
                                        <div className="relative">
                                            <div className="flex items-center justify-between mb-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="relative flex items-center justify-center w-3 h-3">
                                                        <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-60 duration-1000" />
                                                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                                                    </div>
                                                    <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-900/60 dark:text-indigo-400/80">Canvas Sync Active</span>
                                                </div>
                                                <Sparkles className="w-3.5 h-3.5 text-indigo-400/70 dark:text-indigo-400" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 text-[11px] font-medium">
                                                <div className="bg-slate-50/80 dark:liquid-glass rounded-xl px-2.5 py-1.5 flex items-center justify-between theme-border">
                                                    <span className="text-slate-400 dark:text-slate-500">Blocks</span>
                                                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{blocks.length}</span>
                                                </div>
                                                <div className="bg-slate-50/80 dark:liquid-glass rounded-xl px-2.5 py-1.5 flex items-center justify-between theme-border">
                                                    <span className="text-slate-400 dark:text-slate-500">Sketches</span>
                                                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{drawings.length}</span>
                                                </div>
                                                <div className="bg-slate-50/80 dark:liquid-glass rounded-xl px-2.5 py-1.5 flex items-center justify-between theme-border">
                                                    <span className="text-slate-400 dark:text-slate-500">Stickies</span>
                                                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{stickyNotes.length}</span>
                                                </div>
                                                <div className="bg-slate-50/80 dark:liquid-glass rounded-xl px-2.5 py-1.5 flex items-center justify-between theme-border">
                                                    <span className="text-slate-400 dark:text-slate-500">Files</span>
                                                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{attachments.length}</span>
                                                </div>
                                            </div>

                                            <div className="mt-3 pt-3 theme-border-t">
                                                <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-2">Quick Actions</p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {['Summarize Canvas', 'Generate Ideas', 'Fix Grammar'].map(action => (
                                                        <button
                                                            key={action}
                                                            onClick={() => {
                                                                setAiInput(`Please ${action.toLowerCase()} based on my currect canvas state.`);
                                                            }}
                                                            className="px-2 py-1 rounded-md bg-white dark:bg-slate-800 theme-border text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors shadow-sm"
                                                        >
                                                            {action}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {aiMessages.map(message => (
                                        <div
                                            key={message.id}
                                            className={`group/msg relative rounded-2xl p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all ${message.role === 'assistant'
                                                ? 'border-indigo-100/60 dark:border-indigo-800/40 bg-gradient-to-br from-indigo-50/30 to-white dark:from-indigo-950/30 dark:to-slate-900 hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)]'
                                                : 'border-slate-100 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 ml-6'}`}
                                        >
                                            <div className="flex items-center gap-2 mb-2">
                                                {message.role === 'assistant' ? (
                                                    <>
                                                        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
                                                            <Bot className="w-3 h-3 text-white" />
                                                        </div>
                                                        <span className="text-[11px] font-bold text-indigo-900/60 dark:text-indigo-400/80 uppercase tracking-wider">AI Mentor</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
                                                            <UserCircle className="w-3 h-3 text-slate-500" />
                                                        </div>
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">You</span>
                                                    </>
                                                )}
                                            </div>

                                            <div className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed prose prose-sm prose-slate dark:prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-slate-900 prose-pre:text-slate-50 prose-pre:p-3 prose-pre:rounded-xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }} />

                                            {message.role === 'assistant' && (
                                                <div className="absolute -bottom-3 right-4 opacity-0 group-hover/msg:opacity-100 translate-y-1 group-hover/msg:translate-y-0 transition-all flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.25)] theme-border">
                                                    <button
                                                        onClick={() => openTranslateView(message.id)}
                                                        className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:liquid-glass transition-colors flex items-center gap-1.5"
                                                        title="Translate"
                                                    >
                                                        <Languages className="w-3.5 h-3.5" />
                                                    </button>
                                                    <div className="w-px h-3 bg-slate-200 dark:bg-slate-700" />
                                                    <button
                                                        onClick={() => insertAiMessageAsBlock(message)}
                                                        className="px-2 py-1.5 rounded-lg text-[11px] font-bold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors flex items-center gap-1"
                                                        title="Insert into canvas"
                                                    >
                                                        <Plus className="w-3 h-3" /> Insert
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ))}

                                    {isAskingAi && (
                                        <div className="rounded-2xl border border-indigo-100 dark:border-indigo-800/40 bg-white dark:bg-slate-800 p-4 flex items-center gap-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                                            <div className="relative flex items-center justify-center w-6 h-6">
                                                <div className="absolute inset-0 border-2 border-indigo-200 rounded-full" />
                                                <div className="absolute inset-0 border-2 border-indigo-600 rounded-full border-t-transparent animate-spin" />
                                            </div>
                                            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Analyzing context...</span>
                                        </div>
                                    )}
                                    <div ref={aiMessagesEndRef} className="h-4" />
                                </div>
                            )}
                        </div>

                        {/* Auto-Scroll Buttons for AI Panel */}
                        <AnimatePresence>
                            {showAiScrollTopButton && (
                                <motion.button
                                    initial={{ opacity: 0, y: -20, scale: 0.8 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -20, scale: 0.8 }}
                                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                    onClick={aiScrollToTop}
                                    className="absolute top-16 left-1/2 -translate-x-1/2 p-2.5 rounded-full liquid-glass dark:bg-slate-800/95 liquid-glass shadow-[0_8px_32px_rgba(30,27,75,0.12)] theme-border text-indigo-500 hover:text-indigo-700 dark:text-indigo-400 hover:shadow-[0_12px_40px_rgba(30,27,75,0.16)] hover:-translate-y-1 transition-all z-40 group flex items-center justify-center cursor-pointer will-change-transform"
                                    title="Scroll to older messages"
                                >
                                    <ChevronUp className="w-4 h-4 group-hover:animate-bounce" />
                                </motion.button>
                            )}
                        </AnimatePresence>

                        <AnimatePresence>
                            {showAiScrollButton && (
                                <motion.button
                                    initial={{ opacity: 0, y: 20, scale: 0.8 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 20, scale: 0.8 }}
                                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                    onClick={aiScrollToBottom}
                                    className="absolute bottom-32 left-1/2 -translate-x-1/2 p-2.5 rounded-full liquid-glass dark:bg-slate-800/95 liquid-glass shadow-[0_8px_32px_rgba(30,27,75,0.12)] theme-border text-indigo-500 hover:text-indigo-700 dark:text-indigo-400 hover:shadow-[0_12px_40px_rgba(30,27,75,0.16)] hover:-translate-y-1 transition-all z-40 group flex items-center justify-center cursor-pointer will-change-transform"
                                    title="Scroll to latest message"
                                >
                                    <ChevronDown className="w-4 h-4 group-hover:animate-bounce" />
                                </motion.button>
                            )}
                        </AnimatePresence>

                        {/* Unified Smart Input Bar */}
                        < div className="p-4 liquid-glass dark:liquid-glass liquid-glass theme-border-t z-10" >
                            <div className="relative rounded-2xl bg-slate-50/80 dark:liquid-glass theme-border shadow-inner focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-300 dark:focus-within:border-indigo-600 transition-all">
                                <textarea
                                    value={aiInput}
                                    onChange={(event) => setAiInput(event.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            askAi();
                                        }
                                    }}
                                    placeholder="Message Studio Assistant..."
                                    className="w-full max-h-32 min-h-[44px] bg-transparent pl-4 pr-12 py-3 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none outline-none slim-scrollbar"
                                    rows={aiInput.split('\n').length > 1 ? Math.min(aiInput.split('\n').length, 4) : 1}
                                />
                                <div className="absolute right-2 bottom-1.5">
                                    <button
                                        onClick={askAi}
                                        disabled={isAskingAi || !aiInput.trim()}
                                        className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center hover:bg-indigo-600 transition-colors disabled:opacity-30 shadow-md"
                                    >
                                        {isAskingAi ? <Loader2 className="w-4 h-4 animate-spin text-white/70" /> : <Send className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                            <div className="mt-2 text-[10px] text-center text-slate-400 font-medium">
                                AI can read everything on your canvas.
                            </div>
                        </div >
                    </div>

                    {!isAiPanelOpen && (
                        <div className="w-12 shrink-0 theme-border-r bg-gradient-to-b from-white to-indigo-50/40 dark:from-slate-900 dark:to-slate-900 flex items-start justify-center pt-4 z-10 transition-all duration-300">
                            <button
                                onClick={() => setIsAiPanelOpen(true)}
                                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-indigo-50 dark:hover:bg-slate-700 theme-border transition-colors flex items-center justify-center shadow-sm"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    <section className="flex-1 min-w-0 h-full flex flex-col relative z-0 bg-gradient-to-b from-slate-50/50 to-indigo-50/30 dark:from-slate-950/50 dark:to-indigo-950/20">

                        {/* Floating Top Toolbar (Title & Actions) */}
                        <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
                            <div className="pointer-events-auto flex items-center gap-2 liquid-glass dark:liquid-glass liquid-glass theme-border p-2 rounded-2xl shadow-[0_8px_30px_rgba(37,99,235,0.08)] hover:shadow-[0_8px_40px_rgba(37,99,235,0.12)] transition-all">
                                <input
                                    value={title}
                                    onChange={(event) => {
                                        setTitle(event.target.value);
                                        markDirty();
                                    }}
                                    className="w-[180px] md:w-[240px] px-3 py-1.5 rounded-xl bg-transparent text-sm font-bold text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:liquid-glass dark:focus:liquid-glass transition-all"
                                    placeholder="Untitled note"
                                />
                            </div>

                            <div className="pointer-events-auto flex items-center gap-2 liquid-glass dark:liquid-glass liquid-glass theme-border p-2 rounded-2xl shadow-[0_8px_30px_rgba(37,99,235,0.08)] hover:shadow-[0_8px_40px_rgba(37,99,235,0.12)] transition-all">
                                <button
                                    onClick={() => addBlock('paragraph')}
                                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold theme-border hover:bg-indigo-50 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-1.5 shadow-sm"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Add Block</span>
                                </button>
                                <button
                                    onClick={() => persistNote({ silent: false })}
                                    disabled={isSaving}
                                    className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-black transition-all disabled:opacity-50 flex items-center gap-1.5 shadow-[0_4px_12px_rgba(15,23,42,0.2)]"
                                >
                                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                    <span className="hidden sm:inline">{manualSaveLabel}</span>
                                </button>
                            </div>
                        </div>
                        {/* Floating Bottom Canvas Toolbar (Drawing & Media) */}
                        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                            <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2 liquid-glass dark:bg-slate-900/75 liquid-glass theme-border p-2 md:p-2.5 rounded-full shadow-[0_12px_40px_rgba(15,23,42,0.12)] hover:shadow-[0_16px_48px_rgba(15,23,42,0.18)] transition-shadow">
                                {TOOL_OPTIONS.map(option => (
                                    <button
                                        key={option.id}
                                        onClick={() => handleToolSelect(option.id)}
                                        className={`w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center rounded-full transition-all duration-300 ${tool === option.id
                                            ? 'bg-slate-900 text-white shadow-md scale-110'
                                            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:liquid-glass hover:text-slate-800 dark:hover:text-white'
                                            }`}
                                        title={option.label}
                                    >
                                        <option.icon className="w-4 h-4 md:w-4.5 md:h-4.5" />
                                    </button>
                                ))}

                                <div className="w-0.5 h-6 bg-slate-200/60 dark:bg-slate-700/60 mx-1 md:mx-2 rounded-full" />

                                <div className="flex items-center gap-1.5 md:gap-2">
                                    <label className="relative flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-full hover:bg-slate-100/80 dark:hover:liquid-glass cursor-pointer overflow-hidden transition-colors group" title="Stroke Color">
                                        <div className="absolute inset-1 rounded-full border-[3px] border-white shadow-inner pointer-events-none z-10" style={{ backgroundColor: drawColor }} />
                                        <input
                                            type="color"
                                            value={drawColor}
                                            onChange={(event) => setDrawColor(event.target.value)}
                                            className="absolute inset-[-10px] w-14 h-14 opacity-0 cursor-pointer"
                                        />
                                    </label>

                                    <div className="relative group/slider w-9 h-9 md:w-10 md:h-10 rounded-full hover:bg-slate-100/80 dark:hover:liquid-glass flex items-center justify-center cursor-pointer transition-colors" title="Stroke Width">
                                        <Minus className="w-4 h-4 md:w-4.5 md:h-4.5 text-slate-500 dark:text-slate-400 group-hover/slider:text-slate-800 dark:group-hover/slider:text-white" strokeWidth={drawWidth / 3 + 1} />
                                        <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 liquid-glass dark:liquid-glass liquid-glass theme-border p-3 rounded-2xl shadow-xl opacity-0 group-hover/slider:opacity-100 pointer-events-none group-hover/slider:pointer-events-auto transition-all translate-y-2 group-hover/slider:translate-y-0">
                                            <input
                                                type="range"
                                                min="1"
                                                max="16"
                                                value={drawWidth}
                                                onChange={(event) => setDrawWidth(Number(event.target.value))}
                                                className="w-24 accent-slate-900"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="w-0.5 h-6 bg-slate-200/60 dark:bg-slate-700/60 mx-1 md:mx-2 rounded-full" />

                                <button
                                    onClick={addStickyNote}
                                    className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-amber-500 hover:bg-amber-50/80 dark:hover:bg-amber-900/30 hover:text-amber-600 transition-colors"
                                    title="Add Sticky Note"
                                >
                                    <StickyNote className="w-4 h-4 md:w-4.5 md:h-4.5" />
                                </button>
                                <button
                                    onClick={openFilePicker}
                                    className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:liquid-glass hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                                    title="Attach File"
                                >
                                    <Paperclip className="w-4 h-4 md:w-4.5 md:h-4.5" />
                                </button>
                                <button
                                    onClick={() => setDrawings([])}
                                    className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-900/30 hover:text-rose-600 transition-colors"
                                    title="Clear Sketch"
                                >
                                    <Trash2 className="w-4 h-4 md:w-4.5 md:h-4.5" />
                                </button>
                            </div>
                        </div>
                        {/* Text Style Floating Bar (Only appears when text typing block is focused or nearby) */}
                        <div className="absolute top-20 right-4 z-20 pointer-events-none">
                            <div className="pointer-events-auto flex flex-col md:flex-row items-center gap-1.5 liquid-glass dark:liquid-glass liquid-glass theme-border p-2 rounded-2xl md:rounded-full shadow-[0_8px_30px_rgba(37,99,235,0.06)] hover:shadow-[0_8px_40px_rgba(37,99,235,0.1)] transition-all">
                                <button
                                    onClick={() => applyStyleToSelectedBlock({ bold: !selectedBlock?.style?.bold })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${selectedBlock?.style?.bold ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}`}
                                >
                                    <Bold className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => applyStyleToSelectedBlock({ italic: !selectedBlock?.style?.italic })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${selectedBlock?.style?.italic ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}`}
                                >
                                    <Italic className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => applyStyleToSelectedBlock({ underline: !selectedBlock?.style?.underline })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${selectedBlock?.style?.underline ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}`}
                                >
                                    <Underline className="w-3.5 h-3.5" />
                                </button>

                                <div className="w-px md:h-5 h-px md:w-5 bg-slate-200/80 dark:bg-slate-700/80 mx-1" />

                                <button
                                    onClick={() => applyStyleToSelectedBlock({ align: 'left' })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${(selectedBlock?.style?.align || 'left') === 'left' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}`}
                                >
                                    <AlignLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => applyStyleToSelectedBlock({ align: 'center' })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${(selectedBlock?.style?.align || 'left') === 'center' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}`}
                                >
                                    <AlignCenter className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => applyStyleToSelectedBlock({ align: 'right' })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${(selectedBlock?.style?.align || 'left') === 'right' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}`}
                                >
                                    <AlignRight className="w-3.5 h-3.5" />
                                </button>

                                <div className="w-px md:h-5 h-px md:w-5 bg-slate-200/80 dark:bg-slate-700/80 mx-1" />

                                <select
                                    value={selectedBlock?.style?.fontSize || 16}
                                    onChange={(event) => applyStyleToSelectedBlock({ fontSize: Number(event.target.value) })}
                                    className="h-8 pr-2 pl-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer theme-border"
                                >
                                    <option value={14}>14</option>
                                    <option value={16}>16</option>
                                    <option value={18}>18</option>
                                    <option value={22}>22</option>
                                    <option value={26}>26</option>
                                </select>
                                <label className="relative flex items-center justify-center w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer overflow-hidden transition-colors" title="Text Color">
                                    <div className="absolute inset-1.5 rounded-full border border-black/10 pointer-events-none z-10" style={{ backgroundColor: selectedBlock?.style?.color || '#334155' }} />
                                    <input
                                        type="color"
                                        value={selectedBlock?.style?.color || '#334155'}
                                        onChange={(event) => applyStyleToSelectedBlock({ color: event.target.value })}
                                        className="absolute inset-[-10px] w-12 h-12 opacity-0 cursor-pointer"
                                    />
                                </label>
                            </div>
                        </div>

                        {/* Canvas Scrollable Area */}
                        <div className="flex-1 min-h-0 overflow-y-auto slim-scrollbar pt-24 pb-32 px-4 md:px-8 xl:px-24 space-y-6 relative z-0">
                            {isLoadingNote ? (
                                <div className="h-full min-h-[280px] flex items-center justify-center">
                                    <div className="flex items-center gap-2 text-slate-500">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Loading note...
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="rounded-2xl theme-border bg-white dark:bg-slate-900 p-3 space-y-3 shadow-[0_8px_24px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Document Canvas</p>
                                        {blocks.map((block, index) => renderBlock(block, index))}
                                    </div>

                                    <div className="rounded-2xl theme-border bg-white dark:bg-slate-900 overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
                                        <div className="px-3 py-2 theme-border-b">
                                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Sketch + Sticky Canvas</p>
                                            <p className="text-[11px] text-slate-400">Tool: {tool}</p>
                                        </div>
                                        <div
                                            ref={boardRef}
                                            className="relative h-[360px] w-full bg-[linear-gradient(rgba(148,163,184,0.14)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.14)_1px,transparent_1px)] [background-size:20px_20px]"
                                        >
                                            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(99,102,241,0.12),transparent_40%),radial-gradient(circle_at_80%_90%,rgba(14,165,233,0.1),transparent_35%)] pointer-events-none" />
                                            {stickyNotes.map(sticky => (
                                                <div
                                                    key={sticky.id}
                                                    className="absolute w-[180px] rounded-bl-xl rounded-br-2xl rounded-tr-xl rounded-tl-xl border border-black/5 shadow-[2px_10px_20px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)] hover:shadow-[4px_16px_30px_rgba(0,0,0,0.12)] transition-shadow group/sticky overflow-hidden"
                                                    style={{ left: sticky.x, top: sticky.y, background: sticky.color }}
                                                >
                                                    {/* Folded corner effect */}
                                                    <div className="absolute top-0 right-0 w-4 h-4 rounded-bl-lg liquid-glass opacity-0 group-hover/sticky:opacity-100 transition-opacity" />

                                                    <div
                                                        className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-black/40 border-b border-black/5 flex items-center justify-between cursor-move liquid-glass"
                                                        onMouseDown={(event) => {
                                                            const targetRect = event.currentTarget.getBoundingClientRect();
                                                            setDraggingSticky({
                                                                id: sticky.id,
                                                                dx: event.clientX - targetRect.left,
                                                                dy: event.clientY - targetRect.top
                                                            });
                                                        }}
                                                    >
                                                        <div className="flex items-center gap-1.5">
                                                            <StickyNote className="w-3 h-3" />
                                                            Note
                                                        </div>
                                                        <button
                                                            onClick={() => removeStickyNote(sticky.id)}
                                                            className="w-5 h-5 rounded-md text-black/40 hover:text-black/70 hover:liquid-glass flex items-center justify-center transition-colors opacity-0 group-hover/sticky:opacity-100"
                                                        >
                                                            ×
                                                        </button>
                                                    </div>
                                                    <textarea
                                                        value={sticky.text}
                                                        onChange={(event) => {
                                                            setStickyNotes(prev => prev.map(item => (
                                                                item.id === sticky.id ? { ...item, text: event.target.value } : item
                                                            )));
                                                            setDirty(true);
                                                        }}
                                                        placeholder="Jot down a thought..."
                                                        className="w-full h-24 px-3 py-2.5 bg-transparent text-sm text-black/80 font-medium leading-relaxed resize-none outline-none placeholder:text-black/30 placeholder:select-none"
                                                    />
                                                </div>
                                            ))}

                                            <svg
                                                className={`absolute inset-0 w-full h-full ${['pen', 'pencil', 'highlighter', 'eraser', 'line', 'rect', 'ellipse'].includes(tool) ? 'cursor-crosshair' : 'pointer-events-none'}`}
                                                onMouseDown={beginDrawing}
                                                onMouseMove={moveDrawing}
                                                onMouseUp={endDrawing}
                                                onMouseLeave={endDrawing}
                                            >
                                                {drawings.map(shape => renderDrawing(shape))}
                                                {draftDrawing && renderDrawing(draftDrawing)}
                                            </svg>
                                        </div>
                                    </div>

                                    <div className="rounded-2xl theme-border bg-white dark:bg-slate-900 p-3 shadow-[0_8px_24px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
                                        <div className="flex items-center justify-between mb-3">
                                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Attachments</p>
                                            <button
                                                onClick={openFilePicker}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold theme-border bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                Add
                                            </button>
                                        </div>
                                        {attachments.length ? (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {attachments.map(file => (
                                                    <div key={file.id} className="rounded-xl theme-border bg-slate-50 dark:bg-slate-800 p-2.5">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">{file.name}</p>
                                                                <p className="text-[11px] text-slate-500">{Math.ceil((file.size || 0) / 1024)} KB</p>
                                                            </div>
                                                            <button
                                                                onClick={() => removeAttachment(file.id)}
                                                                className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600 border border-rose-100 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors flex items-center justify-center"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                        {file.type?.startsWith('image/') && file.dataUrl ? (
                                                            <div className="mt-2 rounded-lg overflow-hidden theme-border bg-white dark:bg-slate-800">
                                                                <img src={file.dataUrl} alt={file.name} className="w-full h-28 object-cover" />
                                                            </div>
                                                        ) : (
                                                            <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                                                                {file.type?.startsWith('image/') ? <Image className="w-3.5 h-3.5" /> : <Paperclip className="w-3.5 h-3.5" />}
                                                                {file.tooLarge ? 'Metadata only (too large to embed).' : 'Embedded file saved with note.'}
                                                            </div>
                                                        )}
                                                        {file.dataUrl && (
                                                            <a
                                                                href={file.dataUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="mt-2 inline-flex text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                                                            >
                                                                Open attachment
                                                            </a>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="min-h-[90px] rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center">
                                                <span className="text-sm text-slate-400">No attachments yet. Add images, PDFs, or supporting files.</span>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="px-4 py-2 border-t border-indigo-100/80 dark:border-slate-800 liquid-glass dark:liquid-glass flex items-center justify-between text-xs">
                            <div className="text-slate-500">
                                <span className={`inline-block w-2 h-2 rounded-full mr-2 ${dirty ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                                {dirty ? 'Unsaved changes' : 'All changes synced'}
                                {lastSavedAt ? ` • Last saved ${new Date(lastSavedAt).toLocaleString()}` : ''}
                            </div>
                            <div className="text-slate-400">Canvas + AI + files are saved in one note document</div>
                        </div>
                    </section>
                </div >

                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.pdf,.txt,.md,.json,.csv,.doc,.docx,.ppt,.pptx"
                    onChange={handleAttachmentSelect}
                    className="hidden"
                />

                <AnimatePresence>
                    {toast && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 20 }}
                            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[160] px-4 py-2 rounded-2xl border shadow-xl text-sm font-semibold flex items-center gap-2 will-change-transform ${toast.type === 'error'
                                ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                                : toast.type === 'warning'
                                    ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                                    : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                }`}
                        >
                            {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                            {toast.message}
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div >
        </ErrorBoundary>
    );
}
