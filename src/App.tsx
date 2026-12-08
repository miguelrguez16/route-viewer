import { Viewer } from './Viewer';
import { CordalesScreen } from './components/cordales/CordalesScreen';
import { useHashPath } from './hook/useHashPath';

// Two screens: the route map (default) and the cordales screen (#/cordales).
export const App = () => {
    const path = useHashPath();
    const match = path.match(/^\/cordales(?:\/([^/?]+))?/);
    if (match) {
        return <CordalesScreen cordalId={match[1] ? decodeURIComponent(match[1]) : null} />;
    }
    return <Viewer />;
};
