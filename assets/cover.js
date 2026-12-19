/* The cover's words belong to him, not to the markup: the publishing page
   writes them into the site record, and this puts them on the landing page.
   Every line is its own field (greeting, name, role, sentence, and in English
   the availability note), so the page keeps the same three steps it was set in.
   If the database and the repo file both fail, nothing here touches the page
   and the copy already written into the HTML stands: the cover is never blank. */
(function () {
  function isPh(x) { return !!(x && typeof x === 'object' && x.ph); }

  /* placeholders never reach the page; a cleared line leaves the page */
  function plain(x) {
    if (x == null) return '';
    if (typeof x === 'string') return x.trim();
    if (typeof x === 'object' && 'v' in x) return typeof x.v === 'string' ? x.v.trim() : '';
    return '';
  }

  function apply(site) {
    if (!site) return;
    document.querySelectorAll('[data-cover]').forEach(function (node) {
      var key = node.getAttribute('data-cover');
      if (!Object.prototype.hasOwnProperty.call(site, key)) return;
      var value = isPh(site[key]) ? '' : plain(site[key]);
      if (value) {
        node.textContent = value;
        node.hidden = false;
      } else {
        node.textContent = '';
        node.hidden = true;
      }
    });
  }

  function fromFile() {
    return fetch('content.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .catch(function () { return null; });
  }

  var fromDb = (window.SB && window.SB.content) ? window.SB.content() : Promise.resolve(null);
  Promise.all([fromDb.catch(function () { return null; }), fromFile()])
    .then(function (out) {
      var db = out[0], file = out[1];
      if (db && db.site) return apply(db.site);
      if (file && file.site) return apply(file.site);
    })
    .catch(function () { /* the written copy stands */ });
})();
