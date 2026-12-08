// Converts the Wikiloc GPX files in gpx-files/ into the data the viewer loads:
//   - ../src/data/routes.json: one entry per route with its stats and a
//     simplified track
//   - ../public/gpx/<id>.gpx: a copy of each GPX for the "Descargar GPX" button
//   - ../src/data/peaks.json: the Asturian summit catalogue in peaks/, with the
//     routes that reach each summit
//
// Run with `npm run parse` (Node 22.18+ runs this TypeScript file directly).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { gpx } from '@tmcw/togeojson';
import { DOMParser } from '@xmldom/xmldom';

const GPX_DIR = path.join(import.meta.dirname, 'gpx-files');
const OUT_FILE = path.join(import.meta.dirname, '..', 'src', 'data', 'routes.json');
const PUBLIC_GPX_DIR = path.join(import.meta.dirname, '..', 'public', 'gpx');
const PEAKS_CATALOG = path.join(import.meta.dirname, 'peaks', 'cumbres-asturias.json');
const PEAKS_OVERRIDES = path.join(import.meta.dirname, 'peaks', 'overrides.json');
const PEAKS_OUT_FILE = path.join(import.meta.dirname, '..', 'src', 'data', 'peaks.json');

// Douglas-Peucker tolerance for the track drawn on the map, in metres.
const SIMPLIFY_TOLERANCE_M = 4;
// An altitude change only counts towards ascent/descent once it passes this
// threshold, so GPS noise on flat ground does not add up to fake climbing.
const ELEVATION_THRESHOLD_M = 5;

interface TrackPoint {
    lat: number;
    lng: number;
    alt: number;
    time: number | null; // ms since epoch
}

// Output point: [lat, lng, altitude m, distance from start km]
type OutPoint = [number, number, number, number];

interface RouteData {
    id: string;
    name: string;
    description: string;
    url: string | null;
    date: string | null; // ISO start time of the hike
    durationMin: number | null;
    distanceKm: number;
    ascent: number;
    descent: number;
    maxAlt: number;
    minAlt: number;
    peak: [number, number];
    coords: OutPoint[];
}

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

const haversineM = (a: TrackPoint, b: TrackPoint): number => {
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};

const elevationChange = (points: TrackPoint[]) => {
    let ascent = 0;
    let descent = 0;
    let ref = points[0]?.alt ?? 0;
    for (const p of points) {
        const diff = p.alt - ref;
        if (diff >= ELEVATION_THRESHOLD_M) {
            ascent += diff;
            ref = p.alt;
        } else if (diff <= -ELEVATION_THRESHOLD_M) {
            descent -= diff;
            ref = p.alt;
        }
    }
    return { ascent: Math.round(ascent), descent: Math.round(descent) };
};

// Iterative Douglas-Peucker on a local equirectangular projection (metres).
const simplifyIndexes = (points: TrackPoint[], tolerance: number): number[] => {
    if (points.length < 3) return points.map((_, i) => i);
    const lat0 = toRad(points[0].lat);
    const xy = points.map((p) => [
        toRad(p.lng) * Math.cos(lat0) * EARTH_RADIUS_M,
        toRad(p.lat) * EARTH_RADIUS_M,
    ]);
    const keep = new Uint8Array(points.length);
    keep[0] = 1;
    keep[points.length - 1] = 1;
    const stack: [number, number][] = [[0, points.length - 1]];
    while (stack.length) {
        const [first, last] = stack.pop()!;
        const [ax, ay] = xy[first];
        const [bx, by] = xy[last];
        const dx = bx - ax;
        const dy = by - ay;
        const len2 = dx * dx + dy * dy;
        let maxDist = 0;
        let index = -1;
        for (let i = first + 1; i < last; i++) {
            const [px, py] = xy[i];
            let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            const dist = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
            if (dist > maxDist) {
                maxDist = dist;
                index = i;
            }
        }
        if (index !== -1 && maxDist > tolerance) {
            keep[index] = 1;
            stack.push([first, index], [index, last]);
        }
    }
    return [...keep.keys()].filter((i) => keep[i]);
};

const round = (value: number, decimals: number) => {
    const f = 10 ** decimals;
    return Math.round(value * f) / f;
};

const cleanName = (raw: string | undefined) =>
    (raw ?? '')
        .replace(/^Wikiloc - /, '')
        .replace(/ - Wikiloc$/, '')
        .trim();

