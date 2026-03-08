const DEFAULT_API_BASE_URL = 'https://foaz79gup1.execute-api.us-east-1.amazonaws.com';
const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1']);

function normalizeBaseUrl(rawUrl) {
    const candidate = String(rawUrl || '').trim();
    const fallback = String(DEFAULT_API_BASE_URL).replace(/\/+$/, '');
    if (!candidate) return fallback;

    // Support reverse-proxy style env values like "/api"
    if (candidate.startsWith('/')) {
        return candidate.replace(/\/+$/, '');
    }

    const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate);
    const selected = hasScheme
        ? candidate
        : (LOCAL_DEV_HOSTS.has(candidate.split(':')[0]) ? `http://${candidate}` : `https://${candidate}`);

    let parsed;
    try {
        parsed = new URL(selected);
    } catch {
        console.error(`[apiBaseUrl] Invalid VITE_API_URL "${selected}". Falling back to default API URL.`);
        return fallback;
    }

    const isLocalDevHost = LOCAL_DEV_HOSTS.has(parsed.hostname);
    if (!isLocalDevHost && parsed.protocol === 'http:') {
        parsed = new URL(`https://${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`);
    }

    const normalizedPath = parsed.pathname.endsWith('/')
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname;

    return `${parsed.origin}${normalizedPath}`;
}

export function getApiBaseUrl() {
    return normalizeBaseUrl(import.meta.env.VITE_API_URL);
}

export function resolveApiUrl(url) {
    const baseUrl = getApiBaseUrl();
    const incoming = String(url || '').trim();

    if (!incoming) return baseUrl;

    if (incoming.startsWith('/api/')) {
        if (baseUrl.startsWith('/')) {
            if (incoming === baseUrl || incoming.startsWith(`${baseUrl}/`)) {
                return incoming;
            }
            return `${baseUrl}${incoming}`;
        }
        return `${baseUrl}${incoming}`;
    }

    if (incoming.startsWith('http://') || incoming.startsWith('https://')) {
        const parsed = new URL(incoming);
        const isLocalDevHost = LOCAL_DEV_HOSTS.has(parsed.hostname);
        if (!isLocalDevHost && parsed.protocol === 'http:') {
            return `https://${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
        }
    }

    return incoming;
}
