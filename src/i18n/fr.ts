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

  // Common (cohorts batch)
  'common.back': 'Retour',
  'common.confirm': 'Confirmer',
  'common.deleting': 'Suppression…',
  'common.remove': 'Retirer',
  'common.room': 'Salle {room}',
  'common.closeTab': "Fermer l'onglet",
  'common.saving': 'Enregistrement…',
  'common.saveChanges': 'Enregistrer les modifications',
  'sessionType.Day': 'Jour',
  'sessionType.Evening': 'Soir',
  'sessionType.Weekend': 'Week-end',

  // Cohorts list
  'cohorts.title': 'Vos cohortes',
  'cohorts.subtitle':
    "Sélectionnez une cohorte pour gérer le matériel, la progression, les devoirs et l'emploi du temps.",
  'cohorts.loading': 'Chargement des cohortes…',
  'cohorts.emptyTitle': "Aucune cohorte pour l'instant",
  'cohorts.emptyBody':
    'Créez votre première cohorte pour suivre la progression, les devoirs et les emplois du temps.',
  'cohorts.create': 'Créer une cohorte',
  'cohorts.noSession': 'Aucune session définie',
  'cohorts.noSessionLabel': 'Aucun libellé de session',
  'cohorts.deleteTitle': 'Supprimer {name}',
  'cohorts.errorLoad': 'Erreur lors du chargement des cohortes : {msg}',
  'cohorts.errorDelete': 'Erreur lors de la suppression de la cohorte : {msg}',

  // Cohort form
  'cohortForm.nameRequired': 'Le nom de la cohorte est requis.',
  'cohortForm.errorCreate': 'Erreur lors de la création de la cohorte : {msg}',
  'cohortForm.nameLabel': 'Nom de la cohorte',
  'cohortForm.namePlaceholder': 'ex. : 4e année Génie logiciel (Jour)',
  'cohortForm.sessionType': 'Type de session',
  'cohortForm.whenDuringDay': 'À quel moment de la journée ?',
  'cohortForm.morning': 'Matin',
  'cohortForm.afternoon': 'Après-midi',
  'cohortForm.allDay': 'Toute la journée',
  'cohortForm.startsAt': 'Le cours commence à',
  'cohortForm.roomLabel': 'Salle (facultatif)',
  'cohortForm.roomPlaceholder': 'ex. : Salle 205, Amphi A',
  'cohortForm.materialsLabel': 'Documents PDF initiaux (facultatif)',
  'cohortForm.browse': 'Parcourir les fichiers',
  'cohortForm.dropHint':
    'Glissez-déposez des fichiers PDF ici, ou parcourez votre ordinateur.',
  'cohortForm.creating': 'Création de la cohorte…',

  // Cohort tab
  'cohort.loading': 'Chargement de la cohorte…',
  'cohort.notFound': 'Cohorte introuvable',
  'cohort.errorLoad': 'Erreur lors du chargement de la cohorte : {msg}',
  'cohort.editToggle': 'Modifier la cohorte',
  'cohort.closeEdit': 'Fermer',
  'cohort.editTitle': 'Modifier les détails de la cohorte',
  'cohort.startTime': 'Heure de début',
  'cohort.room': 'Salle',
  'cohort.roomPlaceholder': 'ex. : Salle A',
  'cohort.section.overview': "Vue d'ensemble",
  'cohort.section.materials': 'Matériel',
  'cohort.section.assignments': 'Devoirs',
  'cohort.section.schedule': 'Emploi du temps',
  'cohort.section.pace': 'Rythme',
};
