/* The wall is muted by CSS. With a mouse, the plate under the pointer goes live
   on hover. A touch screen has no hover, so the plate nearest the middle of the
   screen is the live one: the wall still breathes as you scroll, and only the
   plate you are looking at comes up to full colour. */
(function () {
  var plates = [];
  var touch = window.matchMedia('(hover: none)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ticking = false;

  function setLive() {
    ticking = false;
    if (!touch.matches || !plates.length) return;
    var mid = window.innerHeight / 2;
    var best = null;
    var bestDist = Infinity;
    plates.forEach(function (p) {
      var r = p.getBoundingClientRect();
      var d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (r.bottom < 0 || r.top > window.innerHeight) d += 100000;
      if (d < bestDist) { bestDist = d; best = p; }
    });
    plates.forEach(function (p) { p.classList.toggle('is-live', p === best); });
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(setLive);
  }

  function init() {
    var wall = document.getElementById('wall');
    if (!wall) return;
    plates = Array.prototype.slice.call(wall.querySelectorAll('.plate'));
    if (reduce.matches) return;
    if (touch.matches) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      setLive();
    }
    touch.addEventListener('change', function () {
      plates.forEach(function (p) { p.classList.remove('is-live'); });
      if (touch.matches) setLive();
    });
  }

  document.addEventListener('content-ready', init);
})();
