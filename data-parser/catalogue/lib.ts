// Helpers shared by the catalogue scripts in this folder.
import * as fs from 'node:fs';
import * as path from 'node:path';

export const PARSER_DIR = path.join(import.meta.dirname, '..');
export const ROOT_DIR = path.join(PARSER_DIR, '..');
export const CATALOGUE_FILE = path.join(PARSER_DIR, 'peaks', 'cumbres-asturias.json');
export const FIXES_FILE = path.join(PARSER_DIR, 'peaks', 'fixes.json');
export const PARKS_FILE = path.join(PARSER_DIR, 'peaks', 'parques-asturias.geojson');

// A summit of peaks/cumbres-asturias.json (the same shape main.ts reads).
export interface Peak {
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

// Manual fixes kept apart from the generated data, so a new sync with the
// sources does not undo them. See peaks/fixes.json.
export interface Fixes {
    cien: { peak: string; cien: number | null; why: string }[];
    extra: (Peak & { why: string })[];
}

// Every script says who it is: Wikipedia, Nominatim and Overpass ask for it.
const USER_AGENT = 'route-viewer-data-parser/1.0 (+https://github.com/miguelrguez16/route-viewer)';

export const getJson = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
    const response = await fetch(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init.headers },
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
    return (await response.json()) as T;
};

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;

// indent 1 for the catalogue (as it has always been written), 4 elsewhere
// to match oxfmt.
export const writeJson = (file: string, data: unknown, indent = 4) =>
    fs.writeFileSync(file, `${JSON.stringify(data, null, indent)}\n`);

// "Peña Ubiña" → "pena ubina": no accents, lower case, single spaces.
export const plain = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

export const slug = (text: string) => plain(text).replace(/ /g, '-');

// Metres between two points (haversine).
export const metresBetween = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const h =
        Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
    return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
};

// True when the script was called with this flag, e.g. --write.
export const hasFlag = (flag: string) => process.argv.includes(flag);
