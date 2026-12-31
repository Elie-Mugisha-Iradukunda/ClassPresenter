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

  // Common (extra)
  'common.newCohort': 'New Cohort',
  'common.openPdf': 'Open PDF',
  'common.slide': 'Slide',

  // Home
  'home.brandTitle': 'Class Presenter',
  'home.brandSubtitle': 'Offline-first workspace',
  'home.navHome': 'Home',
  'home.navCohorts': 'Cohorts',
  'home.navAssignments': 'Assignments',
  'home.navSchedule': 'Schedule',
  'home.navPace': 'Pace Overview',
  'home.classesToday.one': '{count} class today · {overdue} overdue',
  'home.classesToday.other': '{count} classes today · {overdue} overdue',
  'home.title': 'Start',
  'home.subtitle': "Pick up where you stopped, check today's classes, or open a PDF.",
  'home.resumeRecent': 'Resume recent decks',
  'home.viewAllCohorts': 'View all cohorts',
  'home.loadingRecent': 'Loading recent sessions…',
  'home.noRecentTitle': 'No recent presentations yet',
  'home.noRecentBody':
    'Create a cohort, import a PDF, and your stopping point will appear right here.',
  'home.openCohorts': 'Open Cohorts',
  'home.createCohort': 'Create Cohort',
  'home.resumeTitle': 'Resume {name} at slide {slide}',
  'home.todayClasses': "Today's classes",
  'home.fullTimetable': 'Full timetable',
  'home.noClassesToday': 'No classes scheduled for today.',
  'home.upcomingAssignments': 'Upcoming & overdue assignments',
  'home.allAssignments': 'All assignments',
  'home.noDeadlines': 'No deadlines in the next 7 days.',
  'home.overdue': 'Overdue',
  'home.room': 'Room {room}',
  'home.quickTools': 'Quick tools',
  'home.qtCohorts': 'Cohorts',
  'home.qtCohortsBody': 'Manage classes & materials',
  'home.qtPresentPdf': 'Present PDF',
  'home.qtPresentPdfBody': 'Open any PDF without tracking',
  'home.qtAssignments': 'Assignments',
  'home.qtAssignmentsBody': 'Deadlines across all cohorts',
  'home.qtSchedule': 'Schedule',
  'home.qtScheduleBody': 'Weekly teaching timetable',

  // Duration popover
  'duration.left': '≈ {time} left',
  'duration.title': 'Estimated time remaining',
  'duration.minutes': 'Minutes',
  'duration.hours': 'Hours',
  'duration.days': 'Days',
  'duration.unitMin': 'min',
  'duration.unitHours': 'h',
  'duration.unitDays': 'd',
  'duration.help':
    'Average time per slide × slides remaining, from your presentation timing. More slides presented = a more reliable estimate.',
  'duration.clickTitle': 'Click for the full breakdown',

  // Relative time
  'time.justNow': 'Just now',
  'time.minutesAgo': '{count}m ago',
  'time.todayAt': 'Today, {time}',
  'time.yesterdayAt': 'Yesterday, {time}',
  'time.daysAgo': '{count}d ago',

  // Common (cohorts batch)
  'common.back': 'Back',
  'common.confirm': 'Confirm',
  'common.deleting': 'Deleting…',
  'common.remove': 'Remove',
  'common.room': 'Room {room}',
  'common.closeTab': 'Close Tab',
  'common.saving': 'Saving…',
  'common.saveChanges': 'Save Changes',
  'sessionType.Day': 'Day',
  'sessionType.Evening': 'Evening',
  'sessionType.Weekend': 'Weekend',

  // Cohorts list
  'cohorts.title': 'Your Cohorts',
  'cohorts.subtitle': 'Select a cohort to manage materials, progress, assignments, and schedule.',
  'cohorts.loading': 'Loading cohorts…',
  'cohorts.emptyTitle': 'No cohorts yet',
  'cohorts.emptyBody':
    'Create your first cohort to start tracking progress, assignments, and schedules.',
  'cohorts.create': 'Create Cohort',
  'cohorts.noSession': 'No session set',
  'cohorts.noSessionLabel': 'No session label',
  'cohorts.deleteTitle': 'Delete {name}',
  'cohorts.errorLoad': 'Error loading cohorts: {msg}',
  'cohorts.errorDelete': 'Error deleting cohort: {msg}',

  // Cohort form
  'cohortForm.nameRequired': 'Cohort name is required.',
  'cohortForm.errorCreate': 'Error creating cohort: {msg}',
  'cohortForm.nameLabel': 'Cohort Name',
  'cohortForm.namePlaceholder': 'e.g., Year 4 Software Engineering (Day)',
  'cohortForm.sessionType': 'Session Type',
  'cohortForm.whenDuringDay': 'When during the day?',
  'cohortForm.morning': 'Morning',
  'cohortForm.afternoon': 'Afternoon',
  'cohortForm.allDay': 'All day',
  'cohortForm.startsAt': 'Class starts at',
  'cohortForm.roomLabel': 'Room (optional)',
  'cohortForm.roomPlaceholder': 'e.g., Room 205, Lecture Hall A',
  'cohortForm.materialsLabel': 'Starting PDF Materials (optional)',
  'cohortForm.browse': 'Browse files',
  'cohortForm.dropHint': 'Drag and drop PDF files here, or browse from your computer.',
  'cohortForm.creating': 'Creating Cohort…',

  // Cohort tab
  'cohort.loading': 'Loading cohort…',
  'cohort.notFound': 'Cohort not found',
  'cohort.errorLoad': 'Error loading cohort: {msg}',
  'cohort.editToggle': 'Edit Cohort',
  'cohort.closeEdit': 'Close Edit',
  'cohort.editTitle': 'Edit Cohort Details',
  'cohort.startTime': 'Start Time',
  'cohort.room': 'Room',
  'cohort.roomPlaceholder': 'e.g., Hall A',
  'cohort.section.overview': 'Overview',
  'cohort.section.materials': 'Materials',
  'cohort.section.assignments': 'Assignments',
  'cohort.section.schedule': 'Schedule',
  'cohort.section.pace': 'Pace',
} as const;

export type TranslationKey = keyof typeof en;
