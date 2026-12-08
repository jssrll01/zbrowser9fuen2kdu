import { createRoot } from 'react-dom/client';
import './styles/theme.css';
import './styles/base.css';
import './styles/app.css';
import './lib/ripple.js';
import App from './App.jsx';

import.meta.glob('./extra/*.{js,jsx}', { eager: true });

createRoot(document.getElementById('root')).render(<App />);
