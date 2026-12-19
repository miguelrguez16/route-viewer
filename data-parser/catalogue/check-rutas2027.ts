// Checks the data of the 2027 outings screen against itself, the summit
// catalogue and (with --osm) OpenStreetMap.
//
//   npm run rutas2027:check            consistency checks, offline
//   npm run rutas2027:check -- --osm   also re-locate every point that has an
//                                      OSM element, through Nominatim (~3 min)
//
// The outings themselves (src/data/rutas2027.json) are typed by hand from the
// groups' printed programmes, and their points (rutas2027Puntos.json) and map
// places (rutas2027Ubicaciones.ts) were located by hand, each with its
// source: there is nothing to download them from again. This script finds
// what has gone stale or inconsistent after editing them. It writes nothing.
import * as path from 'node:path';
import { UBICACIONES } from '../../src/data/rutas2027Ubicaciones.ts';
import {
    CATALOGUE_FILE,
    ROOT_DIR,
    getJson,
    hasFlag,
    metresBetween,
    readJson,
    sleep,
    type Peak,
} from './lib.ts';

interface Salida {
    id: string;
    fecha: string | null;
    fecha_fin: string | null;
    dia_semana: string | null;
    ruta: string;
    tipo: string[];
}

interface Punto {
    nombre: string;
    lat: number | null;
    lon: number | null;
    peakId?: string;
    osm?: string;
    confianza: string;
}

const DATA = path.join(ROOT_DIR, 'src', 'data');
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// A summit point further than this from the catalogue's has gone stale.
const PEAK_DRIFT_M = 50;
// An OSM element further than this from its point (a way or a relation is
// placed by its centre, so this is loose).
const OSM_DRIFT_M = 1000;

const main = async () => {
    const { año, rutas } = readJson<{ año: number; rutas: Salida[] }>(
        path.join(DATA, 'rutas2027.json'),
    );
    const puntos = readJson<Record<string, { puntos: Punto[]; noSenderista?: boolean }>>(
        path.join(DATA, 'rutas2027Puntos.json'),
    );
    const peaks = new Map(readJson<Peak[]>(CATALOGUE_FILE).map((p) => [p.id, p]));
    const ids = new Set(rutas.map((r) => r.id));
    const problems: string[] = [];
    const warn = (text: string) => problems.push(text);

    if (ids.size !== rutas.length) warn('Hay ids repetidos en rutas2027.json');
    for (const r of rutas) {
        if (r.fecha) {
            const date = new Date(`${r.fecha}T12:00:00Z`);
            if (Number.isNaN(date.getTime())) warn(`${r.id}: fecha no válida ${r.fecha}`);
            else {
                if (date.getUTCFullYear() !== año) warn(`${r.id}: ${r.fecha} no es de ${año}`);
                const dia = DIAS[date.getUTCDay()];
                if (r.dia_semana && r.dia_semana.toLowerCase() !== dia) {
                    warn(`${r.id}: ${r.fecha} es ${dia}, no ${r.dia_semana}`);
                }
            }
        }
        if (r.fecha_fin && (!r.fecha || r.fecha_fin < r.fecha)) {
            warn(`${r.id}: fecha_fin ${r.fecha_fin} antes de la fecha`);
        }
        const info = puntos[r.id];
        if (!info) warn(`${r.id}: sin entrada en rutas2027Puntos.json`);
        if (!UBICACIONES[r.id] && !info?.noSenderista) warn(`${r.id}: sin lugar en el mapa`);
    }
    for (const id of [...Object.keys(UBICACIONES), ...Object.keys(puntos)]) {
        if (!ids.has(id)) warn(`${id}: tiene lugar o puntos pero no está en rutas2027.json`);
    }

    // Summits: they must exist, and sit where the catalogue puts them.
    for (const [id, u] of Object.entries(UBICACIONES)) {
        if ('peakId' in u && !peaks.has(u.peakId)) warn(`${id}: no existe la cumbre ${u.peakId}`);
    }
    const located: { id: string; punto: Punto }[] = [];
    for (const [id, info] of Object.entries(puntos)) {
        for (const punto of info.puntos) {
            if (punto.lat === null || punto.lon === null) {
                if (punto.confianza !== 'sin localizar')
                    warn(`${id}: «${punto.nombre}» sin coordenadas`);
                continue;
            }
            if (punto.peakId) {
                const peak = peaks.get(punto.peakId);
                if (!peak) warn(`${id}: no existe la cumbre ${punto.peakId}`);
                else if (peak.lat !== null && peak.lng !== null) {
                    const d = metresBetween(punto.lat, punto.lon, peak.lat, peak.lng);
                    if (d > PEAK_DRIFT_M) {
                        warn(
                            `${id}: «${punto.nombre}» está a ${Math.round(d)} m de su cumbre del catálogo`,
                        );
                    }
                }
            }
            if (punto.osm) located.push({ id, punto });
        }
    }

    if (hasFlag('--osm')) {
        console.log(`Comprobando ${located.length} puntos con OpenStreetMap…`);
        const letter = { node: 'N', way: 'W', relation: 'R' } as Record<string, string>;
        for (const { id, punto } of located) {
            const [type, osmId] = punto.osm!.split('/');
            const url =
                'https://nominatim.openstreetmap.org/lookup?format=jsonv2' +
                `&osm_ids=${letter[type]}${osmId}`;
            const [place] = await getJson<{ lat: string; lon: string }[]>(url);
            if (!place) warn(`${id}: «${punto.nombre}» ${punto.osm} ya no existe en OSM`);
            else {
                const d = metresBetween(
                    punto.lat!,
                    punto.lon!,
                    Number(place.lat),
                    Number(place.lon),
                );
                if (d > OSM_DRIFT_M) {
                    warn(`${id}: «${punto.nombre}» está a ${Math.round(d)} m de ${punto.osm}`);
                }
            }
            await sleep(1100);
        }
    }

    console.log(`${rutas.length} salidas, ${Object.keys(puntos).length} con puntos`);
    console.log(problems.length ? problems.join('\n') : 'Todo cuadra.');
    if (problems.length) process.exitCode = 1;
};

await main();
