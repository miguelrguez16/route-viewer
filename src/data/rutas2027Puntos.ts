import data from './rutas2027Puntos.json';
import { PEAKS } from './peaks';
import { ROUTES, type Route } from './routes';
import type { Salida } from './rutas2027';

// Where each 2027 outing starts, goes through and ends, located by hand-read
// names against the summit catalogue and OpenStreetMap (Nominatim), with the
// source and how sure the match is. Built by a one-off script; see
// rutas2027Puntos.json. Points that could not be found have no lat/lon.

export type TipoPunto = 'salida' | 'intermedio' | 'llegada';
export type Confianza = 'alta' | 'media' | 'baja' | 'sin localizar';

export interface PuntoSalida {
    tipo: TipoPunto;
    nombre: string;
    lat: number | null;
    lon: number | null;
    ele?: number;
    cumbre?: boolean;
    // Summit of peaks.json, when the point is one.
    peakId?: string;
    // OpenStreetMap element, as "node/123".
    osm?: string;
    fuente: string;
    confianza: Confianza;
    // Why the match is doubtful.
    aviso?: string;
}

export interface PuntosSalida {
    // Official trail (PR, GR, Camino...) when the outing follows one.
    sendero?: string;
    // OpenStreetMap relation of that trail.
    senderoOsm?: number;
    nota?: string;
    // A Wikiloc track of the route, when one was given.
    wikiloc?: string;
    // The route itself, simplified [lat, lon], when a track of it was given.
    trazado?: [number, number][];
    // Not a hike (a meal, a canoe trip, a trip of several days).
    noSenderista?: boolean;
    puntos: PuntoSalida[];
}

// JSON arrays type as number[][], not as [lat, lon] pairs.
const PUNTOS = data as unknown as Record<string, PuntosSalida>;

export const puntosDe = (id: string): PuntosSalida | null => PUNTOS[id] ?? null;

// ---- Done, partly done or new ------------------------------------------------

// A point counts as passed when one of my tracks goes within this distance.
export const CERCA_M = 300;

export type Estado = 'hecha' | 'parcial' | 'nueva' | 'sin datos';

export interface EstadoSalida {
    estado: Estado;
    // Marked by hand in rutas2027.json.
    manual: boolean;
    // The route that covers most points, and which points it covers.
    mejor: { route: Route; puntos: string[] } | null;
    // Located points (a return to the start counts once) and how many any of my routes pass.
    total: number;
    pasados: number;
}

// Metres from a point to a segment, on a local flat projection.
const distToSegment = (
    lat: number,
    lon: number,
    a: [number, number],
    b: [number, number],
): number => {
    const k = Math.cos((lat * Math.PI) / 180) * 111_320;
    const ax = (a[1] - lon) * k;
    const ay = (a[0] - lat) * 111_320;
    const bx = (b[1] - lon) * k;
    const by = (b[0] - lat) * 111_320;
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy);
};

const passes = (route: Route, p: PuntoSalida): boolean => {
    if (p.lat === null || p.lon === null) return false;
    // A summit of the catalogue: its own rule (150 m, or 500 m at its height).
    if (p.peakId) {
        const peak = PEAKS.find((x) => x.id === p.peakId);
        if (peak?.visits.some((v) => v.routeId === route.id)) return true;
    }
    const c = route.coords;
    for (let i = 0; i < c.length; i++) {
        const a: [number, number] = [c[i][0], c[i][1]];
        const b: [number, number] = i + 1 < c.length ? [c[i + 1][0], c[i + 1][1]] : a;
        if (distToSegment(p.lat, p.lon, a, b) <= CERCA_M) return true;
    }
    return false;
};

const cache = new Map<string, EstadoSalida>();

// Done: one of my routes passes all the located points (at least two).
// Partly: my routes pass some. New: none. No data: nothing located (or not
// a hike). An outing marked "hecha" in the data is done whatever the tracks say.
export const estadoDe = (salida: Salida): EstadoSalida => {
    const cached = cache.get(salida.id);
    if (cached) return cached;
    const info = puntosDe(salida.id);
    const all = info?.noSenderista ? [] : (info?.puntos ?? []);
    // A return to the start is the same place: count it once.
    const seen = new Set<string>();
    const puntos = all.filter((p) => {
        if (p.lat === null || p.lon === null) return false;
        const key = `${p.lat},${p.lon}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    let mejor: EstadoSalida['mejor'] = null;
    const pasadosSet = new Set<string>();
    for (const route of ROUTES) {
        const covered = puntos.filter((p) => passes(route, p)).map((p) => p.nombre);
        covered.forEach((n) => pasadosSet.add(n));
        if (covered.length && (!mejor || covered.length > mejor.puntos.length)) {
            mejor = { route, puntos: covered };
        }
    }
    const total = puntos.length;
    const pasados = pasadosSet.size;
    let estado: Estado;
    if (salida.hecha) estado = 'hecha';
    else if (total === 0) estado = 'sin datos';
    else if (total >= 2 && mejor && mejor.puntos.length === total) estado = 'hecha';
    else if (pasados > 0) estado = 'parcial';
    else estado = 'nueva';
    const result = { estado, manual: !!salida.hecha, mejor, total, pasados };
    cache.set(salida.id, result);
    return result;
};
