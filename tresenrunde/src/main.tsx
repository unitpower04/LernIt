import { createRoot } from 'react-dom/client';
import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import { APP_NAME } from '../shared/brand';
import { App } from './App';

document.title = APP_NAME;
createRoot(document.getElementById('root')!).render(<App />);
