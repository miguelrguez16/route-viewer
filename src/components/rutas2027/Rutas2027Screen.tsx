import { useMemo, useRef, useState } from 'react';
import { Rutas2027Map, type SalidaEnMapa, type SalidaFocus } from './Rutas2027Map';
import { ThemeToggle } from '../theme/ThemeToggle';
import { ListSearch } from '../search/ListSearch';
import {
    FUENTES,
    GRUPOS,
    MESES,
    SALIDAS,
    TIPOS,
    dayOf,
    monthOf,
    puntoDe,
    searchSalidas,
    type Grupo,
    type Salida,
} from '../../data/rutas2027';
import { AppLink, navigate } from '../../hook/useAppPath';
import { useFilter } from '../../context/FilterContext';
import { formatDate } from '../../data/routes';
import { downloadIcs, googleCalendarUrl } from '../../data/calendarExport';
import { CERCA_M, estadoDe, puntosDe } from '../../data/rutas2027Puntos';
import '../cordales/CordalesScreen.css';
import './Rutas2027Screen.css';

type Filtro = 'all' | Grupo;

const FILTROS: { id: Filtro; label: string }[] = [
    { id: 'all', label: 'Todas' },
    ...GRUPOS.map((g) => ({ id: g, label: g })),
];

const grupoClass = (grupo: Grupo) => (grupo === 'La Montera' ? 'montera' : 'alba');

// Today as yyyy-mm-dd in local time, to mark the next outing.
const today = () => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatFecha = (s: Salida) => {
    if (!s.fecha) return 'Sin fecha';
    const start = `${dayOf(s.fecha)}`;
    if (!s.fecha_fin) return start;
    const sameMonth = monthOf(s.fecha) === monthOf(s.fecha_fin);
    return `${start}–${dayOf(s.fecha_fin)}${sameMonth ? '' : ` ${MESES[monthOf(s.fecha_fin)].slice(0, 3)}`}`;
};

// Outing already over on the day hoy (yyyy-mm-dd).
const isPasada = (s: Salida, hoy: string) => !!s.fecha && (s.fecha_fin ?? s.fecha) < hoy;

const sectionId = (month: number | null) => `mes-${month === null ? 'reserva' : month}`;

