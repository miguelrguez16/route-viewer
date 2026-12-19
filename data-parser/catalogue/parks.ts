// Downloads again the outlines of the natural parks in peaks/parques-asturias.geojson
// from OpenStreetMap, through Nominatim. main.ts uses them to say which park
// each summit is in.
//
//   npm run catalogue:parks
//
// The parks and their OSM relations are the ones listed here. Nominatim
// simplifies each outline (polygon_threshold, in degrees: ~20 m), and the
// points are rounded to 5 decimals (~1 m). © OpenStreetMap contributors, ODbL.
import { PARKS_FILE, getJson, sleep, writeJson } from './lib.ts';

const PARKS = [
    { id: 'somiedo', name: 'Somiedo', relation: 1222922 },
    { id: 'redes', name: 'Redes', relation: 2640874 },
    { id: 'fuentes-del-narcea', name: 'Fuentes del Narcea, Degaña e Ibias', relation: 1275463 },
    { id: 'las-ubinas-la-mesa', name: 'Las Ubiñas-La Mesa', relation: 8549340 },
    { id: 'ponga', name: 'Ponga', relation: 2640873 },
    { id: 'picos-de-europa', name: 'Picos de Europa', relation: 2401595 },
];
const THRESHOLD = 0.0002;

type Ring = [number, number][];
interface Geometry {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: Ring[] | Ring[][];
}

const roundRing = (ring: Ring): Ring =>
    ring.map(([lng, lat]) => [Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]);

const roundGeometry = (geometry: Geometry): Geometry =>
    geometry.type === 'Polygon'
        ? { type: 'Polygon', coordinates: (geometry.coordinates as Ring[]).map(roundRing) }
        : {
              type: 'MultiPolygon',
              coordinates: (geometry.coordinates as Ring[][]).map((p) => p.map(roundRing)),
          };

const main = async () => {
    const features = [];
    for (const park of PARKS) {
        const url =
            'https://nominatim.openstreetmap.org/lookup?format=geojson&polygon_geojson=1' +
            `&polygon_threshold=${THRESHOLD}&osm_ids=R${park.relation}`;
        const data = await getJson<{ features: { geometry: Geometry }[] }>(url);
        const geometry = data.features[0]?.geometry;
        if (!geometry || (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon')) {
            throw new Error(`${park.name}: Nominatim no devolvió su contorno`);
        }
        features.push({
            type: 'Feature',
            properties: { id: park.id, name: park.name, osm: `relation/${park.relation}` },
            geometry: roundGeometry(geometry),
        });
        const points = JSON.stringify(geometry.coordinates).split('],[').length;
        console.log(`✓ ${park.name}: ${geometry.type}, ${points} puntos`);
        // Nominatim allows one request per second.
        await sleep(1100);
    }
    writeJson(PARKS_FILE, { type: 'FeatureCollection', features });
    console.log(`\nEscrito ${PARKS_FILE}. Pasa npm run format (en la raíz) y npm run parse.`);
};

await main();
