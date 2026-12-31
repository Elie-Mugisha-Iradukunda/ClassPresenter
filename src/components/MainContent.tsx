import { useState, useCallback, useEffect } from 'react';
import { TabBar, type NewTabAction } from '../ui/components/tabs/TabBar';
import { HomeTab } from '../ui/components/tabs/HomeTab';
import { CohortTab } from '../ui/components/tabs/CohortTab';
import { CohortFormTab } from '../ui/components/tabs/CohortFormTab';
import { CohortsListTab } from '../ui/components/tabs/CohortsListTab';
import { PresentationTab } from '../ui/components/tabs/PresentationTab';
import { AssignmentsOverviewTab } from '../ui/components/tabs/AssignmentsOverviewTab';
import { ScheduleOverviewTab } from '../ui/components/tabs/ScheduleOverviewTab';
import { PaceOverviewTab } from '../ui/components/tabs/PaceOverviewTab';
import type { Tab, TabType } from '../ui/components/tabs/tab-types';
import { generateTabId, defaultTabTitle } from '../ui/components/tabs/tab-types';
import { DeckRepositoryIpc } from '../adapters/ipc/deck.ipc';

const deckRepo = new DeckRepositoryIpc();

const HOME_TAB_ID = 'home-1';

export function MainContent() {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: HOME_TAB_ID, title: 'Home', type: 'home', closable: false },
  ]);
  const [activeTabId, setActiveTabId] = useState<string | null>(HOME_TAB_ID);

  const addTab = useCallback(
    (type: TabType, cohortId?: string, deckId?: string, titleOverride?: string, filePath?: string) => {
      if (type === 'home') {
        setActiveTabId(HOME_TAB_ID);
        return;
      }

      const id = generateTabId(type, cohortId, deckId);
      const existing = tabs.find((t) => t.id === id);
      if (existing) {
        if (titleOverride && existing.title !== titleOverride) {
          setTabs((prev) =>
            prev.map((t) => (t.id === id ? { ...t, title: titleOverride, ...(filePath && { filePath }) } : t))
          );
        }
        setActiveTabId(id);
        return;
      }

      let title = titleOverride ?? defaultTabTitle(type);
      if (!titleOverride && type === 'cohort' && cohortId) {
        title = cohortId;
      }

      const newTab: Tab = {
        id,
        title,
        type,
        cohortId,
        deckId,
        filePath,
        closable: true,
      };

      setTabs((prev) => {
        const activeIndex = prev.findIndex((t) => t.id === activeTabId);
        if (activeIndex === -1) {
          return [...prev, newTab];
        }
        const before = prev.slice(0, activeIndex + 1);
        const after = prev.slice(activeIndex + 1);
        return [...before, newTab, ...after];
      });
      setActiveTabId(id);
    },
    [tabs, activeTabId]
  );

  const closeTab = useCallback(
    (tabId: string) => {
      if (tabId === HOME_TAB_ID) return;
      setTabs((prev) => {
        const closedIndex = prev.findIndex((t) => t.id === tabId);
        const remaining = prev.filter((t) => t.id !== tabId);
        if (activeTabId === tabId) {
          // Activate the neighbour (to the right, else to the left) instead of always
          // snapping back to Home. Home is always present at index 0.
          const neighbour = remaining[closedIndex] ?? remaining[closedIndex - 1] ?? remaining[0];
          setActiveTabId(neighbour ? neighbour.id : HOME_TAB_ID);
        }
        return remaining;
      });
    },
    [activeTabId]
  );

  // Close any tab whose deck was deleted (from this tab or another window)
  const closeTabsForDeck = useCallback(
    (deckId: string) => {
      setTabs((prev) => {
        const activeIndex = activeTabId ? prev.findIndex((t) => t.id === activeTabId) : -1;
        const remaining = prev.filter((t) => t.deckId !== deckId);
        if (activeTabId && prev.some((t) => t.id === activeTabId && t.deckId === deckId)) {
          const neighbour = remaining[activeIndex] ?? remaining[activeIndex - 1] ?? remaining[0];
          setActiveTabId(neighbour ? neighbour.id : HOME_TAB_ID);
        }
        return remaining;
      });
    },
    [activeTabId]
  );

  useEffect(() => {
    if (!window.electronAPI?.onDeckDeleted) return;
    return window.electronAPI.onDeckDeleted(({ deckId }) => closeTabsForDeck(deckId));
  }, [closeTabsForDeck]);

  const handleOpenCohortTab = useCallback(
    (cohortId: string, cohortName: string) => {
      addTab('cohort', cohortId, undefined, cohortName);
    },
    [addTab]
  );

  const handleCohortUpdated = useCallback((cohortId: string, cohortName: string) => {
    const id = generateTabId('cohort', cohortId);
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, title: cohortName } : t)));
  }, []);

  const handleOpenCohortsTab = useCallback(() => {
    addTab('cohorts');
  }, [addTab]);

  const handleOpenCohortForm = useCallback(() => {
    addTab('cohort-form');
  }, [addTab]);

  const handleCohortFormCancel = useCallback(() => {
    const formTabId = generateTabId('cohort-form');
    setTabs((prev) => prev.filter((t) => t.id !== formTabId));
    setActiveTabId(HOME_TAB_ID);
  }, []);

  const handleCohortCreated = useCallback(
    (cohortId: string, cohortName: string) => {
      const formTabId = generateTabId('cohort-form');
      setTabs((prev) => prev.filter((t) => t.id !== formTabId));
      handleOpenCohortTab(cohortId, cohortName);
    },
    [handleOpenCohortTab]
  );

  const handleOpenStandalonePresenter = useCallback(async () => {
    const result = await window.electronAPI.pdfSelectFile();
    if (result.cancelled || !result.filePath) return;

    const standaloneId = `standalone-${Date.now()}`;
    const title = result.fileName || 'PDF Presentation';
    addTab('presentation', undefined, standaloneId, title, result.filePath);
  }, [addTab]);

  const handleOpenPresentation = useCallback(
    async (deckId: string, cohortId?: string) => {
      try {
        const d = await deckRepo.get(deckId);
        if (d) {
          addTab('presentation', cohortId ?? d.cohortId, deckId, d.name, d.filePath ?? undefined);
        } else {
          console.error('[MainContent] Deck not found:', deckId);
        }
      } catch (err) {
        console.error('[MainContent] Error loading deck for presentation:', err);
      }
    },
    [addTab]
  );

  const handleOpenFullscreenWindow = useCallback(
    async (
      deckId: string,
      _deckName: string,
      filePath: string,
      cohortId?: string | null,
      options?: { mode?: 'single' | 'single-external' | 'dual' | 'practice'; displayId?: number }
    ) => {
      await window.electronAPI.pdfOpenPresentation(filePath, deckId, cohortId ?? null, options);
    },
    []
  );

  const handleNewTab = useCallback(
    (action: NewTabAction) => {
      switch (action) {
        case 'pdf':
          void handleOpenStandalonePresenter();
          break;
        case 'cohort':
          handleOpenCohortForm();
          break;
        case 'cohorts':
          handleOpenCohortsTab();
          break;
        case 'assignments':
          addTab('assignments', undefined, undefined, 'Assignments');
          break;
        case 'schedule':
          addTab('schedule', undefined, undefined, 'Schedule');
          break;
        case 'pace':
          addTab('pace', undefined, undefined, 'Pace Overview');
          break;
      }
    },
    [addTab, handleOpenCohortForm, handleOpenCohortsTab, handleOpenStandalonePresenter]
  );

  const activeTab = tabs.find((t) => t.id === activeTabId);

  const renderTabContent = () => {
    if (!activeTab) {
      return <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">No active tab</div>;
    }
    switch (activeTab.type) {
      case 'home':
        return (
          <HomeTab
            onOpenCohortsTab={handleOpenCohortsTab}
            onOpenCohortForm={handleOpenCohortForm}
            onOpenCohortTab={handleOpenCohortTab}
            onResumeDeck={(deckId, cohortId) => void handleOpenPresentation(deckId, cohortId)}
            onOpenStandalonePresenter={() => void handleOpenStandalonePresenter()}
            onOpenAssignments={() => addTab('assignments', undefined, undefined, 'Assignments')}
            onOpenSchedule={() => addTab('schedule', undefined, undefined, 'Schedule')}
            onOpenPace={() => addTab('pace', undefined, undefined, 'Pace Overview')}
          />
        );
      case 'cohorts':
        return (
          <CohortsListTab
            onOpenCohortTab={handleOpenCohortTab}
            onOpenCohortForm={handleOpenCohortForm}
          />
        );
      case 'cohort-form':
        return (
          <CohortFormTab
            onCohortCreated={handleCohortCreated}
            onCancel={handleCohortFormCancel}
          />
        );
      case 'assignments':
        return <AssignmentsOverviewTab onOpenCohortTab={handleOpenCohortTab} />;
      case 'schedule':
        return <ScheduleOverviewTab onOpenCohortTab={handleOpenCohortTab} />;
      case 'pace':
        return (
          <PaceOverviewTab
            onPresentDeck={(deckId, cohortId) => void handleOpenPresentation(deckId, cohortId)}
          />
        );
      case 'cohort':
        if (!activeTab.cohortId) {
          return <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">Invalid cohort tab</div>;
        }
        return (
          <CohortTab
            cohortId={activeTab.cohortId}
            onClose={() => closeTab(activeTab.id)}
            onPresent={(deckId, cohortId) => void handleOpenPresentation(deckId, cohortId)}
            onCohortUpdated={handleCohortUpdated}
          />
        );
      case 'presentation':
        if (!activeTab.deckId) {
          return <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">Invalid presentation tab</div>;
        }
        return (
          <PresentationTab
            deckId={activeTab.deckId}
            deckName={activeTab.title}
            cohortId={activeTab.cohortId ?? null}
            standaloneFilePath={activeTab.cohortId ? undefined : activeTab.filePath}
            onClose={() => closeTab(activeTab.id)}
            onEnterFullscreen={handleOpenFullscreenWindow}
          />
        );
      default:
        return (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
            Tab content not available for type: {activeTab.type}
          </div>
        );
    }
  };

  return (
    <div className="h-screen bg-[#f3f6fa] flex flex-col pt-10 overflow-hidden">
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId ?? ''}
        onTabClick={setActiveTabId}
        onTabClose={closeTab}
        onNewTab={handleNewTab}
      />

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {renderTabContent()}
      </div>
    </div>
  );
}
