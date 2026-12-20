import { AppLink } from '../../hook/useAppPath';

export type CumbresView = 'cordales' | 'parques' | 'concejos';

const VIEWS: { id: CumbresView; label: string; title: string }[] = [
    { id: 'cordales', label: 'Cordales', title: 'Cumbres por cordal' },
    { id: 'parques', label: 'Parques', title: 'Cumbres por parque natural' },
    { id: 'concejos', label: 'Concejos', title: 'El techo de cada concejo' },
];

// Tabs in the header of the summit screens: the same summits by cordal, by
// park, and the highest one of each concejo.
export const CumbresNav = ({ current }: { current: CumbresView }) => (
    <nav className="cumbres-nav" aria-label="Vistas de las cumbres">
        {VIEWS.map((v) => (
            <AppLink
                key={v.id}
                to={`/${v.id}`}
                title={v.title}
                className={v.id === current ? 'active' : ''}
                aria-current={v.id === current ? 'page' : undefined}
            >
                {v.label}
            </AppLink>
        ))}
    </nav>
);