// Wikiloc repeats the route name as the first line of the description.
const cleanDescription = (raw: string | undefined, name: string) => {
    const lines = (raw ?? '').split('\n').map((l) => l.trim());
    if (lines[0]?.toLowerCase() === name.toLowerCase()) lines.shift();
    return lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
};

const parseFile = (file: string): { route: RouteData; points: TrackPoint[] } => {
    const xml = fs.readFileSync(path.join(GPX_DIR, file), 'utf8');
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const id = path.basename(file, '.gpx');

    const tracks = gpx(doc as unknown as Document).features.filter(
        (f) => f.properties?._gpxType === 'trk' && f.geometry,
    );
    if (tracks.length === 0) throw new Error(`${file}: no track found`);

    // Join every track and segment into one list of points.
    const points: TrackPoint[] = [];
    for (const track of tracks) {
        const geometry = track.geometry!;
        const lines =
            geometry.type === 'LineString'
                ? [geometry.coordinates]
                : geometry.type === 'MultiLineString'
                  ? geometry.coordinates
                  : [];
        const rawTimes = track.properties?.coordinateProperties?.times as
            | string[]
            | string[][]
            | undefined;
        lines.forEach((line, lineIndex) => {
            const times = (
                geometry.type === 'MultiLineString' ? rawTimes?.[lineIndex] : rawTimes
            ) as string[] | undefined;
            line.forEach((c, i) => {
                const t = times?.[i] ? Date.parse(times[i]) : NaN;
                points.push({
                    lat: c[1],
                    lng: c[0],
                    alt: c[2] ?? 0,
                    time: Number.isNaN(t) ? null : t,
                });
            });
        });
    }

    const metadata = doc.getElementsByTagName('metadata')[0];
    const url = metadata?.getElementsByTagName('link')[0]?.getAttribute('href') ?? null;
    const metaName = metadata?.getElementsByTagName('name')[0]?.textContent ?? undefined;
    const props = tracks[0].properties ?? {};
    const name = cleanName(props.name) || cleanName(metaName) || id.split('-').join(' ');
    const description = cleanDescription(props.desc ?? props.cmt, name);

    // Cumulative distance on the full track, before simplifying.
    const cumulative: number[] = [0];
    for (let i = 1; i < points.length; i++) {
        cumulative.push(cumulative[i - 1] + haversineM(points[i - 1], points[i]));
    }

    const times = points.map((p) => p.time).filter((t): t is number => t !== null);
    const start = times.length ? Math.min(...times) : null;
    const end = times.length ? Math.max(...times) : null;

    let peak = points[0];
    let minAlt = Infinity;
    for (const p of points) {
        if (p.alt > peak.alt) peak = p;
        minAlt = Math.min(minAlt, p.alt);
    }

    const coords: OutPoint[] = simplifyIndexes(points, SIMPLIFY_TOLERANCE_M).map((i) => [
        round(points[i].lat, 5),
        round(points[i].lng, 5),
        Math.round(points[i].alt),
        round(cumulative[i] / 1000, 2),
    ]);

    const route: RouteData = {
        id,
        name,
        description,
        url,
        date: start !== null ? new Date(start).toISOString() : null,
        durationMin: start !== null && end !== null ? Math.round((end - start) / 60000) : null,
        distanceKm: round(cumulative[cumulative.length - 1] / 1000, 2),
        ...elevationChange(points),
        maxAlt: Math.round(peak.alt),
        minAlt: Math.round(minAlt),
        peak: [round(peak.lat, 5), round(peak.lng, 5)],
        coords,
    };
    return { route, points };
};

// A summit of the catalogue in peaks/. The coordinates come from the IGN
// gazetteer, which places the name label and not always the summit itself.
interface Peak {
    id: string;
    name: string;
    cordal: string | null;
    sector: string | null;
    zone: string;
    concejo: string;
    alt: number;
    prom: number | null;
    cien: number | null;
    shared: string | null;
    lat: number | null;
    lng: number | null;
}

interface PeakVisit {
    routeId: string;
    date: string | null;
}

// A track reaches a summit when it passes within PEAK_NEAR_M of its point, or
// within PEAK_FAR_M at an altitude no more than PEAK_ALT_TOLERANCE_M away from
// the summit's (the IGN label can sit a few hundred metres off the top).
const PEAK_NEAR_M = 150;
const PEAK_FAR_M = 500;
const PEAK_ALT_TOLERANCE_M = 40;

