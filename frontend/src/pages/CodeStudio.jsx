import React, { useEffect, useMemo, useRef, useState } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft,
    Play,
    Save,
    Bot,
    Languages,
    RefreshCw,
    Undo2,
    FileDown,
    Sparkles,
    AlertTriangle,
    CheckCircle2,
    TerminalSquare,
    Loader2
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { fetchWithAuth } from '../utils/fetchWithAuth';
import { useSmartBackNavigation } from '../hooks/useSmartBackNavigation';

const LANGUAGE_OPTIONS = [
    { id: 'javascript', label: 'JavaScript' },
    { id: 'typescript', label: 'TypeScript' },
    { id: 'python', label: 'Python' },
    { id: 'java', label: 'Java' },
    { id: 'c', label: 'C' },
    { id: 'cpp', label: 'C++' },
    { id: 'csharp', label: 'C#' },
    { id: 'go', label: 'Go' },
    { id: 'rust', label: 'Rust' },
    { id: 'ruby', label: 'Ruby' },
    { id: 'php', label: 'PHP' },
    { id: 'swift', label: 'Swift' },
    { id: 'kotlin', label: 'Kotlin' }
];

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

const STUDIO_WELCOME_MESSAGE = 'Code Studio is ready. Ask anything about your current code, and after each run I can verify whether the output is correct and suggest fixes.';

