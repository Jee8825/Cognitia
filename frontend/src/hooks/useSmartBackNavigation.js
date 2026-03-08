import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

function getHistoryIndex() {
    if (typeof window === 'undefined') return 0;
    const value = Number(window.history?.state?.idx);
    return Number.isFinite(value) ? value : 0;
}

export function useSmartBackNavigation(defaultFallback = '/') {
    const navigate = useNavigate();

    const goBackOrFallback = useCallback((fallback = defaultFallback, options = {}) => {
        if (getHistoryIndex() > 0) {
            navigate(-1);
            return;
        }

        navigate(fallback, {
            replace: options.replace ?? true,
            state: options.state
        });
    }, [defaultFallback, navigate]);

    return {
        canGoBack: getHistoryIndex() > 0,
        goBackOrFallback
    };
}
