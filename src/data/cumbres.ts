import { PEAKS, isVisited, type Peak } from './peaks';
import { normalizeText } from './routes';
import { SALIDAS, type Salida } from './rutas2027';
import { UBICACIONES } from './rutas2027Ubicaciones';

// Summit statistics built on peaks.json and the 2027 outings: progress over
// time, the summits the 2027 outings will reach, and which summit to go for next.

// Distance in km, flat-earth approximation (fine at a few tens of km).
export const kmBetween = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const x = (lng2 - lng1) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
    const y = lat2 - lat1;
    return Math.sqrt(x * x + y * y) * 111.32;
};

// ---- Summits of the 2027 outings -----------------------------------------

const words = (text: string) => ` ${normalizeText(text).replace(/[^a-z0-9]+/g, ' ')} `;

// "Pico del Cornón" → "cornon": the name without the leading generic word,
// as the programmes often write it ("Retriñón", "Maciedome").
const GENERIC =
    /^(pico|picu|pena|alto|cueto|cuetu|el|la|los|las|del|de)( (el|la|los|las|del|de))? /;

const MATCH_KM = 25;

// The names a summit goes by: "Pico del Abedular (o Felispardi)" is
// "pico del abedular" and "felispardi", each also without its leading generic
// word ("abedular"), so "Pico El Abedular" in a programme finds it.
const namesOf = (peak: Peak): string[] => {
    const alternatives = [...peak.name.matchAll(/\(o ([^)]+)\)/g)].map((m) => m[1]);
    const names = [peak.name.replace(/\([^)]*\)/g, ' '), ...alternatives].map((n) =>
        words(n).trim(),
    );
    return [...new Set(names.flatMap((n) => [n, n.replace(GENERIC, '')]))].filter(
        (n) => n.length >= 5,
    );
};

// The text names it, and not as part of a longer "<name> de …" place.
const mentions = (text: string, name: string) => {
    const at = text.indexOf(` ${name} `);
    return at >= 0 && !text.slice(at + name.length + 1).startsWith(' de ');
};

// Summits an outing reaches: the one its map point is placed on, plus those
// its route names, read from the programme text. Village names are easy to
// mistake for summits, so the text in brackets and the first stop of the
// route (where it starts) are skipped, a name followed by "de …" is taken as
// another place ("Cornón de Busmori"), and the summit must be within 25 km
// of the outing.
const summitsOf = (salida: Salida): Peak[] => {
    const u = UBICACIONES[salida.id];
    if (!u) return [];
    const found = new Map<string, Peak>();
    let lat: number;
    let lng: number;
    if ('peakId' in u) {
        const peak = PEAKS.find((p) => p.id === u.peakId);
        if (!peak || peak.lat === null || peak.lng === null) return [];
        found.set(peak.id, peak);
        lat = peak.lat;
        lng = peak.lng;
    } else {
        lat = u.lat;
        lng = u.lng;
    }
    const stops = salida.ruta
        .replace(/\([^)]*\)/g, ' ')
        .split(/ - | – /)
        .map(words);
    const text = (stops.length > 1 ? stops.slice(1) : stops).join(' ');
    for (const peak of PEAKS) {
        if (peak.lat === null || peak.lng === null || found.has(peak.id)) continue;
        if (!namesOf(peak).some((name) => mentions(text, name))) continue;
        if (kmBetween(lat, lng, peak.lat, peak.lng) > MATCH_KM) continue;
        found.set(peak.id, peak);
    }
    return [...found.values()];
};

// Outings of 2027 (with a date) that reach each summit, by summit id.
export const SALIDAS_POR_CUMBRE: Map<string, Salida[]> = (() => {
    const map = new Map<string, Salida[]>();
    const dated = SALIDAS.filter((s) => s.fecha).sort((a, b) => a.fecha!.localeCompare(b.fecha!));
    for (const salida of dated) {
        for (const peak of summitsOf(salida)) {
            const list = map.get(peak.id);
            if (list) list.push(salida);
            else map.set(peak.id, [salida]);
        }
    }
    return map;
})();

// A pending summit that a 2027 outing will reach.
export const isPrevista = (peak: Peak) => !isVisited(peak) && SALIDAS_POR_CUMBRE.has(peak.id);

// ---- Progress over time ----------------------------------------------------

// Day (yyyy-mm-dd) a summit was first reached; null if never or undated.
export const firstVisit = (peak: Peak): string | null =>
    peak.visits
        .map((v) => v.date?.slice(0, 10) ?? null)
        .filter((d): d is string => d !== null)
        .sort()[0] ?? null;

export interface ProgressPoint {
    // Day as a timestamp (ms), for a time axis.
    t: number;
    date: string;
    total: number;
    cien: number;
    dosmiles: number;
    // Summits first reached that day.
    nuevas: string[];
}

// Running count of summits reached, one point per day with new summits.
export const progressSeries = (peaks: Peak[]): ProgressPoint[] => {
    const byDay = new Map<string, Peak[]>();
    for (const peak of peaks) {
        const day = firstVisit(peak);
        if (!day) continue;
        const list = byDay.get(day);
        if (list) list.push(peak);
        else byDay.set(day, [peak]);
    }
    let total = 0;
    // Book numbers reached: two summits share 29 and two share 88.
    const cien = new Set<number>();
    let dosmiles = 0;
    return [...byDay]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, list]) => {
            total += list.length;
            for (const p of list) if (p.cien !== null) cien.add(p.cien);
            dosmiles += list.filter((p) => p.alt >= 2000).length;
            return {
                t: Date.parse(date),
                date,
                total,
                cien: cien.size,
                dosmiles,
                nuevas: list.map((p) => p.name),
            };
        });
};

