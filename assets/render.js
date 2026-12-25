/* One renderer for the whole site. Every page is a shell; the content comes
   from content.json, so the editor can change anything without touching code.
   Fields written as {"v": "...", "ph": true} are placeholders and are marked. */

(function () {
  /* Arabic is the site's first language; every page declares which one it is
     on <body data-lang>, and the English pages read the mirrored content
     under content.json -> "en". */
  var LANG = (document.body.getAttribute('data-lang') === 'en') ? 'en' : 'ar';
  var EN = LANG === 'en';
  var T = EN ? {
    works: 'Portfolio', projects: 'Projects', contact: 'Contact', allLinks: 'All accounts →', workFor: 'For work and enquiries',
    downloadCv: 'Download CV (PDF)',
    cvMissing: 'No CV file uploaded yet — opens the upload field',
    cvAr: 'Download CV (Arabic)', cvEn: 'Download CV (English)',
    cvMissingAr: 'The Arabic CV is not uploaded yet — opens the upload field',
    cvMissingEn: 'The English CV is not uploaded yet — opens the upload field',
    open: 'Open →',
    imageSlot: 'Image — awaiting file', projectImage: 'Project image — awaiting file',
    bigImage: 'Large image — awaiting your file', hero: 'Main image — awaiting file',
    drawing: 'Drawing — awaiting file', portrait: 'Your portrait — awaiting file',
    temp: 'placeholder', certs: 'Certificates', noProject: 'No project with that name.',
    backAll: '← CV', backWork: '← Projects', backProjects: 'Back to projects', backProject: 'Back to the project', thanks: 'Thank you', loadError: 'Could not load the content. Reload the page.',
    contactTitle: 'Contact', projectsTitle: 'Portfolio',
    gmail: 'Send via Gmail', 
    behance: 'Full project on Behance'
  } : {
    works: 'برتفوليو', projects: 'المشاريع', contact: 'تواصل', allLinks: 'كل الحسابات ←', workFor: 'للعمل والاستفسار',
    downloadCv: 'تحميل السيرة PDF',
    cvMissing: 'ملف السيرة مش مرفوع لسه — بيفتح خانة الرفع',
    cvAr: 'تحميل السيرة (عربي)', cvEn: 'تحميل السيرة (إنجليزي)',
    cvMissingAr: 'ملف السيرة العربي مش مرفوع لسه — بيفتح خانة الرفع',
    cvMissingEn: 'ملف السيرة الإنجليزي مش مرفوع لسه — بيفتح خانة الرفع',
    open: 'افتح ←',
    imageSlot: 'صورة — بانتظار الملف', projectImage: 'صورة المشروع — بانتظار الملف',
    bigImage: 'صورة كبيرة — بانتظار ملفك', hero: 'الصورة الرئيسية — بانتظار الملف',
    drawing: 'رسمة — بانتظار الملف', portrait: 'صورتك — بانتظار الملف',
    temp: 'مؤقت', certs: 'الشهادات', noProject: 'لا يوجد مشروع بهذا الاسم.',
    backAll: '→ السيرة', backWork: '→ المشاريع', backProjects: 'العودة للمشاريع', backProject: 'العودة للمشروع', thanks: 'شكرًا', loadError: 'تعذّر تحميل المحتوى. حدّث الصفحة.',
    contactTitle: 'تواصل', projectsTitle: 'برتفوليو',
    gmail: 'إرسال عبر Gmail', 
    behance: 'المشروع كامل على Behance'
  };
  /* every internal link keeps the reader in the language they are reading */
  function page(name) { return EN ? name.replace('.html', '-en.html') : name; }

  /* a project that has its own page (its own link preview) is linked there;
     anything else keeps the one page that reads the slug out of the query */
  function projHref(p) {
    var own = window.__PROJECT_PAGES || [];
    if (own.indexOf(p.slug) >= 0) return page('project-' + p.slug + '.html');
    return page('project.html') + '?p=' + encodeURIComponent(p.slug);
  }
  /* his name where the header and the foot used to carry the place: the same
     line, in the reader's language, going to that language's contact page */
  function nameLink(text, cls) {
    var a = el('a', cls || 'foot-name', V(text));
    a.href = page('links.html');
    return a;
  }
  /* the copyright line is his name in English, no year, on every page: the
     one line that reads the same in both languages */
  function copyright(site) {
    var d = el('div', 'copy');
    d.appendChild(el('span', null, '\u00a9 '));
    d.appendChild(nameLink(V(site.name_en)));
    return d;
  }
  var DATA = null;

  var V = function (x) { return x && typeof x === 'object' && 'v' in x ? x.v : (x == null ? '' : x); };
  var isPh = function (x) { return !!(x && typeof x === 'object' && x.ph); };
  /* placeholder copy is his to fill in, never something a visitor should read */
  var realText = function (x) {
    if (isPh(x)) return false;
    var value = V(x);
    if (typeof value !== 'string') return typeof value === 'number';
    var text = value.trim();
    return !!text && !/^(?:detailed description|description)\s*[-–—]\s*waiting for your text\b/i.test(text)
      && !/^(?:فقرة الوصف التفصيلي|الوصف)\s*[-–—]\s*(?:تنتظر|ينتظر) نصك/.test(text);
  };

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function mark(node, x) { if (isPh(x)) node.classList.add('ph'); return node; }

  /* Latin words standing inside an Arabic line — "Landscape Design", "Revit",
     "RVT", "PDF" — are isolated, so a line break can never split one in half
     and its brackets stay on the right side. Arabic itself is untouched. */
  var LATIN_RUN = /\(?\s?[A-Za-z0-9]*[A-Za-z][A-Za-z0-9&+.\/'\u2011-]*(?:[ ][A-Za-z0-9&+.\/'\u2011-]+)*\s?\)?/g;

  function field(tag, cls, x) {
    var text = V(x);
    if (EN || !/[A-Za-z]/.test(text) || !/[\u0600-\u06FF]/.test(text)) {
      return mark(el(tag, cls, text), x);
    }
    var node = el(tag, cls, null);
    var last = 0, m;
    LATIN_RUN.lastIndex = 0;
    while ((m = LATIN_RUN.exec(text))) {
      if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
      var raw = m[0];
      var lead = raw.match(/^\s+/);
      var trail = raw.match(/\s+$/);
      if (lead) node.appendChild(document.createTextNode(lead[0]));
      var b = document.createElement('bdi');
      b.setAttribute('dir', 'ltr');
      b.textContent = raw.trim();
      node.appendChild(b);
      if (trail) node.appendChild(document.createTextNode(trail[0]));
      last = m.index + m[0].length;
    }
    if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
    return mark(node, x);
  }

  /* a project that lives somewhere else: a bare domain is fine, it gets the
     scheme; anything that is not a web address is not a link */
  function extUrl(x) {
    var u = String(V(x) || '').trim();
    if (!u) return '';
    if (/^(javascript|data):/i.test(u)) return '';
    if (!/^(https?:)?\/\//i.test(u)) {
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(u)) return '';
      u = 'https://' + u;
    }
    return u;
  }

  function lockup(ar, en) {
    var l = el('span', 'lockup');
    l.appendChild(field('span', 'ar', ar));
    /* his word on the Arabic page: the Arabic name stands alone, without the
       Latin line under it. The English page keeps the pair. */
    if (!EN || !V(en)) return l;
    var lt = el('span', 'lt');
    lt.appendChild(el('span', 'bar'));
    lt.appendChild(field('span', 'en', en));
    l.appendChild(lt);
    return l;
  }


  /* the headline: his name, then the title, the rule and the Latin line —
     a name and a title, not a sentence */
  function identity(site) {
    var box = el('div', 'identity');
    box.appendChild(field('span', 'name', site.name_ar));
    var line = el('span', 'titleline');
    line.appendChild(field('span', 'title', site.title_ar));
    line.appendChild(el('span', 'bar'));
    var en = el('span', 'en');
    en.appendChild(el('span', null, V(site.name_en)));
    if (V(site.role_en)) en.appendChild(el('span', null, ' · ' + V(site.role_en)));
    line.appendChild(en);
    box.appendChild(line);
    return box;
  }

  /* ---- image sizes -------------------------------------------------------
     Every photograph also exists in smaller copies (make-img-variants.py) and
     the manifest in assets/img/variants.js says which. A phone then downloads
     the size it actually shows instead of the full file. */
  var PLATE_SIZES = '(max-width: 640px) 46vw, 30vw';
  var WIDE_SIZES = '(max-width: 900px) 92vw, 90vw';

  /* an upload made through the editor carries its two smaller copies beside
     it (-w800, -w400): the phone then downloads the one it shows */
  function uploadSet(src) {
    if (!/-w1400\.webp$/.test(src)) return null;
    var base = src.replace(/-w1400\.webp$/, '');
    return [[base + '-w400.webp', 400], [base + '-w800.webp', 800], [src, 1400]];
  }

  function setImg(img, src, sizes) {
    img.src = src;
    var list = (window.__IMG_VARIANTS || {})[src] || uploadSet(src);
    if (list && list.length && 'srcset' in img) {
      img.srcset = list.map(function (v) { return v[0] + ' ' + v[1] + 'w'; }).join(', ');
      img.sizes = sizes || WIDE_SIZES;
    }
    img.loading = 'lazy';
    img.decoding = 'async';
    /* a picture that fails is fetched once more before it is given up on:
       a dropped connection must not leave a hole in his work */
    img.addEventListener('error', function () {
      if (img.getAttribute('data-retry')) { img.classList.add('img-missing'); return; }
      img.setAttribute('data-retry', '1');
      var u = img.getAttribute('src') || '';
      img.src = u + (u.indexOf('?') < 0 ? '?' : '&') + 'again=' + Date.now();
    });
    return img;
  }

  function frame(image, label, cls, alt) {
    var f;
    if (image) {
      f = el('div', cls || 'frame');
      var img = setImg(el('img'), image, PLATE_SIZES);
      img.alt = alt || '';
      f.appendChild(img);
    } else {
      f = el('div', (cls ? cls + ' ' : '') + 'frame slot');
      f.appendChild(el('span', 'slot-label', label || T.imageSlot));
    }
    return f;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---- CV as a drawing sheet (direction A) -------------------------------- */

  /* ---- the CV file -------------------------------------------------------
     One behaviour for every CV link on the site. Each link carries the file of
     its own language, whatever page the reader is on; when that file has not
     been uploaded yet the link opens the upload field instead. */
  function cvFile(data, lang) {
    var pdf = (data.cv_pdf || {})[lang];
    return (pdf && V(pdf.url)) ? pdf : null;
  }

  function wireCv(a, data, lang, missingTitle) {
    var pdf = cvFile(data, lang);
    if (!pdf) {
      /* defensive only: the caller does not draw a button without a file */
      a.title = missingTitle;
      a.classList.add('cv-missing');
      a.setAttribute('aria-disabled', 'true');
      return a;
    }
    var name = V(pdf.name) || 'CV.pdf';
    var sep = V(pdf.url).indexOf('?') < 0 ? '?' : '&';
    a.href = V(pdf.url) + sep + 'download=' + encodeURIComponent(name);
    a.setAttribute('download', name);
    /* the file lives on storage, another origin, where the download
       attribute is ignored: pull it in and hand it over as a file, and
       fall back to the plain link if that is not possible */
    a.addEventListener('click', function (ev) {
      if (!window.fetch || !window.URL || !URL.createObjectURL) return;
      ev.preventDefault();
      fetch(V(pdf.url))
        .then(function (res) { if (!res.ok) throw new Error('http'); return res.blob(); })
        .then(function (blob) {
          var href = URL.createObjectURL(blob);
          var x = el('a');
          x.href = href;
          x.download = name;
          document.body.appendChild(x);
          x.click();
          setTimeout(function () { URL.revokeObjectURL(href); if (x.parentNode) x.parentNode.removeChild(x); }, 5000);
        })
        .catch(function () { window.location.href = a.href; });
    });
    return a;
  }

  function renderSection(data, app, id) {
    var list = visibleSections(data);
    var idx = -1, sec = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i] && V(list[i].id) === id) { idx = i; sec = list[i]; break; }
    }
    var wrap = el('div', 'cv-one');
    var back = el('a', 'back');
    back.href = EN ? 'cv-en.html' : 'cv.html';
    var backGo = el('span', 'go', EN ? '\u2190' : '\u2192');
    backGo.setAttribute('aria-hidden', 'true');
    back.appendChild(backGo);
    back.appendChild(document.createTextNode(EN ? ' Back to the CV' : ' رجوع للسيرة'));
    wrap.appendChild(back);
    if (!sec) {
      wrap.appendChild(el('p', null, T.loadError));
      app.appendChild(wrap);
      return;
    }
    var head = el('header', 'cv-section-head');
    head.appendChild(el('span', 'n num', pad(idx + 1)));
    head.appendChild(el('h1', null, V(sec.title)));
    wrap.appendChild(head);
    wrap.appendChild(section(sec, idx, { noTitle: true, noNumber: true, link: false, full: true }));
    app.appendChild(wrap);
    document.title = V(sec.title) + (EN ? ' \u2014 Ahmed Reda' : ' \u2014 \u0623\u062d\u0645\u062f \u0631\u0636\u0627');
  }

  function renderSheet(data, app) {
    var site = data.site;

    var hero = el('section', 'cv-hero');
    var left = el('div');
    left.appendChild(identity(site));

    /* the CV files are reached from the foot of the sheet, under the
       portfolio band: the bar carries the name, the nav and the language
       switch only */

    var aside = el('div', 'aside');
    if (site.hero_note_ar) aside.appendChild(field('p', null, site.hero_note_ar));
    if (site.avail_ar) aside.appendChild(field('span', 'avail', site.avail_ar));
    hero.appendChild(left);
    hero.appendChild(aside);
    app.appendChild(hero);

    var grid = el('div', 'cv-grid');
    var cols = [el('div'), el('div')];
    var shown = visibleSections(data);
    var split = Math.ceil(shown.length / 2);
    shown.forEach(function (s, i) { cols[i < split ? 0 : 1].appendChild(section(s, i)); });
    grid.appendChild(cols[0]);
    grid.appendChild(cols[1]);
    app.appendChild(grid);

    app.appendChild(worksCta(data));
    app.appendChild(sheetFoot(site));
  }

  /* ---- the contact lines -------------------------------------------------
     Everything he adds from the publishing page under «التواصل»: a phone, a
     second address, a link. Each one shows a small label and the value; the
     site email keeps its own field and stays the first line. */
  function contactList() {
    var all = (window.__content && window.__content.contacts) || [];
    return all.filter(function (c) { return c && V(c.value); });
  }

  function contactLabel(c) {
    return EN ? (V(c.label_en) || V(c.label_ar)) : (V(c.label_ar) || V(c.label_en));
  }

  function contactLine(c) {
    var wrap = el('div', 'c-item');
    var label = contactLabel(c);
    if (label) wrap.appendChild(el('span', 'lbl', label));
    var val = el('p', 'val');
    if (V(c.url)) {
      var a = el('a');
      a.href = V(c.url);
      if (/^https?:/i.test(V(c.url))) { a.target = '_blank'; a.rel = 'noopener'; }
      a.appendChild(field('span', null, c.value));
      val.appendChild(a);
    } else {
      val.appendChild(field('span', null, c.value));
    }
    wrap.appendChild(val);
    return wrap;
  }

  /* the board keeps its contact in one compact line */
  function contactInline() {
    var frag = document.createDocumentFragment();
    contactList().forEach(function (c) {
      var label = contactLabel(c);
      frag.appendChild(document.createTextNode(' \u00b7 '));
      if (label) frag.appendChild(el('span', 'lbl', label + ': '));
      frag.appendChild(field('span', null, c.value));
    });
    return frag;
  }

  /* "3ds Max, Corona Renderer & V-Ray – ثري دي ماكس" -> {en: .., ar: ..} */
  function splitPair(str) {
    var parts = V(str).split(/\s+[\u2013\u2014-]\s+/);
    if (parts.length < 2) return null;
    var ar = '', en = '';
    parts.forEach(function (p) {
      if (/[\u0600-\u06FF]/.test(p)) ar += (ar ? ' ' : '') + p;
      else en += (en ? ' ' : '') + p;
    });
    if (!ar || !en) return null;
    return { ar: ar, en: en };
  }

  /* every section heading opens its own page: the same sheet, one section
     standing on it, so a long CV reads one part at a time on a phone */
  /* the sections he hides in the publishing page stay out of the sheet and
     out of the numbering, so 01, 02, 03 keep running without a gap */
  function visibleSections(data) {
    return (data.sections || []).filter(function (s) { return s && !s.hidden; });
  }

  /* only the sections that own a page in the repo open one: a section he
     adds later lives on the sheet until it has a page of its own */
  var PAGED = { about: 1, education: 1, experience: 1, services: 1, certs: 1,
                tools: 1, langs: 1, strengths: 1, contact: 1, courses: 1 };

  function sectionHref(s) {
    return (EN ? 'cv-en-' : 'cv-') + V(s.id) + '.html';
  }


  /* ---- course marks ------------------------------------------------------
     The programs' own logos, held to one weight: greyed and slightly faded so
     the list reads as a set instead of a row of brands, colour coming back
     when the line is under the pointer. Landscape and interior design have no
     vendor logo, so they get a flat mark of the same weight (a tree, a chair). */
  var COURSE_LOGOS = {
    max: 'assets/icons/3dsmax.png?v=4',
    corona: 'assets/icons/corona.svg?v=2',
    vray: 'assets/icons/vray.svg?v=2',
    revit: 'assets/icons/revit.svg?v=2',
    bim: 'assets/icons/autodesk.svg?v=2',  /* drawn in black: turned over on the dark page */
    photoshop: 'assets/icons/photoshop.png?v=2',
    interior: 'assets/icons/interior.png?v=1'
  };
  var MONO = { bim: 1, interior: 1 };
  var COURSE_MARKS = {
    interior: '<path d="M6.4 10.2V8.1a2.2 2.2 0 0 1 2.2-2.2h6.8a2.2 2.2 0 0 1 2.2 2.2v2.1h1.1a1.5 1.5 0 0 1 1.5 1.5v5.4h-2v-2.2H5.8v2.2h-2v-5.4a1.5 1.5 0 0 1 1.5-1.5Zm2 0h7.2V8.4H8.4Z" fill="currentColor"/>',
    landscape: '<path d="M12 2.4 6.6 9.6h3.1l-4 5.6h12.6l-4-5.6h3.1Z" fill="currentColor"/><rect x="11" y="15.2" width="2" height="4.4" fill="currentColor"/><rect x="8.6" y="19" width="6.8" height="1.8" rx="0.9" fill="currentColor"/>'
  };

  /* the software line names programs, so each name gets the program's own
     logo, held to the same grey weight as the course marks */
  var TOOL_LOGOS = [
    { re: /revit|ريفي/i, src: 'assets/icons/revit.svg?v=2', short: ['Revit', 'ريفيـت'] },
    { re: /3ds\s*max|ثري دي ماكس/i, src: 'assets/icons/3dsmax.png?v=4', short: ['3ds Max', 'ثري دي ماكس'] },
    { re: /corona|كورونا/i, src: 'assets/icons/corona.svg?v=2', short: ['Corona', 'كورونا'] },
    { re: /v-?ray|فيري|في راي/i, src: 'assets/icons/vray.svg?v=2', short: ['V-Ray', 'في راي'] },
    { re: /lumion|لومي/i, src: 'assets/icons/lumion.svg?v=1', dark: 'assets/icons/lumion-dark.svg?v=1', wide: true, nolabel: true, short: ['Lumion', 'لوميـون'] },
    { re: /photoshop|فوتوشوب/i, src: 'assets/icons/photoshop.png?v=2', short: ['Photoshop', 'فوتوشوب'] },
    { re: /illustrator|إليستريتور/i, src: 'assets/icons/illustrator.svg?v=1', short: ['Illustrator', 'إليستريتور'] },
    { re: /autocad|أوتوكاد/i, src: 'assets/icons/autocad.svg?v=1', dark: 'assets/icons/autocad-dark.svg?v=1', wide: true, nolabel: true, short: ['AutoCAD', 'أوتوكاد'] },
    { re: /nano\s*banana|نانو/i, src: 'assets/icons/nano-banana.svg?v=1', short: ['Nano Banana', 'نانو بانانا'] }
  ];

  function toolHit(name) {
    for (var i = 0; i < TOOL_LOGOS.length; i++) {
      if (TOOL_LOGOS[i].re.test(name)) return TOOL_LOGOS[i];
    }
    return null;
  }

  function toolMark(name) {
    var box = el('span', 'c-ico');
    box.setAttribute('aria-hidden', 'true');
    var hit = toolHit(name);
    if (!hit) return box;
    var img = el('img', (hit.wide ? 'logo wide' : 'logo') + (hit.dark ? ' only-light' : ''));
    img.src = hit.src;
    img.alt = '';
    img.width = 20;
    img.height = 20;
    img.loading = 'lazy';
    img.decoding = 'async';
    box.appendChild(img);
    /* a mark drawn in a dark colour would sink into the dark page, so it has
       a light twin that only the dark theme shows */
    if (hit.dark) {
      var alt = el('img', (hit.wide ? 'logo wide' : 'logo') + ' only-dark');
      alt.src = hit.dark;
      alt.alt = '';
      alt.width = 20;
      alt.height = 20;
      alt.loading = 'lazy';
      alt.decoding = 'async';
      box.appendChild(alt);
    }
    return box;
  }

  function courseKeys(it) {
    var set = V(it && it.icon);
    if (set) return set.split(/[ ,]+/).filter(function (k) { return COURSE_LOGOS[k] || COURSE_MARKS[k]; });
    var n = (V(it && it.name) || '').toLowerCase();
    var out = [];
    if (/3ds|max|ماكس/.test(n)) out.push('max');
    if (/corona|كورونا/.test(n)) out.push('corona');
    if (/v-ray|vray|فيري/.test(n)) out.push('vray');
    if (/revit|family|عائل|ريفي/.test(n)) out.push('revit');
    if (/bim|building information|معلومات البناء/.test(n)) out.push('bim');
    if (/photoshop|فوتوشوب/.test(n)) out.push('photoshop');
    if (/لاندسكيب|landscape|تنسيق المواقع/.test(n)) out.push('landscape');
    else if (/داخلي|خارجي|interior|exterior/.test(n)) out.push('interior');
    return out.length ? out : ['bim'];
  }

  function courseMark(it) {
    var box = el('span', 'c-ico');
    box.setAttribute('aria-hidden', 'true');
    courseKeys(it).forEach(function (key) {
      if (COURSE_LOGOS[key]) {
        var img = el('img', MONO[key] ? 'logo mono' : 'logo');
        img.src = COURSE_LOGOS[key];
        img.alt = '';
        img.width = 20;
        img.height = 20;
        img.loading = 'lazy';
        img.decoding = 'async';
        box.appendChild(img);
        return;
      }
      var g = el('span', 'glyph');
      g.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + COURSE_MARKS[key] + '</svg>';
      box.appendChild(g);
    });
    return box;
  }

  /* the same section in the other language, used where a page shows the pair */
  function otherName(secId, idx) {
    if (!DATA || !DATA.en || EN) return '';
    var list = (DATA.en.sections || []).filter(function (x) { return x.id === secId; });
    var items = (list[0] && list[0].items) || [];
    return items[idx] ? V(items[idx].name) : '';
  }

  function section(s, i, opts) {
    opts = opts || {};
    var sec = el('section', 'sec');
    if (!opts.noNumber) sec.appendChild(el('span', 'n num', pad(i + 1)));
    var box = el('div');
    if (!opts.noTitle) {
      var h2 = el('h2');
      if (opts.link === false || !PAGED[V(s.id)]) {
        h2.appendChild(document.createTextNode(V(s.title)));
      } else {
        var secLink = el('a', 'sec-open');
        secLink.href = sectionHref(s);
        secLink.appendChild(document.createTextNode(V(s.title)));
        var secGo = el('span', 'go', EN ? '\u2192' : '\u2190');
        secGo.setAttribute('aria-hidden', 'true');
        secLink.appendChild(secGo);
        h2.appendChild(secLink);
      }
      box.appendChild(h2);
    }
    var body = el('div', 'body');
    if (s.id === 'contact') body.id = 'contact';

    /* the section page carries the longer text he writes in the publishing
       page; the sheet keeps the short version. No text, same page as before. */
    var detail = [];
    if (opts.full && s.detail) {
      var rawDetail = Array.isArray(s.detail) ? s.detail : String(V(s.detail)).split(/\n\s*\n/);
      rawDetail.forEach(function (p) { if (realText(p)) detail.push(V(p)); });
    }
    if (detail.length && s.kind !== 'text') {
      var prose = el('div', 'detail-prose');
      detail.forEach(function (p) { prose.appendChild(field('p', null, p)); });
      body.appendChild(prose);
    }

    if (s.kind === 'text') {
      if (s.id === 'tools') {
        /* one row per program, its logo beside the name */
        var names = [];
        (s.body || []).filter(realText).forEach(function (p) {
          String(V(p)).split(/\s*[–—]\s*/).forEach(function (n) { if (V(n)) names.push(V(n)); });
        });
        /* on the CV sheet the programs sit side by side, five to a row;
           the section page keeps one to a line */
        var sheet = document.body.getAttribute('data-view') === 'cv';
        /* on the sheet the programs sit side by side, five to a row */
        var toolBox = sheet ? el('div', 'tool-grid') : body;
        names.forEach(function (n) {
          var hit = toolHit(n);
          var toolRow = el('div', 'item course tool');
          /* on the sheet the programs are named only; the logos belong to the
             software page */
          if (!sheet) toolRow.appendChild(toolMark(n));
          /* a wordmark logo already says the name, so it is not written twice */
          /* with no logo on the sheet every program is written out, including
             the two whose wordmark used to carry the name */
          if (sheet || !(hit && hit.nolabel)) {
            /* in the grid the program's own short name keeps the label on one line */
            var label = (sheet && hit && hit.short) ? hit.short[EN ? 0 : 1] : n;
            toolRow.appendChild(field('span', 'name', label));
            if (sheet) toolRow.setAttribute('title', n);
          } else toolRow.setAttribute('aria-label', n);
          toolBox.appendChild(toolRow);
        });
        if (sheet) body.appendChild(toolBox);
      } else if (detail.length) detail.forEach(function (p) { body.appendChild(field('p', null, p)); });
      else (s.body || []).filter(realText).forEach(function (p) { body.appendChild(field('p', null, p)); });
    } else if (s.kind === 'items') {
      (s.items || []).forEach(function (it, ii) {
        /* a service reads as a numbered entry: the number in the margin, the
           name, the line under it, then his description line */
        if (s.id === 'services') {
          /* the sheet carries the four names alone; the line under each name
             and his description live on the services page, one level in */
          var onSheet = document.body.getAttribute('data-view') === 'cv';
          var svc = el('div', 'item svc');
          svc.appendChild(el('span', 'n num', pad(ii + 1)));
          var svcBody = el('div', 'svc-body');
          var svcName = field('span', 'name', V(it.name));
          /* the services page pairs his Arabic name with the English one on the
             same line, so the reader sees both names at once. A trailing
             parenthetical that the English name already spells out is dropped
             there rather than said twice. */
          if (!onSheet && !EN) {
            var other = otherName(s.id, ii);
            var arName = V(it.name);
            if (other) {
              var par = arName.match(/\s*\(([^)]+)\)\s*$/);
              if (par && other.toLowerCase().indexOf(par[1].toLowerCase()) > -1) {
                arName = arName.slice(0, par.index).trim();
                svcName.textContent = arName;
              }
              svcName.appendChild(el('span', 'nm-sep', ' | '));
              svcName.appendChild(field('span', 'nm-en', other));
            }
          }
          svcBody.appendChild(svcName);
          if (!onSheet) {
            if (V(it.when)) svcBody.appendChild(field('span', 'svc-sub', V(it.when)));
            if (V(it.note)) svcBody.appendChild(field('p', 'svc-line', V(it.note)));
          }
          svc.appendChild(svcBody);
          body.appendChild(svc);
          return;
        }
        var isCourse = s.id === 'courses';
        /* the experience lines are plain body lines: same size, weight and
           rhythm as the About and strengths paragraphs next to them */
        var isPlain = s.id === 'experience';
        var row = el('div', isCourse ? 'item course' : (isPlain ? 'item plain' : 'item'));
        if (isCourse) row.appendChild(courseMark(it));
        /* a course is written as one line, English – Arabic. The column is
           too narrow to hold the pair on one row without breaking a phrase
           in half, so each part gets its own line: his language first, the
           other one under it, small and quiet. */
        var pair = isCourse ? splitPair(it.name) : null;
        if (pair) {
          var pairBox = el('span', 'name');
          pairBox.appendChild(field('span', 'c-p', EN ? pair.en : pair.ar));
          pairBox.appendChild(field('span', 'c-s', EN ? pair.ar : pair.en));
          row.appendChild(pairBox);
        } else {
          row.appendChild(field('span', 'name', it.name));
        }
        if (it.when) row.appendChild(field('span', 'when', it.when));
        if (it.note) {
          var noteEl = el('span', 'note', V(it.note));
          /* a note with a gallery behind it reads as a link, and opens it
             in a new tab so the CV stays where it is */
          if (it.note_url) {
            noteEl.textContent = '';
            var noteLink = el('a', null, V(it.note) + ' ');
            noteLink.href = V(it.note_url);
            noteLink.target = '_blank';
            noteLink.rel = 'noopener noreferrer';
            var noteArr = el('span', 'arr', EN ? '\u2192' : '\u2190');
            noteArr.setAttribute('aria-hidden', 'true');
            noteLink.appendChild(noteArr);
            noteEl.appendChild(noteLink);
          }
          row.appendChild(noteEl);
        }
        body.appendChild(row);
      });
    } else if (s.kind === 'groups') {
      /* one block with two titled parts: the experience lines, then the
         strengths, each under its own small heading */
      (s.groups || []).forEach(function (g) {
        if (V(g.title)) body.appendChild(el('h3', 'sub', V(g.title)));
        (g.items || []).forEach(function (it) {
          var row = el('div', 'item');
          row.appendChild(field('span', 'name', it.name));
          body.appendChild(row);
        });
      });
    } else if (s.kind === 'pairs') {
      var dl = el('dl');
      (s.items || []).forEach(function (it) {
        var row = el('div');
        row.appendChild(field('dt', null, it.k));
        row.appendChild(field('dd', null, it.v));
        dl.appendChild(row);
      });
      body.appendChild(dl);
    } else if (s.kind === 'certs') {
      body.appendChild(certList());
    } else if (s.kind === 'contact') {
      body.appendChild(emailLine(window.__content.site.email));
      contactList().forEach(function (c) { body.appendChild(contactLine(c)); });
      body.appendChild(moreLinks());
    }
    box.appendChild(body);
    sec.appendChild(box);
    return sec;
  }

  var _email = '';
  function data_site_email() { return _email; }

  /* the address is the button: it reads as the email address and opens a
     Gmail compose window with it filled in, because a visitor with no desktop
     mail client gets nothing from a mailto link. */
  function gmailHref(mail) {
    return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(V(mail));
  }

  function emailLine(mail) {
    var wrap = el('div', 'email-line');
    var addr = el('p', 'addr');
    var m = el('a', null, V(mail));
    m.href = gmailHref(mail);
    m.target = '_blank';
    m.rel = 'noopener noreferrer';
    m.title = T.gmail;
    addr.appendChild(m);
    wrap.appendChild(addr);
    return wrap;
  }

  function moreLinks() {
    var site = (window.__content && window.__content.site) || {};
    var a = el('a', 'more-links', V(site.all_links) || T.allLinks);
    a.href = page('links.html');
    return a;
  }

  /* the parts of a certificate line that actually have words in them */
  function certCaption(c) {
    return [V(c.title), V(c.issuer), V(c.year)].filter(function (x) { return x && String(x).trim(); }).join(' · ');
  }

  function certList() {
    var wrap = el('div', 'certs');
    (window.__content.certs || []).forEach(function (c) {
      /* the frame is in every row at the same size: the scan when there is
         one, the site's own reserved-slot sheet when there is not */
      var hasScan = !!(c.image && String(V(c.image)).trim());
      var a = hasScan ? el('a', 'cert') : el('div', 'cert reserved');
      if (hasScan) {
        a.href = c.image;
        a.setAttribute('data-cert', '');
        a.setAttribute('data-img', c.image);
      }
      a.setAttribute('data-caption', certCaption(c));
      var thumb = el('span', 'thumb');
      var img = setImg(el('img'), hasScan ? c.image : 'assets/cert/placeholder.svg', '(max-width: 640px) 30vw, 12vw');
      img.alt = '';
      thumb.appendChild(img);
      a.appendChild(thumb);
      a.appendChild(field('span', 't', c.title));
      var m = el('span', 'm');
      m.appendChild(field('span', null, c.issuer));
      if (V(c.year)) {
        m.appendChild(document.createTextNode(' · '));
        m.appendChild(field('span', null, c.year));
      }
      a.appendChild(m);
      wrap.appendChild(a);
    });
    return wrap;
  }

  /* one band: the word at the reading edge, the same word as a small link with
     an arrow at the other end. No count on it, just the word. */
  function bandRow(href, label) {
    var a = el('a', 'works-cta');
    a.href = href;
    var lead = el('span', 'lead');
    lead.appendChild(el('span', 't', label));
    a.appendChild(lead);
    /* the arrow points the way the reader moves: into the page in English,
       back out of it in Arabic */
    a.appendChild(el('span', 'go', EN ? label + ' \u2192' : label + ' \u2190'));
    return a;
  }

  function worksCta(data) {
    var wrap = el('div', 'works-end');
    /* projects, then the wall, then contact: three bands in the same shape */
    wrap.appendChild(bandRow(page('project.html') + '?p=graduation', T.projects));
    wrap.appendChild(bandRow(page('work.html'), T.works));
    wrap.appendChild(bandRow(page('links.html'), T.contact));

    /* the same link again for each CV file, right under the band: one for the
       Arabic CV and one for the English, whatever language is being read */
    var row = el('div', 'cv-dl');
    [[ 'ar', T.cvAr, T.cvMissingAr ], [ 'en', T.cvEn, T.cvMissingEn ]].forEach(function (it) {
      /* no file published for this language: no button. A control that walks
         the reader into the publishing page is not a download. */
      if (!cvFile(data, it[0])) return;
      var link = el('a', 'cv-dl-link');
      link.appendChild(el('span', null, it[1]));
      link.appendChild(el('span', 'arr', '\u2193'));
      wireCv(link, data, it[0], it[2]);
      row.appendChild(link);
    });
    if (row.children.length) wrap.appendChild(row);
    return wrap;
  }

  /* his own hand, signed once at the foot of the sheet: full ink, upright,
     centred in the space between the work rule and the contact block */
  /* the signature and the copyright as one pair. The pair is laid out left to
     right, so the line cannot slide to the other side of the page when the
     language changes, and it is centred, so it cannot drift with the width
     either: the same place on every page, in both languages. */
  function footTail(site) {
    var tail = el('div', 'foot-tail');
    tail.appendChild(signatureBlock());
    var legal = el('div', 'legal');
    legal.appendChild(copyright(site));
    tail.appendChild(legal);
    return tail;
  }

  function signatureBlock() {
    var box = el('div', 'foot-sign');
    var sg = el('img', 'signature');
    sg.src = 'assets/signature.svg';
    sg.alt = '';
    sg.width = 1074;
    sg.height = 467;
    sg.decoding = 'async';
    box.appendChild(sg);
    return box;
  }

  /* the CV's foot is the mark and the line, nothing else: the contact block
     that used to sit here repeated what the sheet already says above */
  function sheetFoot(site) {
    var f = el('footer', 'sheet-foot');
    f.appendChild(footTail(site));
    return f;
  }

  /* ---- CV on the board (direction B) -------------------------------------- */

  function renderBoard(data, app) {
    var site = data.site;
    var panel = el('section', 'cv-panel');
    panel.appendChild(frame(null, T.bigImage));
    panel.appendChild(el('div', 'scrim'));

    var inner = el('div', 'panel-inner');
    var me = el('div', 'me');
    me.appendChild(identity(site));
    var avail = el('span', 'avail');
    avail.appendChild(field('span', null, site.avail_ar));
    me.appendChild(avail);
    inner.appendChild(me);

    var right = el('div');
    var mini = el('div', 'cv-mini');
    data.sections.forEach(function (s) {
      if (s.kind === 'text' || s.kind === 'certs') return;
      var row = el('section');
      row.appendChild(el('h2', null, s.title));
      var p2 = el('p');
      if (s.kind === 'items') {
        p2.textContent = (s.items || []).map(function (i) { return V(i.name); }).join(' · ');
      } else if (s.kind === 'pairs') {
        p2.className = 'keys';
        (s.items || []).forEach(function (i) { p2.appendChild(field('span', null, i.k)); });
      } else if (s.kind === 'contact') {
        p2.appendChild(field('span', null, site.email));
        p2.appendChild(contactInline());
        p2.appendChild(moreLinks());
        p2.id = 'contact';
      }
      row.appendChild(p2);
      mini.appendChild(row);
    });
    if ((window.__content.certs || []).length) {
      var crow = el('section');
      crow.appendChild(el('h2', null, T.certs));
      var cp = el('p');
      window.__content.certs.forEach(function (c, i) {
        if (i) cp.appendChild(document.createTextNode(' · '));
        var hasScan = !!(c.image && String(V(c.image)).trim());
        var a = hasScan ? el('a', 'cert-link', V(c.title)) : el('span', 'cert-link cert-plain', V(c.title));
        if (hasScan) {
          a.href = c.image;
          a.setAttribute('data-cert', '');
          a.setAttribute('data-img', c.image);
        }
        a.setAttribute('data-caption', certCaption(c));
        cp.appendChild(a);
      });
      crow.appendChild(cp);
      mini.appendChild(crow);
    }
    right.appendChild(mini);

    var tw = el('a', 'to-works');
    tw.href = page('work.html');
    tw.appendChild(el('span', 't', T.works));
    tw.appendChild(el('span', 'num', pad(wallProjects(data).length) + ' — ' + T.open));
    right.appendChild(tw);
    inner.appendChild(right);

    panel.appendChild(inner);
    app.appendChild(panel);
  }

  /* ---- the wall ----------------------------------------------------------- */

  /* the wall shows work, not slots: a project with no image waits off the wall */
  function wallProjects(data) {
    var hidden = data.hidden || [];
    return (data.projects || []).filter(function (p) {
      return !!V(p.hero) && hidden.indexOf(p.slug) < 0;
    });
  }

  /* the graduation project is reached from the header, so it keeps its own
     page and stays off the wall */
  var WALL_OFF = ['graduation'];
  function wallList(data) {
    return wallProjects(data).filter(function (p) { return WALL_OFF.indexOf(p.slug) < 0; });
  }

  /* the block under a plate on the wall: the same head a project page carries
     — the name in the display face, the small line under it with the way back,
     the type and the year, and the rule — so a project he adds reads the same
     on the wall and on its own page */
  function plateHead(p) {
    var head = el('div', 'proj-head plate-head');
    var nameLink = el('a', 'proj-title-link');
    nameLink.href = projHref(p);
    nameLink.appendChild(lockup(p.ar, p.en));
    head.appendChild(nameLink);

    /* the line carries what the project is and when, and the way into the
       page that has room for its facts: the area, the place, the style */
    var row = el('div', 'proj-row');
    var more = el('a', 'back proj-more', EN ? 'Project details' : 'تفاصيل المشروع');
    more.href = detailsHref(p);
    row.appendChild(more);
    var meta = el('div', 'meta');
    /* a slot he has not filled in stays off the line: a dash is not a detail */
    if (V(p.kind) && V(p.kind).trim() !== '—') meta.appendChild(field('span', null, p.kind));
    if (V(p.year) && V(p.year).trim() !== '—') meta.appendChild(field('span', 'num', p.year));
    row.appendChild(meta);
    head.appendChild(row);
    return head;
  }

  function renderWall(data, app) {
    var intro = el('div', 'wall-intro');
    intro.appendChild(el('h1', null, T.projectsTitle));
    intro.appendChild(el('span', 'count num', pad(wallList(data).length)));
    app.appendChild(intro);
    app.classList.add('wall-page');

    var wall = el('div', 'wall');
    wall.id = 'wall';
    wallList(data).forEach(function (p, i) {
      var a = el('a', 'plate');
      a.href = projHref(p);
      /* the wall carries the image alone; the name belongs to the project page */
      a.setAttribute('aria-label', V(p.ar));
      var shot = frame(p.hero, T.projectImage, 'frame', V(p.ar));
      a.appendChild(shot);
      a.appendChild(el('div', 'veil'));
      /* the plate and its head are one entry on the wall */
      var item = el('div', 'wall-item');
      item.appendChild(a);
      item.appendChild(plateHead(p));
      wall.appendChild(item);
    });
    app.appendChild(wall);

    var foot = el('footer', 'wall-foot');
    foot.appendChild(footTail(data.site));
    app.appendChild(foot);
  }

  /* the page that has room for a project's facts */
  function detailsHref(p) {
    return page('details.html') + '?p=' + encodeURIComponent(p.slug);
  }

  /* ---- one project's details ---------------------------------------------- */
  /* the facts he writes on the publishing page, each on its own line: the
     type first, then whatever he filled in. Nothing is invented and nothing
     empty is printed. */
  var FACT_FIRST = ['النوع', 'Type', 'المساحة', 'Area', 'المكان', 'Place', 'الموقع', 'Location', 'الاستايل', 'Style', 'الطراز', 'الأرض'];

  function factRows(p) {
    var rows = (p.facts || []).filter(function (f) {
      return f && realText(f.v) && V(f.v).trim() !== '—';
    });
    function rank(f) {
      var k = String(V(f.k) || '').trim();
      for (var i = 0; i < FACT_FIRST.length; i++) if (k === FACT_FIRST[i]) return i;
      return FACT_FIRST.length;
    }
    return rows.map(function (f, i) { return { f: f, i: i }; })
      .sort(function (a, b) { var ra = rank(a.f), rb = rank(b.f); return ra === rb ? a.i - b.i : ra - rb; })
      .map(function (x) { return x.f; });
  }

  function renderDetails(data, app) {
    var slug = new URLSearchParams(location.search).get('p');
    var p = (data.projects || []).filter(function (x) { return x.slug === slug; })[0];
    if (!p) {
      document.title = T.noProject.replace(/\.$/, '') + ', ' + V(data.site.name_ar);
      var gone = el('div', 'proj-head proj-bar');
      var gb = el('a', 'back', T.backWork);
      gb.href = page('work.html');
      gone.appendChild(gb);
      app.appendChild(gone);
      app.appendChild(el('p', 'thanks', T.noProject));
      return;
    }
    document.title = V(p.ar) + ' — ' + V(data.site.name_ar);
    app.classList.add('details-page');

    var head = el('div', 'proj-head proj-bar');
    head.appendChild(lockup(p.ar, p.en));
    var row = el('div', 'proj-row');
    var back = el('a', 'back', T.backProjects);
    back.href = page('work.html');
    row.appendChild(back);
    var meta = el('div', 'meta');
    if (V(p.kind)) meta.appendChild(field('span', null, p.kind));
    if (V(p.year)) meta.appendChild(field('span', 'num', p.year));
    row.appendChild(meta);
    head.appendChild(row);
    app.appendChild(head);

    var rows = factRows(p);
    if (rows.length) {
      var wrap = el('div', 'proj-body details-body');
      var dl = el('dl', 'details-list');
      rows.forEach(function (f) {
        var line = el('div', 'details-line');
        line.appendChild(el('dt', null, V(f.k)));
        line.appendChild(field('dd', null, f.v));
        dl.appendChild(line);
      });
      wrap.appendChild(dl);
      app.appendChild(wrap);
    }

    /* the language switch and the nav both point at this same project */
    var lg = document.querySelector('.sheet-head a.lang');
    if (lg) lg.href = (EN ? 'details.html' : 'details-en.html') + location.search;
    var navP = document.querySelector('.sheet-head nav a[data-projects]');
    if (navP) {
      Array.prototype.forEach.call(document.querySelectorAll('.sheet-head nav a[aria-current]'), function (a) {
        if (a !== navP) a.removeAttribute('aria-current');
      });
      navP.setAttribute('aria-current', 'page');
    }

    /* and the page keeps its way onto the project itself */
    var next = el('div', 'details-next');
    var toProj = el('a', 'back', T.backProject);
    toProj.href = projHref(p);
    next.appendChild(toProj);
    app.appendChild(next);
  }

  /* ---- the order the accounts sit in --------------------------------------
     Grouped by what the account is, not by the order he happened to add it:
     social first, then the messaging apps, then the numbers he takes calls on,
     then the professional profiles, then the mail addresses. The rank is the
     icon, which is the same in both languages; inside a group the handle
     decides, and the handle is the same number or user name on the Arabic and
     the English page. That is why a row the publishing page created with a
     generated id still lands in its own group. An account with an icon this
     list does not know keeps its place at the end. */
  var ICON_ORDER = ['instagram', 'facebook', 'threads', 'snapchat', 'bluesky',
                    'whatsapp', 'telegram', 'phone',
                    'linkedin', 'behance', 'gmail', 'proton'];

  function orderedLinks(links) {
    return (links || []).map(function (l, i) { return { l: l, i: i }; })
      .sort(function (a, b) {
        var ra = ICON_ORDER.indexOf(a.l && a.l.icon);
        var rb = ICON_ORDER.indexOf(b.l && b.l.icon);
        if (ra < 0) ra = ICON_ORDER.length;
        if (rb < 0) rb = ICON_ORDER.length;
        if (ra !== rb) return ra - rb;
        /* inside a group his own name decides, so «WhatsApp» stays before
           «WhatsApp 2» in both languages and «اتصال» before «اتصال ٢». The
           names are parallel in the two languages, so the two pages agree. */
        var na = String((a.l && a.l.name) || '');
        var nb = String((b.l && b.l.name) || '');
        if (na !== nb) return na < nb ? -1 : 1;
        var ha = String((a.l && a.l.handle) || '');
        var hb = String((b.l && b.l.handle) || '');
        return ha === hb ? a.i - b.i : (ha < hb ? -1 : 1);
      })
      .map(function (x) { return x.l; });
  }

  function renderLinks(data, app) {
    var head = el('div', 'links-head');
    head.appendChild(el('h1', null, T.contactTitle));
    app.appendChild(head);

    /* his portrait above the accounts, with the name under it */
    var por = el('div', 'links-portrait');
    var face = frame(V(data.site.portrait) || null, T.portrait, 'portrait');
    por.appendChild(face);
    por.appendChild(el('span', 'portrait-name', V(data.site.portrait_name_ar) || 'مهندس أحمد رضا'));
    app.appendChild(por);

    var grid = el('div', 'social-grid');
    orderedLinks(data.links).forEach(function (l) {
      /* a slot he has not opened yet stays off the page: no link, no button */
      if (!l || l.off || !l.url) return;
      var a = el('a', 'sbtn');
      a.href = l.url;
      var isMail = l.url.indexOf('mailto:') === 0;
      if (isMail && l.id === 'email') {
        /* the Gmail button opens a compose window: the same reason as the
           contact section, and mailto stays for any other mail address */
        a.href = gmailHref(l.handle || l.url.replace(/^mailto:/i, ''));
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      } else if (!isMail) { a.target = '_blank'; a.rel = 'noopener noreferrer me'; }
      /* the visible button is the mark alone; the name and handle stay for
         screen readers and as the hover tooltip */
      var lname = (EN ? (l.name_en || l.name) : (l.name_ar || l.name)) || '';
      a.setAttribute('aria-label', lname + ' — ' + l.handle);
      a.title = lname + ' — ' + l.handle;
      var ic = window.SOCIAL_ICONS && window.SOCIAL_ICONS[l.icon];
      if (ic && ic.mask) {
        /* a brand shape kept as a silhouette: the button's own ink paints it */
        var m = el('span', 'mark mask');
        m.style.setProperty('-webkit-mask-image', 'url("' + ic.mask + '")');
        m.style.setProperty('mask-image', 'url("' + ic.mask + '")');
        if (ic.ratio) m.style.setProperty('--mark-ratio', ic.ratio);
        a.appendChild(m);
      } else if (ic) {
        var box = el('span', 'mark');
        box.innerHTML = '<svg viewBox="' + ic.vb + '" aria-hidden="true" focusable="false">' + ic.body + '</svg>';
        a.appendChild(box);
      }
      grid.appendChild(a);
    });
    app.appendChild(grid);

    var foot = el('footer', 'wall-foot links-foot');
    foot.appendChild(footTail(data.site));
    app.appendChild(foot);
  }

  /* ---- one image, on its own page ---------------------------------------- */

  function projectShots(p) {
    if (!p) return [];
    var extra = (p.images || []).map(function (image) { return { src: V(image) }; });
    var drawings = (p.drawings || []).filter(function (d) { return d && d.role !== 'plan'; })
      .map(function (d) { return { src: V(d.image), caption: realText(d.caption) ? V(d.caption) : '' }; });
    return extra.concat(drawings).filter(function (shot) { return typeof shot.src === 'string' && shot.src.trim() && shot.src !== V(p.plan); });
  }

  function renderImage(data, app) {
    /* one page for the whole project: every image in it, one under the other,
       each as wide as the screen. Any image in a project opens this page. */
    var q = new URLSearchParams(location.search);
    var slug = q.get('p');
    var p = wallProjects(data).filter(function (x) { return x.slug === slug; })[0];
    var list = p ? projectShots(p) : [];
    var all = (p && V(p.hero) ? [{ src: V(p.hero), caption: '' }] : []).concat(list);
    if (!p || !all.length) {
      app.appendChild(el('p', null, T.noProject));
      return;
    }
    document.title = V(p.ar) + ' — ' + V(data.site.name_ar);
    var head = el('div', 'proj-head');
    var back = el('a', 'back', T.backProject);
    back.href = projHref(p);
    head.appendChild(back);
    app.appendChild(head);

    var stack = el('div', 'img-stack');
    all.forEach(function (shot) {
      var fig = el('figure', 'proj-figure img-page');
      var img = setImg(el('img'), shot.src);
      img.alt = shot.caption || V(p.ar);
      fig.appendChild(img);
      stack.appendChild(fig);
    });
    app.appendChild(stack);

    var foot = el('footer', 'wall-foot');
    foot.appendChild(copyright(data.site));
    var next = el('a', null, T.backProject);
    next.href = projHref(p);
    foot.appendChild(next);
    app.appendChild(foot);
  }

  /* ---- one project -------------------------------------------------------- */

  /* the project's name holds one line: the row is measured, and the type
     steps down until the name fits inside what is left of it */
  function fitTitle(box) {
    var lock = box.querySelector('.lockup');
    var t = lock && lock.querySelector('.ar');
    if (!t) return;
    t.style.whiteSpace = 'nowrap';
    t.style.fontSize = '';
    /* the name has its own line, so the whole width is available to it */
    var avail = box.clientWidth;
    var size = parseFloat(getComputedStyle(t).fontSize), guard = 0;
    while (t.scrollWidth > avail && size > 12 && guard++ < 90) {
      size -= 1;
      t.style.fontSize = size + 'px';
    }
    if (t.scrollWidth > avail) t.style.whiteSpace = 'normal';
  }

  function renderProject(data, app) {
    var slug = window.__FIXED_PROJECT || new URLSearchParams(location.search).get('p');
    /* a project that is off the wall has no page either: nothing on the site
       links here, and an old link lands on a plain note, never a dead end */
    var p = wallProjects(data).filter(function (x) { return x.slug === slug; })[0];
    if (!p) {
      document.title = T.noProject.replace(/\.$/, '') + ', ' + V(data.site.name_ar);
      var goneHead = el('div', 'proj-head');
      /* the note's own way back says what the link under it says */
      var goneBack = el('a', 'back', T.backWork);
      goneBack.href = page('work.html');
      goneHead.appendChild(goneBack);
      app.appendChild(goneHead);
      var gone = el('div', 'proj-end');
      gone.appendChild(el('p', 'thanks', T.noProject));
      var goneLink = el('a', 'back', T.backProjects);
      goneLink.href = page('work.html');
      gone.appendChild(goneLink);
      app.appendChild(gone);
      var goneFoot = el('footer', 'wall-foot');
      goneFoot.appendChild(footTail(data.site));
      app.appendChild(goneFoot);
      return;
    }
    document.title = V(p.ar) + ' — ' + V(data.site.name_ar);

    /* the graduation project keeps its head alone and sends the reader to
       Behance for the rest; every other project keeps its whole page */
    /* the graduation project keeps its head alone and sends the reader to
       Behance for the rest; every other project keeps its whole page. His
       word: the title and the link, not the cover and the boards. */
    var minimal = p.slug === 'graduation';
    if (minimal) {
      app.classList.add('proj-page');
      /* the header's own way into this page reads as the current one */
      var pl = document.querySelector('.sheet-head nav a[data-projects]');
      if (pl) {
        Array.prototype.forEach.call(document.querySelectorAll('.sheet-head nav a[aria-current]'), function (a) {
          if (a !== pl) a.removeAttribute('aria-current');
        });
        pl.setAttribute('aria-current', 'page');
      }
    }
    var head = el('div', 'proj-head proj-bar');
    /* the name has the width of the page to itself, and when the project is
       also on Behance the name itself is the way there: same size, same
       weight, same colour until it is pointed at */
    var nameBox = lockup(p.ar, p.en);
    var nameUrl = extUrl(p.behance);
    if (nameUrl) {
      var nameLink = el('a', 'proj-title-link');
      nameLink.href = nameUrl;
      nameLink.target = '_blank';
      nameLink.rel = 'noopener noreferrer';
      nameLink.appendChild(nameBox);
      head.appendChild(nameLink);
    } else {
      head.appendChild(nameBox);
    }
    /* and the row under it carries the way back, the line and the full project */
    var row = el('div', 'proj-row');
    var back = el('a', 'back', T.backAll);
    /* the way back under a project's title is the CV, not the wall */
    back.href = page('cv.html');
    row.appendChild(back);
    var meta = el('div', 'meta');
    if (V(p.kind)) meta.appendChild(field('span', null, p.kind));
    if (V(p.year)) meta.appendChild(field('span', 'num', p.year));
    row.appendChild(meta);
    /* one button per link, in the same shape, each with its own line under it */
    var links = (p.links || []).filter(function (l) { return l && V(l.url); });
    /* the project's name already opens Behance, so a link to it is not
       repeated as a button: buttons are only the ones he adds himself */
    if (links.length) {
      var lk = el('div', 'proj-links');
      links.forEach(function (l) {
        var one = el('div', 'proj-link');
        var a = el('a', 'behance-btn');
        a.href = V(l.url);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.appendChild(el('span', null, V(l.title) || T.behance));
        a.appendChild(el('span', 'arr', '\u2197'));
        one.appendChild(a);
        if (V(l.note)) one.appendChild(el('span', 'cap', V(l.note)));
        lk.appendChild(one);
      });
      row.appendChild(lk);
    }
    head.appendChild(row);
    app.appendChild(head);
    fitTitle(head);
    window.addEventListener('resize', function () { fitTitle(head); });

    if (!minimal) {
    var fig = el('figure', 'proj-figure');
    fig.appendChild(frame(p.hero, T.hero, 'frame', V(p.ar)));
    if (realText(p.summary) && V(p.summary)) fig.appendChild(el('figcaption', null, V(p.summary)));
    app.appendChild(fig);

    /* the project's own details sit right under the main image */
    var paras = (p.body || []).filter(realText);
    var factRows = (p.facts || []).filter(function (f) { return realText(f && f.v); });
    if (paras.length || factRows.length) {
      var bodyWrap = el('div', 'proj-body');
      var text = el('div', 'text');
      paras.forEach(function (par) {
        var pe = field('p', null, par);
        /* a Latin paragraph keeps its own direction inside the Arabic sheet */
        if (/^[\x20-\x7F]/.test(V(par))) pe.setAttribute('dir', 'ltr');
        text.appendChild(pe);
      });
      bodyWrap.appendChild(text);
      if (factRows.length) {
        var facts = el('div', 'facts');
        var dl = el('dl');
        factRows.forEach(function (f) {
          var row = el('div');
          row.appendChild(el('dt', null, V(f.k)));
          row.appendChild(field('dd', null, f.v));
          dl.appendChild(row);
        });
        facts.appendChild(dl);
        bodyWrap.appendChild(facts);
      }
      app.appendChild(bodyWrap);
    }

    /* the idea board sits on its own, right under the description */
    if (V(p.idea)) {
      var ideaFig = el('figure', 'proj-figure proj-idea');
      var ideaImg = setImg(el('img'), V(p.idea));
      ideaImg.alt = '';
      ideaFig.appendChild(ideaImg);
      app.appendChild(ideaFig);
    }

    /* the plan has its own place: on the paper itself, no frame, no card */
    if (realText(p.plan) && V(p.plan)) {
      var planFig = el('figure', 'proj-plan');
      var planImg = setImg(el('img'), V(p.plan));
      planImg.alt = '';
      planFig.appendChild(planImg);
      app.appendChild(planFig);
    }

    /* the boards of the graduation project run full width, one under the other */
    if (p.boards && p.boards.length) {
      var stack = el('div', 'boards-stack');
      p.boards.forEach(function (b) {
        var bf = el('figure');
        var bi = setImg(el('img'), V(b.src));
        bi.alt = V(b.caption) || '';
        bf.appendChild(bi);
        if (V(b.caption)) bf.appendChild(el('figcaption', null, V(b.caption)));
        stack.appendChild(bf);
      });
      app.appendChild(stack);
    }

    /* Every secondary image shares this grid and opens its own page. */
    var shots = p.boards && p.boards.length ? [] : projectShots(p);
    if (shots.length) {
      var grid = el('div', 'wall proj-gal');
      shots.forEach(function (shot, i) {
        var a = el('a', 'plate gal-cell');
        a.href = page('image.html') + '?p=' + encodeURIComponent(p.slug) + '&i=' + i;
        var label = shot.caption || (EN ? 'Image ' : 'صورة ') + (i + 1);
        a.setAttribute('aria-label', label);
        a.appendChild(frame(shot.src, '', 'frame', label));
        a.appendChild(el('div', 'veil'));
        grid.appendChild(a);
      });
      app.appendChild(grid);
    }

    /* the video comes last: under the hero and every extra image */
    if (V(p.video)) {
      var vfig = el('figure', 'proj-video');
      var vid = el('video');
      vid.controls = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      if (V(p.hero)) vid.poster = V(p.hero);
      vid.src = V(p.video);
      vfig.appendChild(vid);
      app.appendChild(vfig);
    }

    /* the page closes on a thank-you and the way back to the wall */
    var end = el('div', 'proj-end');
    end.appendChild(el('p', 'thanks', T.thanks));
    var endBack = el('a', 'back', T.backProjects);
    endBack.href = page('work.html');
    end.appendChild(endBack);
    app.appendChild(end);
    }

    var foot = el('footer', 'wall-foot');
    foot.appendChild(footTail(data.site));
    app.appendChild(foot);
  }

  /* ---- run ---------------------------------------------------------------- */

  /* a note that carries a link keeps it even when the text comes from the
     database: the link lives in the file and is carried across by the note's
     own words, so reordering the lines cannot move it to the wrong one */
  function carryNoteLinks(from, to) {
    if (!from || !to) return;
    var byId = {};
    from.forEach(function (s) { if (s && s.id) byId[s.id] = s; });
    to.forEach(function (s) {
      var src = s && byId[s.id];
      if (!src || !src.items || !s.items) return;
      s.items.forEach(function (it) {
        if (!it || it.note_url) return;
        var twin = (src.items || []).filter(function (x) { return x && x.note === it.note; })[0];
        if (twin && twin.note_url) it.note_url = twin.note_url;
      });
    });
  }

  /* the database is the source of truth; the file in the repo is the safety
     net for when it is paused, empty or unreachable */
  function loadContent() {
    var fromDb = (window.SB && window.SB.content) ? window.SB.content() : Promise.resolve(null);
    var fromFile = (window.SB && window.SB.fileContent)
      ? window.SB.fileContent()
      : fetch('content.json?v=' + Date.now(), { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .catch(function () { return null; });
    return Promise.all([fromDb.catch(function () { return null; }), fromFile])
      .then(function (out) {
        var db = out[0], file = out[1];
        if (!db || !db.site) return file;
        /* a project that only exists in the repo file still reaches the wall:
           the database stays the source of truth for everything it holds */
        if (file && file.hidden) db.hidden = file.hidden;
        /* a section that only exists in the repo file still reaches the CV:
           the database stays the source of truth for everything it holds */
        if (file && file.sections && file.sections.length) {
          db.sections = db.sections || [];
          var haveSec = {};
          db.sections.forEach(function (s) { if (s && s.id) haveSec[s.id] = 1; });
          file.sections.forEach(function (s, i) {
            if (!s || !s.id || haveSec[s.id]) return;
            /* it takes the place it has in the file, so a block written there
               lands where it reads, not at the bottom of the sheet */
            db.sections.splice(Math.min(i, db.sections.length), 0, s);
            haveSec[s.id] = 1;
          });
        }
        if (file && file.en && file.en.sections && file.en.sections.length) {
          db.en = db.en || {};
          db.en.sections = db.en.sections || [];
          var haveEnSec = {};
          db.en.sections.forEach(function (s) { if (s && s.id) haveEnSec[s.id] = 1; });
          file.en.sections.forEach(function (s, i) {
            if (!s || !s.id || haveEnSec[s.id]) return;
            db.en.sections.splice(Math.min(i, db.en.sections.length), 0, s);
            haveEnSec[s.id] = 1;
          });
        }
        if (file && file.sections) carryNoteLinks(file.sections, db.sections || []);
        if (file && file.en && file.en.sections) {
          carryNoteLinks(file.en.sections, (db.en && db.en.sections) || []);
        }
        if (file && file.projects && file.projects.length) {
          var have = {};
          db.projects.forEach(function (p) { have[p.slug] = 1; });
          var extra = file.projects.filter(function (p) { return !have[p.slug]; });
          if (extra.length) {
            db.projects = extra.concat(db.projects);
            db.en = db.en || {};
            db.en.projects = db.en.projects || [];
            var haveEn = {};
            db.en.projects.forEach(function (p) { haveEn[p.slug] = 1; });
            var extraEn = ((file.en && file.en.projects) || []).filter(function (p) { return !haveEn[p.slug]; });
            db.en.projects = extraEn.concat(db.en.projects);
          }
        }
        return db;
      });
  }

  loadContent()
    .then(function (data) {
      if (EN && data.en) {
        /* the English mirror keeps the images, the plan and the hidden list
           from the Arabic side when its own copy leaves them out */
        var arBySlug = {};
        (data.projects || []).forEach(function (p) { arBySlug[p.slug] = p; });
        var hiddenList = data.hidden || [];
        var cvPdf = data.cv_pdf || null;
        var contactRows = data.contacts || [];
        data = data.en;
        data.hidden = hiddenList;
        data.cv_pdf = cvPdf;
        data.contacts = contactRows;
        (data.projects || []).forEach(function (p) {
          var twin = arBySlug[p.slug];
          if (!twin) return;
          if (!p.hero) p.hero = twin.hero;
          if (!p.plan) p.plan = twin.plan;
          if (!p.idea) p.idea = twin.idea;
          if (!p.boards) p.boards = twin.boards;
          if (!p.behance) p.behance = twin.behance;
          if (!p.links) p.links = twin.links;
        });
      }
      window.__content = data;

      /* a background image, when the site has one: the paper veil keeps the
         text at full contrast, so this never costs readability */
      if (data.site && data.site.bg) {
        document.body.style.setProperty('--bg-image', 'url("' + data.site.bg + '")');
        document.body.classList.add('has-bg');
      }
      DATA = data;
      _email = V(data.site.email);

      document.querySelectorAll('[data-bind]').forEach(function (n) {
        var path = n.getAttribute('data-bind').split('.');
        var x = data;
        path.forEach(function (k) { x = x ? x[k] : null; });
        n.textContent = V(x);
        if (isPh(x)) n.classList.add('ph');
      });

      var app = document.getElementById('app');
      var view = document.body.getAttribute('data-view');
      if (view === 'cv') {
        if (document.body.getAttribute('data-direction') === 'b') renderBoard(data, app);
        else renderSheet(data, app);
      } else if (view === 'cv-section') {
        renderSection(data, app, document.body.getAttribute('data-section'));
      } else if (view === 'wall') renderWall(data, app);
      else if (view === 'links') renderLinks(data, app);
      else if (view === 'project') renderProject(data, app);
      else if (view === 'details') renderDetails(data, app);
      else if (view === 'image') renderImage(data, app);

      document.dispatchEvent(new CustomEvent('content-ready'));
    })
    .catch(function (err) {
      /* only when the page really is empty: a late failure after the content
         has already drawn must never put an error line under his work */
      var app = document.getElementById('app');
      if (app && !app.children.length) app.appendChild(el('p', null, T.loadError));
      console.error(err);
    });
})();
