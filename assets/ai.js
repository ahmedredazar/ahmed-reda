/* DEZN AI — the conversation on ai.html / ai-en.html.
   The browser never holds a model key: it posts to the site's Supabase
   function, which keeps the keys and the counters. */
(function () {
  var form = document.getElementById('ai-form');
  if (!form) return;

  var log = document.getElementById('ai-log');
  var intro = document.getElementById('ai-intro');
  var input = document.getElementById('ai-input');
  var send = document.getElementById('ai-send');
  var modeBtn = document.getElementById('ai-mode');
  var countEl = document.getElementById('ai-count');
  var noteEl = document.getElementById('ai-note');

  var lang = (document.body.getAttribute('data-lang') === 'en') ? 'en' : 'ar';
  var imageMode = false;
  var busy = false;
  var history = [];

  var T = lang === 'en' ? {
    you: 'You', bot: 'DEZN',
    placeholder: 'Write your question…',
    placeholderImage: 'Describe the picture you want…',
    thinking: 'Thinking…',
    drawing: 'Drawing…',
    left: function (n, cap) { return n + ' of ' + cap + ' left today'; },
    usedUp: 'Your allowance for today is used up.',
    siteUp: "Today's allowance for the whole site is used up. It resets tomorrow.",
    net: 'The connection dropped. Try again.',
    empty: 'Write something first.',
    imageFail: 'The picture did not come back. Try again.',
    download: 'Open full size',
    prompt: 'Picture',
    off: 'The chat is not connected yet.',
    keyless: 'Running on the free keyless service — pictures carry a small watermark.'
  } : {
    you: 'انت', bot: 'DEZN',
    placeholder: 'اكتب سؤالك…',
    placeholderImage: 'اوصف الصورة اللي عايزها…',
    thinking: 'بيفكر…',
    drawing: 'بيرسم…',
    left: function (n, cap) { return 'فاضل لك ' + n + ' من ' + cap + ' النهارده'; },
    usedUp: 'وصلت لحد الاستخدام بتاعك النهارده.',
    siteUp: 'خلص رصيد النهارده على الموقع كله، بيتجدد بكره.',
    net: 'النت قطع. جرب تاني.',
    empty: 'اكتب حاجة الأول.',
    imageFail: 'الصورة ماجاتش. جرب تاني.',
    download: 'افتح بالحجم الكامل',
    prompt: 'صورة',
    off: 'الشات لسه ماتوصلش بمفتاح.',
    keyless: 'شغال على الخدمة المجانية من غير مفتاح — الصور عليها علامة صغيرة.'
  };

  /* one id per browser, so the daily allowance follows the visitor and not
     the changing mobile IP */
  function visitor() {
    var k = 'dezn-ai-id', v = null;
    try { v = localStorage.getItem(k); } catch (e) {}
    if (!v) {
      v = 'v-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(16).slice(2));
      try { localStorage.setItem(k, v); } catch (e) {}
    }
    return v.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* the model writes plain text with the odd **bold** and "- " line; that is
     all this needs to render, and nothing it writes can become markup */
  function rich(text) {
    var esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    var lines = esc.split('\n').map(function (line) {
      var bullet = /^\s*[-*•]\s+/.test(line);
      var body = bullet ? line.replace(/^\s*[-*•]\s+/, '') : line;
      body = body
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');
      return bullet ? '<span class="li">' + body + '</span>' : body;
    });
    return lines.join('\n');
  }

  function scrollDown() {
    var last = log.lastElementChild;
    if (last && last.scrollIntoView) last.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }

  function addMsg(who, text) {
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    var wrap = el('div', 'ai-msg ai-' + who);
    wrap.appendChild(el('span', 'ai-who', who === 'user' ? T.you : T.bot));
    var bubble = el('div', 'ai-bubble');
    if (who === 'sys') bubble.textContent = text;
    else bubble.innerHTML = rich(text);
    wrap.appendChild(bubble);
    log.appendChild(wrap);
    scrollDown();
    return bubble;
  }

  function addTyping(label) {
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    var wrap = el('div', 'ai-msg ai-bot');
    wrap.appendChild(el('span', 'ai-who', T.bot));
    var bubble = el('div', 'ai-bubble');
    var dots = el('span', 'ai-typing');
    dots.appendChild(el('span')); dots.appendChild(el('span')); dots.appendChild(el('span'));
    bubble.appendChild(dots);
    wrap.appendChild(bubble);
    log.appendChild(wrap);
    scrollDown();
    return wrap;
  }

  function addImage(src, prompt, isData) {
    var fig = el('figure', 'ai-figure');
    var img = new Image();
    img.alt = prompt || T.prompt;
    img.loading = 'lazy';
    img.src = src;
    fig.appendChild(img);
    var cap = el('figcaption');
    cap.appendChild(el('span', null, prompt ? prompt.slice(0, 90) : ''));
    var a = el('a', null, T.download);
    a.href = src;
    if (isData) a.setAttribute('download', 'dezn-ai.jpg');
    else { a.target = '_blank'; a.rel = 'noopener'; }
    cap.appendChild(a);
    fig.appendChild(cap);
    img.addEventListener('error', function () {
      fig.innerHTML = '';
      fig.appendChild(el('div', 'ai-bubble', T.imageFail));
    });
    var wrap = el('div', 'ai-msg ai-bot');
    wrap.appendChild(el('span', 'ai-who', T.bot));
    wrap.appendChild(fig);
    log.appendChild(wrap);
    scrollDown();
  }

  function setNote(text, warn) {
    if (!noteEl) return;
    noteEl.textContent = text || '';
    noteEl.className = 'ai-count' + (warn ? ' ai-note-off' : '');
  }

  function lock(text) {
    busy = true;
    send.disabled = true;
    input.disabled = true;
    setNote(text, true);
  }

  function unlock() {
    busy = false;
    send.disabled = false;
    input.disabled = false;
  }

  function grow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 160) + 'px';
  }

  function ask(text) {
    if (busy) return;
    var q = (text != null ? text : input.value).trim();
    if (!q) { input.focus(); return; }
    if (!imageMode && history.length > 11) history = history.slice(-10);

    addMsg('user', q);
    input.value = '';
    grow();

    var wait = addTyping();
    busy = true;
    send.disabled = true;

    var body = {
      mode: imageMode ? 'image' : 'chat',
      lang: lang,
      visitor: visitor(),
      prompt: q,
      messages: imageMode ? [] : history.concat([{ role: 'user', content: q }])
    };

    fetch(window.SB.URL + '/functions/v1/dezn-ai', {
      method: 'POST',
      headers: {
        apikey: window.SB.KEY,
        Authorization: 'Bearer ' + window.SB.KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        return { ok: r.ok, status: r.status, data: data };
      });
    }).then(function (res) {
      if (wait.parentNode) wait.parentNode.removeChild(wait);
      var d = res.data || {};

      if (res.ok && d.kind === 'chat' && d.text) {
        addMsg('bot', d.text);
        if (!imageMode) history = history.concat([{ role: 'user', content: q }, { role: 'assistant', content: d.text }]);
        if (d.used && d.caps) setNote(T.left(Math.max(0, d.caps.visitor - d.used.visitor), d.caps.visitor), false);
        if (d.fallback) setNote(T.keyless, false);
        unlock();
        return;
      }

      if (res.ok && d.kind === 'image' && (d.image || d.imageUrl)) {
        addImage(d.image || d.imageUrl, d.prompt || q, !!d.image);
        if (d.used && d.caps) setNote(T.left(Math.max(0, d.caps.visitor - d.used.visitor), d.caps.visitor), false);
        if (d.fallback) setNote(T.keyless, false);
        unlock();
        return;
      }

      var msg = d.message || T.net;
      addMsg('sys', msg);
      if (d.error === 'visitor-cap') lock(T.usedUp);
      else if (d.error === 'site-cap') lock(T.siteUp);
      else if (d.error === 'no-provider') lock(T.off);
      else unlock();
    }).catch(function () {
      if (wait.parentNode) wait.parentNode.removeChild(wait);
      addMsg('sys', T.net);
      unlock();
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (imageMode) ask();
    else ask();
  });

  input.addEventListener('input', grow);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ask();
    }
  });

  if (modeBtn) {
    modeBtn.addEventListener('click', function () {
      imageMode = !imageMode;
      modeBtn.setAttribute('aria-pressed', imageMode ? 'true' : 'false');
      input.placeholder = imageMode ? T.placeholderImage : T.placeholder;
      input.focus();
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.ai-chip'), function (chip) {
    chip.addEventListener('click', function () {
      var q = chip.getAttribute('data-q') || chip.textContent;
      if (chip.getAttribute('data-image') === '1') {
        imageMode = true;
        if (modeBtn) modeBtn.setAttribute('aria-pressed', 'true');
        input.placeholder = T.placeholderImage;
      }
      ask(q);
    });
  });

  grow();
})();
