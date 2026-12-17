import { useMemo, useRef, useState } from 'react';
import { CordalMap, OTHER_COLOR, OverviewMap, type PeakFocus } from './CordalMap';
import { ThemeToggle } from '../theme/ThemeToggle';
import { ListSearch } from '../search/ListSearch';
import { useFilter } from '../../context/FilterContext';
import {
    CHALLENGES,
    PEAKS,
    ZONES,
    groupColors,
    groupCordales,
    isVisited,
    peakGroupId,
    peakGroupName,
    searchPeaks,
    type Challenge,
    type Cordal,
    type GroupBy,
    type Peak,
} from '../../data/peaks';
import { getRouteById } from '../../data/routes';
import { SALIDAS_POR_CUMBRE, isPrevista } from '../../data/cumbres';
import { MESES, dayOf, monthOf } from '../../data/rutas2027';
import { ProgressChart, Suggestions } from './CumbresStats';
import { AppLink, navigate } from '../../hook/useAppPath';
import './CordalesScreen.css';

const formatDate = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : 'sin fecha';

const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

// Summits reached, and after them (lighter) the ones a 2027 outing will add.
const Progress = ({
    done,
    total,
    planned = 0,
}: {
    done: number;
    total: number;
    planned?: number;
}) => (
    <span
        className="cordal-progress"
        aria-label={`${done} de ${total}${planned ? `, ${planned} más previstas en 2027` : ''}`}
    >
        <span className="cordal-progress-bar" style={{ width: `${percent(done, total)}%` }} />
        {planned > 0 && (
            <span
                className="cordal-progress-bar planned"
                style={{ width: `${percent(planned, total)}%` }}
            />
        )}
    </span>
);

const countPrevistas = (peaks: Peak[]) => peaks.filter(isPrevista).length;

type VistaGeneral = 'mapa' | 'progreso' | 'sugerencias';

const VISTAS: { id: VistaGeneral; label: string }[] = [
    { id: 'mapa', label: 'Mapa' },
    { id: 'progreso', label: 'Progreso' },
    { id: 'sugerencias', label: 'Próxima cumbre' },
];

// The same screen lists the summits by cordal (/cordales) or by park (/parques).
const GROUPINGS: { id: GroupBy; label: string; path: string; title: string; noun: string }[] = [
    {
        id: 'cordal',
        label: 'Por cordal',
        path: '/cordales',
        title: 'Cordales de Asturias',
        noun: 'cordales',
    },
    {
        id: 'park',
        label: 'Por parque',
        path: '/parques',
        title: 'Parques naturales de Asturias',
        noun: 'parques',
    },
];

interface CordalesScreenProps {
    groupBy: GroupBy;
    // Group picked in the URL (/cordales/<id>, /parques/<id>); null for the
    // map of all the summits.
    cordalId: string | null;
}

