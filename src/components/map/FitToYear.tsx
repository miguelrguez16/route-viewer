import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { useFilter } from '../../context/FilterContext';
import { ROUTES, routeYear } from '../../data/routes';

// When a year is picked in the timeline, zoom the map to that year's routes
// (or to every route when going back to "Todos").
export const FitToYear = () => {
    const map = useMap();
    const { selectedYear } = useFilter();
    // Only move the map when the year changes, not on the first render
    // (StrictMode runs effects twice, so a "first run" flag is not enough).
    const previousYear = useRef(selectedYear);

    useEffect(() => {
        if (previousYear.current === selectedYear) return;
        previousYear.current = selectedYear;
        const routes = ROUTES.filter(
            (r) => selectedYear === null || routeYear(r) === selectedYear
        );
        if (routes.length === 0) return;
        const bounds = L.latLngBounds(
            routes.flatMap((r) => r.coords.map(([lat, lng]) => L.latLng(lat, lng)))
        );
        map.flyToBounds(bounds, { padding: [40, 40], maxZoom: 14, duration: 0.8 });
    }, [map, selectedYear]);

    return null;
};
