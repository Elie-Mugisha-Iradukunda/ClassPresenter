import { Splash } from './components/Splash';
import { MainContent } from './components/MainContent';

/**
 * The main process loads the same bundle in two windows:
 *   ?window=splash -> the small launch window
 *   ?window=main   -> the main application window
 */
export function App() {
  const windowKind = new URLSearchParams(window.location.search).get('window');

  return windowKind === 'splash' ? <Splash /> : <MainContent />;
}
