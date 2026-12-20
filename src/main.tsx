import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { FilterProvider } from './context/FilterContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <div style={{ height: '100dvh' }}>
            <FilterProvider>
                <App />
            </FilterProvider>
        </div>
    </StrictMode>,
);
