import { Viewer } from './Viewer';
import { CordalesScreen } from './components/cordales/CordalesScreen';
import { useAppPath } from './hook/useAppPath';

// Two screens: the route map (default) and the summits screen, by cordal
// (/cordales) or by park (/parques).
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
    return <Viewer />;
};
