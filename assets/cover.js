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

  /* a link he typed is used only if it is a plain address: a page on the site,
     or an http(s) one. Anything else keeps the link the page already had. */
  function usable(url) {
    if (!url || /\s/.test(url)) return false;
    if (/^javascript:/i.test(url)) return false;
    return /^(https?:\/\/)?[a-z0-9._~\/#?=&%+-]+$/i.test(url);
  }

  function apply(site) {
    if (!site) return;
    document.querySelectorAll('[data-cover-href]').forEach(function (node) {
      var key = node.getAttribute('data-cover-href');
      if (!Object.prototype.hasOwnProperty.call(site, key)) return;
      var value = isPh(site[key]) ? '' : plain(site[key]);
      if (usable(value)) node.setAttribute('href', value);
    });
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
    if (window.SB && window.SB.fileContent) return window.SB.fileContent();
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
    .then(function () { document.documentElement.classList.remove('sb-pending'); })
    .catch(function () { document.documentElement.classList.remove('sb-pending'); });
  /* if the network never answers, the words in the file stand rather than a gap */
  setTimeout(function () { document.documentElement.classList.remove('sb-pending'); }, 3000);
})();
