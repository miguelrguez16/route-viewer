// Reads the summit tables of the Wikipedia page "Anexo:Montañas de Asturias"
// (CC BY-SA) from its wikitext.
//
// Each summit is a table row of 14 cells:
//   0-3   rankings by altitude and the concejo code (CAB-01…)
//   4     zone and number in it: Oc-12, Ce-3, Ub-10, Or-5, Co-2, Ur-1, An-4
//         ("Ce-f/o" or "Ur—" without a number; "zona-f/o" rows are skipped)
//   5     number in "Las 100 montañas más guapas de Asturias" ("—" when it is
//         not one; "29*" when two summits share it)
//   6     name           7  sierra or sector     8  concejo(s)
//   9     altitude       10 prominence           11 parent summit
//   12    prominence ranking                      13 shared with ({{ESP|LE}}…)
// A "*" after a number marks a tie in that ranking.

export interface AnexoRow {
    name: string;
    sector: string | null;
    zone: string;
    concejo: string;
    alt: number;
    prom: number | null;
    cien: number | null;
    shared: string | null;
}

const ZONES: Record<string, string> = {
    Oc: 'Occidente',
    Ce: 'Centro',
    Ub: 'Centro',
    Or: 'Oriente',
    Co: 'Picos de Europa',
    Ur: 'Picos de Europa',
    An: 'Picos de Europa',
};

const PROVINCES: Record<string, string> = { LE: 'León', CB: 'Cantabria', LU: 'Lugo' };

// Wikitext of one cell to plain text: no cell attributes, references,
// links, templates or line breaks.
export const cellText = (cell: string): string => {
    let text = cell
        .replace(/<ref[^>]*\/>/g, '')
        .replace(/<ref[\s\S]*?<\/ref>/g, '')
        .replace(/<br\s*\/?>/g, ' ');
    // "bgcolor=#acc7e0 | 29*": the part before a single "|" is attributes.
    const attr = text.match(/^\s*[a-z-]+\s*=[^[|{]*\|(?!\|)/);
    if (attr) text = text.slice(attr[0].length);
    return (
        text
            .replace(/\{\{formatnum:([^}]+)\}\}/g, '$1')
            .replace(/\{\{ESP\|([A-Z]+)\}\}/g, (_, code: string) => PROVINCES[code] ?? code)
            .replace(/\{\{[^}]*\}\}/g, '')
            .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
            // Unbalanced brackets typed in the Anexo, such as "[[Pico Navaliego]]/Culladiella]]".
            .replace(/\[\[|\]\]/g, '')
            .replace(/'{2,}/g, '')
            .replace(/\s+/g, ' ')
            .trim()
    );
};

const orNull = (text: string) => (text === '' || text === '—' || text === '?' ? null : text);

// "1908 (1902)": two tops given, the first is the main one.
const toNumber = (text: string) => {
    const digits = text.match(/^\d[\d.]*/);
    return digits ? Number(digits[0].replace(/\./g, '')) : null;
};

export const parseAnexo = (wikitext: string): AnexoRow[] => {
    const rows: AnexoRow[] = [];
    for (const block of wikitext.split(/\n\|-[^\n]*\n/)) {
        // Some rows have a blank line before them.
        const line = block.trimStart().split('\n')[0];
        if (!line.startsWith('|')) continue;
        let cells = line.slice(1).split('||');
        // A few rows write one "||" as "|" between the name and the sector.
        if (cells.length === 13) {
            const fixed = cells[6].match(/^(.*?[^|])\|([^|].*)$/);
            if (fixed && !fixed[1].includes('[[')) {
                cells = [...cells.slice(0, 6), fixed[1], fixed[2], ...cells.slice(7)];
            } else if (fixed) {
                // "[[Name]] | Sector": the bar after the link.
                const parts = cells[6].split(/\]\]\s*\|/);
                if (parts.length === 2) {
                    cells = [...cells.slice(0, 6), `${parts[0]}]]`, parts[1], ...cells.slice(7)];
                }
            }
        }
        if (cells.length !== 14) continue;
        const text = cells.map(cellText);
        // "Oc-12", "Ce-f/o" (outside the ranking, prominence under 30 m) or
        // "Ur—". Rows with no zone ("zona-f/o") are outside Asturias' lists
        // and are left out.
        const zoneCode = text[4].match(/^([A-Z][a-z])[-—]/);
        if (!zoneCode || !ZONES[zoneCode[1]]) continue;
        const alt = toNumber(text[9]);
        if (alt === null) continue;
        const cien = orNull(text[5].replace('*', ''));
        rows.push({
            name: text[6],
            sector: orNull(text[7]),
            zone: ZONES[zoneCode[1]],
            concejo: text[8],
            alt,
            prom: toNumber(text[10]),
            cien: cien === null ? null : toNumber(cien),
            shared: orNull(text[13]),
        });
    }
    return rows;
};
