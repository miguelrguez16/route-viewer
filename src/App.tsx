import { Viewer } from './Viewer';
import { CordalesScreen } from './components/cordales/CordalesScreen';
import { Rutas2027Screen } from './components/rutas2027/Rutas2027Screen';
import { useAppPath } from './hook/useAppPath';

// Screens: the route map (default), the summits screen, by cordal
// (/cordales) or by park (/parques), and the 2027 outings (/rutas-2027).
export const App = () => {
    const path = useAppPath();
    const match = path.match(/^\/(cordales|parques)(?:\/([^/]+))?$/);
    if (match) {
        return (
            <CordalesScreen
                groupBy={match[1] === 'parques' ? 'park' : 'cordal'}
                cordalId={match[2] ? decodeURIComponent(match[2]) : null}
            />
        );
    }
    if (path === '/rutas-2027') {
        return <Rutas2027Screen />;
    }
    return <Viewer />;
};
