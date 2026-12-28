import { useState, useCallback, useEffect, useRef } from 'react';
import type { Tab, TabType, defaultTabTitle, generateTabId } from './tab-types';

interface TabBarProps {
  tabs: Tab[];
  activeTabId: string | null;
  onTabClick: (tabId: string) => void;
  onTabClose: (tabId: string) => void;
  onAddTab: () => void;
}

const FIRST_HOME_TAB_ID = 'home-1';

function isHomeTab(tab: Tab): boolean {
  return tab.type === 'home';
}

export function TabBar({
  tabs,
  activeTabId,
  onTabClick,
  onTabClose,
  onAddTab,
}: TabBarProps) {
  const tabListRef = useRef<HTMLDivElement>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isCtrlPressed, setIsCtrlPressed] = useState(false);

  const electronAPI = window.electronAPI as unknown as {
    windowMinimize: () => Promise<unknown>;
    windowMaximize: () => Promise<unknown>;
    windowUnmaximize: () => Promise<unknown>;
    windowIsMaximized: () => Promise<boolean>;
    windowClose: () => Promise<unknown>;
  };

  useEffect(() => {
    electronAPI.windowIsMaximized().then((max) => setIsMaximized(!!max));
  }, []);

  // Ctrl+Tab keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Control') {
        setIsCtrlPressed(true);
      }
      if ((event.key === 'Tab' || event.key === 'tab') && isCtrlPressed) {
        event.preventDefault();
        cycleTabs(1);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Control') {
        setIsCtrlPressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isCtrlPressed]);

  const cycleTabs = (direction: 1 | -1) => {
    if (tabs.length === 0) return;

    const currentIndex = tabs.findIndex((t) => t.id === activeTabId);
    const nextIndex = (currentIndex + direction + tabs.length) % tabs.length;
    onTabClick(tabs[nextIndex].id);
  };

  const handleScrollLeft = () => {
    if (tabListRef.current) {
      tabListRef.current.scrollBy({ left: -200, behavior: 'smooth' });
    }
  };

  const handleScrollRight = () => {
    if (tabListRef.current) {
      tabListRef.current.scrollBy({ left: 200, behavior: 'smooth' });
    }
  };

  const handleMinimize = async () => {
    await electronAPI.windowMinimize();
  };

  const handleMaximize = async () => {
    if (isMaximized) {
      await electronAPI.windowUnmaximize();
    } else {
      await electronAPI.windowMaximize();
    }
    setIsMaximized(!isMaximized);
  };

  const handleClose = async () => {
    await electronAPI.windowClose();
  };

  const handleTabClose = (tabId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    // The first home tab (with the logo) can never be closed
    if (tab && isHomeTab(tab) && tab.id === FIRST_HOME_TAB_ID) {
      return;
    }
    // If this is the last tab, close the whole app
    if (tabs.length <= 1) {
      handleClose();
      return;
    }
    onTabClose(tabId);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-brand-900 border-b border-brand-700 app-drag">
      <div className="flex items-center justify-between h-12 px-4">
        {/* Tab strip (draggable) */}
        <div
          ref={tabListRef}
          className="flex items-center gap-1 overflow-x-auto scrollbar-hide flex-1 app-drag"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const tabIsHome = isHomeTab(tab);
            const isFirstHome = tab.id === FIRST_HOME_TAB_ID;
            const isClosable = !isFirstHome;
            return (
              <div
                key={tab.id}
                className="flex items-center gap-1 relative app-no-drag"
              >
                <button
                  onClick={() => onTabClick(tab.id)}
                  className={`flex items-center gap-2 px-3 py-2 text-sm rounded-md transition-all duration-200 ${
                    isActive
                      ? 'bg-brand-800 text-brand-50 border-b-2 border-b-accent-500 shadow-md'
                      : 'text-brand-400 hover:text-brand-50 hover:bg-brand-800/30'
                  } app-no-drag`}
                >
                  {tabIsHome ? (
                    <>
                      <div className="w-5 h-5 rounded bg-accent-500 flex items-center justify-center text-brand-900 font-bold text-xs">
                        C
                      </div>
                      <span className="text-brand-50 font-semibold text-sm tracking-tight">
                        Class Progress Presenter
                      </span>
                    </>
                  ) : (
                    <>
                      {tab.type === 'cohort' ? (
                        <div className="w-3 h-3 rounded-full bg-brand-500" />
                      ) : tab.type === 'cohorts' ? (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 008 0z" />
                        </svg>
                      ) : tab.type === 'cohort-form' ? (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                      ) : tab.type === 'presentation' ? (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1.05a17 17 0 010 2.1v1.05a17 17 0 010 2.1v1.05a17 17 0 010 2.1v1.05a17 17 0 010 2.1v1.05" />
                        </svg>
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                      )}
                      <span className="truncate max-w-[200px] app-no-drag">{tab.title}</span>
                    </>
                  )}
                </button>
                {isClosable && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTabClose(tab.id);
                    }}
                    className="w-5 h-5 rounded-full bg-brand-700 text-brand-400 hover:bg-brand-600 hover:text-white flex items-center justify-center text-xs transition ml-1 app-no-drag"
                    aria-label={`Close ${tab.title}`}
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}

          {/* Add tab button — opens a new welcome page */}
          <button
            onClick={() => onAddTab()}
            className="flex items-center justify-center w-8 h-8 rounded-md bg-brand-800 text-brand-400 hover:bg-brand-700 hover:text-brand-50 transition ml-1 app-no-drag"
            aria-label="New tab"
            title="New tab (+)"
          >
            +
          </button>
        </div>

        {/* Window controls on the far right */}
        <div className="flex items-center gap-0 app-no-drag">
          <button
            onClick={handleMinimize}
            className="w-10 h-12 flex items-center justify-center text-brand-400 hover:bg-brand-800 hover:text-brand-50 transition app-no-drag"
            title="Minimize"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          <button
            onClick={handleMaximize}
            className="w-10 h-12 flex items-center justify-center text-brand-400 hover:bg-brand-800 hover:text-brand-50 transition app-no-drag"
            title={isMaximized ? 'Restore Down' : 'Maximize'}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4M4 8l5-5m11 4l-5 5" />
            </svg>
          </button>
          <button
            onClick={handleClose}
            className="w-10 h-12 flex items-center justify-center text-brand-400 hover:bg-red-600 hover:text-white transition app-no-drag"
            title="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
