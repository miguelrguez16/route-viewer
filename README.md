# Route Viewer

## Data

Routes come from the GPX files in `data-parser/gpx-files/`. After adding one, run
`npm run parse` in `data-parser/` (see [its README](data-parser/README.md)).

## Deploy

`npm run predeploy && npm run deploy`

## Docs

- [togeojson](https://github.com/placemark/togeojson)
- [gpx-maps-react](https://www.manuelkruisz.com/blog/posts/gpx-maps-react)+

## Features

- Search routes by name or description (ignores case and accents)
- Timeline by year: filter the map by year, see routes, km and ascent per year,
  colour routes by year and play through the years
- Route panel with date, duration, distance, ascent and descent, elevation profile,
  GPX download, Wikiloc link and favourites (saved in the browser)
- Cordales screen (`#/cordales`, ⛰️ button on the map): the Asturian summits grouped by
  cordal, with the ones your routes reach, progress per cordal and zone, and the
  "100 montañas" and "dosmiles" challenges

## Production

- [route-viewer](https://miguelrguez16.github.io/route-viewer/)

![image](https://github.com/user-attachments/assets/dbb482e3-cfe8-4067-b9de-bda000945144)
