// Applies theme (light/dark) and palette before rendering, to avoid a flash of the wrong colours.
// External file (not inline) so the Content-Security-Policy can stay script-src 'self'.
// The palette ids must match PALETTES in src/logic/palettes.ts.
(function () {
  var theme = 'system';
  var palette = 'sky';
  try {
    var raw = localStorage.getItem('ear-training-intervalli:settings');
    var parsed = raw ? JSON.parse(raw) : null;
    var s = parsed && parsed.settings;
    if (s && typeof s.theme === 'string') theme = s.theme;
    if (s && ['sky', 'lime', 'lemon', 'pink'].indexOf(s.palette) >= 0) palette = s.palette;
  } catch (e) {}
  var root = document.documentElement;
  var dark = theme === 'dark' || (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) root.classList.add('dark');
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.setAttribute('data-palette', palette);
  var icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
  if (icon && palette !== 'sky') icon.setAttribute('href', '/favicon-small-' + palette + '.svg');
})();
