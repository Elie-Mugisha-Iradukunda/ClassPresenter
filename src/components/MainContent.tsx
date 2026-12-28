import { useState, useCallback } from 'react';
import { TabBar } from '../ui/components/tabs/TabBar';
import { HomeTab } from '../ui/components/tabs/HomeTab';
import { CohortTab } from '../ui/components/tabs/CohortTab';
import { CohortFormTab } from '../ui/components/tabs/CohortFormTab';
import { CohortsListTab } from '../ui/components/tabs/CohortsListTab';
import { PresentationTab } from '../ui/components/tabs/PresentationTab';
import type { Tab, TabType } from '../ui/components/tabs/tab-types';
import { generateTabId, defaultTabTitle } from '../ui/components/tabs/tab-types';
import { CohortRepositoryIpc } from '../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../adapters/ipc/deck.ipc';

const cohortRepo = new CohortRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();

const HOME_TAB_ID = 'home-1';

export function MainContent() {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: HOME_TAB_ID, title: 'Class Progress Presenter', type: 'home', closable: true },
  ]);
  const [activeTabId, setActiveTabId] = useState<string | null>(HOME_TAB_ID);

  const addTab = useCallback((type: TabType, cohortId?: string, deckId?: string) => {
    // Home tab: just switch to the existing one, don't create duplicates
    if (type === 'home') {
      setActiveTabId(HOME_TAB_ID);
      return;
    }

    const id = generateTabId(type, cohortId, deckId);
    // Don't duplicate cohort tabs
    const existing = tabs.find((t) => t.id === id);
    if (existing) {
      setActiveTabId(id);
      return;
    }

    let title = defaultTabTitle(type);
    if (type === 'cohort' && cohortId) {
      title = `Cohort: ${cohortId}`;
    }

    const newTab: Tab = {
      id,
      title,
      type,
      cohortId,
      deckId,
      closable: true,
    };

    // Insert right after the current active tab, not at the end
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
  }, [tabs, activeTabId]);

  const closeTab = useCallback((tabId: string) => {
    setTabs((prev) => prev.filter((t) => t.id !== tabId));
    if (activeTabId === tabId) {
      const remaining = tabs.filter((t) => t.id !== tabId);
      setActiveTabId(remaining.length > 0 ? remaining[0].id : null);
    }
  }, [tabs, activeTabId]);

  const handleOpenCohortTab = useCallback((cohortId: string, cohortName: string) => {
    addTab('cohort', cohortId);
    // Update the tab title with the actual cohort name
    setTabs((prev) =>
      prev.map((t) =>
        t.id === generateTabId('cohort', cohortId) ? { ...t, title: `Cohort: ${cohortName}` } : t
      )
    );
  }, [addTab]);

  const handleOpenCohortsTab = () => {
    addTab('cohorts');
  };

  const handleOpenCohortForm = () => {
    addTab('cohort-form');
  };

  const handleCohortCreated = useCallback((cohortId: string, cohortName: string) => {
    // Close the form tab and open the cohort tab
    const formTabId = generateTabId('cohort-form');
    setTabs((prev) => prev.filter((t) => t.id !== formTabId));
    handleOpenCohortTab(cohortId, cohortName);
    setActiveTabId(generateTabId('cohort', cohortId));
  }, [handleOpenCohortTab]);

  const handleOpenStandalonePresenter = () => {
    addTab('deck');
    setActiveTabId(generateTabId('deck'));
  };

  const handleOpenPresentation = useCallback(async (deckId: string) => {
    console.log('[MainContent] handleOpenPresentation called with deckId:', deckId);
    try {
      const d = await deckRepo.get(deckId);
      console.log('[MainContent] deckRepo.get result:', d);
      if (d) {
        addTab('presentation', undefined, deckId);
        setActiveTabId(generateTabId('presentation', undefined, deckId));
        // Update the tab title with the actual deck name
        setTabs((prev) =>
          prev.map((t) =>
            t.id === generateTabId('presentation', undefined, deckId)
              ? { ...t, title: d.name }
              : t
          )
        );
      } else {
        console.error('[MainContent] Deck not found:', deckId);
      }
    } catch (err) {
      console.error('[MainContent] Error loading deck for presentation:', err);
    }
  }, [deckRepo, addTab]);

  const handleOpenFullscreenWindow = useCallback(async (deckId: string, deckName: string, filePath: string) => {
    const electronAPI = window.electronAPI as unknown as {
      pdfOpenPresentation: (filePath: string, deckId: string) => Promise<unknown>;
    };
    await electronAPI.pdfOpenPresentation(filePath, deckId);
  }, []);

  const handleOpenAssignments = () => {
    alert('Please open a cohort first, then use the Assignments card inside that cohort tab.');
  };

  const handleOpenSchedule = () => {
    alert('Please open a cohort first, then use the Schedule card inside that cohort tab.');
  };

  const handleOpenPace = () => {
    alert('Please open a cohort first, then use the Pace card inside that cohort tab.');
  };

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
            onOpenAssignments={handleOpenAssignments}
            onOpenSchedule={handleOpenSchedule}
            onOpenPace={handleOpenPace}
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
        return <CohortFormTab onCohortCreated={handleCohortCreated} />;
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
    <div className="min-h-screen bg-brand-50 flex flex-col pt-12">
      {/* Tab bar */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId ?? ''}
        onTabClick={setActiveTabId}
        onTabClose={closeTab}
        onAddTab={() => setActiveTabId(HOME_TAB_ID)}
      />

      {/* Tab content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {renderTabContent()}
      </div>
    </div>
  );
}
