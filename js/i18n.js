// i18n groundwork (v89). English only for now; Korean and Japanese wait for real US users (global research Page, 1 Dec 2026).
// New user-facing strings go in STRINGS.en with a stable key and are read through t(). Placeholders are {name}. A missing key
// falls back to English, then to the key itself, so a half-translated table can never blank a screen.
// Not yet extracted: the strings already in older screens; they move here screen by screen as they are touched.
export const LOCALES = ['en'];
export const STRINGS = {
  en: {
    'install.title.ios': 'Put PinWraith on your Home Screen',
    'install.title.prompt': 'Install PinWraith on this phone',
    'install.title.menu': 'Put PinWraith on your Home Screen',
    'install.step.ios1': 'In Safari, tap Share (the square with an arrow).',
    'install.step.ios2': 'Tap Add to Home Screen, then Add.',
    'install.step.prompt1': 'Tap Install. It adds an icon and opens like an app.',
    'install.step.menu1': 'Open your browser menu.',
    'install.step.menu2': 'Tap Install app or Add to Home screen.',
    'install.offline': 'Open PinWraith once with signal. After that it opens at the lanes without signal.',
    'install.saving': 'Saving PinWraith for offline use\u2026',
    'install.ready': 'Saved for offline. It opens without signal from now on.',
    'install.notReady': 'Not saved for offline yet. Keep this page open with signal for a moment.',
    'install.install': 'Install', 'install.notNow': 'Not now', 'install.gotIt': 'Got it',
    'throw.title': 'About your throw (optional)',
    'throw.why': 'Strike line uses these. Leave any blank if you are not sure; you can set them later in Me.',
    'throw.hand': 'Bowling hand', 'throw.right': 'Right', 'throw.left': 'Left',
    'throw.speed': 'Ball speed (mph)', 'throw.rev': 'Rev rate (rpm)',
    'throw.badSpeed': 'Ball speed is a number from {min} to {max} mph.',
    'throw.badRev': 'Rev rate is a whole number from {min} to {max} rpm.',
    'units.label': 'Units',
    'units.why': 'Only what is shown changes. Balls are still saved by the pound and lanes in feet, and backups stay the same.',
  },
};
let locale = 'en';
export const getLocale = () => locale;
export function setLocale(l) { locale = LOCALES.includes(l) ? l : 'en'; return locale; }
export function t(key, vars) {
  const s = (STRINGS[locale] && STRINGS[locale][key]) ?? STRINGS.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
