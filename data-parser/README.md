# data-parser

Converts the Wikiloc GPX files in `gpx-files/` into the data the viewer loads.

## Run

Needs Node 22.18 or newer, which runs `main.ts` directly.

```sh
npm install
npm run parse
```

In VS Code, the default build task **Parse GPX Files** (`.vscode/tasks.json`) runs the
same command.

It writes:

- `../src/data/routes.json`: one entry per route with its date, duration, distance,
  ascent and descent, highest and lowest point, Wikiloc link, description and a
  simplified track (`[lat, lng, altitude, km from start]` per point).
- `../public/gpx/<id>.gpx`: a copy of each GPX, for the "Descargar GPX" button.
- `../src/data/peaks.json`: the summit catalogue in `peaks/cumbres-asturias.json`, each
  summit with the routes that reach it (for the cordales screen).

The route id is the GPX file name, so keep file names stable.

## Add a route

1. Download the GPX from Wikiloc into `gpx-files/`.
2. Run `npm run parse`.
3. Commit the new GPX, `src/data/routes.json`, `src/data/peaks.json` and `public/gpx/`.

## How the numbers are computed

- **Date and duration**: first and last track point timestamps (the `<metadata><time>`
  of a Wikiloc file is the upload time, not the hike date).
- **Distance**: haversine between consecutive points of the full track.
- **Ascent and descent**: altitude changes of at least 5 m, so GPS noise on flat
  ground is not counted as climbing.
- **Track on the map**: simplified with Douglas-Peucker (4 m tolerance) after the
  stats are computed.

## Summits and cordales

`peaks/cumbres-asturias.json` lists 832 Asturian summits with their cordal, zone,
concejo, altitude, prominence and number in _Las 100 montañas más guapas de Asturias_,
from the Wikipedia [Anexo:Montañas de Asturias](https://es.wikipedia.org/wiki/Anexo:Monta%C3%B1as_de_Asturias)
(CC BY-SA). Coordinates come from the IGN Nomenclátor Geográfico Básico (CC BY 4.0),
which places the name label, sometimes a few hundred metres from the top. For 132
summits the IGN had none, so they come from OpenStreetMap `natural=peak` nodes
(© OpenStreetMap contributors, ODbL), matched by name, concejo and altitude;
145 summits have none yet. The cordal of each summit was assigned by hand.

`peaks/fixes.json` holds what the Anexo gets wrong for this app: book numbers that the
Anexo repeats or leaves out, and summits it does not list (Alcornón de Busmori, number
80, whose top the IGN places in León). Each entry says why.

`peaks/parques-asturias.geojson` has the outlines of the natural parks, from the
OpenStreetMap relations named in each feature.

### Refresh the catalogue

These scripts need internet access. The first two only print what would change until
you add `--write`.

```sh
npm run catalogue:wikipedia               # compare with the current Anexo
npm run catalogue:wikipedia -- --write    # update the catalogue, then apply fixes.json
npm run catalogue:osm                     # find unlocated summits in OpenStreetMap
npm run catalogue:osm -- --write          # fill those matched by name and altitude
npm run catalogue:parks                   # download the park outlines again
npm run rutas2027:check                   # check the 2027 outings (add -- --osm to
                                          # look up each place again in OpenStreetMap)
```

`catalogue:wikipedia` keeps each summit's id, cordal and coordinates and takes the rest
from the Anexo. New summits come in without cordal or coordinates; give them a cordal
by hand and run `catalogue:osm` for the coordinates. It also lists any book number that
is missing or shared by two summits (29 and 88 are shared on purpose: the book counts
both tops of Picos Albos and of Huerto del Diablo). After any of them, run `npm run
format` from the root and `npm run parse`.

The 2027 outings (`src/data/rutas2027.json`, `rutas2027Puntos.json` and
`rutas2027Ubicaciones.ts`) were typed from the printed programmes, so there is nothing
to download: `rutas2027:check` checks that dates, places and summits agree with each
other and with the catalogue, and changes nothing.

A route reaches a summit when its full track passes within 150 m of it, or within
500 m at an altitude no more than 40 m from the summit's. To fix a wrong result, add
`peaks/overrides.json`:

```json
{ "add": [{ "peak": "pico-trigueiro", "route": "<route id>" }], "remove": [] }
```

`npm run typecheck` checks the script with TypeScript. Lint and formatting run from the
root of the repo (`npm run lint`, `npm run format`), which covers this folder too.

## Techos de los concejos

`peaks/concejos-asturias.geojson` has the outlines of the 78 concejos, from the
OpenStreetMap administrative boundaries (© OpenStreetMap contributors, ODbL) as published
by [Overture Maps](https://overturemaps.org/) (`divisions/division_area`), simplified to a
few tens of metres. Each concejo carries in `highest` the highest cell inside it of the
[AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) elevation model at zoom
12 (about 30 m), which reads a few tens of metres low on sharp summits.

`npm run parse` writes `../src/data/concejos.json` with the techo of each concejo: the
highest catalogue summit listed in it (or drawn inside it). A summit drawn 2 to 20 km away
from a concejo it is listed in is left out of that concejo, as another summit of the same
name. When the terrain model is more than 15 m higher than that summit, the techo is the
terrain model's top instead, a top the catalogue does not list. A summit with no point in
the catalogue, or one far away, is drawn at the terrain model's top if that is about as
high. The parse lists these cases.