const CODE_TEMPLATES = {
    javascript: `function main() {\n  const nums = [2, 7, 11, 15];\n  const target = 9;\n\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) {\n      return [seen.get(need), i];\n    }\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log(main());\n`,
    typescript: `function main(): number[] {\n  const nums: number[] = [2, 7, 11, 15];\n  const target = 9;\n\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need)!, i];\n    seen.set(nums[i], i);\n  }\n\n  return [];\n}\n\nconsole.log(main());\n`,
    python: `def main():\n    nums = [2, 7, 11, 15]\n    target = 9\n\n    seen = {}\n    for i, value in enumerate(nums):\n        need = target - value\n        if need in seen:\n            return [seen[need], i]\n        seen[value] = i\n\n    return []\n\nprint(main())\n`,
    java: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] nums = {2, 7, 11, 15};\n        int target = 9;\n\n        Map<Integer, Integer> seen = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) {\n            int need = target - nums[i];\n            if (seen.containsKey(need)) {\n                System.out.println(Arrays.toString(new int[]{seen.get(need), i}));\n                return;\n            }\n            seen.put(nums[i], i);\n        }\n\n        System.out.println("[]");\n    }\n}\n`,
    c: `#include <stdio.h>\n\nint main() {\n    int nums[] = {2, 7, 11, 15};\n    int size = 4;\n    int target = 9;\n\n    for (int i = 0; i < size; i++) {\n        for (int j = i + 1; j < size; j++) {\n            if (nums[i] + nums[j] == target) {\n                printf("[%d, %d]\\n", i, j);\n                return 0;\n            }\n        }\n    }\n\n    printf("[]\\n");\n    return 0;\n}\n`,
    cpp: `#include <iostream>\n#include <unordered_map>\n#include <vector>\n\nint main() {\n    std::vector<int> nums{2, 7, 11, 15};\n    int target = 9;\n\n    std::unordered_map<int, int> seen;\n    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {\n        int need = target - nums[i];\n        if (seen.count(need)) {\n            std::cout << "[" << seen[need] << ", " << i << "]\\n";\n            return 0;\n        }\n        seen[nums[i]] = i;\n    }\n\n    std::cout << "[]\\n";\n    return 0;\n}\n`,
    csharp: `using System;\nusing System.Collections.Generic;\n\nclass Program {\n    static void Main() {\n        int[] nums = { 2, 7, 11, 15 };\n        int target = 9;\n\n        var seen = new Dictionary<int, int>();\n        for (int i = 0; i < nums.Length; i++) {\n            int need = target - nums[i];\n            if (seen.ContainsKey(need)) {\n                Console.WriteLine($"[{seen[need]}, {i}]");\n                return;\n            }\n            seen[nums[i]] = i;\n        }\n\n        Console.WriteLine("[]");\n    }\n}\n`,
    go: `package main\n\nimport "fmt"\n\nfunc main() {\n\tnums := []int{2, 7, 11, 15}\n\ttarget := 9\n\tseen := map[int]int{}\n\n\tfor i, value := range nums {\n\t\tneed := target - value\n\t\tif index, ok := seen[need]; ok {\n\t\t\tfmt.Printf("[%d, %d]\\n", index, i)\n\t\t\treturn\n\t\t}\n\t\tseen[value] = i\n\t}\n\n\tfmt.Println("[]")\n}\n`,
    rust: `fn main() {\n    let nums = vec![2, 7, 11, 15];\n    let target = 9;\n    let mut seen = std::collections::HashMap::new();\n\n    for (i, value) in nums.iter().enumerate() {\n        let need = target - value;\n        if let Some(index) = seen.get(&need) {\n            println!("[{}, {}]", index, i);\n            return;\n        }\n        seen.insert(*value, i);\n    }\n\n    println!("[]");\n}\n`,
    ruby: `nums = [2, 7, 11, 15]\ntarget = 9\nseen = {}\n\nnums.each_with_index do |value, i|\n  need = target - value\n  if seen.key?(need)\n    puts "[#{seen[need]}, #{i}]"\n    exit\n  end\n  seen[value] = i\nend\n\nputs "[]"\n`,
    php: `<?php\n$nums = [2, 7, 11, 15];\n$target = 9;\n$seen = [];\n\nforeach ($nums as $i => $value) {\n    $need = $target - $value;\n    if (array_key_exists($need, $seen)) {\n        echo "[" . $seen[$need] . ", " . $i . "]\\n";\n        exit;\n    }\n    $seen[$value] = $i;\n}\n\necho "[]\\n";\n`,
    swift: `import Foundation\n\nlet nums = [2, 7, 11, 15]\nlet target = 9\nvar seen: [Int: Int] = [:]\n\nfor (i, value) in nums.enumerated() {\n    let need = target - value\n    if let idx = seen[need] {\n        print("[\\(idx), \\(i)]")\n        exit(0)\n    }\n    seen[value] = i\n}\n\nprint("[]")\n`,
    kotlin: `fun main() {\n    val nums = listOf(2, 7, 11, 15)\n    val target = 9\n    val seen = mutableMapOf<Int, Int>()\n\n    for ((i, value) in nums.withIndex()) {\n        val need = target - value\n        if (seen.containsKey(need)) {\n            println("[\${seen[need]}, $i]")\n            return\n        }\n        seen[value] = i\n    }\n\n    println("[]")\n}\n`
};

function extractCodeBlock(text) {
    const match = String(text || '').match(/```(?:[\w#+.-]+)?\n([\s\S]*?)```/);
    return match ? match[1].trim() : '';
}

