import { registerEnglish } from '../translations';

/** English strings that only the Settings sheet and what it opens show, out of the startup bundle (see `../CLAUDE.md`). */
export const dictionary = {
  'settings.title': 'Settings',
  'settings.look': 'Look',
  'settings.close': 'Close settings',
  'settings.practice': 'Practice',
  'settings.sound': 'Sound',
  'settings.volume': 'Volume',
  'settings.duration': 'Note length',
  'settings.durationValue': '{value} s',
  'settings.durationText': '{value} seconds',
  'settings.timbre': 'Timbre',
  'settings.testSound': 'Test sound',
  'settings.install': 'Install app',
  'settings.noteNames': 'Sharps and flats',
  'settings.noteNamesHelp': 'C♯ and D♭ name the same pitch. Standard uses the usual spelling for each note.',
  'settings.accidentalsAuto': 'Standard',
  'settings.sharps': '♯ Sharps',
  'settings.flats': '♭ Flats',
  'settings.language': 'Language',
  'settings.setup': 'Run setup again',
  'privacy.open': 'Privacy',
  'privacy.title': 'Privacy',
  'privacy.close': 'Close privacy',
  'privacy.none':
    'No account, no cookies, no cross-site tracking.',
  'privacy.storage':
    'Settings, statistics and progress are saved only in this browser. “{reset}” clears statistics and progress; clearing the site’s data in the browser clears everything.',
  'privacy.mic':
    'Microphone audio is analysed on this device and is never saved or sent.',
  'privacy.hosting':
    'The hosting (Vercel) sees IP addresses and access logs, like any web server.',
  'privacy.analytics':
    'Vercel Web Analytics and Speed Insights count visits and measure loading speed. The data is anonymous (page, referring site, country, browser, system, device type, loading times), with no cookies and nothing that identifies you.',
  'privacy.source':
    'The source code is public:',
  'settings.measure': 'Measure again',
  'settings.singing': 'Singing',
  'settings.tolerance': 'Singing tolerance',
  'settings.toleranceAuto': 'By level',
  'settings.toleranceManual': 'Manual',
  'settings.toleranceHelp': 'Allowed pitch difference in cents. Automatic mode follows the singing level in Intervals and uses {n} cents in Custom and In key.',
  'settings.autoPlay': 'Play the question',
  'settings.autoPlayOn': 'Right away',
  'settings.autoPlayOff': 'On tap',
  'settings.names': 'Interval names',
  'settings.namesShort': 'Short',
  'settings.namesFull': 'Full',
  'settings.melodyCheck': 'Melody answer',
  'settings.melodyCheckOff': 'Last note submits',
  'settings.melodyCheckOn': 'Check button',
  'settings.guide': 'Feedback',
  'settings.guideOn': 'Guided',
  'settings.guideOff': 'Unguided',
};

registerEnglish(dictionary);
