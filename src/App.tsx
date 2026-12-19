import { useState } from 'react';
import { Splash } from './components/Splash';
import { MainContent } from './components/MainContent';

export function App() {
  const [isSplashVisible, setIsSplashVisible] = useState(true);

  const handleSplashDismiss = () => {
    setIsSplashVisible(false);
  };

  return (
    <div className="min-h-screen">
      {isSplashVisible ? (
        <Splash onDismiss={handleSplashDismiss} />
      ) : (
        <MainContent />
      )}
    </div>
  );
}
