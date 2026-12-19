# Route Viewer

## Data

- Routes come from the GPX files in `data-parser/gpx-files/`. After adding one, run
  `npm run parse` in `data-parser/` (see [its README](data-parser/README.md)).
- The summit catalogue and the park outlines are in `data-parser/peaks/`. The same
  README explains where they come from and the scripts that refresh them.
- The 2027 outings were typed by hand from the printed programmes of La Montera and El
  Alba: `src/data/rutas2027.json` (outings), `src/data/rutas2027Puntos.json` (points of
  each route) and `src/data/rutas2027Ubicaciones.ts` (place on the map). To change an
  outing, edit those files and run `npm run rutas2027:check` in `data-parser/`.

## Development

```sh
npm install
npm start              # Vite dev server
npm run build          # type-check and build into dist/
npm run lint           # oxlint
npm run format         # format the code with oxfmt
npm run format:check   # check formatting without writing changes
npm run release        # tag the version in package.json, push it and deploy
```

Lint and format replace ESLint: their config is in `.oxlintrc.json` and `.oxfmtrc.json`.
The recommended VS Code extensions (`.vscode/extensions.json`) are the Oxc extension and
Tasks, which shows the tasks of `.vscode/tasks.json` in the status bar: Parse GPX Files,
Start Development Server, Lint, Format, Format Check, Build Project, Deploy to GitHub
Pages, Release and Release (Dry Run).

## Deploy

`npm run deploy` builds the app and publishes `dist/` to GitHub Pages.

`npm run release` does the same from a clean `master`: it creates the tag `v<version>`
(raising the patch number if that tag exists), pushes it and deploys.
`npm run release -- --dry-run` only prints what it would do.

The app is served under `/route-viewer/`. The build copies `index.html` to `404.html` so
GitHub Pages also opens the app's own paths, such as `/route-viewer/cordales`.

## Docs

- [togeojson](https://github.com/placemark/togeojson)
- [gpx-maps-react](https://www.manuelkruisz.com/blog/posts/gpx-maps-react)

## Features

- Search routes by name or description (ignores case and accents)
- Timeline by year: filter the map by year, see routes, km and ascent per year,
  colour routes by year and play through the years
- Route panel with date, duration, distance, ascent and descent, elevation profile,
  GPX download, Wikiloc link and favourites (saved in the browser)
- Cordales screen (`/route-viewer/cordales`, or `/route-viewer/cordales/<cordal>`; ⛰️
  button on the map): the Asturian summits grouped by cordal, with the ones your routes
  reach, progress per cordal and zone, and the "100 montañas" and "dosmiles" challenges
- Parks view (`/route-viewer/parques`): the same summits grouped by natural park
- Summit stats: summits reached over time, milestones, next summits to climb and
  cordales close to done
- 2027 outings screen (`/route-viewer/rutas-2027`; 📅 button on the map): the outings
  of La Montera and El Alba, filtered by group and type, as a list or by month, marked
  done or partly done when one of your routes covers them, with export to calendar
  (.ics or Google Calendar)
- Base maps that need no API key, on the route map and the cordales map: OpenStreetMap,
  Esri satellite, OpenTopoMap relief and Esri light and dark grey

## Production

- [route-viewer](https://miguelrguez16.github.io/route-viewer/)

![image](https://github.com/user-attachments/assets/dbb482e3-cfe8-4067-b9de-bda000945144)
