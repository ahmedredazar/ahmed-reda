/* Any credential with a document behind it opens its scan. The link still
   points at the image, so it works with no JS at all; with JS it opens in the
   page instead of leaving the CV. Delegated, because the rows are rendered
   from content.json after load. */
(function () {
  var dlg = document.getElementById('cert-view');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  var img = dlg.querySelector('img');
  var cap = dlg.querySelector('.cap');

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-cert]') : null;
    if (!trigger) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    img.src = trigger.getAttribute('data-img');
    img.alt = trigger.getAttribute('data-caption') || '';
    cap.textContent = trigger.getAttribute('data-caption') || '';
    if (!dlg.open) dlg.showModal();
  });

  dlg.querySelector('.close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
})();
