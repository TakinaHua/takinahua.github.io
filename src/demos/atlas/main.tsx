// Atlas, ported from its own repository (frontend/ at b2f126d) to run in the portfolio without a
// server. This file stands in for Next's app/layout.tsx; see README.md for what changed.
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './app/globals.css';
import Home from './app/page';
import { installBrowserApi } from './server/browser-api';

installBrowserApi();
createRoot(document.getElementById('root')!).render(<Home />);
