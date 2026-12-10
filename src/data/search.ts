import { normalizeText } from './routes';

// Search key: no accents or case, and the Asturian -u endings as -o, so
// "picu urriellu" finds "Pico Urriello" and the other way round.
const searchKey = (text: string) => normalizeText(text).replace(/u\b/g, 'o');

const compact = (key: string) => key.replace(/[^a-z0-9]/g, '');

// Builds a search over a fixed list. An item matches when its text has every
// word of the query, or the query with its spaces taken out ("torre cerredo"
// finds Torrecerredo). Texts that start with the query go first, then texts
// with a word that starts with it, then the rest; ties keep `compare` order.
export const createSearch = <T>(items: T[], text: (item: T) => string) => {
    const index = items.map((item) => {
        const key = searchKey(text(item));
        return { item, key, compact: compact(key) };
    });
    return (query: string, compare: (a: T, b: T) => number, limit = 12): T[] => {
        const q = searchKey(query);
        const words = q.split(/[^a-z0-9]+/).filter(Boolean);
        if (words.length === 0) return [];
        const qCompact = compact(q);
        const startsWord = new RegExp(`\\b${words[0]}`);
        const rank = (key: string) => (key.startsWith(words[0]) ? 0 : startsWord.test(key) ? 1 : 2);
        return index
            .filter((e) => words.every((w) => e.key.includes(w)) || e.compact.includes(qCompact))
            .map((e) => ({ item: e.item, rank: rank(e.key) }))
            .sort((a, b) => a.rank - b.rank || compare(a.item, b.item))
            .slice(0, limit)
            .map(({ item }) => item);
    };
};
