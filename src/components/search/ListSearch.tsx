import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import './ListSearch.css';

interface ListSearchProps<T> {
    // Prefix for the element ids, unique in the page.
    id: string;
    query: string;
    onQueryChange: (query: string) => void;
    results: T[];
    getKey: (item: T) => string;
    // Content of a result: use the search-result-* classes for the usual layout.
    renderResult: (item: T) => ReactNode;
    onPick: (item: T) => void;
    placeholder: string;
    label: string;
    // Shown when nothing matches.
    empty: { icon: ReactNode; title: (query: string) => string; hint: string };
}

// Search box with its results as a list right under it: arrows to move, Enter
// to pick, Esc to clear. The page hides its own list while there is a query.
export const ListSearch = <T,>({
    id,
    query,
    onQueryChange,
    results,
    getKey,
    renderResult,
    onPick,
    placeholder,
    label,
    empty,
}: ListSearchProps<T>) => {
    const [active, setActive] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const showResults = query.trim() !== '';
    const current = Math.min(active, results.length - 1);
    const resultId = (item: T) => `${id}-result-${getKey(item)}`;

    const pick = (item: T) => {
        onPick(item);
        setActive(0);
        // Hide the on-screen keyboard on phones so the map is visible.
        inputRef.current?.blur();
    };

    const clear = () => {
        onQueryChange('');
        setActive(0);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (results.length === 0) return;
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((current + step + results.length) % results.length);
        } else if (e.key === 'Enter' && results[current]) {
            e.preventDefault();
            pick(results[current]);
        } else if (e.key === 'Escape') {
            clear();
        }
    };

    return (
        <div className="list-search">
            <input
                ref={inputRef}
                type="search"
                className="list-search-input"
                placeholder={placeholder}
                aria-label={label}
                role="combobox"
                aria-expanded={showResults}
                aria-controls={`${id}-results`}
                aria-autocomplete="list"
                aria-activedescendant={
                    showResults && results[current] ? resultId(results[current]) : undefined
                }
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(e) => {
                    onQueryChange(e.target.value);
                    setActive(0);
                }}
                onKeyDown={onKeyDown}
            />
            {showResults && (
                <ul id={`${id}-results`} className="list-search-results" role="listbox">
                    {results.length === 0 && (
                        <li className="list-search-empty">
                            <span className="list-search-empty-icon" aria-hidden="true">
                                {empty.icon}
                            </span>
                            <strong>{empty.title(query.trim())}</strong>
                            <span>{empty.hint}</span>
                            <button
                                type="button"
                                className="list-search-clear"
                                onClick={() => {
                                    clear();
                                    inputRef.current?.focus();
                                }}
                            >
                                Borrar búsqueda
                            </button>
                        </li>
                    )}
                    {results.map((item, i) => (
                        <li
                            key={getKey(item)}
                            id={resultId(item)}
                            role="option"
                            aria-selected={i === current}
                            className={i === current ? 'active' : ''}
                            // Keep the focus in the box until the click lands.
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => pick(item)}
                        >
                            {renderResult(item)}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};
