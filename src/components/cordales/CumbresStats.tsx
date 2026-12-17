import { useMemo, useState } from 'react';
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceDot,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { type Peak } from '../../data/peaks';
import {
    cordalesPorCerrar,
    hitos,
    progressSeries,
    sugerencias,
    type ProgressPoint,
} from '../../data/cumbres';
import { MESES, dayOf, monthOf, type Salida } from '../../data/rutas2027';
import { AppLink } from '../../hook/useAppPath';

const fmtDay = (iso: string) =>
    new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

const fmtYear = (t: number) => String(new Date(t).getFullYear());

const fechaSalida = (s: Salida) => `${dayOf(s.fecha!)} ${MESES[monthOf(s.fecha!)].slice(0, 3)}`;

// ---- Progress chart --------------------------------------------------------

const SERIES = [
    { key: 'total', label: 'Cumbres', color: '#16a34a' },
    { key: 'cien', label: '100 montañas', color: '#2563eb' },
    { key: 'dosmiles', label: 'Dosmiles', color: '#d97706' },
] as const;

const ProgressTooltip = ({
    active,
    payload,
}: {
    active?: boolean;
    payload?: { payload: ProgressPoint }[];
}) => {
    const p = payload?.[0]?.payload;
    if (!active || !p) return null;
    return (
        <div className="stats-tooltip">
            <strong>{fmtDay(p.date)}</strong>
            <span>
                {p.total} cumbres · {p.cien} de las 100 · {p.dosmiles} dosmiles
            </span>
            <span className="stats-tooltip-new">+ {p.nuevas.join(', ')}</span>
        </div>
    );
};