export const Rutas2027Screen = () => {
    const [filtro, setFiltro] = useState<Filtro>('all');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [focus, setFocus] = useState<SalidaFocus | null>(null);
    // Types picked in the filter (none: every outing, typed or not).
    const [tipos, setTipos] = useState<string[]>([]);
    const [ocultarPasadas, setOcultarPasadas] = useState(false);
    const [hoy] = useState(today);
    const [vista, setVista] = useState<'lista' | 'mes'>('lista');
    const mapWrapRef = useRef<HTMLDivElement>(null);
    const searchResults = useMemo(() => searchSalidas(query), [query]);

    const salidas = useMemo(
        () =>
            SALIDAS.filter(
                (s) =>
                    (filtro === 'all' || s.grupo === filtro) &&
                    (tipos.length === 0 || s.tipo.some((t) => tipos.includes(t))) &&
                    !(ocultarPasadas && isPasada(s, hoy)),
            ).sort((a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999')),
        [filtro, tipos, ocultarPasadas, hoy],
    );
    const pasadas = SALIDAS.filter((s) => isPasada(s, hoy)).length;

    // The outings shown that have a date: the ones a calendar can take.
    const conFecha = salidas.filter((s) => s.fecha);

    const toggleTipo = (tipo: string) =>
        setTipos((prev) =>
            prev.includes(tipo) ? prev.filter((t) => t !== tipo) : [...prev, tipo],
        );

    const enMapa = useMemo(
        () =>
            salidas.flatMap((salida): SalidaEnMapa[] => {
                const punto = puntoDe(salida.id);
                return punto ? [{ salida, punto }] : [];
            }),
        [salidas],
    );

    const selectSalida = (id: string) => {
        setSelectedId(id);
        document
            .getElementById(`salida-${id}`)
            ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    const months = MESES.map((name, i) => ({
        month: i as number | null,
        name,
        salidas: salidas.filter((s) => s.fecha && monthOf(s.fecha) === i),
    }));
    months.push({
        month: null,
        name: 'De reserva',
        salidas: salidas.filter((s) => !s.fecha),
    });

    const proxima = salidas.find((s) => s.fecha && (s.fecha_fin ?? s.fecha) >= hoy);

    // An outing clicked in the month grid: select it and show it on the map.
    const selectEnRejilla = (salida: Salida) => {
        setSelectedId(salida.id);
        const punto = puntoDe(salida.id);
        if (punto) setFocus({ punto });
    };

    const scrollTo = (month: number | null) =>
        document
            .getElementById(sectionId(month))
            ?.scrollIntoView({ block: 'start', behavior: 'smooth' });

    // An outing picked in the search box: show it (all groups if the filter
    // hides it), select it and centre the map on it; with no place, go to its row.
    const pickSalida = (salida: Salida) => {
        if (filtro !== 'all' && salida.grupo !== filtro) setFiltro('all');
        if (tipos.length && !salida.tipo.some((t) => tipos.includes(t))) setTipos([]);
        if (ocultarPasadas && isPasada(salida, hoy)) setOcultarPasadas(false);
        setQuery('');
        setSelectedId(salida.id);
        const punto = puntoDe(salida.id);
        if (punto) setFocus({ punto });
        requestAnimationFrame(() => {
            const target = punto
                ? mapWrapRef.current
                : document.getElementById(`salida-${salida.id}`);
            target?.scrollIntoView({ block: punto ? 'nearest' : 'center', behavior: 'smooth' });
        });
    };

    return (
        <div className="cordales-screen">
            <header className="cordales-header">
                <AppLink className="cordales-back" to="/">
                    Mapa de rutas
                </AppLink>
                <div className="cordales-heading">
                    <h1>Salidas 2027</h1>
                    <p>
                        {salidas.filter((s) => s.fecha).length} salidas con fecha
                        {filtro === 'all' ? ' de La Montera y El Alba' : ` de ${filtro}`}
                        {proxima?.fecha &&
                            ` · próxima: ${dayOf(proxima.fecha)} de ${MESES[monthOf(proxima.fecha)]}`}
                    </p>
                </div>
                <ThemeToggle />
            </header>

            <div className="cordales-body">
                <aside className="cordales-list" aria-label="Meses">
                    <ListSearch
                        id="salida-search"
                        query={query}
                        onQueryChange={setQuery}
                        results={searchResults}
                        getKey={(s) => s.id}
                        renderResult={(s) => <SalidaResult salida={s} />}
                        onPick={pickSalida}
                        placeholder="Buscar salida…"
                        label="Buscar salida por ruta o lugar"
                        empty={{
                            icon: '🥾',
                            title: (q) => `Ninguna salida coincide con «${q}»`,
                            hint: 'Prueba con el nombre de un pico, un pueblo o una zona, como «cares» o «oscos».',
                        }}
                    />
                    <div className="cordales-challenges" role="tablist">
                        {FILTROS.map((f) => (
                            <button
                                key={f.id}
                                role="tab"
                                aria-selected={f.id === filtro}
                                className={f.id === filtro ? 'active' : ''}
                                onClick={() => setFiltro(f.id)}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>
                    {query.trim() === '' && (
                        <section className="rutas-filters" aria-label="Filtros">
                            <div className="rutas-tipos" role="group" aria-label="Tipo de ruta">
                                {TIPOS.map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        aria-pressed={tipos.includes(t)}
                                        className={tipos.includes(t) ? 'active' : ''}
                                        onClick={() => toggleTipo(t)}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                            <label className="rutas-ocultar">
                                <input
                                    type="checkbox"
                                    checked={ocultarPasadas}
                                    onChange={(e) => setOcultarPasadas(e.target.checked)}
                                />
                                Ocultar pasadas{pasadas > 0 && ` (${pasadas})`}
                            </label>
                            {(tipos.length > 0 || ocultarPasadas) && (
                                <button
                                    type="button"
                                    className="rutas-limpiar"
                                    onClick={() => {
                                        setTipos([]);
                                        setOcultarPasadas(false);
                                    }}
                                >
                                    Quitar filtros
                                </button>
                            )}
                        </section>
                    )}
                    {query.trim() === '' && (
                        <section className="cordales-zone rutas-months">
                            <h2>Meses</h2>
                            <ul>
                                {months.map(({ month, name, salidas: inMonth }) => (
                                    <li key={name}>
                                        <button
                                            className={`cordal-item rutas-month${inMonth.length ? '' : ' other'}`}
                                            onClick={() => scrollTo(month)}
                                            disabled={!inMonth.length}
                                        >
                                            <span className="cordal-item-name">{name}</span>
                                            <span className="cordal-item-count">
                                                {inMonth.length}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </aside>

                <main className="cordal-detail">
                    <div className="cordal-detail-body">
                        <div className="cordal-map-wrap" ref={mapWrapRef}>
                            <Rutas2027Map
                                items={enMapa}
                                selectedId={selectedId}
                                onSelect={selectSalida}
                                focus={focus}
                                puntos={selectedId ? puntosDe(selectedId) : null}
                            />
                            <div className="cordal-map-legend">
                                {GRUPOS.map((g) => (
                                    <span key={g}>
                                        <i className={`rutas-dot ${grupoClass(g)}`} /> {g}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div className="cordal-detail-list">
                            <div className="rutas-toolbar">
                                <div className="cordales-challenges rutas-vista" role="tablist">
                                    {(['lista', 'mes'] as const).map((v) => (
                                        <button
                                            key={v}
                                            role="tab"
                                            aria-selected={vista === v}
                                            className={vista === v ? 'active' : ''}
                                            onClick={() => setVista(v)}
                                        >
                                            {v === 'lista' ? 'Lista' : 'Mes'}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    className="rutas-export"
                                    disabled={conFecha.length === 0}
                                    onClick={() => downloadIcs(conFecha, 'salidas-2027.ics')}
                                    title="Descarga un archivo .ics con las salidas que ves, para importarlo en Google Calendar, Outlook o el calendario del móvil"
                                >
                                    ⬇ Exportar {conFecha.length} al calendario (.ics)
                                </button>
                            </div>
                            {salidas.length === 0 && (
                                <p className="rutas-empty">Ninguna salida con estos filtros.</p>
                            )}
                            {months.map(({ month, name, salidas: inMonth }) =>
                                inMonth.length ? (
                                    <section
                                        key={name}
                                        id={sectionId(month)}
                                        className="rutas-month-block"
                                    >
                                        <h2>{name}</h2>
                                        {vista === 'mes' && month !== null ? (
                                            <MonthGrid
                                                month={month}
                                                salidas={inMonth}
                                                hoy={hoy}
                                                proximaId={proxima?.id ?? null}
                                                selectedId={selectedId}
                                                onSelect={selectEnRejilla}
                                            />
                                        ) : (
                                            <table className="cordal-table rutas-table">
                                                <thead>
                                                    <tr>
                                                        <th className="num">Día</th>
                                                        <th>Ruta</th>
                                                        <th className="hide-sm">Lugar</th>
                                                        <th className="hide-sm hide-md">Tipo</th>
                                                        <th className="num">Salida</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {inMonth.map((s) => (
                                                        <SalidaRow
                                                            key={s.id}
                                                            salida={s}
                                                            proxima={s.id === proxima?.id}
                                                            selected={s.id === selectedId}
                                                            onSelect={() => setSelectedId(s.id)}
                                                            pasada={isPasada(s, hoy)}
                                                        />
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </section>
                                ) : null,
                            )}
                            <p className="cordal-note">
                                Cada punto del mapa es la cumbre de la ruta cuando está en el
                                catálogo de cumbres; si no, el pueblo o lugar de salida, colocado a
                                mano (aproximado).
                            </p>
                            {FUENTES.map((f) => (
                                <p key={f.grupo} className="cordal-note">
                                    {f.grupo} ({f.documento}): {f.nota_general}
                                </p>
                            ))}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

// A search result: route, start date and where.
const SalidaResult = ({ salida: s }: { salida: Salida }) => {
    const lugar = s.zona ?? puntoDe(s.id)?.lugar;
    return (
        <>
            <i className={`rutas-dot ${grupoClass(s.grupo)}`} />
            <span className="search-result-name">{s.ruta}</span>
            <span className="search-result-meta">
                {s.fecha ? `${dayOf(s.fecha)} ${MESES[monthOf(s.fecha)].slice(0, 3)}` : 'reserva'}
            </span>
            <span className="search-result-group">
                {s.grupo}
                {lugar && ` · ${lugar}`}
            </span>
        </>
    );
};

interface SalidaRowProps {
    salida: Salida;
    proxima: boolean;
    selected: boolean;
    onSelect: () => void;
    pasada: boolean;
}

const SalidaRow = ({ salida: s, proxima, selected, onSelect, pasada }: SalidaRowProps) => {
    const punto = puntoDe(s.id);
    return (
        <tr
            id={`salida-${s.id}`}
            className={`${proxima ? 'rutas-next' : ''}${selected ? ' selected' : ''}${pasada ? ' rutas-past' : ''}`}
            onClick={onSelect}
        >
            <td className="num">
                <span className="rutas-day">{formatFecha(s)}</span>
                {s.dia_semana && <span className="rutas-weekday">{s.dia_semana}</span>}
            </td>
            <td>
                <span className={`rutas-dot ${grupoClass(s.grupo)}`} title={s.grupo} />
                <span className="peak-name">{s.ruta}</span>
                {proxima && <span className="peak-badge">próxima</span>}
                <YaHecha salida={s} />
                <span className="peak-shared">
                    {s.grupo}
                    {s.notas.length > 0 && ` · ${s.notas.join(' · ')}`}
                    {!s.legible && ' · lectura dudosa'}
                </span>
                {s.fecha && <CalendarActions salida={s} />}
            </td>
            <td className="hide-sm">
                {s.zona ?? punto?.lugar ?? '—'}
                {punto && <span className="peak-shared">{punto.region}</span>}
                <Itinerario id={s.id} />
            </td>
            <td className="hide-sm hide-md">{s.tipo.length ? s.tipo.join(', ') : '—'}</td>
            <td className="num">{s.hora_salida ?? '—'}</td>
        </tr>
    );
};

// "Add to calendar" links of one outing. Clicks do not select the row.
const CalendarActions = ({ salida }: { salida: Salida }) => (
    <span className="rutas-actions" onClick={(e) => e.stopPropagation()}>
        <a
            href={googleCalendarUrl(salida) ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir en Google Calendar con la salida rellena"
        >
            + Google Calendar
        </a>
        <button
            type="button"
            title="Descargar esta salida como .ics"
            onClick={() => downloadIcs([salida], `${salida.id}.ics`)}
        >
            .ics
        </button>
    </span>
);

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

interface MonthGridProps {
    month: number;
    salidas: Salida[];
    hoy: string;
    proximaId: string | null;
    selectedId: string | null;
    onSelect: (salida: Salida) => void;
}

// A month of 2027 as a Monday-first grid, with each outing on its days
// (every day of a multi-day one). Both groups on the same day stand out.
const MonthGrid = ({ month, salidas, hoy, proximaId, selectedId, onSelect }: MonthGridProps) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const year = Number((salidas[0]?.fecha ?? '2027').slice(0, 4));
    const days = new Date(year, month + 1, 0).getDate();
    // getDay: 0 is Sunday; the grid starts on Monday.
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const cells: (number | null)[] = [
        ...Array.from({ length: offset }, () => null),
        ...Array.from({ length: days }, (_, i) => i + 1),
    ];
    while (cells.length % 7) cells.push(null);

    const selected = salidas.find((s) => s.id === selectedId);

    return (
        <>
            <div className="rutas-grid" role="grid" aria-label={MESES[month]}>
                {WEEKDAYS.map((d) => (
                    <div key={d} className="rutas-grid-head" role="columnheader">
                        {d}
                    </div>
                ))}
                {cells.map((day, i) => {
                    if (day === null) return <div key={`e${i}`} className="rutas-grid-day empty" />;
                    const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
                    const enDia = salidas.filter(
                        (s) => s.fecha && s.fecha <= iso && (s.fecha_fin ?? s.fecha) >= iso,
                    );
                    const choque = new Set(enDia.map((s) => s.grupo)).size > 1;
                    const weekend = i % 7 >= 5;
                    return (
                        <div
                            key={iso}
                            role="gridcell"
                            className={`rutas-grid-day${weekend ? ' weekend' : ''}${iso === hoy ? ' today' : ''}${iso < hoy ? ' rutas-past' : ''}${choque ? ' choque' : ''}`}
                            title={choque ? 'Salen los dos grupos este día' : undefined}
                        >
                            <span className="rutas-grid-num">{day}</span>
                            {enDia.map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    className={`rutas-grid-salida ${grupoClass(s.grupo)}${s.id === selectedId ? ' selected' : ''}${s.id === proximaId ? ' next' : ''}`}
                                    onClick={() => onSelect(s)}
                                    title={`${s.ruta} · ${s.grupo}${s.hora_salida ? ` · ${s.hora_salida}` : ''}`}
                                >
                                    {s.hecha && '✓ '}
                                    {s.ruta}
                                </button>
                            ))}
                        </div>
                    );
                })}
            </div>
            {selected && (
                <div className="rutas-grid-detail">
                    <i className={`rutas-dot ${grupoClass(selected.grupo)}`} />
                    <strong>{formatFecha(selected)}</strong> · {selected.ruta}
                    <YaHecha salida={selected} />
                    <Itinerario id={selected.id} />
                    <span className="peak-shared">
                        {selected.grupo}
                        {(selected.zona ?? puntoDe(selected.id)?.lugar) &&
                            ` · ${selected.zona ?? puntoDe(selected.id)?.lugar}`}
                        {selected.hora_salida && ` · salida ${selected.hora_salida}`}
                    </span>
                    <CalendarActions salida={selected} />
                </div>
            )}
        </>
    );
};

// Whether I have done the outing, from my tracks against its start,
// intermediate and end points (see estadoDe), or marked by hand. Done and
// partly done open the route that covers most points on the map.
const ESTADO_LABEL = {
    hecha: '✓ Ya la hice',
    parcial: '◐ Parcial',
    nueva: 'Nueva',
    'sin datos': '',
} as const;

const YaHecha = ({ salida }: { salida: Salida }) => {
    const { setSelectedRouteId, setSelectedYear, setRouteNameFilter } = useFilter();
    const e = estadoDe(salida);
    if (e.estado === 'sin datos') return null;
    if (e.manual) {
        return (
            <span className="peak-badge rutas-done hecha" title="Marcada a mano como hecha">
                {ESTADO_LABEL.hecha}
            </span>
        );
    }
    if (e.estado === 'nueva' || !e.mejor) {
        return (
            <span
                className="peak-badge rutas-estado nueva"
                title={`Ninguna de tus rutas pasa a menos de ${CERCA_M} m de sus puntos`}
            >
                {ESTADO_LABEL.nueva}
            </span>
        );
    }
    const { route, puntos } = e.mejor;
    const title =
        (e.estado === 'hecha'
            ? `Tu ruta pasa por todos sus puntos (a menos de ${CERCA_M} m):\n`
            : `Tus rutas pasan por ${e.pasados} de sus ${e.total} puntos. La que más:\n`) +
        `${route.name} (${formatDate(route.date)}): ${puntos.join(', ')}` +
        '\nPulsa para verla en el mapa.';
    return (
        <button
            type="button"
            className={`peak-badge rutas-done ${e.estado}`}
            title={title}
            onClick={(ev) => {
                ev.stopPropagation();
                setRouteNameFilter('');
                setSelectedYear(null);
                setSelectedRouteId(route.id);
                navigate('/');
            }}
        >
            {ESTADO_LABEL[e.estado]}
            {e.estado === 'parcial' && ` ${e.pasados}/${e.total}`}
        </button>
    );
};

// "Tarna → Pico del Abedular → Pendones", the trail if any, and a mark on
// the points not found or found with doubts.
const Itinerario = ({ id }: { id: string }) => {
    const info = puntosDe(id);
    if (!info || info.puntos.length === 0) return null;
    const dudosos = info.puntos.filter(
        (p) => p.confianza === 'baja' || p.confianza === 'sin localizar',
    );
    return (
        <span
            className="peak-shared rutas-itinerario"
            title={info.puntos
                .map(
                    (p) =>
                        `${p.tipo}: ${p.nombre} · ${p.confianza}${p.aviso ? ` (${p.aviso})` : ''}\n  ${p.fuente}`,
                )
                .join('\n')
                .concat(info.nota ? `\nNota: ${info.nota}` : '')}
        >
            {info.puntos.map((p) => p.nombre).join(' → ')}
            {info.sendero && <span className="rutas-sendero"> · {info.sendero}</span>}
            {dudosos.length > 0 && (
                <span className="rutas-dudoso"> · ⚠ {dudosos.length} por revisar</span>
            )}
        </span>
    );
};
