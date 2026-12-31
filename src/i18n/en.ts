/**
 * English source dictionary. This is the source of truth for translation keys —
 * every other language must provide the same keys.
 */
export const en = {
  // Common
  'common.cancel': 'Cancel',
  'common.save': 'Save',
  'common.add': 'Add',
  'common.delete': 'Delete',
  'common.close': 'Close',
  'common.today': 'Today',
  'common.loading': 'Loading…',
  'common.present': 'Present',
  'common.resume': 'Resume',
  'common.start': 'Start',
  'common.notStarted': 'Not started',

  // Window controls
  'window.minimize': 'Minimize',
  'window.maximize': 'Maximize',
  'window.restore': 'Restore Down',
  'window.close': 'Close',

  // Theme
  'theme.aria': 'Color theme',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.system': 'System',

  // Language
  'language.aria': 'Language',
  'language.en': 'English',
  'language.fr': 'Français',

  // Tabs / shell
  'tab.home': 'Home',
  'tab.newTab': 'New tab',
  'newtab.openPdf': 'Open PDF',
  'newtab.newCohort': 'New Cohort',
  'newtab.cohorts': 'Cohorts',
  'newtab.assignments': 'Assignments',
  'newtab.schedule': 'Schedule',
  'newtab.pace': 'Pace Overview',

  // Help
  'help.defaultLabel': 'How this works',
} as const;

export type TranslationKey = keyof typeof en;
