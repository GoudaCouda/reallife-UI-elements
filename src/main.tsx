import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installMobileAudioUnlock} from './lib/mobileAudioSession';

installMobileAudioUnlock();

createRoot(document.getElementById('root')!).render(<App />);
