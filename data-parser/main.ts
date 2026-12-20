// Converts the Wikiloc GPX files in gpx-files/ into the data the viewer loads:
//   - ../src/data/routes.json: one entry per route with its stats and a
//     simplified track
//   - ../public/gpx/<id>.gpx: a copy of each GPX for the "Descargar GPX" button
//   - ../src/data/peaks.json: the Asturian summit catalogue in peaks/, with the
//     routes that reach each summit and the natural park each one is in
//   - ../src/data/concejos.json: the outline of each of the 78 concejos and
//     its highest summit (its "techo")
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
// Natural parks of Asturias and the Picos de Europa national park, from
// OpenStreetMap (ODbL) through Nominatim.
const PARKS_FILE = path.join(import.meta.dirname, 'peaks', 'parques-asturias.geojson');
const PEAKS_OUT_FILE = path.join(import.meta.dirname, '..', 'src', 'data', 'peaks.json');
// Outlines of the 78 concejos, from OpenStreetMap (ODbL) through Overture Maps,
// simplified, each with the highest point of a terrain model inside it.
const CONCEJOS_FILE = path.join(import.meta.dirname, 'peaks', 'concejos-asturias.geojson');
const CONCEJOS_OUT_FILE = path.join(import.meta.dirname, '..', 'src', 'data', 'concejos.json');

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
// gazetteer, which places the name label and not always the summit itself, or
// for the summits it lacks, from OpenStreetMap peaks.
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

const reachesPeak = (points: TrackPoint[], peak: Pick<Peak, 'lat' | 'lng' | 'alt'>): boolean => {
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

interface Park {
    id: string;
    name: string;
    // Polygons, each as rings of [lng, lat]: the outer one, then its holes.
    polygons: [number, number][][][];
}

// Concejos each park reaches into. A summit only goes in a park when its own
// concejo is one of these, so a misplaced catalogue point cannot land in the
// wrong park.
const PARK_CONCEJOS: Record<string, string[]> = {
    somiedo: ['Somiedo'],
    redes: ['Caso', 'Sobrescobio'],
    'fuentes-del-narcea': ['Cangas del Narcea', 'Degaña', 'Ibias'],
    'las-ubinas-la-mesa': ['Teverga', 'Quirós', 'Lena'],
    ponga: ['Ponga'],
    'picos-de-europa': [
        'Amieva',
        'Cabrales',
        'Cangas de Onís',
        'Onís',
        'Peñamellera Alta',
        'Peñamellera Baja',
    ],
};

// Concejos that lie whole inside one park.
const PARK_BY_CONCEJO: Record<string, string> = {
    Somiedo: 'somiedo',
    Caso: 'redes',
    Sobrescobio: 'redes',
    Degaña: 'fuentes-del-narcea',
    Ponga: 'ponga',
};

const plain = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

const readParks = (): Park[] => {
    if (!fs.existsSync(PARKS_FILE)) return [];
    const { features } = JSON.parse(fs.readFileSync(PARKS_FILE, 'utf8'));
    return features.map(
        (f: {
            properties: { id: string; name: string };
            geometry: { type: string; coordinates: unknown };
        }): Park => ({
            id: f.properties.id,
            name: f.properties.name,
            polygons: (f.geometry.type === 'Polygon'
                ? [f.geometry.coordinates]
                : f.geometry.coordinates) as Park['polygons'],
        }),
    );
};

// Ray casting: a point is inside when a ray from it crosses the rings an odd
// number of times, so holes count as outside.
const insidePolygon = (lng: number, lat: number, rings: [number, number][][]) => {
    let inside = false;
    for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i];
            const [xj, yj] = ring[j];
            if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
                inside = !inside;
            }
        }
    }
    return inside;
};

const parkOf = (peak: Peak, parks: Park[]): string | null => {
    const whole = PARK_BY_CONCEJO[peak.concejo];
    if (whole) return whole;
    // The catalogue writes a summit on a border as its concejos one after the other.
    const inConcejo = (park: Park) =>
        (PARK_CONCEJOS[park.id] ?? []).some((c) => plain(peak.concejo).includes(plain(c)));
    if (peak.lat === null || peak.lng === null) {
        // The three massifs of the Picos de Europa lie inside the national park.
        return peak.cordal?.startsWith('Picos de Europa') ? 'picos-de-europa' : null;
    }
    const park = parks.find(
        (p) =>
            inConcejo(p) && p.polygons.some((rings) => insidePolygon(peak.lng!, peak.lat!, rings)),
    );
    return park?.id ?? null;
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
    const parks = readParks();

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
        return { ...peak, park: parkOf(peak, parks), visits };
    });

    writeConcejos(peaks, tracks);
    fs.writeFileSync(
        PEAKS_OUT_FILE,
        JSON.stringify({ parks: parks.map(({ id, name }) => ({ id, name })), peaks }),
    );
    const visited = peaks.filter((p) => p.visits.length).length;
    const inParks = peaks.filter((p) => p.park).length;
    console.log(
        `${visited} de ${peaks.length} cumbres alcanzadas, ${inParks} en parques, en ${PEAKS_OUT_FILE}`,
    );
};

// ---- Techo of each concejo -------------------------------------------------

interface ConcejoFeature {
    properties: {
        name: string;
        // Highest cell of the terrain model inside the concejo (AWS Terrain
        // Tiles, ~30 m). It reads a few tens of metres low on sharp summits.
        highest: { alt: number; lat: number; lng: number };
    };
    geometry:
        | { type: 'Polygon'; coordinates: [number, number][][] }
        | { type: 'MultiPolygon'; coordinates: [number, number][][][] };
}

