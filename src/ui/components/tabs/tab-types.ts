export type TabType = 'home' | 'cohort' | 'deck' | 'assignments' | 'schedule' | 'pace';

export interface Tab {
  id: string;
  title: string;
  type: TabType;
  cohortId?: string;
  deckId?: string;
  pinned?: boolean;
  closable: boolean;
}

export function isHomeTab(tab: Tab): boolean {
  return tab.type === 'home';
}

export function isCohortTab(tab: Tab): boolean {
  return tab.type === 'cohort';
}

export function generateTabId(type: TabType, cohortId?: string, deckId?: string): string {
  const parts = [type, cohortId, deckId].filter(Boolean);
  return parts.join('-');
}

export function defaultTabTitle(type: TabType): string {
  switch (type) {
    case 'home': return 'Home';
    case 'cohort': return 'Cohort';
    case 'deck': return 'Deck';
    case 'assignments': return 'Assignments';
    case 'schedule': return 'Schedule';
    case 'pace': return 'Pace';
    default: return 'Tab';
  }
}
