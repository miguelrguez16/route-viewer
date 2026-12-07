# data-parser

Converts the Wikiloc GPX files in `gpx-files/` into the data the viewer loads.

## Run

Needs Node 22.18 or newer, which runs `main.ts` directly.

```sh
npm install
npm run parse
```

It writes:

- `../src/data/routes.json`: one entry per route with its date, duration, distance,
  ascent and descent, highest and lowest point, Wikiloc link, description and a
  simplified track (`[lat, lng, altitude, km from start]` per point).
- `../public/gpx/<id>.gpx`: a copy of each GPX, for the "Descargar GPX" button.

The route id is the GPX file name, so keep file names stable.

## Add a route

1. Download the GPX from Wikiloc into `gpx-files/`.
2. Run `npm run parse`.
3. Commit the new GPX, `src/data/routes.json` and `public/gpx/`.

## How the numbers are computed

- **Date and duration**: first and last track point timestamps (the `<metadata><time>`
  of a Wikiloc file is the upload time, not the hike date).
- **Distance**: haversine between consecutive points of the full track.
- **Ascent and descent**: altitude changes of at least 5 m, so GPS noise on flat
  ground is not counted as climbing.
- **Track on the map**: simplified with Douglas-Peucker (4 m tolerance) after the
  stats are computed.

`npm run typecheck` checks the script with TypeScript.