// The terrain model's top beats the catalogue's highest summit only when it is
// clearly higher: it reads low on summits, so a few metres more mean a top
// that the catalogue does not list.
const TERRAIN_MARGIN_M = 15;
// A summit drawn this far outside a concejo it is listed in is taken as
// another summit of the same name: the catalogue point is right, the concejo
// wrong (the Pico Tres Concejos of San Martín del Rey Aurelio, not Langreo's).
// Much further, the point is the one that is wrong (the IGN found a summit of
// the same name elsewhere) and the summit keeps the concejo.
const OUTSIDE_SUSPECT_M = 2000;
const OUTSIDE_WRONG_POINT_M = 20000;
// The catalogue point is drawn as is when it is this near the concejo; if not,
// or the summit has none, at the terrain model's top, when that is about as
// high as the summit (so it is the same top).
const NEAR_CONCEJO_M = 1000;
const SAME_TOP_M = 60;

// The catalogue writes the concejos of a summit one after the other, some
// without accents or with older names.
const CONCEJO_ALIASES: Record<string, string> = { 'muros del nalon': 'muros de nalon' };

const concejosOf = (text: string, names: string[]): string[] => {
    let rest = plain(text);
    for (const [from, to] of Object.entries(CONCEJO_ALIASES)) rest = rest.replace(from, to);
    const found: string[] = [];
    // Longest first, so "Cangas de Onís" is not read as "Onís".
    for (const name of [...names].sort((a, b) => b.length - a.length)) {
        const key = plain(name);
        if (rest.includes(key)) {
            found.push(name);
            rest = rest.replace(key, '|');
        }
    }
    return found;
};

// Metres from a point to the nearest edge of a polygon; 0 inside it.
const metresOutside = (lng: number, lat: number, polygons: [number, number][][][]) => {
    if (polygons.some((rings) => insidePolygon(lng, lat, rings))) return 0;
    const kx = Math.cos(toRad(lat)) * 111320;
    const ky = 110540;
    let best = Infinity;
    for (const rings of polygons) {
        for (const ring of rings) {
            for (let i = 1; i < ring.length; i++) {
                const ax = (ring[i - 1][0] - lng) * kx;
                const ay = (ring[i - 1][1] - lat) * ky;
                const bx = (ring[i][0] - lng) * kx;
                const by = (ring[i][1] - lat) * ky;
                const dx = bx - ax;
                const dy = by - ay;
                const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
                best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
            }
        }
    }
    return best;
};

type PeakWithVisits = Peak & { visits: PeakVisit[] };

const writeConcejos = (
    peaks: PeakWithVisits[],
    tracks: { route: RouteData; points: TrackPoint[] }[],
) => {
    if (!fs.existsSync(CONCEJOS_FILE)) return;
    const features: ConcejoFeature[] = JSON.parse(fs.readFileSync(CONCEJOS_FILE, 'utf8')).features;
    const names = features.map((f) => f.properties.name);
    const listedIn = new Map(peaks.map((p) => [p.id, concejosOf(p.concejo, names)]));
    const dates = new Map(tracks.map(({ route }) => [route.id, route.date]));
    const notes: string[] = [];

    const concejos = features.map((f) => {
        const { name, highest } = f.properties;
        const polygons =
            f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
        const outside = (p: Peak) =>
            p.lat === null || p.lng === null ? null : metresOutside(p.lng, p.lat, polygons);

        // Summits the catalogue lists in the concejo, and those drawn inside it.
        // Altitudes over 3000 m are typos of the catalogue.
        const candidates = peaks.filter((p) => {
            if (p.alt > 3000) return false;
            const m = outside(p);
            if (listedIn.get(p.id)!.includes(name)) {
                return m === null || m <= OUTSIDE_SUSPECT_M || m > OUTSIDE_WRONG_POINT_M;
            }
            return m === 0;
        });
        const top = candidates.sort((a, b) => b.alt - a.alt)[0];

        if (!top || highest.alt > top.alt + TERRAIN_MARGIN_M) {
            // A top the catalogue does not list: the terrain model's.
            const visits = tracks
                .filter(({ points }) => reachesPeak(points, highest))
                .map(({ route }) => ({ routeId: route.id, date: dates.get(route.id) ?? null }))
                .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
            notes.push(
                `${name}: zona más alta del terreno, ${highest.alt} m` +
                    (top ? ` (el catálogo llega a ${top.name}, ${top.alt} m)` : ''),
            );
            return {
                name,
                peakId: null,
                alt: highest.alt,
                lat: highest.lat,
                lng: highest.lng,
                approx: true,
                visits,
                outline: polygons,
            };
        }

        const m = outside(top);
        const near = m !== null && m <= NEAR_CONCEJO_M;
        const atTerrainTop = !near && highest.alt >= top.alt - SAME_TOP_M;
        const point = near ? top : atTerrainTop ? highest : { lat: null, lng: null };
        if (!near) {
            const where = m === null ? 'sin coordenadas' : `a ${Math.round(m / 1000)} km`;
            const drawn = atTerrainTop ? 'en la zona más alta del terreno' : 'sin dibujar';
            notes.push(`${name}: ${top.name} ${where}, ${drawn}`);
        }
        return {
            name,
            peakId: top.id,
            alt: top.alt,
            lat: point.lat,
            lng: point.lng,
            approx: atTerrainTop,
            visits: null,
            outline: polygons,
        };
    });

    fs.writeFileSync(CONCEJOS_OUT_FILE, JSON.stringify({ concejos }));
    for (const note of notes) console.log(`  ${note}`);
    console.log(`${concejos.length} concejos con su techo en ${CONCEJOS_OUT_FILE}`);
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
