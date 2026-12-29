import { useState, useCallback } from 'react';
import { TabBar } from '../ui/components/tabs/TabBar';
import { HomeTab } from '../ui/components/tabs/HomeTab';
import { CohortTab } from '../ui/components/tabs/CohortTab';
import { CohortFormTab } from '../ui/components/tabs/CohortFormTab';
import { CohortsListTab } from '../ui/components/tabs/CohortsListTab';
import { PresentationTab } from '../ui/components/tabs/PresentationTab';
import type { Tab, TabType } from '../ui/components/tabs/tab-types';
import { generateTabId, defaultTabTitle } from '../ui/components/tabs/tab-types';
import { DeckRepositoryIpc } from '../adapters/ipc/deck.ipc';

const deckRepo = new DeckRepositoryIpc();

const HOME_TAB_ID = 'home-1';

export function MainContent() {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: HOME_TAB_ID, title: 'Class Progress Presenter', type: 'home', closable: false },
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
        title = `Cohort: ${cohortId}`;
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
        const remaining = prev.filter((t) => t.id !== tabId);
        if (activeTabId === tabId) {
          setActiveTabId(remaining.length > 0 ? remaining[0].id : HOME_TAB_ID);
        }
        return remaining;
      });
    },
    [activeTabId]
  );

  const handleOpenCohortTab = useCallback(
    (cohortId: string, cohortName: string) => {
      addTab('cohort', cohortId, undefined, `Cohort: ${cohortName}`);
    },
    [addTab]
  );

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
    async (deckId: string, _deckName: string, filePath: string, cohortId?: string | null) => {
      await window.electronAPI.pdfOpenPresentation(filePath, deckId, cohortId ?? null);
    },
    []
  );

  const openCohortOrList = useCallback(() => {
    const openCohortTab = tabs.find((t) => t.type === 'cohort');
    if (openCohortTab) {
      setActiveTabId(openCohortTab.id);
    } else {
      addTab('cohorts');
    }
  }, [tabs, addTab]);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  const renderTabContent = () => {
    if (!activeTab) {
      return <div className="flex-1 flex items-center justify-center text-brand-500">No active tab</div>;
    }
    switch (activeTab.type) {
      case 'home':
        return (
          <HomeTab
            onOpenCohortsTab={handleOpenCohortsTab}
            onOpenStandalonePresenter={handleOpenStandalonePresenter}
            onOpenAssignments={openCohortOrList}
            onOpenSchedule={openCohortOrList}
            onOpenPace={openCohortOrList}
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
      case 'cohort':
        if (!activeTab.cohortId) {
          return <div className="flex-1 flex items-center justify-center text-brand-500">Invalid cohort tab</div>;
        }
        return (
          <CohortTab
            cohortId={activeTab.cohortId}
            onClose={() => closeTab(activeTab.id)}
            onPresent={handleOpenPresentation}
          />
        );
      case 'presentation':
        if (!activeTab.deckId) {
          return <div className="flex-1 flex items-center justify-center text-brand-500">Invalid presentation tab</div>;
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
          <div className="flex-1 flex items-center justify-center text-brand-500">
            Tab content not available for type: {activeTab.type}
          </div>
        );
    }
  };

  return (
    <div className="h-screen bg-brand-50 flex flex-col pt-12 overflow-hidden">
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId ?? ''}
        onTabClick={setActiveTabId}
        onTabClose={closeTab}
        onAddTab={() => setActiveTabId(HOME_TAB_ID)}
      />

      <div className="flex-1 overflow-hidden flex flex-col">
        {renderTabContent()}
      </div>
    </div>
  );
}
