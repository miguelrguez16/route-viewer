import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { useFilter } from '../../context/FilterContext';
import { getRouteById } from '../../data/routes';

// When the map opens with a route already selected (from the cordales screen),
// show that route instead of the default view. Only on mount: picking a route
// on the map itself must not move it.
export const FitToSelectedRoute = () => {
    const map = useMap();
    const { selectedRouteId } = useFilter();
    const initialRouteId = useRef(selectedRouteId);

    useEffect(() => {
        const route = getRouteById(initialRouteId.current);
        if (!route) return;
        const bounds = L.latLngBounds(route.coords.map(([lat, lng]) => L.latLng(lat, lng)));
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }, [map]);

    return null;
};
