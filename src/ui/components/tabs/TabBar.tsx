import { useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Tab } from './tab-types';
import {
  CalendarIcon,
  ClipboardIcon,
  ClockIcon,
  FilePdfIcon,
  HomeIcon,
  PlusIcon,
  UsersIcon,
} from '../common/Icons';

export type NewTabAction = 'pdf' | 'cohort' | 'cohorts' | 'assignments' | 'schedule' | 'pace';

interface TabBarProps {
  tabs: Tab[];
  activeTabId: string | null;
  onTabClick: (tabId: string) => void;
  onTabClose: (tabId: string) => void;
  onNewTab: (action: NewTabAction) => void;
}

const NEW_TAB_ITEMS: Array<{ action: NewTabAction; label: string; icon: ReactNode }> = [
  { action: 'pdf', label: 'Open PDF', icon: <FilePdfIcon className="w-4 h-4 text-[#dc2626]" /> },
  { action: 'cohort', label: 'New Cohort', icon: <PlusIcon className="w-4 h-4 text-[#0f766e]" /> },
  { action: 'cohorts', label: 'Cohorts', icon: <UsersIcon className="w-4 h-4 text-[#334155]" /> },
  { action: 'assignments', label: 'Assignments', icon: <ClipboardIcon className="w-4 h-4 text-[#d97706]" /> },
  { action: 'schedule', label: 'Schedule', icon: <CalendarIcon className="w-4 h-4 text-[#2563eb]" /> },
  { action: 'pace', label: 'Pace Overview', icon: <ClockIcon className="w-4 h-4 text-[#7c3aed]" /> },
];

const FIRST_HOME_TAB_ID = 'home-1';

function TabTypeBadge({ type }: { type: Tab['type'] }) {
  switch (type) {
    case 'home':
      return (
        <span className="w-5 h-5 rounded-[5px] bg-[#0f172a] text-white flex items-center justify-center shrink-0">
          <HomeIcon className="w-3 h-3" />
        </span>
      );
    case 'presentation':
      return (
        <span className="px-1 h-[18px] rounded-[3px] bg-[#dc2626] text-white text-[9px] font-bold tracking-tight flex items-center justify-center shrink-0">
          PDF
        </span>
      );
    case 'cohort':
      return (
        <span className="w-4 h-4 rounded-[4px] bg-[#0284c7] text-white flex items-center justify-center shrink-0">
          <UsersIcon className="w-2.5 h-2.5" />
        </span>
      );
    case 'cohorts':
      return (
        <span className="w-4 h-4 rounded-[4px] bg-[#334155] text-white flex items-center justify-center shrink-0">
          <UsersIcon className="w-2.5 h-2.5" />
        </span>
      );
    case 'cohort-form':
      return (
        <span className="w-4 h-4 rounded-[4px] bg-[#0f766e] text-white flex items-center justify-center shrink-0">
          <PlusIcon className="w-2.5 h-2.5" />
        </span>
      );
    case 'assignments':
      return (
        <span className="w-4 h-4 rounded-[4px] bg-[#d97706] text-white flex items-center justify-center shrink-0">
          <ClipboardIcon className="w-2.5 h-2.5" />
        </span>
      );
    case 'schedule':
      return (
        <span className="w-4 h-4 rounded-[4px] bg-[#2563eb] text-white flex items-center justify-center shrink-0">
          <CalendarIcon className="w-2.5 h-2.5" />
        </span>
      );
    case 'pace':
      return (
        <span className="w-4 h-4 rounded-[4px] bg-[#7c3aed] text-white flex items-center justify-center shrink-0">
          <ClockIcon className="w-2.5 h-2.5" />
        </span>
      );
    default:
      return (
        <span className="w-4 h-4 rounded-[4px] bg-brand-600 text-white flex items-center justify-center shrink-0">
          <FilePdfIcon className="w-2.5 h-2.5" />
        </span>
      );
  }
}

