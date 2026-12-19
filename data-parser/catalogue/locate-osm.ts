// Looks in OpenStreetMap for the summits of the catalogue that still have no
// coordinates, matching natural=peak nodes by name and altitude.
//
//   npm run catalogue:osm              list the matches
//   npm run catalogue:osm -- --write   save the sure ones to the catalogue
//
// A match is sure ("alta") when the names agree and the OSM altitude is
// within 30 m of the catalogue's; it is "media" when the names agree and OSM
// gives no altitude, and only one peak of that name is near. Only the sure
// ones are written; check the rest on the map and add them by hand.
// © OpenStreetMap contributors, ODbL.
import {
    CATALOGUE_FILE,
    getJson,
    hasFlag,
    metresBetween,
    plain,
    readJson,
    sleep,
    writeJson,
    type Peak,
} from './lib.ts';

// Asturias with a margin into León, Cantabria and Lugo (south, west, north, east).
const BBOX = '42.75,-7.25,43.7,-4.45';
const QUERY = `[out:json][timeout:120];node["natural"="peak"]["name"](${BBOX});out qt;`;
// Public Overpass servers, tried in order: some are down at times.
const SERVERS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const ALT_TOLERANCE_M = 30;

interface OsmNode {
    id: number;
    lat: number;
    lon: number;
    tags: Record<string, string>;
}

const fetchPeaks = async (): Promise<OsmNode[]> => {
    for (const server of SERVERS) {
        try {
            const data = await getJson<{ elements: OsmNode[] }>(server, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `data=${encodeURIComponent(QUERY)}`,
            });
            console.log(`${data.elements.length} picos de OSM desde ${new URL(server).host}`);
            return data.elements;
        } catch (error) {
            console.warn(`✗ ${server}: ${error instanceof Error ? error.message : error}`);
            await sleep(2000);
        }
    }
    throw new Error('Ningún servidor de Overpass respondió');
};

// The names a summit goes by: "Pico del Abedular (o Felispardi)" is
// "pico del abedular" and "felispardi"; "Peña Michu o Michu" both halves.
const namesOf = (name: string): string[] => {
    const inBrackets = [...name.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].replace(/^o /, ''));
    const main = name.replace(/\([^)]*\)/g, ' ');
    return [...new Set([main, ...main.split(/ o /), ...inBrackets].map(plain))].filter(
        (n) => n.length >= 4,
    );
};

const osmNames = (node: OsmNode) =>
    ['name', 'name:es', 'name:ast', 'alt_name', 'old_name', 'loc_name']
        .flatMap((key) => (node.tags[key] ?? '').split(';'))
        .filter(Boolean)
        .flatMap(namesOf);

const altitudeOf = (node: OsmNode) => {
    const ele = Number.parseFloat((node.tags.ele ?? '').replace(',', '.'));
    return Number.isFinite(ele) ? ele : null;
};

const main = async () => {
    const write = hasFlag('--write');
    const catalogue = readJson<Peak[]>(CATALOGUE_FILE);
    const pending = catalogue.filter((p) => p.lat === null || p.lng === null);
    console.log(`${pending.length} cumbres sin coordenadas`);
    const nodes = await fetchPeaks();

    const index = new Map<string, OsmNode[]>();
    for (const node of nodes) {
        for (const name of osmNames(node)) index.set(name, [...(index.get(name) ?? []), node]);
    }

    let written = 0;
    const lines: string[] = [];
    for (const peak of pending) {
        const candidates = [...new Set(namesOf(peak.name).flatMap((n) => index.get(n) ?? []))];
        if (candidates.length === 0) continue;
        const withAlt = candidates.filter((n) => {
            const ele = altitudeOf(n);
            return ele !== null && Math.abs(ele - peak.alt) <= ALT_TOLERANCE_M;
        });
        const noAlt = candidates.filter((n) => altitudeOf(n) === null);
        let match: OsmNode | null = null;
        let confidence: 'alta' | 'media' | null = null;
        if (withAlt.length === 1) {
            match = withAlt[0];
            confidence = 'alta';
        } else if (withAlt.length === 0 && noAlt.length === 1 && candidates.length === 1) {
            match = noAlt[0];
            confidence = 'media';
        }
        if (!match || !confidence) {
            lines.push(
                `? ${peak.id} (${peak.alt} m): ${candidates.length} candidatos, ninguno claro`,
            );
            continue;
        }
        const where = `node/${match.id} «${match.tags.name}» ${match.tags.ele ?? 'sin altitud'}`;
        lines.push(`${confidence === 'alta' ? '✓' : '~'} ${peak.id} (${peak.alt} m) → ${where}`);
        if (write && confidence === 'alta') {
            peak.lat = Math.round(match.lat * 1e5) / 1e5;
            peak.lng = Math.round(match.lon * 1e5) / 1e5;
            written++;
        }
    }
    console.log(lines.length ? lines.join('\n') : 'Ninguna coincidencia nueva.');

    // Located summits whose same-name OSM peak is 1 to 10 km away: a hint
    // that the point is wrong (an IGN label, or a homonym). Further away it
    // is most likely another summit of the same name.
    for (const peak of catalogue) {
        if (peak.lat === null || peak.lng === null) continue;
        const near = namesOf(peak.name)
            .flatMap((n) => index.get(n) ?? [])
            .map((n) => metresBetween(peak.lat!, peak.lng!, n.lat, n.lon));
        const closest = Math.min(...near);
        if (near.length && closest > 1000 && closest < 10000) {
            console.log(
                `! ${peak.id}: el pico de OSM con su nombre está a ${Math.round(closest)} m`,
            );
        }
    }

    if (write) {
        writeJson(CATALOGUE_FILE, catalogue, 1);
        console.log(`\n${written} cumbres ubicadas en ${CATALOGUE_FILE}`);
    }
};

await main();
