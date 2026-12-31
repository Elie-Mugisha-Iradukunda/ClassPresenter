import type { TranslationKey } from './en';

/** French dictionary. Keys must match `en` exactly. */
export const fr: Record<TranslationKey, string> = {
  // Common
  'common.cancel': 'Annuler',
  'common.save': 'Enregistrer',
  'common.add': 'Ajouter',
  'common.delete': 'Supprimer',
  'common.close': 'Fermer',
  'common.today': "Aujourd'hui",
  'common.loading': 'Chargement…',
  'common.present': 'Présenter',
  'common.resume': 'Reprendre',
  'common.start': 'Commencer',
  'common.notStarted': 'Non commencé',

  // Window controls
  'window.minimize': 'Réduire',
  'window.maximize': 'Agrandir',
  'window.restore': 'Restaurer',
  'window.close': 'Fermer',

  // Theme
  'theme.aria': 'Thème de couleur',
  'theme.light': 'Clair',
  'theme.dark': 'Sombre',
  'theme.system': 'Système',

  // Language
  'language.aria': 'Langue',
  'language.en': 'English',
  'language.fr': 'Français',

  // Tabs / shell
  'tab.home': 'Accueil',
  'tab.newTab': 'Nouvel onglet',
  'newtab.openPdf': 'Ouvrir un PDF',
  'newtab.newCohort': 'Nouvelle cohorte',
  'newtab.cohorts': 'Cohortes',
  'newtab.assignments': 'Devoirs',
  'newtab.schedule': 'Emploi du temps',
  'newtab.pace': 'Aperçu du rythme',

  // Help
  'help.defaultLabel': 'Comment cela fonctionne',
};
