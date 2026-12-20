import { useEffect, useMemo, useState } from 'react';
import { TechosMap } from './TechosMap';
import { CumbresNav } from './CumbresNav';
import { useFilter } from '../../context/FilterContext';
import { isTechoVisited, loadConcejos, type Concejo } from '../../data/concejos';
import { peakGroupId } from '../../data/peaks';
import { getRouteById, normalizeText } from '../../data/routes';
import { AppLink, navigate } from '../../hook/useAppPath';
import './CordalesScreen.css';

type Orden = 'altitud' | 'nombre' | 'pendientes';

const ORDENES: { id: Orden; label: string }[] = [
    { id: 'altitud', label: 'Por altitud' },
    { id: 'nombre', label: 'A–Z' },
    { id: 'pendientes', label: 'Pendientes' },
];

const formatDate = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : 'sin fecha';

const metres = (alt: number) => `${alt.toLocaleString('es-ES')} m`;

interface TechosScreenProps {
    // Concejo picked in the URL (/concejos/<id>); null for none.
    concejoId: string | null;
}

// The highest summit of each of the 78 concejos of Asturias: a table of them
// next to a map of their outlines, laid out like the table and map of a cordal.
export const TechosScreen = ({ concejoId }: TechosScreenProps) => {
    const { setSelectedRouteId, setSelectedYear, setRouteNameFilter } = useFilter();
    const [concejos, setConcejos] = useState<Concejo[] | null>(null);
    const [orden, setOrden] = useState<Orden>('altitud');
    const [query, setQuery] = useState('');

    useEffect(() => {
        let cancelled = false;
        loadConcejos().then((list) => !cancelled && setConcejos(list));
        return () => {
            cancelled = true;
        };
    }, []);

    const list = useMemo(() => {
        if (!concejos) return [];
        const q = normalizeText(query.trim());
        const found = concejos.filter(
            (c) =>
                normalizeText(c.name).includes(q) ||
                (c.peak !== null && normalizeText(c.peak.name).includes(q)),
        );
        if (orden === 'nombre') return found.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        const byAlt = found.sort((a, b) => b.alt - a.alt);
        return orden === 'pendientes' ? byAlt.filter((c) => !isTechoVisited(c)) : byAlt;
    }, [concejos, orden, query]);

    const rank = useMemo(
        () =>
            new Map(
                [...(concejos ?? [])].sort((a, b) => b.alt - a.alt).map((c, i) => [c.id, i + 1]),
            ),
        [concejos],
    );

    const selected = concejos?.find((c) => c.id === concejoId) ?? null;
    const total = concejos?.length ?? 78;
    const visitedCount = concejos?.filter(isTechoVisited).length ?? 0;

    // A concejo picked on the map: bring its row into view in the table. Only
    // when the table scrolls on its own: on phones the page scrolls, and
    // moving it would take the map out of view.
    useEffect(() => {
        if (!selected) return;
        const row = document.getElementById(`techo-${selected.id}`);
        const wrap = row?.closest<HTMLElement>('.techos-table-wrap');
        if (!row || !wrap || wrap.scrollHeight <= wrap.clientHeight) return;
        const top = row.offsetTop - wrap.clientHeight / 3;
        wrap.scrollTo({ top: Math.max(0, top) });
    }, [selected]);

    // A second click on the selected concejo goes back to all of them.
    const select = (id: string) => navigate(id === concejoId ? '/concejos' : `/concejos/${id}`);

    // Back to the route map with the route selected and nothing hiding it.
    const openRoute = (routeId: string) => {
        setRouteNameFilter('');
        setSelectedYear(null);
        setSelectedRouteId(routeId);
        navigate('/');
    };

    return (
        <div className="cordales-screen">
            <header className="cordales-header">
                <div className="cordales-heading">
                    <h1>Techos de los concejos</h1>
                    <p>
                        {visitedCount} de {total} techos pisados ·{' '}
                        {Math.round((visitedCount / total) * 100)} %
                    </p>
                </div>
                <CumbresNav current="concejos" />
            </header>

            <main className="techos-body">
                <div className="cordal-map-wrap techos-map-wrap">
                    {concejos ? (
                        <TechosMap
                            concejos={concejos}
                            selectedId={selected?.id ?? null}
                            onSelect={select}
                        />
                    ) : (
                        <div className="cordal-map techos-loading">Cargando concejos…</div>
                    )}
                    {selected && (
                        <TechoCard
                            concejo={selected}
                            rank={rank.get(selected.id)!}
                            total={total}
                            onOpenRoute={openRoute}
                            onClose={() => navigate('/concejos')}
                        />
                    )}
                    <div className="cordal-map-legend">
                        <span>
                            <i className="dot visited" /> Pisado
                        </span>
                        <span>
                            <i className="dot pending" /> Pendiente
                        </span>
                        <span>
                            <i className="dot approx" /> Posición aproximada
                        </span>
                    </div>
                </div>

                <section className="techos-panel" aria-label="Concejos">
                    <div className="techos-toolbar">
                        <input
                            type="search"
                            className="list-search-input"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Buscar concejo o cumbre…"
                            aria-label="Buscar concejo o cumbre"
                        />
                        <div className="cordales-challenges" role="tablist">
                            {ORDENES.map((o) => (
                                <button
                                    key={o.id}
                                    role="tab"
                                    aria-selected={o.id === orden}
                                    className={o.id === orden ? 'active' : ''}
                                    onClick={() => setOrden(o.id)}
                                >
                                    {o.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="techos-table-wrap">
                        <table className="cordal-table techos-table">
                            <thead>
                                <tr>
                                    <th className="num">#</th>
                                    <th>Concejo · techo</th>
                                    <th className="num">Altitud</th>
                                    <th>Estado</th>
                                </tr>
                            </thead>
                            <tbody>
                                {list.map((c) => {
                                    const first = c.visits[0];
                                    return (
                                        <tr
                                            key={c.id}
                                            id={`techo-${c.id}`}
                                            className={`${first ? 'visited' : 'pending'}${c.id === selected?.id ? ' selected' : ''}`}
                                            onClick={() => select(c.id)}
                                        >
                                            <td className="num techo-rank">{rank.get(c.id)}</td>
                                            <td>
                                                <span className="peak-name">{c.name}</span>
                                                <span className="techo-row-peak">
                                                    {c.peak?.name ?? 'Zona más alta, sin nombre'}
                                                </span>
                                            </td>
                                            <td className="num">{metres(c.alt)}</td>
                                            <td>
                                                {first ? (
                                                    <span className="techo-done">
                                                        ✓ {formatDate(first.date)}
                                                    </span>
                                                ) : (
                                                    <span className="peak-pending">Pendiente</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        {concejos && list.length === 0 && (
                            <p className="cordal-note">
                                {query.trim()
                                    ? `Ningún concejo ni techo coincide con «${query.trim()}».`
                                    : 'Todos los techos están pisados.'}
                            </p>
                        )}
                        <p className="cordal-note">
                            Límites de los concejos: OpenStreetMap (ODbL), vía Overture Maps.
                            Cumbres: Anexo «Montañas de Asturias» de Wikipedia (CC BY-SA). Donde el
                            catálogo no sitúa la cumbre o no llega al punto más alto, se usa el
                            modelo de terreno de AWS Terrain Tiles (unos 30 m de resolución; da
                            algunas decenas de metros de menos en las cimas).
                        </p>
                    </div>
                </section>
            </main>
        </div>
    );
};

interface TechoCardProps {
    concejo: Concejo;
    rank: number;
    total: number;
    onOpenRoute: (routeId: string) => void;
    onClose: () => void;
}

// The concejo picked, over the map.
const TechoCard = ({ concejo: c, rank, total, onOpenRoute, onClose }: TechoCardProps) => {
    const first = c.visits[0];
    const route = first ? getRouteById(first.routeId) : null;
    return (
        <div className="techo-card">
            <button className="techo-card-close" onClick={onClose} aria-label="Cerrar">
                ×
            </button>
            <h2>{c.name}</h2>
            <p className="techo-card-peak">
                <strong>{c.peak?.name ?? 'Zona más alta'}</strong> · {metres(c.alt)}
            </p>
            <p>
                {rank}.º de {total} por altitud
                {c.peak && (
                    <>
                        {' · '}
                        <AppLink to={`/cordales/${peakGroupId(c.peak, 'cordal')}`}>
                            {c.peak.cordal ?? 'ver en su zona'}
                        </AppLink>
                    </>
                )}
            </p>
            {c.sharedWith.length > 0 && <p>Compartido con {c.sharedWith.join(', ')}.</p>}
            {c.peak?.shared && <p>En la divisoria con {c.peak.shared}.</p>}
            {!c.peak && (
                <p>Sin nombre en el catálogo: es el punto más alto del modelo de terreno.</p>
            )}
            {c.peak && c.approx && (
                <p>El catálogo no sitúa la cumbre: se marca el punto más alto del terreno.</p>
            )}
            {c.peak && c.lat === null && <p>Sin ubicar en el mapa.</p>}
            {first && route ? (
                <button
                    className="peak-route"
                    onClick={() => onOpenRoute(route.id)}
                    title="Ver la ruta en el mapa"
                >
                    ✓ {formatDate(first.date)}
                    <span>{route.name}</span>
                </button>
            ) : (
                <p className="peak-pending">Pendiente</p>
            )}
        </div>
    );
};
