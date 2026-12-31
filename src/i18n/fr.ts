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

  // Common (extra)
  'common.newCohort': 'Nouvelle cohorte',
  'common.openPdf': 'Ouvrir un PDF',
  'common.slide': 'Diapositive',

  // Home
  'home.brandTitle': 'Class Presenter',
  'home.brandSubtitle': 'Espace de travail hors ligne',
  'home.navHome': 'Accueil',
  'home.navCohorts': 'Cohortes',
  'home.navAssignments': 'Devoirs',
  'home.navSchedule': 'Emploi du temps',
  'home.navPace': 'Aperçu du rythme',
  'home.classesToday.one': "{count} cours aujourd'hui · {overdue} en retard",
  'home.classesToday.other': "{count} cours aujourd'hui · {overdue} en retard",
  'home.title': 'Accueil',
  'home.subtitle':
    "Reprenez où vous vous êtes arrêté, consultez les cours du jour ou ouvrez un PDF.",
  'home.resumeRecent': 'Reprendre les présentations récentes',
  'home.viewAllCohorts': 'Voir toutes les cohortes',
  'home.loadingRecent': 'Chargement des sessions récentes…',
  'home.noRecentTitle': 'Aucune présentation récente',
  'home.noRecentBody':
    "Créez une cohorte, importez un PDF et votre point d'arrêt apparaîtra ici.",
  'home.openCohorts': 'Ouvrir les cohortes',
  'home.createCohort': 'Créer une cohorte',
  'home.resumeTitle': 'Reprendre {name} à la diapositive {slide}',
  'home.todayClasses': "Cours d'aujourd'hui",
  'home.fullTimetable': 'Emploi du temps complet',
  'home.noClassesToday': "Aucun cours prévu aujourd'hui.",
  'home.upcomingAssignments': 'Devoirs à venir et en retard',
  'home.allAssignments': 'Tous les devoirs',
  'home.noDeadlines': 'Aucune échéance dans les 7 prochains jours.',
  'home.overdue': 'En retard',
  'home.room': 'Salle {room}',
  'home.quickTools': 'Outils rapides',
  'home.qtCohorts': 'Cohortes',
  'home.qtCohortsBody': 'Gérer les cours et le matériel',
  'home.qtPresentPdf': 'Présenter un PDF',
  'home.qtPresentPdfBody': 'Ouvrir un PDF sans suivi',
  'home.qtAssignments': 'Devoirs',
  'home.qtAssignmentsBody': 'Échéances de toutes les cohortes',
  'home.qtSchedule': 'Emploi du temps',
  'home.qtScheduleBody': 'Emploi du temps hebdomadaire',

  // Duration popover
  'duration.left': '≈ {time} restantes',
  'duration.title': 'Temps restant estimé',
  'duration.minutes': 'Minutes',
  'duration.hours': 'Heures',
  'duration.days': 'Jours',
  'duration.unitMin': 'min',
  'duration.unitHours': 'h',
  'duration.unitDays': 'j',
  'duration.help':
    "Temps moyen par diapositive × diapositives restantes, d'après votre minutage. Plus vous présentez de diapositives, plus l'estimation est fiable.",
  'duration.clickTitle': 'Cliquez pour le détail complet',

  // Relative time
  'time.justNow': "À l'instant",
  'time.minutesAgo': 'il y a {count} min',
  'time.todayAt': "Aujourd'hui, {time}",
  'time.yesterdayAt': 'Hier, {time}',
  'time.daysAgo': 'il y a {count} j',
};
