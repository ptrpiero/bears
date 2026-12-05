// Applica il tema prima del rendering per evitare il lampo di colore.
// File esterno (non inline) così la Content-Security-Policy può restare script-src 'self'.
(function () {
  var theme = 'system';
  try {
    var raw = localStorage.getItem('ear-training-intervalli:settings');
    var parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.settings && typeof parsed.settings.theme === 'string') theme = parsed.settings.theme;
  } catch (e) {}
  var dark = theme === 'dark' || (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.classList.add('dark');
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
})();
