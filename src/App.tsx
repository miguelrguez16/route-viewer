import { Viewer } from './Viewer';
import { CordalesScreen } from './components/cordales/CordalesScreen';
import { useAppPath } from './hook/useAppPath';

// Two screens: the route map (default) and the cordales screen (/cordales).
export const App = () => {
    const path = useAppPath();
    const match = path.match(/^\/cordales(?:\/([^/]+))?$/);
    if (match) {
        return <CordalesScreen cordalId={match[1] ? decodeURIComponent(match[1]) : null} />;
    }
    return <Viewer />;
};