// Summits reached over time (first visit of each), with the 100 montañas and
// the dosmiles, and the milestones on the way.
export const ProgressChart = ({ peaks }: { peaks: Peak[] }) => {
    const series = useMemo(() => progressSeries(peaks), [peaks]);
    const marks = useMemo(() => hitos(series, peaks), [series, peaks]);
    // Today, so the line reaches the present.
    const [now] = useState(() => Date.now());
    if (series.length === 0) {
        return <p className="cordal-note">Aún no hay cumbres con fecha en este reto.</p>;
    }
    const last = series[series.length - 1];
    const data = last.t < now ? [...series, { ...last, t: now, nuevas: [] }] : series;
    // One tick on the 1st of January of each year in the chart.
    const ticks: number[] = [];
    for (
        let y = new Date(data[0].t).getFullYear() + 1;
        y <= new Date(data[data.length - 1].t).getFullYear();
        y++
    ) {
        ticks.push(Date.UTC(y, 0, 1));
    }
    const sinFecha = peaks.filter((p) => p.visits.length > 0).length - last.total;

    return (
        <div className="stats-progress">
            <div className="stats-legend">
                {SERIES.map((s) => (
                    <span key={s.key}>
                        <i style={{ background: s.color }} /> {s.label}: {last[s.key]}
                    </span>
                ))}
            </div>
            <div className="stats-chart">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: -12 }}>
                        <CartesianGrid stroke="var(--border-color)" strokeDasharray="3 3" />
                        <XAxis
                            dataKey="t"
                            type="number"
                            scale="time"
                            domain={['dataMin', 'dataMax']}
                            ticks={ticks}
                            tickFormatter={fmtYear}
                            stroke="var(--text-secondary)"
                            fontSize={12}
                        />
                        <YAxis allowDecimals={false} stroke="var(--text-secondary)" fontSize={12} />
                        <Tooltip content={<ProgressTooltip />} />
                        {SERIES.map((s) => (
                            <Line
                                key={s.key}
                                type="stepAfter"
                                dataKey={s.key}
                                name={s.label}
                                stroke={s.color}
                                strokeWidth={s.key === 'total' ? 2.5 : 1.5}
                                dot={false}
                                isAnimationActive={false}
                            />
                        ))}
                        {marks.map((m) => (
                            <ReferenceDot
                                key={`${m.label}-${m.t}`}
                                x={m.t}
                                y={m.total}
                                r={5}
                                fill="#16a34a"
                                stroke="var(--bg-primary)"
                                strokeWidth={2}
                            />
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
            <h3 className="stats-subtitle">Hitos</h3>
            <ol className="stats-hitos">
                {marks.map((m) => (
                    <li key={`${m.label}-${m.t}`}>
                        <span className="stats-hito-date">{fmtDay(m.date)}</span>
                        {m.label}
                    </li>
                ))}
            </ol>
            {sinFecha > 0 && (
                <p className="cordal-note">
                    {sinFecha} cumbre{sinFecha === 1 ? '' : 's'} pisada{sinFecha === 1 ? '' : 's'}{' '}
                    sin fecha no aparece{sinFecha === 1 ? '' : 'n'} en la gráfica.
                </p>
            )}
        </div>
    );
};

// ---- Next summit -----------------------------------------------------------

interface SuggestionsProps {
    peaks: Peak[];
    // Group path of a summit (/cordales/<id> or /parques/<id>), to open it.
    hrefOf: (peak: Peak) => string;
    onPick: (peak: Peak) => void;
}

// Pending summits to go for next, and cordales a few summits from done.
export const Suggestions = ({ peaks, hrefOf, onPick }: SuggestionsProps) => {
    const list = useMemo(() => sugerencias(peaks), [peaks]);
    const porCerrar = useMemo(() => cordalesPorCerrar(peaks), [peaks]);
    return (
        <div className="stats-suggestions">
            <h3 className="stats-subtitle">Próximas cumbres</h3>
            <p className="cordal-note">
                Pendientes cerca de cumbres que ya pisaste, que cierran un cordal, de las 100
                montañas o con salida en 2027.
            </p>
            <ol className="stats-suggest-list">
                {list.map((s) => (
                    <li key={s.peak.id}>
                        <AppLink
                            to={hrefOf(s.peak)}
                            onClick={() => onPick(s.peak)}
                            className="stats-suggest-name"
                        >
                            ▲ {s.peak.name}
                        </AppLink>
                        <span className="stats-suggest-alt">
                            {s.peak.alt.toLocaleString('es-ES')} m
                        </span>
                        <span className="stats-reasons">
                            {s.cerca && s.cerca.km < 12 && (
                                <span>
                                    a{' '}
                                    {s.cerca.km.toLocaleString('es-ES', {
                                        maximumFractionDigits: 1,
                                    })}{' '}
                                    km de {s.cerca.peak.name}
                                </span>
                            )}
                            {s.quedanEnCordal !== null && s.quedanEnCordal <= 3 && (
                                <span>
                                    {s.quedanEnCordal === 1
                                        ? `cierra ${s.peak.cordal}`
                                        : `quedan ${s.quedanEnCordal} en ${s.peak.cordal}`}
                                </span>
                            )}
                            {s.peak.cien !== null && <span>100 montañas nº {s.peak.cien}</span>}
                            {s.salidas.length > 0 && (
                                <span>
                                    salida {fechaSalida(s.salidas[0])} ({s.salidas[0].grupo})
                                </span>
                            )}
                        </span>
                    </li>
                ))}
            </ol>

            {porCerrar.length > 0 && (
                <>
                    <h3 className="stats-subtitle">Cordales por cerrar</h3>
                    <ul className="stats-cerrar">
                        {porCerrar.map((c) => (
                            <li key={c.cordal}>
                                <AppLink
                                    to={hrefOf(c.pendientes[0])}
                                    onClick={() => onPick(c.pendientes[0])}
                                >
                                    {c.cordal}
                                </AppLink>{' '}
                                <span className="stats-suggest-alt">
                                    {c.total - c.pendientes.length}/{c.total}
                                </span>
                                <span className="stats-reasons">
                                    <span>
                                        con{' '}
                                        {c.pendientes.length === 1 ? 'una' : c.pendientes.length}{' '}
                                        más lo cierras: {c.pendientes.map((p) => p.name).join(', ')}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
};
