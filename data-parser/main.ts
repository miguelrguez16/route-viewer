// Converts the Wikiloc GPX files in gpx-files/ into the data the viewer loads:
//   - ../src/data/routes.json: one entry per route with its stats and a
//     simplified track
//   - ../public/gpx/<id>.gpx: a copy of each GPX for the "Descargar GPX" button
//
// Run with `npm run parse` (Node 22.18+ runs this TypeScript file directly).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { gpx } from '@tmcw/togeojson';
import { DOMParser } from '@xmldom/xmldom';

const GPX_DIR = path.join(import.meta.dirname, 'gpx-files');
const OUT_FILE = path.join(import.meta.dirname, '..', 'src', 'data', 'routes.json');
const PUBLIC_GPX_DIR = path.join(import.meta.dirname, '..', 'public', 'gpx');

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

const parseFile = (file: string): RouteData => {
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

    return {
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
};

const main = () => {
    const files = fs.readdirSync(GPX_DIR).filter((f) => f.toLowerCase().endsWith('.gpx'));
    const routes: RouteData[] = [];
    let failed = 0;

    fs.rmSync(PUBLIC_GPX_DIR, { recursive: true, force: true });
    fs.mkdirSync(PUBLIC_GPX_DIR, { recursive: true });

    for (const file of files) {
        try {
            const route = parseFile(file);
            routes.push(route);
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
    if (failed) {
        console.error(`${failed} ficheros con errores`);
        process.exitCode = 1;
    }
};

main();
