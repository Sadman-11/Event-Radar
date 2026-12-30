import { createRoot } from 'react-dom/client';
import { loadSettings } from './data/settings';
import { App } from './ui/App';
import { StoreProvider } from './ui/store';
import './ui/styles/fonts.css';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/components.css';
import './ui/styles/screens.css';

// Language and theme are known before the first frame, so nothing changes under the reader.
const root = document.getElementById('root');
if (root) {
  void loadSettings().then((settings) => {
    createRoot(root).render(
      <StoreProvider initial={settings}>
        <App />
      </StoreProvider>,
    );
  });
}
