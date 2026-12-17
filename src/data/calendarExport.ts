import { puntoDe, type Salida } from './rutas2027';

// Calendar files (.ics) and "add to Google Calendar" links for the 2027
// outings. Outings with a start time become timed events in Madrid time, from
// that time to 20:00 (the programmes give no return time); the rest are
// all-day events. Outings with no date are left out.

const TZ = 'Europe/Madrid';
const END_TIME = '2000';

const compactDate = (iso: string) => iso.replace(/-/g, '');

// The day after an ISO date, as yyyymmdd (all-day events end the next day).
const nextDay = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + 1));
    return date.toISOString().slice(0, 10).replace(/-/g, '');
};

// '8:00', '08:00' or '8.00' → '0800'; null when it is not a time.
const compactTime = (hora: string | null) => {
    const match = hora?.match(/(\d{1,2})[:.h](\d{2})/);
    return match ? `${match[1].padStart(2, '0')}${match[2]}` : null;
};

const lugarDe = (s: Salida) => {
    const punto = puntoDe(s.id);
    const lugar = s.zona ?? punto?.lugar;
    if (!lugar) return '';
    return punto ? `${lugar}, ${punto.region}` : lugar;
};

const titleOf = (s: Salida) => `${s.ruta} (${s.grupo})`;

const detailsOf = (s: Salida) =>
    [
        `Salida de ${s.grupo}`,
        s.hora_salida && `Hora de salida: ${s.hora_salida}`,
        s.tipo.length > 0 && `Tipo: ${s.tipo.join(', ')}`,
        ...s.notas,
        s.reserva && 'Salida de reserva',
        !s.legible && 'Texto del programa dudoso: confírmalo con el grupo',
    ]
        .filter(Boolean)
        .join('\n');

interface Dates {
    start: string;
    end: string;
    timed: boolean;
}

const datesOf = (s: Salida): Dates | null => {
    if (!s.fecha) return null;
    const last = s.fecha_fin ?? s.fecha;
    const time = compactTime(s.hora_salida);
    if (time) {
        return {
            start: `${compactDate(s.fecha)}T${time}00`,
            end: `${compactDate(last)}T${END_TIME}00`,
            timed: true,
        };
    }
    return { start: compactDate(s.fecha), end: nextDay(last), timed: false };
};

// Link that opens Google Calendar with the event filled in.
export const googleCalendarUrl = (s: Salida): string | null => {
    const dates = datesOf(s);
    if (!dates) return null;
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: titleOf(s),
        dates: `${dates.start}/${dates.end}`,
        details: detailsOf(s),
        location: lugarDe(s),
    });
    if (dates.timed) params.set('ctz', TZ);
    return `https://calendar.google.com/calendar/render?${params}`;
};

// RFC 5545 text: escape \ ; , and newlines, fold lines at 75 octets.
const escapeText = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

const fold = (line: string) => {
    const bytes = new TextEncoder().encode(line);
    if (bytes.length <= 75) return line;
    const parts: string[] = [];
    let current = '';
    let size = 0;
    for (const char of line) {
        const charSize = new TextEncoder().encode(char).length;
        if (size + charSize > (parts.length ? 74 : 75)) {
            parts.push(current);
            current = '';
            size = 0;
        }
        current += char;
        size += charSize;
    }
    parts.push(current);
    return parts.join('\r\n ');
};

// Madrid time zone, so calendars that need the definition get it.
const VTIMEZONE = [
    'BEGIN:VTIMEZONE',
    `TZID:${TZ}`,
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
];

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

const eventOf = (s: Salida, dtstamp: string): string[] => {
    const dates = datesOf(s);
    if (!dates) return [];
    const when = dates.timed
        ? [`DTSTART;TZID=${TZ}:${dates.start}`, `DTEND;TZID=${TZ}:${dates.end}`]
        : [`DTSTART;VALUE=DATE:${dates.start}`, `DTEND;VALUE=DATE:${dates.end}`];
    const punto = puntoDe(s.id);
    return [
        'BEGIN:VEVENT',
        // Stable id: importing the file again updates the events.
        `UID:${s.id}@route-viewer`,
        `DTSTAMP:${dtstamp}`,
        ...when,
        `SUMMARY:${escapeText(titleOf(s))}`,
        `DESCRIPTION:${escapeText(detailsOf(s))}`,
        ...(lugarDe(s) ? [`LOCATION:${escapeText(lugarDe(s))}`] : []),
        ...(punto ? [`GEO:${punto.lat.toFixed(5)};${punto.lng.toFixed(5)}`] : []),
        ...(s.reserva ? ['STATUS:TENTATIVE'] : []),
        'END:VEVENT',
    ];
};

export const buildIcs = (salidas: Salida[]): string => {
    const dtstamp = stamp();
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//route-viewer//Salidas 2027//ES',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Salidas 2027',
        `X-WR-TIMEZONE:${TZ}`,
        ...VTIMEZONE,
        ...salidas.flatMap((s) => eventOf(s, dtstamp)),
        'END:VCALENDAR',
    ];
    return lines.map(fold).join('\r\n') + '\r\n';
};

// Saves the outings as a .ics file.
export const downloadIcs = (salidas: Salida[], fileName: string) => {
    const blob = new Blob([buildIcs(salidas)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
};
