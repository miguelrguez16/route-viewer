import { Viewer } from './Viewer';
import { CordalesScreen } from './components/cordales/CordalesScreen';
import { TechosScreen } from './components/cordales/TechosScreen';
import { Rutas2027Screen } from './components/rutas2027/Rutas2027Screen';
import { AppShell } from './components/nav/AppNav';
import { useAppPath } from './hook/useAppPath';

// Screens, each in the same frame with the sections: the route map (default),
// the summits by cordal (/cordales), by park (/parques) or the highest one of
// each concejo (/concejos), and the 2027 outings (/rutas-2027).
export const App = () => {
    const path = useAppPath();
    const cordales = path.match(/^\/(cordales|parques)(?:\/([^/]+))?$/);
    if (cordales) {
        return (
            <AppShell current="cumbres">
                <CordalesScreen
                    groupBy={cordales[1] === 'parques' ? 'park' : 'cordal'}
                    cordalId={cordales[2] ? decodeURIComponent(cordales[2]) : null}
                />
            </AppShell>
        );
    }
    const concejo = path.match(/^\/concejos(?:\/([^/]+))?$/);
    if (concejo) {
        return (
            <AppShell current="cumbres">
                <TechosScreen concejoId={concejo[1] ? decodeURIComponent(concejo[1]) : null} />
            </AppShell>
        );
    }
    if (path === '/rutas-2027') {
        return (
            <AppShell current="salidas">
                <Rutas2027Screen />
            </AppShell>
        );
    }
    return (
        <AppShell current="inicio">
            <Viewer />
        </AppShell>
    );
};
