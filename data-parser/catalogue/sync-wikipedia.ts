// Compares the summit catalogue (peaks/cumbres-asturias.json) with the
// Wikipedia page it comes from, "Anexo:Montañas de Asturias", and with
// --write brings it up to date.
//
//   npm run catalogue:wikipedia              report the differences
//   npm run catalogue:wikipedia -- --write   write them to the catalogue
//
// From Wikipedia: name, sector, zone, concejo, altitude, prominence, number
// in the 100 montañas and who the summit is shared with. Kept from the
// catalogue, because they were worked out by hand: id, cordal and
// coordinates. A summit new in Wikipedia comes in with no cordal and no
// coordinates (see locate-osm.ts). peaks/fixes.json is applied last, so its
// corrections win over Wikipedia.
import { parseAnexo, type AnexoRow } from './anexo.ts';
import {
    CATALOGUE_FILE,
    FIXES_FILE,
    getJson,
    hasFlag,
    plain,
    readJson,
    slug,
    writeJson,
    type Fixes,
    type Peak,
} from './lib.ts';

const PAGE = 'Anexo:Montañas de Asturias';
const API =
    'https://es.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=ids|timestamp|content' +
    `&rvslots=main&format=json&formatversion=2&titles=${encodeURIComponent(PAGE)}`;

interface WikiResponse {
    query: {
        pages: {
            revisions: { revid: number; timestamp: string; slots: { main: { content: string } } }[];
        }[];
    };
}

const FIELDS = ['name', 'sector', 'zone', 'concejo', 'alt', 'prom', 'cien', 'shared'] as const;

const fromRow = (row: AnexoRow) => {
    const { name, sector, zone, concejo, alt, prom, cien, shared } = row;
    return { name, sector, zone, concejo, alt, prom, cien, shared };
};

const main = async () => {
    const write = hasFlag('--write');
    const response = await getJson<WikiResponse>(API);
    const revision = response.query.pages[0].revisions[0];
    const rows = parseAnexo(revision.slots.main.content);
    console.log(
        `${PAGE}: revisión ${revision.revid} (${revision.timestamp}), ${rows.length} cumbres`,
    );

    const catalogue = readJson<Peak[]>(CATALOGUE_FILE);
    const fixes = readJson<Fixes>(FIXES_FILE);
    const extraIds = new Set(fixes.extra.map((p) => p.id));

    // Homonyms ("Pico Rubio") are told apart by altitude.
    const byName = new Map<string, Peak[]>();
    for (const peak of catalogue) {
        if (extraIds.has(peak.id)) continue;
        const key = plain(peak.name);
        byName.set(key, [...(byName.get(key) ?? []), peak]);
    }
    const takeMatch = (row: AnexoRow): Peak | null => {
        const list = byName.get(plain(row.name));
        if (!list?.length) return null;
        list.sort((a, b) => Math.abs(a.alt - row.alt) - Math.abs(b.alt - row.alt));
        return list.shift()!;
    };

    const usedIds = new Set(catalogue.map((p) => p.id));
    const newId = (name: string) => {
        const base = slug(name);
        let id = base;
        for (let n = 2; usedIds.has(id); n++) id = `${base}-${n}`;
        usedIds.add(id);
        return id;
    };

    // In the page's order, as the catalogue has always been.
    const result: Peak[] = rows.map((row) => {
        const peak = takeMatch(row);
        return peak
            ? { ...peak, ...fromRow(row) }
            : { id: newId(row.name), ...fromRow(row), cordal: null, lat: null, lng: null };
    });

    // Manual fixes from peaks/fixes.json: summits Wikipedia lacks (keeping
    // the coordinates they already have) and numbers of the 100 montañas.
    for (const { why: _why, ...peak } of fixes.extra) {
        const current = catalogue.find((p) => p.id === peak.id);
        result.push({ ...peak, ...(current && { lat: current.lat, lng: current.lng }) });
    }
    const problems: string[] = [];
    for (const fix of fixes.cien) {
        const peak = result.find((p) => p.id === fix.peak);
        if (peak) peak.cien = fix.cien;
        else problems.push(`! fixes.json: no existe la cumbre ${fix.peak}`);
    }

    const before = new Map(catalogue.map((p) => [p.id, p]));
    const after = new Set(result.map((p) => p.id));
    const changes: string[] = [...problems];
    for (const peak of result) {
        const old = before.get(peak.id);
        if (!old) {
            changes.push(`+ ${peak.id}: nueva (${peak.alt} m, ${peak.concejo})`);
            continue;
        }
        for (const field of FIELDS) {
            if (old[field] !== peak[field]) {
                changes.push(`~ ${peak.id}.${field}: ${old[field]} → ${peak[field]}`);
            }
        }
    }
    for (const peak of catalogue) {
        if (!after.has(peak.id)) changes.push(`- ${peak.id}: ya no está en Wikipedia`);
    }

    const cien = new Map<number, string[]>();
    for (const p of result)
        if (p.cien !== null) cien.set(p.cien, [...(cien.get(p.cien) ?? []), p.name]);
    const missingCien = Array.from({ length: 100 }, (_, i) => i + 1).filter((n) => !cien.has(n));

    console.log(changes.length ? changes.join('\n') : 'Sin diferencias con el catálogo.');
    console.log(`\n${result.length} cumbres; 100 montañas: ${cien.size} números`);
    if (missingCien.length) console.log(`Faltan los números ${missingCien.join(', ')}`);
    for (const [n, names] of cien) {
        if (names.length > 1) console.log(`El ${n} lo comparten ${names.join(' y ')}`);
    }
    if (write) {
        writeJson(CATALOGUE_FILE, result, 1);
        console.log(
            `\nEscrito ${CATALOGUE_FILE}. Ejecuta npm run parse para regenerar peaks.json.`,
        );
    } else if (changes.length) {
        console.log('\nNada escrito: añade --write para guardar estos cambios.');
    }
};

await main();
