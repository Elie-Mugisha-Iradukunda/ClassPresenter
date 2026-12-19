import { useEffect, useState } from 'react';

interface ElectronAPI {
  getAppVersion: () => string;
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

interface SplashProps {
  onDismiss: () => void;
}

export function Splash({ onDismiss }: SplashProps) {
  const [version, setVersion] = useState<string>('1.0.0');

  useEffect(() => {
    // Get Electron version through the preload bridge (ports & adapters pattern)
    const fetchVersion = async () => {
      if (window.electronAPI?.getAppVersion) {
        setVersion(window.electronAPI.getAppVersion());
      }
    };
    fetchVersion();

    // Auto-dismiss splash after 2 seconds
    const timer = setTimeout(() => {
      onDismiss();
    }, 2000);

    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div className="min-h-screen bg-brand-900 text-brand-50 flex flex-col items-center justify-center">
      <div className="text-center p-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">
          Class Progress Presenter
        </h1>
        <p className="text-brand-200 mb-6">
          Offline-first presenter & assignment tracker for lecturers
        </p>
        <div className="text-brand-400 text-sm mb-8">
          Version {version}
        </div>
        <div className="w-16 h-16 border-4 border-brand-800 border-t-accent-500 rounded-full animate-spin"></div>
      </div>
    </div>
  );
}
