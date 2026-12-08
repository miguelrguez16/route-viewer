import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

// The app lives under Vite's base ('/route-viewer/' on GitHub Pages). Screens
// are plain paths under it, e.g. /route-viewer/cordales/sierra-del-aramo.
// GitHub Pages answers unknown paths with 404.html, a copy of index.html made
// at build time (see vite.config.ts), so a reload or a shared link still works.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const NAVIGATE_EVENT = 'app:navigate';

const subscribe = (onChange: () => void) => {
    window.addEventListener('popstate', onChange);
    window.addEventListener(NAVIGATE_EVENT, onChange);
    return () => {
        window.removeEventListener('popstate', onChange);
        window.removeEventListener(NAVIGATE_EVENT, onChange);
    };
};

const getPath = () => {
    const { pathname } = window.location;
    const path = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname;
    return path.replace(/\/$/, '') || '/';
};

// Current screen path, relative to the base: '/', '/cordales', '/cordales/<id>'.
export const useAppPath = () => useSyncExternalStore(subscribe, getPath, () => '/');

export const appHref = (path: string) => `${BASE}${path}`;

export const navigate = (path: string) => {
    if (getPath() === path) return;
    window.history.pushState(null, '', appHref(path));
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
};

interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
    to: string;
}

// A normal link (open in a new tab works) that changes screen without
// reloading the page.
export const AppLink = ({ to, onClick, ...props }: AppLinkProps) => (
    <a
        {...props}
        href={appHref(to)}
        onClick={(e: MouseEvent<HTMLAnchorElement>) => {
            onClick?.(e);
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) {
                return;
            }
            e.preventDefault();
            navigate(to);
        }}
    />
);