function detectLanguage(text) {
    const raw = String(text || '').toLowerCase();
    if (raw.includes('```python')) return 'python';
    if (raw.includes('```java')) return 'java';
    if (raw.includes('```c++')) return 'cpp';
    if (raw.includes('```c#')) return 'csharp';
    if (raw.includes('```typescript') || raw.includes('```ts')) return 'typescript';
    if (raw.includes('```go')) return 'go';
    if (raw.includes('```rust')) return 'rust';
    if (raw.includes('```ruby')) return 'ruby';
    if (raw.includes('```php')) return 'php';
    if (raw.includes('```swift')) return 'swift';
    if (raw.includes('```kotlin')) return 'kotlin';
    return 'javascript';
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

export default function CodeStudio() {
    const location = useLocation();
    const { goBackOrFallback } = useSmartBackNavigation('/ai-mentor');
    const initialSeed = location.state?.seedPrompt || '';
    const initialLanguage = useMemo(() => detectLanguage(initialSeed), [initialSeed]);
    const initialCode = useMemo(() => extractCodeBlock(initialSeed), [initialSeed]);
    const initialRuntime = LANGUAGE_OPTIONS.find(lang => lang.id === initialLanguage) || LANGUAGE_OPTIONS[0];

    const [language, setLanguage] = useState(initialRuntime);
    const [code, setCode] = useState(initialCode || CODE_TEMPLATES[initialRuntime.id]);
    const [stdin, setStdin] = useState('');
    const [runResult, setRunResult] = useState(null);
    const [isRunning, setIsRunning] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [errorPrompt, setErrorPrompt] = useState({ open: false, error: '', note: '' });
    const [toast, setToast] = useState(null);
    const [isSavingCode, setIsSavingCode] = useState(false);
    const [isSavingConversation, setIsSavingConversation] = useState(false);
    const [aiInput, setAiInput] = useState('');
    const [expectedOutput, setExpectedOutput] = useState('');
    const [studioChatId] = useState(() => `code-studio-${Date.now()}`);
    const [aiMessages, setAiMessages] = useState(() => ([
        {
            id: `assistant-${Date.now()}`,
            role: 'assistant',
            content: STUDIO_WELCOME_MESSAGE
        }
    ]));

    const [translatePanel, setTranslatePanel] = useState({ open: false, messageId: null, lang: 'hi' });
    const [isTranslating, setIsTranslating] = useState(false);
    const [translationError, setTranslationError] = useState('');
    const [translationCache, setTranslationCache] = useState(() => {
        try {
            const raw = sessionStorage.getItem('codeStudioTranslationCache');
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    });

    const lineNumberRef = useRef(null);
    const editorRef = useRef(null);

    const lineCount = Math.max(1, code.split('\n').length);

    useEffect(() => {
        try {
            sessionStorage.setItem('codeStudioTranslationCache', JSON.stringify(translationCache));
        } catch {
            // Ignore storage failures (private mode/quota).
        }
    }, [translationCache]);

    const pushToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 2800);
    };

    const syncLineScroll = () => {
        if (!lineNumberRef.current || !editorRef.current) return;
        lineNumberRef.current.scrollTop = editorRef.current.scrollTop;
    };

    const handleLanguageChange = (nextId) => {
        const nextRuntime = LANGUAGE_OPTIONS.find(lang => lang.id === nextId) || LANGUAGE_OPTIONS[0];
        setLanguage(nextRuntime);
        setCode(prev => {
            if (!prev.trim() || prev.trim() === (CODE_TEMPLATES[language.id] || '').trim()) {
                return CODE_TEMPLATES[nextRuntime.id] || '';
            }
            return prev;
        });
    };

    const handleRunCode = async () => {
        if (!code.trim()) {
            pushToast('Write some code first.', 'warning');
            return;
        }
        setIsRunning(true);
        try {
            const response = await fetchWithAuth('/api/ai/code/run', {
                method: 'POST',
                body: JSON.stringify({
                    language: language.id,
                    code,
                    stdin
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Execution failed');

            setRunResult(data);

            if (!data.success && data.error) {
                setErrorPrompt({
                    open: true,
                    error: data.error,
                    note: ''
                });
            }
        } catch (error) {
            pushToast(error.message || 'Code run failed', 'error');
        } finally {
            setIsRunning(false);
        }
    };

    const askAiForError = async () => {
        if (!errorPrompt.error) return;

        const note = String(errorPrompt.note || '').trim();
        await submitAiAnalysis(note || `Please analyze this ${language.label} error and fix my code.`, {
            runtimeError: errorPrompt.error,
            closeErrorPrompt: true
        });
    };

    const submitAiAnalysis = async (message, options = {}) => {
        const note = String(message || '').trim();
        const runtimeError = String(options.runtimeError || '').trim();
        const expected = String(expectedOutput || '').trim();
        const wantsVerification = Boolean(
            options.verifyOnly
            || expected
            || /(verify|validation|validate|correct output|check output|wrong answer|expected output|is this correct)/i.test(note)
        );

        const userMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: note || `Please analyze this ${language.label} code and help me improve it.`
        };
        setAiMessages(prev => [...prev, userMessage]);
        setIsAnalyzing(true);

        try {
            const response = await fetchWithAuth('/api/ai/code/analyze', {
                method: 'POST',
                body: JSON.stringify({
                    language: language.id,
                    code,
                    error: runtimeError || runResult?.error || '',
                    question: note,
                    conversation: [...aiMessages, userMessage].slice(-8),
                    verifyOutput: wantsVerification,
                    expectedOutput: expected,
                    runtime: {
                        success: runResult?.success ?? null,
                        output: runResult?.output || '',
                        runOutput: runResult?.runOutput || '',
                        compileOutput: runResult?.compileOutput || '',
                        error: runtimeError || runResult?.error || '',
                        exitCode: runResult?.exitCode ?? null,
                        stdin: stdin || ''
                    },
                    editorMeta: {
                        lineCount,
                        characterCount: code.length
                    }
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'AI analysis failed');

            setAiMessages(prev => [...prev, {
                id: `assistant-${Date.now()}`,
                role: 'assistant',
                content: data.reply || 'No response received.',
                correctedCode: data.correctedCode || ''
            }]);
            if (options.closeErrorPrompt) {
                setErrorPrompt({ open: false, error: '', note: '' });
            }
        } catch (error) {
            pushToast(error.message || 'AI analysis failed', 'error');
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleAiPromptSubmit = async () => {
        const prompt = String(aiInput || '').trim();
        if (!prompt) {
            pushToast('Enter a message for AI.', 'warning');
            return;
        }
        setAiInput('');
        await submitAiAnalysis(prompt);
    };

    const handleVerifyOutput = async () => {
        if (!runResult) {
            pushToast('Run your code first so AI can verify output.', 'warning');
            return;
        }
        const expected = String(expectedOutput || '').trim();
        const verifyPrompt = expected
            ? `Verify whether my latest output is correct. Expected output: ${expected}`
            : `Verify whether my latest output is correct for this ${language.label} code. If not, explain and fix it.`;
        await submitAiAnalysis(verifyPrompt, { verifyOnly: true });
    };

    const handleImportFix = (fixedCode) => {
        if (!fixedCode) return;
        setCode(fixedCode);
        pushToast('AI fix imported into editor.');
    };

    const requestTranslation = async (messageId, langCode, options = {}) => {
        const isCorruptedTranslation = (value) => /(CPX(?:CB|IC)|INLINE_CODE|CODE_BLOCK|_TOKEN|here is the translated snippet|translated snippet\s*:)/i.test(String(value || ''));
        const forceRefresh = Boolean(options.force);
        const cacheKey = `${messageId}:${langCode}`;
        const cached = translationCache[cacheKey];
        if (!forceRefresh && cached && !isCorruptedTranslation(cached)) {
            setTranslationError('');
            return;
        }

        if (forceRefresh) {
            setTranslationCache(prev => {
                const next = { ...prev };
                delete next[cacheKey];
                return next;
            });
        }

        const msg = aiMessages.find(item => item.id === messageId);
        if (!msg?.content) {
            setTranslationError('No message content found to translate.');
            return;
        }

        setIsTranslating(true);
        setTranslationError('');
        try {
            const response = await fetchWithAuth('/api/ai/translate', {
                method: 'POST',
                body: JSON.stringify({
                    text: msg.content,
                    targetLang: langCode
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Translation failed');
            const translated = String(data.reply || data.result || '').trim();
            if (!translated) throw new Error('Translation returned empty content');

            setTranslationCache(prev => ({
                ...prev,
                [cacheKey]: translated
            }));
        } catch (error) {
            console.error("DEBUG Translation Error:", error);
            setTranslationError(error.message || 'Translation failed');
            pushToast(error.message || 'Translation failed', 'error');
        } finally {
            setIsTranslating(false);
        }
    };

    const openTranslatePanel = async (messageId) => {
        const langCode = translatePanel.lang || 'hi';
        const cacheKey = `${messageId}:${langCode}`;
        setTranslatePanel({ open: true, messageId, lang: langCode });
        if (translationCache[cacheKey]) {
            setTranslationError('');
            return;
        }
        await requestTranslation(messageId, langCode);
    };

    const changeTranslateLanguage = async (langCode) => {
        if (!translatePanel.messageId) return;
        const cacheKey = `${translatePanel.messageId}:${langCode}`;
        setTranslatePanel(prev => ({ ...prev, lang: langCode }));
        if (translationCache[cacheKey]) {
            setTranslationError('');
            return;
        }
        await requestTranslation(translatePanel.messageId, langCode);
    };

    const refreshTranslation = async () => {
        if (!translatePanel.messageId) return;
        await requestTranslation(translatePanel.messageId, translatePanel.lang || 'hi', { force: true });
    };

    const saveCodeToNotes = async () => {
        if (!code.trim()) return;
        setIsSavingCode(true);
        try {
            const content = `Language: ${language.label}\n\n\`\`\`${language.id}\n${code}\n\`\`\`\n${runResult?.error ? `\nLast Error:\n${runResult.error}\n` : ''}`;
            const response = await fetchWithAuth('/api/ai/notes', {
                method: 'POST',
                body: JSON.stringify({
                    title: `Code Studio - ${language.label}`,
                    content
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to save note');
            pushToast('Code saved to notes.');
        } catch (error) {
            pushToast(error.message || 'Failed to save note', 'error');
        } finally {
            setIsSavingCode(false);
        }
    };

    const saveConversation = async () => {
        if (!aiMessages.length) {
            pushToast('No conversation to save.', 'warning');
            return;
        }

        setIsSavingConversation(true);
        try {
            const payloadMessages = aiMessages.map(message => ({
                id: message.id,
                role: message.role === 'assistant' ? 'mentor' : 'user',
                content: message.content
            }));

            const response = await fetchWithAuth('/api/ai/chats', {
                method: 'POST',
                body: JSON.stringify({
                    id: studioChatId,
                    title: `Code Studio - ${language.label}`,
                    messages: payloadMessages,
                    timestamp: new Date().toISOString()
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to save conversation');
            pushToast('Conversation saved.');
        } catch (error) {
            pushToast(error.message || 'Failed to save conversation', 'error');
        } finally {
            setIsSavingConversation(false);
        }
    };

    const translationKey = `${translatePanel.messageId || ''}:${translatePanel.lang || 'hi'}`;
    const translatedText = translationCache[translationKey] || '';
    const selectedTranslateLabel = TRANSLATE_LANGS.find(item => item.code === translatePanel.lang)?.label || 'Language';
    const translatedSourceMessage = aiMessages.find(item => item.id === translatePanel.messageId);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="h-screen w-full bg-[#f6f7fb] dark:bg-slate-950 text-slate-800 dark:text-slate-200 overflow-hidden relative transition-colors duration-500 will-change-transform"
        >
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute -top-24 -left-16 h-72 w-72 rounded-full bg-indigo-200/40 dark:bg-indigo-900/30 blur-3xl" />
                <div className="absolute -bottom-24 -right-12 h-80 w-80 rounded-full bg-cyan-200/40 dark:bg-cyan-900/30 blur-[130px]" />
            </div>

            <div className="relative h-full flex flex-col">
                <header className="h-16 shrink-0 px-5 md:px-8 flex items-center justify-between theme-border-b liquid-glass dark:bg-slate-900/65 liquid-glass">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => goBackOrFallback('/ai-mentor')}
                            className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>
                        <div>
                            <h1 className="text-sm md:text-base font-black tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                <TerminalSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                                Code Studio
                            </h1>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block">Run, debug, explain, translate, and save in one workspace</p>
                        </div>
                    </div>
                    <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        AI auto-fix in your selected language
                    </div>
                </header>

                <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-3 sm:gap-4 p-3 sm:p-4 md:p-6">
                    <motion.section
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="relative min-h-0 rounded-3xl theme-border liquid-glass dark:bg-slate-900/85 liquid-glass shadow-[0_18px_60px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_60px_rgba(0,0,0,0.3)] flex flex-col overflow-hidden will-change-transform contain-paint"
                    >
                        <div className="p-4 theme-border-b flex flex-wrap items-center gap-3">
                            <select
                                value={language.id}
                                onChange={(e) => handleLanguageChange(e.target.value)}
                                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 theme-border text-sm font-semibold outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-800 dark:text-slate-200"
                            >
                                {LANGUAGE_OPTIONS.map(option => (
                                    <option key={option.id} value={option.id}>{option.label}</option>
                                ))}
                            </select>

                            <button
                                onClick={handleRunCode}
                                disabled={isRunning}
                                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-black text-sm font-semibold hover:bg-black dark:hover:bg-slate-200 transition-colors flex items-center gap-2 disabled:opacity-60"
                            >
                                {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                                <span className="hidden sm:inline">Run</span>
                            </button>

                            <button
                                onClick={saveCodeToNotes}
                                disabled={isSavingCode}
                                className="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-sm font-semibold border border-indigo-100 dark:border-indigo-800/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors flex items-center gap-2 disabled:opacity-60"
                            >
                                {isSavingCode ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                <span className="hidden sm:inline">Save to Notes</span>
                            </button>
                        </div>

                        <div className="flex-1 min-h-0 p-4 grid grid-rows-[1fr_auto] gap-4">
                            <div className="min-h-0 rounded-2xl theme-border bg-slate-950 overflow-hidden">
                                <div className="h-10 border-b border-slate-800 px-4 flex items-center gap-2 text-xs text-slate-400 font-semibold">
                                    <span className="w-2 h-2 rounded-full bg-rose-400" />
                                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                    <span className="ml-2">{language.label} Editor</span>
                                </div>
                                <div className="h-[calc(100%-2.5rem)] flex">
                                    <div
                                        ref={lineNumberRef}
                                        className="w-12 shrink-0 py-3 px-2 bg-slate-900 border-r border-slate-800 text-right text-xs font-mono text-slate-500 overflow-hidden"
                                    >
                                        {Array.from({ length: lineCount }).map((_, index) => (
                                            <div key={index} className="leading-6">{index + 1}</div>
                                        ))}
                                    </div>
                                    <textarea
                                        ref={editorRef}
                                        value={code}
                                        onChange={(event) => setCode(event.target.value)}
                                        onScroll={syncLineScroll}
                                        spellCheck={false}
                                        className="flex-1 p-3 bg-slate-950 text-slate-100 text-sm leading-6 font-mono outline-none resize-none"
                                    />
                                </div>
                            </div>

                            <div className="rounded-2xl theme-border bg-slate-50/80 dark:liquid-glass p-3">
                                <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr] gap-3">
                                    <div className="space-y-2">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Std Input</p>
                                        <textarea
                                            value={stdin}
                                            onChange={(event) => setStdin(event.target.value)}
                                            placeholder="Optional stdin..."
                                            className="w-full h-24 rounded-xl theme-border bg-white dark:bg-slate-900 px-3 py-2 text-sm dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-800 resize-none dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Output / Errors</p>
                                        <div className="h-24 rounded-xl theme-border bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono overflow-auto whitespace-pre-wrap">
                                            {!runResult ? (
                                                <span className="text-slate-400">Run your code to see output.</span>
                                            ) : runResult.error ? (
                                                <span className="text-rose-600">{runResult.error}</span>
                                            ) : (
                                                <span className="text-emerald-700">{runResult.output || runResult.runOutput || 'Execution succeeded (no stdout).'}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <AnimatePresence>
                            {errorPrompt.open && (
                                <motion.div
                                    initial={{ opacity: 0, y: 16, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 16, scale: 0.98 }}
                                    className="absolute z-20 bottom-4 left-4 right-4 md:right-auto md:w-[460px] rounded-2xl border border-rose-200 dark:border-rose-800/50 bg-white dark:bg-slate-900 shadow-[0_18px_40px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.3)] p-4"
                                >
                                    <div className="flex items-center gap-2 text-rose-600 mb-2">
                                        <AlertTriangle className="w-4 h-4" />
                                        <h3 className="text-sm font-black">Error Detected</h3>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                                        Want AI to explain and fix this {language.label} error?
                                    </p>
                                    <div className="text-[11px] font-mono rounded-lg border border-rose-100 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-900/20 p-2.5 max-h-24 overflow-auto whitespace-pre-wrap text-rose-700 dark:text-rose-400 mb-2">
                                        {errorPrompt.error}
                                    </div>
                                    <textarea
                                        value={errorPrompt.note}
                                        onChange={(event) => setErrorPrompt(prev => ({ ...prev, note: event.target.value }))}
                                        placeholder="Optional: keep your current approach, optimize, etc."
                                        className="w-full h-16 rounded-lg theme-border bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-violet-200 dark:focus:ring-violet-800 resize-none mb-2"
                                    />
                                    <div className="flex items-center justify-end gap-2">
                                        <button
                                            onClick={() => setErrorPrompt({ open: false, error: '', note: '' })}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                        >
                                            Dismiss
                                        </button>
                                        <button
                                            onClick={askAiForError}
                                            disabled={isAnalyzing}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-600 text-white hover:bg-violet-700 transition-colors flex items-center gap-1.5 disabled:opacity-60"
                                        >
                                            {isAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                                            Ask AI
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.section>

                    <motion.section
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 }}
                        className="min-h-0 rounded-3xl theme-border liquid-glass dark:bg-slate-900/85 liquid-glass shadow-[0_18px_60px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_60px_rgba(0,0,0,0.3)] flex flex-col overflow-hidden relative will-change-transform contain-paint"
                    >
                        <div className="p-4 theme-border-b flex items-center justify-between">
                            <h2 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                <Bot className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                AI Debug Window
                            </h2>
                            <button
                                onClick={saveConversation}
                                disabled={isSavingConversation}
                                className="px-3 py-2 rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 text-xs font-bold border border-violet-100 dark:border-violet-800/50 hover:bg-violet-100 dark:hover:bg-violet-900/50 transition-colors flex items-center gap-2 disabled:opacity-60"
                            >
                                {isSavingConversation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
                                Save Conversation
                            </button>
                        </div>

                        <div className="flex-1 min-h-0 p-4 overflow-y-auto slim-scrollbar">
                            {translatePanel.open ? (
                                <div className="h-full flex flex-col">
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2">
                                            <Languages className="w-4 h-4 text-blue-600" />
                                            <p className="text-sm font-black text-slate-800 dark:text-slate-200">Translation View</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={translatePanel.lang}
                                                onChange={(event) => changeTranslateLanguage(event.target.value)}
                                                className="px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 theme-border text-xs font-semibold"
                                            >
                                                {TRANSLATE_LANGS.map(lang => (
                                                    <option key={lang.code} value={lang.code}>{lang.label}</option>
                                                ))}
                                            </select>
                                            <button
                                                onClick={refreshTranslation}
                                                disabled={isTranslating}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 dark:liquid-glass text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-800 hover:bg-blue-100 dark:hover:liquid-glass transition-colors flex items-center gap-1.5 disabled:opacity-60"
                                            >
                                                <RefreshCw className={`w-3.5 h-3.5 ${isTranslating ? 'animate-spin' : ''}`} />
                                                Refresh
                                            </button>
                                            <button
                                                onClick={() => setTranslatePanel(prev => ({ ...prev, open: false }))}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                            >
                                                Back
                                            </button>
                                        </div>
                                    </div>

                                    <div className="rounded-2xl theme-border bg-white dark:bg-slate-800 p-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed min-h-0 flex-1 overflow-auto">
                                        {isTranslating ? (
                                            <div className="h-full flex items-center justify-center gap-2 text-slate-500">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Translating to {selectedTranslateLabel}...
                                            </div>
                                        ) : translationError ? (
                                            <div className="text-rose-600">{translationError}</div>
                                        ) : translatedText ? (
                                            <div className="space-y-3">
                                                <div className="rounded-xl theme-border bg-slate-50 dark:bg-slate-800 p-3">
                                                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Original Context</p>
                                                    <div
                                                        className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-h-24 overflow-auto"
                                                        dangerouslySetInnerHTML={{ __html: renderMarkdown(translatedSourceMessage?.content || '') }}
                                                    />
                                                </div>
                                                <div className="rounded-xl border border-blue-100 dark:border-blue-800 bg-blue-50/40 dark:liquid-glass p-3">
                                                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-2">
                                                        Translation ({selectedTranslateLabel})
                                                    </p>
                                                    <div
                                                        className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                                                        dangerouslySetInnerHTML={{ __html: renderMarkdown(translatedText) }}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-slate-400">No cached translation found yet.</div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {aiMessages.map(message => (
                                        <div
                                            key={message.id}
                                            className={`rounded-2xl border p-3 ${message.role === 'assistant' ? 'border-violet-100 dark:border-violet-800/50 bg-violet-50/70 dark:bg-violet-900/20' : 'theme-border bg-slate-100 dark:bg-slate-800/60'}`}
                                        >
                                            <p className="text-[11px] uppercase tracking-wider font-bold mb-2 text-slate-500">
                                                {message.role === 'assistant' ? 'AI Mentor' : 'You'}
                                            </p>
                                            <div
                                                className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                                                dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
                                            />

                                            {message.role === 'assistant' && message.content !== STUDIO_WELCOME_MESSAGE && (
                                                <div className="flex items-center flex-wrap gap-2 mt-3">
                                                    <button
                                                        onClick={() => openTranslatePanel(message.id)}
                                                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:liquid-glass text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-800 hover:bg-blue-100 dark:hover:liquid-glass transition-colors flex items-center gap-1.5"
                                                    >
                                                        <Languages className="w-3.5 h-3.5" />
                                                        Translate
                                                    </button>
                                                    {message.correctedCode && (
                                                        <button
                                                            onClick={() => handleImportFix(message.correctedCode)}
                                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors flex items-center gap-1.5"
                                                        >
                                                            <Undo2 className="w-3.5 h-3.5" />
                                                            Import Fix
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {isAnalyzing && (
                                        <div className="rounded-2xl border border-violet-100 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-900/20 p-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                                            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                                            AI is analyzing your code, runtime, and output context...
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {!translatePanel.open && (
                            <div className="p-4 theme-border-t bg-white/60 dark:bg-slate-900/60 space-y-2">
                                <textarea
                                    value={aiInput}
                                    onChange={(event) => setAiInput(event.target.value)}
                                    placeholder="Ask AI about this code, bugs, complexity, edge cases, or output correctness..."
                                    className="w-full h-20 rounded-xl theme-border bg-white dark:bg-slate-900 px-3 py-2 text-sm dark:text-slate-200 outline-none focus:ring-2 focus:ring-violet-200 dark:focus:ring-violet-800 resize-none dark:placeholder:text-slate-500"
                                />
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                    <input
                                        value={expectedOutput}
                                        onChange={(event) => setExpectedOutput(event.target.value)}
                                        placeholder="Optional expected output for strict verification"
                                        className="flex-1 h-10 rounded-xl theme-border bg-white dark:bg-slate-900 px-3 text-xs dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-800 dark:placeholder:text-slate-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleVerifyOutput}
                                        disabled={isAnalyzing || !runResult}
                                        className="h-10 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-100 dark:border-emerald-800/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-60"
                                    >
                                        Verify Output
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleAiPromptSubmit}
                                        disabled={isAnalyzing || !String(aiInput || '').trim()}
                                        className="h-10 px-3 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
                                    >
                                        {isAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                                        Ask AI
                                    </button>
                                </div>
                            </div>
                        )}
                    </motion.section>
                </div>
            </div>

            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[150] px-4 py-2 rounded-2xl border shadow-xl text-sm font-semibold flex items-center gap-2 ${toast.type === 'error'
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
        </motion.div>
    );
}
