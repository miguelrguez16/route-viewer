# Route Viewer

## Data

Routes come from the GPX files in `data-parser/gpx-files/`. After adding one, run
`npm run parse` in `data-parser/` (see [its README](data-parser/README.md)).

## Development

```sh
npm install
npm start              # Vite dev server
npm run build          # type-check and build into dist/
npm run lint           # oxlint
npm run format         # format the code with oxfmt
npm run format:check   # check formatting without writing changes
```

Lint and format replace ESLint: their config is in `.oxlintrc.json` and `.oxfmtrc.json`.
The recommended VS Code extensions (`.vscode/extensions.json`) are the Oxc extension and
Tasks, which shows the tasks of `.vscode/tasks.json` in the status bar: Parse GPX Files,
Start Development Server, Lint, Format, Format Check, Build Project and Deploy to GitHub
Pages.

## Deploy

`npm run predeploy && npm run deploy`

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
- Base maps that need no API key, on the route map and the cordales map: OpenStreetMap,
  Esri satellite, OpenTopoMap relief and Esri light and dark grey

## Production

- [route-viewer](https://miguelrguez16.github.io/route-viewer/)

![image](https://github.com/user-attachments/assets/dbb482e3-cfe8-4067-b9de-bda000945144)
