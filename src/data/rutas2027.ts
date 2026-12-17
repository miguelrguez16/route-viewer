import data from './rutas2027.json';
import { PEAKS, isVisited } from './peaks';
import { createSearch } from './search';
import { UBICACIONES, type Region } from './rutas2027Ubicaciones';
import { ROUTES, getRouteById, type Route } from './routes';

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

// One of my routes that already covers an outing: it reaches the outing's
// summit, or (for outings placed on a village) passes within CERCA_KM of it.
export interface RutaHecha {
    route: Route;
    motivo: 'cumbre' | 'cerca';
}

const CERCA_KM = 1;

// Distance in km, flat-earth approximation (fine at a few km).
const kmBetween = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const x = (lng2 - lng1) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
    const y = lat2 - lat1;
    return Math.sqrt(x * x + y * y) * 111.32;
};

const hechasCache = new Map<string, RutaHecha[]>();

// My routes for an outing, oldest first; empty when I have none.
export const rutasHechas = (id: string): RutaHecha[] => {
    const cached = hechasCache.get(id);
    if (cached) return cached;
    let result: RutaHecha[] = [];
    const u = UBICACIONES[id];
    if (u && 'peakId' in u) {
        const peak = PEAKS.find((p) => p.id === u.peakId);
        result = (peak?.visits ?? []).flatMap((v) => {
            const route = getRouteById(v.routeId);
            return route ? [{ route, motivo: 'cumbre' as const }] : [];
        });
    } else if (u) {
        result = ROUTES.filter((r) =>
            r.coords.some(([lat, lng]) => kmBetween(lat, lng, u.lat, u.lng) <= CERCA_KM),
        )
            .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
            .map((route) => ({ route, motivo: 'cerca' as const }));
    }
    hechasCache.set(id, result);
    return result;
};
