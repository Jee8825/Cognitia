import { resolveApiUrl } from './apiBaseUrl';

export const fetchWithAuth = async (url, options = {}) => {
    const finalUrl = resolveApiUrl(url);
    const { timeoutMs, ...requestOptions } = options;

    const token = localStorage.getItem('token');
    const method = String(requestOptions.method || 'GET').toUpperCase();
    const hasBody = requestOptions.body !== undefined && requestOptions.body !== null;

    const headers = {
        ...requestOptions.headers,
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };

    if (hasBody && method !== 'GET' && method !== 'HEAD' && !(requestOptions.body instanceof FormData)) {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    }

    const controller = !requestOptions.signal && timeoutMs ? new AbortController() : null;
    let timeoutId = null;

    if (controller && timeoutMs) {
        timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
    }

    try {
        const response = await fetch(finalUrl, {
            ...requestOptions,
            headers,
            signal: requestOptions.signal || controller?.signal
        });

        return response;
    } catch (error) {
        if (error?.name === 'AbortError') {
            throw new Error('Request timed out. Please try again.');
        }
        throw error;
    } finally {
        if (timeoutId) {
            window.clearTimeout(timeoutId);
        }
    }
};
