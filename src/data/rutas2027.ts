import data from './rutas2027.json';
import { PEAKS, isVisited, type Peak } from './peaks';
import { createSearch } from './search';
import { UBICACIONES, type Region } from './rutas2027Ubicaciones';
import { getRouteById, type Route } from './routes';

// 2027 outings of two hiking groups, taken from their printed programmes
// (see data/rutas2027.json "fuentes").
export type Grupo = 'La Montera' | 'El Alba';

export interface Salida {
    id: string;
    grupo: Grupo;
    // ISO date (yyyy-mm-dd); null for the backup outings with no date.
    fecha: string | null;
    // Last day of a multi-day outing.
    fecha_fin: string | null;
    dia_semana: string | null;
    zona: string | null;
    ruta: string;
    tipo: string[];
    hora_salida: string | null;
    // Backup outing, used if another one is called off.
    reserva: boolean;
    notas: string[];
    // False when the programme was hard to read and the text is a best guess.
    legible: boolean;
    // Marked by hand: I have already done this route.
    hecha?: boolean;
}

export interface Fuente {
    grupo: Grupo;
    documento: string;
    nota_general: string;
}

export const GRUPOS: Grupo[] = ['La Montera', 'El Alba'];
export const FUENTES = data.fuentes as Fuente[];
export const SALIDAS = data.rutas as Salida[];

export const MESES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
];

// Month index (0-11) of an ISO date, read from the string to avoid time zones.
export const monthOf = (iso: string) => Number(iso.slice(5, 7)) - 1;
export const dayOf = (iso: string) => Number(iso.slice(8, 10));

export interface Punto {
    lat: number;
    lng: number;
    lugar: string;
    region: Region;
    // True when the point is a summit from peaks.json, false for a village placed by hand.
    cumbre: boolean;
    // The summit is already reached by one of my routes.
    pisada: boolean;
}

// Map point of an outing, or null when it has no place.
export const puntoDe = (id: string): Punto | null => {
    const u = UBICACIONES[id];
    if (!u) return null;
    if ('peakId' in u) {
        const peak = PEAKS.find((p) => p.id === u.peakId);
        if (!peak || peak.lat === null || peak.lng === null) return null;
        return {
            lat: peak.lat,
            lng: peak.lng,
            lugar: u.lugar,
            region: u.region,
            cumbre: true,
            pisada: isVisited(peak),
        };
    }
    return {
        lat: u.lat,
        lng: u.lng,
        lugar: u.lugar,
        region: u.region,
        cumbre: false,
        pisada: false,
    };
};

const salidaSearch = createSearch(SALIDAS, (s) =>
    [s.ruta, s.zona, UBICACIONES[s.id]?.lugar].filter(Boolean).join(' · '),
);

// Outings whose route, area or place matches the query (see createSearch),
// in date order with the backup ones last.
export const searchSalidas = (query: string, limit = 12): Salida[] =>
    salidaSearch(query, (a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999'), limit);

export const TIPOS = ['circular', 'travesía', 'ascensión', 'costera'] as const;

// The outing's summit, when I have already reached it, with my routes that
// reach it (oldest first). That says the summit is done, not the outing: the
// 2027 route may go up another way (Pico Pienzu from the Fitu down to
// Carrandi). Only outings placed on a summit have one: for those placed on
// their starting village, a route passing nearby says nothing about the
// outing (a route from Tarna is not the climb to the Abedular).
export interface CumbrePisada {
    peak: Peak;
    routes: Route[];
}

const pisadaCache = new Map<string, CumbrePisada | null>();

export const cumbrePisada = (id: string): CumbrePisada | null => {
    if (pisadaCache.has(id)) return pisadaCache.get(id)!;
    const u = UBICACIONES[id];
    const peak = u && 'peakId' in u ? PEAKS.find((p) => p.id === u.peakId) : undefined;
    const routes = (peak?.visits ?? []).flatMap((v) => {
        const route = getRouteById(v.routeId);
        return route ? [route] : [];
    });
    const result = peak && routes.length ? { peak, routes } : null;
    pisadaCache.set(id, result);
    return result;
};
