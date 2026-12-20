import { useState, useEffect, type ChangeEvent } from 'react';
import { useFilter } from '../../context/FilterContext';
import { useDebounce } from '../../hook/useDebounce';
import { useVisibleRoutes } from '../../hook/useVisibleRoutes';
import { ROUTES } from '../../data/routes';
import './Filter.css';
import { Icon } from '../icons/Icon';

// Search box over the map: filters routes by name or description,
// ignoring case and accents.
const Filter = () => {
    const { setRouteNameFilter } = useFilter();
    const [searchTerm, setSearchTerm] = useState('');
    const visibleCount = useVisibleRoutes().length;

    const debouncedSearchTerm = useDebounce(searchTerm, 250);

    useEffect(() => {
        setRouteNameFilter(debouncedSearchTerm);
    }, [debouncedSearchTerm, setRouteNameFilter]);

    const clear = () => {
        setSearchTerm('');
        setRouteNameFilter('');
    };

    return (
        <div className="search-box" role="search">
            <span className="search-icon" aria-hidden="true">
                <Icon name="search" />
            </span>
            <input
                type="search"
                value={searchTerm}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setSearchTerm(event.target.value)
                }
                onKeyDown={(event) => event.key === 'Escape' && clear()}
                placeholder="Buscar ruta…"
                aria-label="Buscar ruta por nombre o descripción"
                className="search-input"
            />
            {visibleCount !== ROUTES.length && (
                <span className="search-count">
                    {visibleCount}/{ROUTES.length}
                </span>
            )}
            {searchTerm && (
                <button className="search-clear" onClick={clear} aria-label="Borrar búsqueda">
                    ×
                </button>
            )}
        </div>
    );
};

export default Filter;
