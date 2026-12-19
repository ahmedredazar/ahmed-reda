/* Night mode: one switch in the header of every page.
   The choice is kept in localStorage and applied by a line in <head> before
   the stylesheet loads, so a page never paints light first and flips. */
(function () {
  var KEY = 'theme';
  var root = document.documentElement;

  function isDark() { return root.getAttribute('data-theme') === 'dark'; }

  function save(t) {
    try { localStorage.setItem(KEY, t); } catch (e) { /* private mode: this visit only */ }
  }

  function labels() {
    var ar = (document.body && document.body.getAttribute('data-lang')) !== 'en';
    return isDark()
      ? { a: ar ? 'الوضع النهاري' : 'Light mode', pressed: 'true' }
      : { a: ar ? 'الوضع الليلي' : 'Dark mode', pressed: 'false' };
  }

  function sync() {
    var l = labels();
    document.querySelectorAll('.theme-btn').forEach(function (b) {
      b.setAttribute('aria-label', l.a);
      b.setAttribute('title', l.a);
      b.setAttribute('aria-pressed', l.pressed);
    });
  }

  function toggle() {
    if (isDark()) {
      root.removeAttribute('data-theme');
      save('light');
    } else {
      root.setAttribute('data-theme', 'dark');
      save('dark');
    }
    sync();
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('.theme-btn');
    if (!b) return;
    ev.preventDefault();
    toggle();
  });

  sync();
})();