export const CordalesScreen = ({ groupBy, cordalId }: CordalesScreenProps) => {
    const grouping = GROUPINGS.find((g) => g.id === groupBy)!;
    const { setSelectedRouteId, setSelectedYear, setRouteNameFilter } = useFilter();
    const [challenge, setChallenge] = useState<Challenge>('all');
    const [selectedPeakId, setSelectedPeakId] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [focus, setFocus] = useState<PeakFocus | null>(null);
    // Phones: the list of groups folds behind a button, so the top of the
    // screen is not a scrolling list stacked on the map.
    const [listOpen, setListOpen] = useState(false);
    const [vistaGeneral, setVistaGeneral] = useState<VistaGeneral>('mapa');
    const closeList = () => setListOpen(false);
    const mapWrapRef = useRef<HTMLDivElement>(null);
    const searchResults = useMemo(() => searchPeaks(query), [query]);

    const peaks = useMemo(() => {
        const test = CHALLENGES.find((c) => c.id === challenge)!.test;
        return PEAKS.filter(test);
    }, [challenge]);

    const cordales = useMemo(() => groupCordales(peaks, groupBy), [peaks, groupBy]);

    // No group picked (or one the challenge hides): the map of all the summits.
    const cordal: Cordal | undefined = cordales.find((c) => c.id === cordalId);
    const colors = useMemo(() => groupColors(groupBy), [groupBy]);
    const groupOf = (peak: Peak) => ({
        name: peakGroupName(peak, groupBy),
        color: colors.get(peakGroupId(peak, groupBy)) ?? null,
    });

    const visitedCount = peaks.filter(isVisited).length;
    const startedCount = cordales.filter((c) => c.visited > 0 && !c.isOther).length;
    const mainCount = cordales.filter((c) => !c.isOther).length;

    // Back to the map with the route selected and nothing hiding it.
    const openRoute = (routeId: string) => {
        setRouteNameFilter('');
        setSelectedYear(null);
        setSelectedRouteId(routeId);
        navigate('/');
    };

    const selectPeak = (id: string) => {
        setSelectedPeakId(id);
        document
            .getElementById(`peak-${id}`)
            ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    // A summit picked in the search box: open its group (showing every summit
    // if the current challenge hides it), select it and centre the map on it.
    const pickPeak = (peak: Peak) => {
        if (!CHALLENGES.find((c) => c.id === challenge)!.test(peak)) setChallenge('all');
        setQuery('');
        setSelectedPeakId(peak.id);
        setFocus({ peak });
        navigate(`${grouping.path}/${peakGroupId(peak, groupBy)}`);
        requestAnimationFrame(() =>
            mapWrapRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        );
    };

    // A summit clicked on the map of all of them: open its group with it selected.
    const openPeak = (peak: Peak) => {
        setSelectedPeakId(peak.id);
        navigate(`${grouping.path}/${peakGroupId(peak, groupBy)}`);
        requestAnimationFrame(() =>
            document
                .getElementById(`peak-${peak.id}`)
                ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        );
    };

    return (
        <div className="cordales-screen">
            <header className="cordales-header">
                <AppLink className="cordales-back" to="/">
                    Mapa de rutas
                </AppLink>
                <div className="cordales-heading">
                    <h1>{grouping.title}</h1>
                    <p>
                        {visitedCount} de {peaks.length} cumbres pisadas · {startedCount} de{' '}
                        {mainCount} {grouping.noun} empezados
                    </p>
                </div>
                <ThemeToggle />
            </header>

            <div className="cordales-body">
                <aside className="cordales-list" aria-label={grouping.title}>
                    <ListSearch
                        id="peak-search"
                        query={query}
                        onQueryChange={setQuery}
                        results={searchResults}
                        getKey={(peak) => peak.id}
                        renderResult={(peak) => (
                            <>
                                <i className={`dot ${isVisited(peak) ? 'visited' : 'pending'}`} />
                                <span className="search-result-name">{peak.name}</span>
                                <span className="search-result-meta">
                                    {peak.alt.toLocaleString('es-ES')} m
                                </span>
                                <span className="search-result-group">
                                    {peakGroupName(peak, groupBy)}
                                    {peak.lat === null ? ' · sin ubicar' : ''}
                                </span>
                            </>
                        )}
                        onPick={pickPeak}
                        placeholder="Buscar cumbre…"
                        label="Buscar cumbre por nombre"
                        empty={{
                            icon: '▲',
                            title: (q) => `Ninguna cumbre coincide con «${q}»`,
                            hint: 'Prueba con una sola palabra del nombre, como «cerredo» o «ubiña».',
                        }}
                    />
                    <nav className="cordales-challenges cordales-grouping">
                        {GROUPINGS.map((g) => (
                            <AppLink
                                key={g.id}
                                to={g.path}
                                className={g.id === groupBy ? 'active' : ''}
                                aria-current={g.id === groupBy ? 'page' : undefined}
                            >
                                {g.label}
                            </AppLink>
                        ))}
                    </nav>
                    <div className="cordales-challenges" role="tablist">
                        {CHALLENGES.map((c) => (
                            <button
                                key={c.id}
                                role="tab"
                                aria-selected={c.id === challenge}
                                className={c.id === challenge ? 'active' : ''}
                                onClick={() => setChallenge(c.id)}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>

                    {query.trim() === '' && (
                        <>
                            <button
                                type="button"
                                className="cordales-list-toggle"
                                aria-expanded={listOpen}
                                aria-controls="cordales-groups"
                                onClick={() => setListOpen((open) => !open)}
                            >
                                <span>
                                    {listOpen ? 'Ocultar' : 'Elegir'}{' '}
                                    {groupBy === 'park' ? 'parque' : 'cordal'}
                                </span>
                                <span className="cordales-list-toggle-current">
                                    {cordal?.name ?? 'Todas las cumbres'} {listOpen ? '▴' : '▾'}
                                </span>
                            </button>
                            <div
                                id="cordales-groups"
                                className={`cordales-groups${listOpen ? ' open' : ''}`}
                            >
                                <AppLink
                                    to={grouping.path}
                                    onClick={closeList}
                                    className={`cordal-item cordal-all${cordal ? '' : ' active'}`}
                                    aria-current={cordal ? undefined : 'page'}
                                >
                                    <span className="cordal-item-name">Todas las cumbres</span>
                                    <span className="cordal-item-count">
                                        {visitedCount}/{peaks.length}
                                    </span>
                                    <Progress done={visitedCount} total={peaks.length} />
                                </AppLink>
                                {ZONES.map((zone) => {
                                    const inZone = cordales.filter((c) => c.zone === zone);
                                    if (inZone.length === 0) return null;
                                    const total = inZone.reduce((n, c) => n + c.peaks.length, 0);
                                    const done = inZone.reduce((n, c) => n + c.visited, 0);
                                    return (
                                        <section key={zone} className="cordales-zone">
                                            <h2>
                                                {zone}
                                                <span>
                                                    {done}/{total}
                                                </span>
                                            </h2>
                                            <ul>
                                                {inZone.map((c) => (
                                                    <li key={c.id}>
                                                        <AppLink
                                                            to={`${grouping.path}/${c.id}`}
                                                            onClick={closeList}
                                                            className={`cordal-item${c.id === cordal?.id ? ' active' : ''}${c.isOther ? ' other' : ''}`}
                                                            aria-current={
                                                                c.id === cordal?.id
                                                                    ? 'page'
                                                                    : undefined
                                                            }
                                                        >
                                                            <span className="cordal-item-name">
                                                                <i
                                                                    className="group-swatch"
                                                                    style={{
                                                                        background:
                                                                            colors.get(c.id) ??
                                                                            OTHER_COLOR,
                                                                    }}
                                                                />
                                                                {c.name}
                                                            </span>
                                                            <span className="cordal-item-count">
                                                                {countPrevistas(c.peaks) > 0 && (
                                                                    <span
                                                                        className="cordal-item-planned"
                                                                        title="Cumbres pendientes con salida programada en 2027"
                                                                    >
                                                                        +{countPrevistas(c.peaks)}
                                                                    </span>
                                                                )}
                                                                {c.visited}/{c.peaks.length}
                                                            </span>
                                                            <Progress
                                                                done={c.visited}
                                                                total={c.peaks.length}
                                                                planned={countPrevistas(c.peaks)}
                                                            />
                                                        </AppLink>
                                                    </li>
                                                ))}
                                            </ul>
                                        </section>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </aside>

                {cordal ? (
                    <main className="cordal-detail">
                        <div className="cordal-detail-head">
                            <div>
                                <h2>{cordal.name}</h2>
                                <p>
                                    {cordal.zone} · techo: {cordal.peaks[0].name} (
                                    {cordal.peaks[0].alt.toLocaleString('es-ES')} m)
                                </p>
                            </div>
                            <div className="cordal-detail-score">
                                <strong>
                                    {cordal.visited}/{cordal.peaks.length}
                                </strong>
                                <span>{percent(cordal.visited, cordal.peaks.length)} %</span>
                                {countPrevistas(cordal.peaks) > 0 && (
                                    <span className="cordal-detail-planned">
                                        {cordal.visited + countPrevistas(cordal.peaks)}/
                                        {cordal.peaks.length} con las salidas de 2027
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="cordal-detail-body">
                            <div className="cordal-map-wrap" ref={mapWrapRef}>
                                <CordalMap
                                    cordal={cordal}
                                    selectedPeakId={selectedPeakId}
                                    onSelectPeak={selectPeak}
                                    focus={focus}
                                />
                                <div className="cordal-map-legend">
                                    <span>
                                        <i className="dot visited" /> Pisada
                                    </span>
                                    <span>
                                        <i className="dot pending" /> Pendiente
                                    </span>
                                </div>
                            </div>

                            <div className="cordal-detail-list">
                                <table className="cordal-table">
                                    <thead>
                                        <tr>
                                            <th>Cumbre</th>
                                            <th className="num">Altitud (m)</th>
                                            <th className="num hide-sm">Prominencia (m)</th>
                                            <th className="hide-sm hide-md">Concejo</th>
                                            <th>Estado</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cordal.peaks.map((peak) => (
                                            <PeakRow
                                                key={peak.id}
                                                peak={peak}
                                                selected={peak.id === selectedPeakId}
                                                onSelect={() => setSelectedPeakId(peak.id)}
                                                onOpenRoute={openRoute}
                                            />
                                        ))}
                                    </tbody>
                                </table>
                                <p className="cordal-note">
                                    Una cumbre cuenta como pisada si alguna ruta pasa a menos de 150
                                    m, o a menos de 500 m y a su altitud. Fuentes: Anexo «Montañas
                                    de Asturias» de Wikipedia (CC BY-SA) y Nomenclátor Geográfico
                                    del IGN (CC BY 4.0).
                                </p>
                            </div>
                        </div>
                    </main>
                ) : peaks.length > 0 ? (
                    <main className="cordal-detail cordal-overview">
                        <div className="cordal-detail-head">
                            <div>
                                <h2>Todas las cumbres</h2>
                                <p>
                                    Coloreadas por {groupBy === 'cordal' ? 'cordal' : 'parque'}; en
                                    gris, las de fuera de {grouping.noun}. Pulsa una para ver su{' '}
                                    {groupBy === 'cordal' ? 'cordal' : 'parque'}.
                                </p>
                            </div>
                            <div className="cordal-detail-score">
                                <strong>
                                    {visitedCount}/{peaks.length}
                                </strong>
                                <span>{percent(visitedCount, peaks.length)} %</span>
                                {countPrevistas(peaks) > 0 && (
                                    <span className="cordal-detail-planned">
                                        +{countPrevistas(peaks)} previstas en 2027
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="cordales-challenges stats-tabs" role="tablist">
                            {VISTAS.map((v) => (
                                <button
                                    key={v.id}
                                    role="tab"
                                    aria-selected={vistaGeneral === v.id}
                                    className={vistaGeneral === v.id ? 'active' : ''}
                                    onClick={() => setVistaGeneral(v.id)}
                                >
                                    {v.label}
                                </button>
                            ))}
                        </div>
                        {vistaGeneral === 'progreso' && (
                            <div className="stats-panel">
                                <ProgressChart peaks={peaks} />
                            </div>
                        )}
                        {vistaGeneral === 'sugerencias' && (
                            <div className="stats-panel">
                                <Suggestions
                                    peaks={peaks}
                                    hrefOf={(peak) =>
                                        `${grouping.path}/${peakGroupId(peak, groupBy)}`
                                    }
                                    onPick={(peak) => setSelectedPeakId(peak.id)}
                                />
                            </div>
                        )}
                        {vistaGeneral === 'mapa' && (
                            <div className="cordal-map-wrap" ref={mapWrapRef}>
                                <OverviewMap
                                    peaks={peaks}
                                    groupOf={groupOf}
                                    onSelectPeak={openPeak}
                                />
                                <div className="cordal-map-legend">
                                    <span>
                                        <i className="dot big" /> Pisada
                                    </span>
                                    <span>
                                        <i className="dot small" /> Pendiente
                                    </span>
                                    <span>
                                        <i className="dot small other" /> Sin{' '}
                                        {groupBy === 'cordal' ? 'cordal' : 'parque'}
                                    </span>
                                </div>
                            </div>
                        )}
                    </main>
                ) : (
                    <main className="cordal-detail empty">No hay cumbres en este reto.</main>
                )}
            </div>
        </div>
    );
};

interface PeakRowProps {
    peak: Peak;
    selected: boolean;
    onSelect: () => void;
    onOpenRoute: (routeId: string) => void;
}

const PeakRow = ({ peak, selected, onSelect, onOpenRoute }: PeakRowProps) => {
    const first = peak.visits[0];
    const route = first ? getRouteById(first.routeId) : null;
    return (
        <tr
            id={`peak-${peak.id}`}
            className={`${first ? 'visited' : 'pending'}${selected ? ' selected' : ''}`}
            onClick={onSelect}
        >
            <td>
                <span className="peak-name">{peak.name}</span>
                {peak.cien !== null && (
                    <span className="peak-badge" title="Las 100 montañas más guapas de Asturias">
                        100·{peak.cien}
                    </span>
                )}
                {peak.shared && <span className="peak-shared">compartida con {peak.shared}</span>}
            </td>
            <td className="num">{peak.alt.toLocaleString('es-ES')}</td>
            <td className="num hide-sm">{peak.prom?.toLocaleString('es-ES') ?? '—'}</td>
            <td className="hide-sm hide-md">{peak.concejo}</td>
            <td>
                {first && route ? (
                    <button
                        className="peak-route"
                        onClick={(e) => {
                            e.stopPropagation();
                            onOpenRoute(route.id);
                        }}
                        title="Ver la ruta en el mapa"
                    >
                        ✓ {formatDate(first.date)}
                        <span>{route.name}</span>
                    </button>
                ) : (
                    <span className="peak-pending">
                        Pendiente{peak.lat === null ? ' · sin ubicar' : ''}
                        {SALIDAS_POR_CUMBRE.get(peak.id)?.map((s) => (
                            <AppLink
                                key={s.id}
                                to="/rutas-2027"
                                className="peak-planned"
                                onClick={(e) => e.stopPropagation()}
                                title={`Salida de 2027: ${s.ruta} · ${s.grupo}`}
                            >
                                📅 {dayOf(s.fecha!)} {MESES[monthOf(s.fecha!)].slice(0, 3)} 2027 ·{' '}
                                {s.grupo}
                            </AppLink>
                        ))}
                    </span>
                )}
            </td>
        </tr>
    );
};
