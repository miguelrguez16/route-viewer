// Route styling shared by the map and the legend.

// Map panes (created in Routes) so every casing sits under every coloured
// line, and the invisible hit lines sit on top to catch hover/tap.
export const ROUTE_PANES = {
    casing: 'route-casing',
    line: 'route-line',
    hit: 'route-hit',
} as const;

// Shared altitude colour scale for route lines and the legend.
// Colours are dark and saturated so they keep contrast on light basemaps
// (OSM, Light, Terrain); the white casing drawn under each route keeps them
// readable on dark and satellite layers too.

export const ALTITUDE_SCALE_MAX = 2500;

export const ALTITUDE_STOPS: { alt: number; color: string }[] = [
    { alt: 0, color: '#1b8a3a' }, // green: valleys and coast
    { alt: 700, color: '#c27c00' }, // amber: mid-mountain
    { alt: 1400, color: '#e0461f' }, // orange-red
    { alt: 2000, color: '#b0102e' }, // crimson
    { alt: 2500, color: '#6a1b9a' }, // purple: high mountain
];

const hexToRgb = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const getColorByAltitude = (altitude: number): string => {
    const stops = ALTITUDE_STOPS;
    if (altitude <= stops[0].alt) return stops[0].color;
    for (let i = 1; i < stops.length; i++) {
        const prev = stops[i - 1];
        const next = stops[i];
        if (altitude <= next.alt) {
            const t = (altitude - prev.alt) / (next.alt - prev.alt);
            const a = hexToRgb(prev.color);
            const b = hexToRgb(next.color);
            const mix = a.map((v, k) => Math.round(v + (b[k] - v) * t));
            return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
        }
    }
    return stops[stops.length - 1].color;
};

// CSS gradient matching the scale, for the legend bar.
export const altitudeGradientCss = (): string =>
    `linear-gradient(to right, ${ALTITUDE_STOPS.map(
        (s) => `${s.color} ${(s.alt / ALTITUDE_SCALE_MAX) * 100}%`,
    ).join(', ')})`;

// Colour per year for the "colour by year" mode of the timeline.
// Colour-blind-friendly categorical palette, dark enough for light basemaps.
const YEAR_PALETTE = [
    '#0072b2',
    '#e69f00',
    '#009e73',
    '#cc79a7',
    '#d55e00',
    '#56b4e9',
    '#7b3294',
    '#8c6d1f',
];

export const getColorByYear = (year: number | null, years: number[]): string => {
    const index = year === null ? -1 : years.indexOf(year);
    return index === -1 ? '#6b7280' : YEAR_PALETTE[index % YEAR_PALETTE.length];
};
