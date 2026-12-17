import L from 'leaflet';
import type { Route } from '../../data/routes';

const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
};

// Bounds of the routes around where most of them are: a few far away trips
// (Ordesa, Alquézar, Galicia) would otherwise zoom the map out to half of
// Spain. Routes starting more than ~1° of latitude or ~1.5° of longitude
// from the median start are left out; if that leaves none, all are used.
export const routesBounds = (routes: Route[]): L.LatLngBounds | null => {
    if (routes.length === 0) return null;
    const lat = median(routes.map((r) => r.coords[0][0]));
    const lng = median(routes.map((r) => r.coords[0][1]));
    const near = routes.filter(
        (r) => Math.abs(r.coords[0][0] - lat) < 1 && Math.abs(r.coords[0][1] - lng) < 1.5,
    );
    return L.latLngBounds(
        (near.length ? near : routes).flatMap((r) => r.coords.map(([a, b]) => L.latLng(a, b))),
    );
};
