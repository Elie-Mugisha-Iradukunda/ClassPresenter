export type TabType = 'home' | 'cohorts' | 'cohort' | 'cohort-form' | 'presentation' | 'assignments' | 'schedule' | 'pace';

export interface Tab {
  id: string;
  title: string;
  type: TabType;
  cohortId?: string;
  deckId?: string;
  filePath?: string; // Used for standalone PDF presentations not tied to a cohort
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
  // Join with a separator that cannot appear in an id, so e.g. cohort "a" + deck
  // "b-c" can never collide with cohort "a-b" + deck "c".
  const parts = [type, cohortId, deckId].filter(Boolean);
  return parts.join('::');
}

export function defaultTabTitle(type: TabType): string {
  switch (type) {
    case 'home': return 'Home';
    case 'cohorts': return 'Cohorts';
    case 'cohort': return 'Cohort';
    case 'cohort-form': return 'New Cohort';
    case 'presentation': return 'Presentation';
    case 'assignments': return 'Assignments';
    case 'schedule': return 'Schedule';
    case 'pace': return 'Pace';
    default: return 'Tab';
  }
}