export interface Hito {
    date: string;
    t: number;
    total: number;
    label: string;
}

const COUNT_MILESTONES = [1, 10, 25, 50, 75, 100, 150, 200, 300, 400, 500];

// Milestones along the series: round numbers of summits, the first of the
// 100 montañas, the first dosmil and the highest summit so far.
export const hitos = (series: ProgressPoint[], peaks: Peak[]): Hito[] => {
    const result: Hito[] = [];
    let prev: ProgressPoint | null = null;
    for (const point of series) {
        for (const n of COUNT_MILESTONES) {
            if ((prev?.total ?? 0) < n && point.total >= n) {
                result.push({ ...pick(point), label: n === 1 ? 'Primera cumbre' : `${n} cumbres` });
            }
        }
        if ((prev?.cien ?? 0) === 0 && point.cien > 0) {
            result.push({ ...pick(point), label: 'Primera de las 100 montañas' });
        }
        if ((prev?.dosmiles ?? 0) === 0 && point.dosmiles > 0) {
            result.push({ ...pick(point), label: 'Primer dosmil' });
        }
        prev = point;
    }
    const highest = peaks.filter((p) => firstVisit(p)).sort((a, b) => b.alt - a.alt)[0];
    if (highest) {
        const date = firstVisit(highest)!;
        const point = series.find((p) => p.date === date);
        if (point) {
            result.push({
                ...pick(point),
                label: `Techo: ${highest.name} (${highest.alt.toLocaleString('es-ES')} m)`,
            });
        }
    }
    return result.sort((a, b) => a.t - b.t);
};

const pick = (p: ProgressPoint) => ({ date: p.date, t: p.t, total: p.total });

// ---- Next summit -----------------------------------------------------------

export interface Sugerencia {
    peak: Peak;
    // Closest summit already reached, and how far.
    cerca: { peak: Peak; km: number } | null;
    // Pending summits left in its cordal (this one included); null outside cordales.
    quedanEnCordal: number | null;
    salidas: Salida[];
    score: number;
}

// Pending summits worth going for next, best first: close to summits already
// reached (known ground), finishing a cordal, in the 100 montañas, or on a
// 2027 outing. Only located summits.
export const sugerencias = (peaks: Peak[], limit = 12): Sugerencia[] => {
    const visited = PEAKS.filter((p) => isVisited(p) && p.lat !== null && p.lng !== null);
    const pendingByCordal = new Map<string, number>();
    for (const p of peaks) {
        if (p.cordal && !isVisited(p)) {
            pendingByCordal.set(p.cordal, (pendingByCordal.get(p.cordal) ?? 0) + 1);
        }
    }
    return peaks
        .filter((p) => !isVisited(p) && p.lat !== null && p.lng !== null)
        .map((peak): Sugerencia => {
            let cerca: Sugerencia['cerca'] = null;
            for (const v of visited) {
                const km = kmBetween(peak.lat!, peak.lng!, v.lat!, v.lng!);
                if (!cerca || km < cerca.km) cerca = { peak: v, km };
            }
            const quedanEnCordal = peak.cordal ? (pendingByCordal.get(peak.cordal) ?? 0) : null;
            const salidas = SALIDAS_POR_CUMBRE.get(peak.id) ?? [];
            // Points: closeness (up to 6, none past 12 km), cordal nearly done,
            // 100 montañas, a 2027 outing; prominence breaks ties.
            const score =
                (cerca ? Math.max(0, 6 - cerca.km / 2) : 0) +
                (quedanEnCordal !== null && quedanEnCordal <= 3 ? 4 - quedanEnCordal : 0) +
                (peak.cien !== null ? 2 : 0) +
                (salidas.length ? 3 : 0) +
                Math.min(peak.prom ?? 0, 500) / 500;
            return { peak, cerca, quedanEnCordal, salidas, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
};

export interface CordalPorCerrar {
    cordal: string;
    total: number;
    pendientes: Peak[];
}

// Cordales started and with few summits left, fewest first.
export const cordalesPorCerrar = (peaks: Peak[], maxLeft = 3): CordalPorCerrar[] => {
    const byCordal = new Map<string, Peak[]>();
    for (const p of peaks) {
        if (!p.cordal) continue;
        const list = byCordal.get(p.cordal);
        if (list) list.push(p);
        else byCordal.set(p.cordal, [p]);
    }
    return [...byCordal]
        .map(([cordal, list]) => ({
            cordal,
            total: list.length,
            pendientes: list.filter((p) => !isVisited(p)).sort((a, b) => b.alt - a.alt),
        }))
        .filter(
            (c) =>
                c.pendientes.length > 0 &&
                c.pendientes.length <= maxLeft &&
                c.total > c.pendientes.length,
        )
        .sort((a, b) => a.pendientes.length - b.pendientes.length || b.total - a.total);
};