export function TabBar({
  tabs,
  activeTabId,
  onTabClick,
  onTabClose,
  onNewTab,
}: TabBarProps) {
  const [isMaximized, setIsMaximized] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const electronAPI = window.electronAPI;

  useEffect(() => {
    electronAPI.windowIsMaximized().then((max) => setIsMaximized(!!max));
  }, [electronAPI]);

  const cycleTabs = useCallback(
    (direction: 1 | -1) => {
      if (tabs.length === 0) return;
      const currentIndex = tabs.findIndex((t) => t.id === activeTabId);
      const nextIndex = (currentIndex + direction + tabs.length) % tabs.length;
      onTabClick(tabs[nextIndex].id);
    },
    [tabs, activeTabId, onTabClick]
  );

  // Ctrl+Tab / Ctrl+Shift+Tab keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === 'Tab') {
        event.preventDefault();
        cycleTabs(event.shiftKey ? -1 : 1);
        return;
      }
      if (event.ctrlKey && (event.key === 'w' || event.key === 'W')) {
        event.preventDefault();
        if (activeTabId && activeTabId !== FIRST_HOME_TAB_ID) {
          onTabClose(activeTabId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cycleTabs, activeTabId, onTabClose]);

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
    // Home is never closable, so there is always at least one tab left.
    if (tabId === FIRST_HOME_TAB_ID) return;
    onTabClose(tabId);
  };

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 h-10 bg-[#e6ecf3] border-b border-[#d0d9e4] flex items-end select-none app-drag"
      onDoubleClick={() => void handleMaximize()}
    >
      {/* WPS-style connected tab strip */}
      <div className="flex items-end gap-0.5 overflow-x-auto scrollbar-hide flex-1 h-full pl-2 pt-1.5 pr-1">
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTabId;
          const isFirstHome = tab.id === FIRST_HOME_TAB_ID;
          const isClosable = !isFirstHome;
          const nextIsActive = tabs[idx + 1]?.id === activeTabId;

          return (
            <div
              key={tab.id}
              onClick={() => onTabClick(tab.id)}
              onAuxClick={(e) => {
                if (e.button === 1 && isClosable) {
                  e.preventDefault();
                  handleTabClose(tab.id);
                }
              }}
              role="tab"
              aria-selected={isActive}
              title={tab.title}
              className={`group relative flex items-center gap-2 h-full px-3 text-[12.5px] cursor-pointer transition-colors app-no-drag shrink-0 ${
                isFirstHome ? 'min-w-[44px]' : 'max-w-[220px]'
              } ${
                isActive
                  ? 'bg-white text-slate-900 font-medium rounded-t-lg border border-[#d0d9e4] border-b-white -mb-px z-10 shadow-[0_-1px_3px_rgba(15,23,42,0.04)]'
                  : 'text-slate-600 hover:bg-[#dce4ee] hover:text-slate-900 rounded-t-lg'
              }`}
            >
              <TabTypeBadge type={tab.type} />
              <span className="truncate">{isFirstHome ? 'Home' : tab.title}</span>

              {isClosable && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTabClose(tab.id);
                  }}
                  className={`w-4 h-4 rounded flex items-center justify-center text-slate-400 hover:bg-slate-200 hover:text-slate-800 transition shrink-0 ${
                    isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                  aria-label={`Close ${tab.title}`}
                >
                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              )}

              {!isActive && !nextIsActive && idx < tabs.length - 1 && (
                <span className="absolute right-0 top-2 bottom-2 w-px bg-[#c4cfdc]" />
              )}
            </div>
          );
        })}

      </div>

      {/* New-tab menu — kept outside the scroll strip so it never scrolls away */}
      <div className="relative h-full flex items-center app-no-drag shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          className="flex items-center justify-center w-7 h-7 mb-0.5 ml-1 rounded-md text-slate-600 hover:bg-[#d7e0ea] hover:text-slate-900 transition"
          aria-label="New tab"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="New tab"
        >
          <PlusIcon className="w-3.5 h-3.5" />
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div
              role="menu"
              className="absolute top-9 left-2 z-50 w-52 py-1 bg-white border border-[#d0d9e4] rounded-lg shadow-lg"
            >
              {NEW_TAB_ITEMS.map((item) => (
                <button
                  key={item.action}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onNewTab(item.action);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 text-[13px] text-slate-700 hover:bg-slate-100 transition text-left"
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Windows-style frameless window controls */}
      <div className="flex items-center h-full app-no-drag shrink-0">
        <button
          type="button"
          onClick={() => void handleMinimize()}
          className="w-11 h-full flex items-center justify-center text-slate-600 hover:bg-[#d4dde8] hover:text-slate-900 transition"
          title="Minimize"
          aria-label="Minimize window"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 12 12">
            <path d="M1 6h10" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => void handleMaximize()}
          className="w-11 h-full flex items-center justify-center text-slate-600 hover:bg-[#d4dde8] hover:text-slate-900 transition"
          title={isMaximized ? 'Restore Down' : 'Maximize'}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
        >
          {isMaximized ? (
            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.4} viewBox="0 0 12 12">
              <rect x="1.5" y="3.5" width="7" height="7" />
              <path d="M3.5 3.5v-2h7v7h-2" />
            </svg>
          ) : (
            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.4} viewBox="0 0 12 12">
              <rect x="1.5" y="1.5" width="9" height="9" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={() => void handleClose()}
          className="w-11 h-full flex items-center justify-center text-slate-600 hover:bg-[#e81123] hover:text-white transition"
          title="Close"
          aria-label="Close window"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 12 12">
            <path d="M2 2l8 8M10 2l-8 8" />
          </svg>
        </button>
      </div>
    </header>
  );
}