const reachesPeak = (points: TrackPoint[], peak: Peak): boolean => {
    if (peak.lat === null || peak.lng === null) return false;
    const target: TrackPoint = { lat: peak.lat, lng: peak.lng, alt: peak.alt, time: null };
    // Cheap bounding box first: 0.006° of latitude is ~670 m.
    const dLat = 0.006;
    const dLng = 0.008;
    return points.some((p) => {
        if (Math.abs(p.lat - target.lat) > dLat || Math.abs(p.lng - target.lng) > dLng) {
            return false;
        }
        const d = haversineM(p, target);
        return (
            d <= PEAK_NEAR_M ||
            (d <= PEAK_FAR_M && Math.abs(p.alt - peak.alt) <= PEAK_ALT_TOLERANCE_M)
        );
    });
};

// Manual fixes for what the distance check gets wrong:
// { "add": [{ "peak": "<peak id>", "route": "<route id>" }], "remove": [...] }
interface PeakOverrides {
    add?: { peak: string; route: string }[];
    remove?: { peak: string; route: string }[];
}

const writePeaks = (tracks: { route: RouteData; points: TrackPoint[] }[]) => {
    if (!fs.existsSync(PEAKS_CATALOG)) return;
    const catalogue: Peak[] = JSON.parse(fs.readFileSync(PEAKS_CATALOG, 'utf8'));
    const overrides: PeakOverrides = fs.existsSync(PEAKS_OVERRIDES)
        ? JSON.parse(fs.readFileSync(PEAKS_OVERRIDES, 'utf8'))
        : {};
    const dates = new Map(tracks.map(({ route }) => [route.id, route.date]));
    const isPair = (list: PeakOverrides['add'], peak: string, route: string) =>
        (list ?? []).some((o) => o.peak === peak && o.route === route);

    const peaks = catalogue.map((peak) => {
        const routeIds = new Set(
            tracks.filter(({ points }) => reachesPeak(points, peak)).map(({ route }) => route.id),
        );
        for (const o of overrides.add ?? []) if (o.peak === peak.id) routeIds.add(o.route);
        const visits: PeakVisit[] = [...routeIds]
            .filter((routeId) => dates.has(routeId) && !isPair(overrides.remove, peak.id, routeId))
            .map((routeId) => ({ routeId, date: dates.get(routeId) ?? null }))
            // Oldest first: the first visit is the one that "conquered" the summit.
            .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
        return { ...peak, visits };
    });

    fs.writeFileSync(PEAKS_OUT_FILE, JSON.stringify({ peaks }));
    const visited = peaks.filter((p) => p.visits.length).length;
    console.log(`${visited} de ${peaks.length} cumbres alcanzadas, en ${PEAKS_OUT_FILE}`);
};

const main = () => {
    const files = fs.readdirSync(GPX_DIR).filter((f) => f.toLowerCase().endsWith('.gpx'));
    const routes: RouteData[] = [];
    const tracks: { route: RouteData; points: TrackPoint[] }[] = [];
    let failed = 0;

    fs.rmSync(PUBLIC_GPX_DIR, { recursive: true, force: true });
    fs.mkdirSync(PUBLIC_GPX_DIR, { recursive: true });

    for (const file of files) {
        try {
            const track = parseFile(file);
            const { route } = track;
            routes.push(route);
            tracks.push(track);
            fs.copyFileSync(path.join(GPX_DIR, file), path.join(PUBLIC_GPX_DIR, `${route.id}.gpx`));
            console.log(
                `✓ ${route.id}: ${route.date?.slice(0, 10) ?? 'sin fecha'}, ` +
                    `${route.distanceKm} km, +${route.ascent} m, ${route.coords.length} puntos`,
            );
        } catch (error) {
            failed++;
            console.error(`✗ ${file}:`, error instanceof Error ? error.message : error);
        }
    }

    // Newest first; routes without a date go last.
    routes.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, JSON.stringify({ routes }));
    const sizeKb = Math.round(fs.statSync(OUT_FILE).size / 1024);
    console.log(`\n${routes.length} rutas guardadas en ${OUT_FILE} (${sizeKb} KB)`);
    writePeaks(tracks);
    if (failed) {
        console.error(`${failed} ficheros con errores`);
        process.exitCode = 1;
    }
};

main();
