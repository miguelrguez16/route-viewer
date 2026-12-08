import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
};

// The part of the URL after '#', e.g. '/cordales/sierra-del-aramo'. The app
// uses the hash for its screens so it keeps working on GitHub Pages.
const getPath = () => window.location.hash.replace(/^#/, '') || '/';

export const useHashPath = () => useSyncExternalStore(subscribe, getPath, () => '/');
