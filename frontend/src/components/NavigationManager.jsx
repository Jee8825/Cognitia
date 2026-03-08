import { useEffect, useMemo } from 'react';
import { matchPath, useLocation, useNavigationType } from 'react-router-dom';

function resolveRouteMeta(pathname, routes) {
    return routes.find((route) => {
        if (route.path === pathname) return true;
        return Boolean(matchPath({ path: route.path, end: true }, pathname));
    });
}

function decodeHash(hashValue) {
    if (!hashValue) return '';
    try {
        return decodeURIComponent(String(hashValue).replace(/^#/, ''));
    } catch {
        return String(hashValue).replace(/^#/, '');
    }
}

export default function NavigationManager({ routes = [] }) {
    const location = useLocation();
    const navigationType = useNavigationType();

    const activeRoute = useMemo(() => resolveRouteMeta(location.pathname, routes), [location.pathname, routes]);

    useEffect(() => {
        const routeLabel = activeRoute?.label || 'Cognitia AI';
        document.title = `${routeLabel} | Cognitia AI`;
    }, [activeRoute]);

    useEffect(() => {
        const hashTargetId = decodeHash(location.hash);
        if (hashTargetId) {
            const tryScroll = () => {
                const target = document.getElementById(hashTargetId);
                if (!target) return false;
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return true;
            };

            if (tryScroll()) return undefined;

            const timer = window.setTimeout(tryScroll, 80);
            return () => window.clearTimeout(timer);
        }

        if (navigationType !== 'POP') {
            window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }

        return undefined;
    }, [location.hash, location.pathname, navigationType]);

    return null;
}
