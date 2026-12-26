import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {initPrefs} from './i18n';
import './index.css';

initPrefs();
createRoot(document.getElementById('root')!).render(<App />);

