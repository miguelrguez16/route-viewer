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

`peaks/cumbres-asturias.json` lists 831 Asturian summits with their cordal, zone,
concejo, altitude, prominence and number in _Las 100 montañas más guapas de Asturias_,
from the Wikipedia [Anexo:Montañas de Asturias](https://es.wikipedia.org/wiki/Anexo:Monta%C3%B1as_de_Asturias)
(CC BY-SA). Coordinates come from the IGN Nomenclátor Geográfico Básico (CC BY 4.0),
which places the name label, sometimes a few hundred metres from the top. For 132
summits the IGN had none, so they come from OpenStreetMap `natural=peak` nodes
(© OpenStreetMap contributors, ODbL), matched by name, concejo and altitude;
145 summits have none yet.

A route reaches a summit when its full track passes within 150 m of it, or within
500 m at an altitude no more than 40 m from the summit's. To fix a wrong result, add
`peaks/overrides.json`:

```json
{ "add": [{ "peak": "pico-trigueiro", "route": "<route id>" }], "remove": [] }
```

`npm run typecheck` checks the script with TypeScript. Lint and formatting run from the
root of the repo (`npm run lint`, `npm run format`), which covers this folder too.
