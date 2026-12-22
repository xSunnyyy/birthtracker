// Blocks first paint on purpose, so the wrong theme never flashes. Its own file so the
// security policy can forbid inline scripts.
;(function () {
  var dark = matchMedia('(prefers-color-scheme: dark)')
  window.applyTheme = function () {
    var choice = 'system'
    try { choice = localStorage.getItem('theme') || 'system' } catch (e) {}
    var theme = choice === 'system' ? (dark.matches ? 'dark' : 'light') : choice
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#071A1F' : '#E6F0EC'
  }
  window.applyTheme()
  dark.addEventListener('change', window.applyTheme)
})()
