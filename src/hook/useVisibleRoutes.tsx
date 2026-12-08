import { useMemo } from 'react';
import { useFilter } from '../context/FilterContext';
import { normalizeText, ROUTES, routeYear, type Route } from '../data/routes';

// Routes that pass the search box and the year selected in the timeline.
export const useVisibleRoutes = (): Route[] => {
    const { routeNameFilter, selectedYear } = useFilter();
    return useMemo(() => {
        const query = normalizeText(routeNameFilter);
        return ROUTES.filter(
            (route) =>
                (selectedYear === null || routeYear(route) === selectedYear) &&
                (!query ||
                    normalizeText(route.name).includes(query) ||
                    normalizeText(route.description).includes(query)),
        );
    }, [routeNameFilter, selectedYear]);
};
