import { useState, useCallback, useEffect } from 'react';
import { TabBar } from '../ui/components/tabs/TabBar';
import { HomeTab } from '../ui/components/tabs/HomeTab';
import { CohortTab } from '../ui/components/tabs/CohortTab';
import type { Tab, TabType } from '../ui/components/tabs/tab-types';
import { generateTabId, defaultTabTitle } from '../ui/components/tabs/tab-types';
import { CohortRepositoryIpc } from '../adapters/ipc/cohort.ipc';

const cohortRepo = new CohortRepositoryIpc();

const HOME_TAB_ID = 'home-1';

export function MainContent() {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: HOME_TAB_ID, title: 'Class Progress Presenter', type: 'home', closable: true },
  ]);
  const [activeTabId, setActiveTabId] = useState<string | null>(HOME_TAB_ID);
  const [creatingCohort, setCreatingCohort] = useState(false);
  const [newCohortName, setNewCohortName] = useState('');
  const [newCohortType, setNewCohortType] = useState<'Day' | 'Evening' | 'Weekend'>('Day');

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
    // First home tab can't be closed unless it's the only tab (closes the app)
    const tab = tabs.find((t) => t.id === tabId);
    if (tab && tab.type === 'home' && tab.id === HOME_TAB_ID && tabs.length > 1) {
      return;
    }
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

  const handleCreateCohort = async () => {
    if (!newCohortName.trim()) return;
    setCreatingCohort(true);
    try {
      const id = newCohortName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'cohort';
      await cohortRepo.create({
        id,
        name: newCohortName.trim(),
        type: newCohortType,
      });
      setNewCohortName('');
      setCreatingCohort(false);
      // Open the new cohort in a tab
      handleOpenCohortTab(id, newCohortName.trim());
    } catch (err) {
      setCreatingCohort(false);
      alert('Error creating cohort: ' + (err as Error).message);
    }
  };

  const handleOpenStandalonePresenter = () => {
    // Open a standalone presenter tab (no cohort context)
    addTab('deck');
    setActiveTabId(generateTabId('deck'));
  };

  const handleOpenAssignments = () => {
    // For now, open the first cohort tab or show home
    // In future, this could open a dedicated assignments tab
    alert('Please open a cohort first, then use the Assignments card inside that cohort tab.');
  };

  const handleOpenSchedule = () => {
    alert('Please open a cohort first, then use the Schedule card inside that cohort tab.');
  };

  const handleOpenPace = () => {
    alert('Please open a cohort first, then use the Pace card inside that cohort tab.');
  };

  const activeTab = tabs.find((t) => t.id === activeTabId);

  return (
    <div className="min-h-screen bg-brand-50 flex flex-col pt-12">
      {/* Tab bar */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId ?? ''}
        onTabClick={setActiveTabId}
        onTabClose={closeTab}
        onAddTab={() => addTab('home')}
      />

      {/* Tab content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {activeTab && activeTab.type === 'home' ? (
          <HomeTab
            onOpenCohortTab={handleOpenCohortTab}
            onCreateCohort={() => setCreatingCohort(true)}
            onOpenStandalonePresenter={handleOpenStandalonePresenter}
            onOpenAssignments={handleOpenAssignments}
            onOpenSchedule={handleOpenSchedule}
            onOpenPace={handleOpenPace}
          />
        ) : activeTab && activeTab.type === 'cohort' && activeTab.cohortId ? (
          <CohortTab
            cohortId={activeTab.cohortId}
            onClose={() => closeTab(activeTab.id)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-brand-500">
            Tab content not available
          </div>
        )}
      </div>

      {/* Create cohort overlay */}
      {creatingCohort && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold text-brand-900 mb-4">Create New Cohort</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-brand-700 mb-1">
                  Cohort Name
                </label>
                <input
                  type="text"
                  value={newCohortName}
                  onChange={(e) => setNewCohortName(e.target.value)}
                  placeholder="e.g., Day Cohort 2027"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-brand-700 mb-1">
                  Type
                </label>
                <select
                  value={newCohortType}
                  onChange={(e) => setNewCohortType(e.target.value as 'Day' | 'Evening' | 'Weekend')}
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                >
                  <option value="Day">Day</option>
                  <option value="Evening">Evening</option>
                  <option value="Weekend">Weekend</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  onClick={() => setCreatingCohort(false)}
                  className="px-4 py-2 text-brand-600 hover:text-brand-900 rounded hover:bg-brand-50 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateCohort}
                  disabled={creatingCohort || !newCohortName.trim()}
                  className="px-6 py-2 bg-brand-900 text-white rounded hover:bg-brand-800 disabled:opacity-50 transition"
                >
                  {creatingCohort ? 'Creating...' : 'Create Cohort'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
