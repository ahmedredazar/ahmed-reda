/* Supabase: the site's live database. Reads are public (RLS allows published
   rows and the site content); writes need a signed-in user.
   Everything here fails soft: if the database is asleep, empty or unreachable,
   the caller falls back to content.json in the repo. */
window.SB = (function () {
  var URL = 'https://bbvfqbecfpmhcjbazjar.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJidmZxYmVjZnBtaGNqYmF6amFyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MTExNTgsImV4cCI6MjExMzE4NzE1OH0.ZegzETyOzx6CRB48KWmnFplQpY2GD83RW_4uDufUaHg';
  var SESSION_KEY = 'sb-session';

  function headers(extra) {
    var h = { apikey: KEY, 'Content-Type': 'application/json' };
    var live = liveSession();
    h.Authorization = 'Bearer ' + (live ? live.access_token : KEY);
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function session() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
    catch (e) { return null; }
  }
  /* a session whose token has run out is no session: reads fall back to the
     public key instead of failing with an expired bearer */
  function liveSession() {
    var s = session();
    if (!s || !s.access_token) return null;
    var exp = Number(s.expires_at) || 0;
    if (exp) {
      if (exp < 1e12) exp = exp * 1000;      /* seconds stored instead of ms */
      if (Date.now() > exp - 30000) return null;
    }
    return s;
  }

  function saveSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* private mode: keep it in memory only */ }
  }

  /* placeholder values are stored as {v: '...', ph: true}; never let one reach the page */
  function plain(x) {
    if (x == null) return '';
    if (typeof x === 'string') return x === '[object Object]' ? '' : x;
    if (typeof x !== 'object') return x;
    if ('v' in x) return plain(x.v);
    return '';
  }
  function plainList(list, keys) {
    return (list || []).map(function (item) {
      if (item == null) return item;
      if (typeof item !== 'object') return plain(item);
      var out = {};
      Object.keys(item).forEach(function (k) {
        out[k] = keys.indexOf(k) >= 0 ? plain(item[k]) : item[k];
      });
      return out;
    });
  }

  /* the row shape the renderer wants, built from a projects row */
  function toProject(r) {
    var allDrawings = plainList(r.drawings, ['kind', 'caption']);
    var planRow = allDrawings.filter(function (x) { return x && x.role === 'plan'; })[0];
    var restDrawings = allDrawings.filter(function (x) { return !(x && x.role === 'plan'); });
    return {
      plan: planRow ? planRow.image : null,
      slug: r.slug,
      ar: r.title_ar || '',
      en: r.title_en || '',
      kind: plain(r.kind) || '',
      year: plain(r.year) || '',
      summary: plain(r.summary) || '',
      body: plainList(r.body, []),
      facts: plainList(r.facts, ['k', 'v']),
      drawings: restDrawings,
      images: r.images || [],
      hero: r.hero_url || null,
      video: r.video_url || null,
      sort_order: r.sort_order
    };
  }

  function englishProject(project, savedEnglish) {
    var localized = Object.assign({}, project);
    var saved = (savedEnglish || []).find(function (x) { return x && x.slug === project.slug; });
    localized.ar = project.en || (saved && (saved.en || saved.ar)) || project.ar;
    ['kind', 'summary', 'body', 'facts'].forEach(function (key) {
      if (saved && Object.prototype.hasOwnProperty.call(saved, key)) localized[key] = saved[key];
    });
    return localized;
  }

  /* the whole site, or null when neither the database nor the file has it.
     The repo's content.json is the same record as the database row: the
     publishing page writes it when it goes through GitHub instead of the
     database. Whichever of the two was written last is the site, so a publish
     is never ignored because it took the other road. */
  var filePromise = null;
  function fileRecord() {
    /* one request per page, shared by whoever needs the file */
    if (!filePromise) {
      filePromise = fetch('content.json?v=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return filePromise;
  }

  /* the record the last page in this tab read, kept for a few seconds so
     moving from one page to the next does not wait on the database again.
     Short on purpose: a publish shows up on the next page after it lands. */
  var CACHE_KEY = 'sb-content-cache';
  var CACHE_MS = 10000;

  function cacheable(opts) {
    if (opts && opts.publicRead) return false;
    /* the publishing page must always see the record as it is */
    return !/\/edit\.html$/.test(location.pathname);
  }

  function fromCache() {
    try {
      var box = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!box || !box.at || !box.data) return null;
      if (Date.now() - box.at > CACHE_MS) return null;
      return box.data;
    } catch (e) { return null; }
  }

  function toCache(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: data })); }
    catch (e) { /* private mode or full: the page still works, only slower */ }
  }

  /* the renderer's shape, whichever road the record came by */
  function shape(data, projects) {
    data.projects = projects;
    if (!data.en) data.en = {};
    var savedEnglish = data.en.projects;
    data.en.projects = data.projects.map(function (p) { return englishProject(p, savedEnglish); });
    return data;
  }

  function fromFile(file) {
    var data = {
      site: file.site || {},
      sections: file.sections || {},
      certs: file.certs || [],
      links: file.links || [],
      contacts: file.contacts || [],
      cv_pdf: file.cv_pdf || null,
      hidden: file.hidden || [],
      en: file.en || {}
    };
    return shape(data, (file.projects || []).map(function (p, i) {
      var copy = Object.assign({}, p);
      copy.sort_order = i;
      return copy;
    }));
  }

  function fromDb(row, rows) {
    var data = row.data || {};
    if (!data.site) return null;
    var projects = rows.map(toProject);
    /* the projects table has no column for the idea image, the boards or the
       Behance link, so those ride inside the site record and are put back on
       the row here: a project keeps everything it had before it moved in. */
    var extras = data.project_extras || {};
    projects.forEach(function (p) {
      var e = extras[p.slug];
      if (!e) return;
      if (e.idea) p.idea = e.idea;
      if (e.boards && e.boards.length) p.boards = e.boards;
      if (e.behance) p.behance = e.behance;
      if (e.links && e.links.length) p.links = e.links;
    });
    return shape(data, projects);
  }

  /* ---- one record is never allowed to lose what the other still has -------
     Both roads write the same record, but a record can come back missing a
     picture (an older editor state, a half-filled form). Whichever road is
     newer, the page shows the whole of it: the newer road's words win, and
     anything it leaves empty is filled from the other one. */
  function speaks(x) {
    if (x == null) return false;
    if (typeof x === 'string') return x.trim() !== '';
    if (Array.isArray(x)) return x.length > 0;
    if (typeof x === 'object') return Object.keys(x).length > 0;
    return true;
  }

  function fillGaps(target, source) {
    if (!target || !source) return target;
    Object.keys(source).forEach(function (k) {
      if (!speaks(target[k]) && speaks(source[k])) target[k] = JSON.parse(JSON.stringify(source[k]));
    });
    return target;
  }

  function byKey(list, key) {
    var out = {};
    (list || []).forEach(function (x) { if (x && x[key]) out[x[key]] = x; });
    return out;
  }

  /* the newer record, with the other one filling what it left empty */
  function whole(newer, older) {
    if (!newer) return older;
    if (!older) return newer;
    var out = JSON.parse(JSON.stringify(newer));
    out.site = fillGaps(out.site || {}, older.site || {});
    ['cv_pdf', 'hidden', 'sections', 'certs', 'links', 'contacts'].forEach(function (k) {
      if (!speaks(out[k]) && speaks(older[k])) out[k] = JSON.parse(JSON.stringify(older[k]));
    });
    /* the blocks and the pictures, by their own name */
    var dbSections = byKey(older.sections, 'id'), dbCerts = byKey(older.certs, 'title');
    (out.sections || []).forEach(function (s) { if (s && dbSections[s.id]) fillGaps(s, dbSections[s.id]); });
    (out.certs || []).forEach(function (c) { if (c && dbCerts[c.title]) fillGaps(c, dbCerts[c.title]); });
    var dbProjects = byKey(older.projects, 'slug');
    out.projects = out.projects || [];
    out.projects.forEach(function (p) {
      if (p && dbProjects[p.slug]) fillGaps(p, dbProjects[p.slug]);
    });
    /* a project the other record still publishes does not disappear */
    (older.projects || []).forEach(function (p) {
      if (!p || !p.slug || (out.projects.filter(function (q) { return q && q.slug === p.slug; }).length)) return;
      var at = typeof p.sort_order === 'number' ? Math.min(p.sort_order, out.projects.length) : out.projects.length;
      out.projects.splice(at, 0, JSON.parse(JSON.stringify(p)));
    });
    /* and its English twin, so the second language never loses a page either */
    out.en = out.en || {};
    var savedEn = (out.en.projects || []).concat((older.en && older.en.projects) || []);
    out.en.projects = out.projects.map(function (p) { return englishProject(p, savedEn); });
    return out;
  }

  function content(opts) {
    var keep = cacheable(opts);
    if (keep) {
      var remembered = fromCache();
      if (remembered) return Promise.resolve(remembered);
    }
    /* no usable session means a public read: the published row is public, so
       the page never drops to the repo file just because a token aged out */
    var readHeaders = ((opts && opts.publicRead) || !liveSession())
      ? headers({ Authorization: 'Bearer ' + KEY })
      : headers();
    var db = Promise.all([
      fetch(URL + '/rest/v1/site_content?id=eq.main&select=data,updated_at', { headers: readHeaders, cache: 'no-store' }),
      fetch(URL + '/rest/v1/projects?select=*&published=eq.true&order=sort_order.asc', { headers: readHeaders, cache: 'no-store' })
    ]).then(function (res) {
      if (!res[0].ok || !res[1].ok) return { data: null, written: 0 };
      return Promise.all([res[0].json(), res[1].json()]);
    }).then(function (out) {
      if (!out || !out.length) return { data: null, written: 0 };
      var rows = out[0] || [];
      var projects = out[1] || [];
      if (!rows.length && !projects.length) return { data: null, written: 0 };
      var row = rows[0] || {};
      /* the publishing page stamps the moment inside the record itself; the
         table's own column is only a fallback */
      var written = Math.max(
        Date.parse(row.updated_at || '') || 0,
        Date.parse((row.data && row.data.updated_at) || '') || 0
      );
      return { data: fromDb(row, projects), written: written };
    }).catch(function () { return { data: null, written: 0 }; });

    return Promise.all([db, fileRecord()]).then(function (out) {
      var inDb = out[0];
      var file = out[1];
      var fileWritten = (file && Date.parse(file.updated_at || '')) || 0;
      if (!(file && file.site)) return inDb.data;
      var fromTheFile = fromFile(file);
      if (!inDb.data) return fromTheFile;
      if (fileWritten > inDb.written) return whole(fromTheFile, inDb.data);
      return inDb.data;
    }).then(function (data) {
      if (data) {
        if (keep) toCache(data);
        return data;
      }
      /* a session that went stale must not hide the live site behind the repo
         file: read again the way a visitor with no session does */
      if (!(opts && opts.publicRead)) return content({ publicRead: true });
      return null;
    }).catch(function () {
      if (!(opts && opts.publicRead)) return content({ publicRead: true });
      return null;
    });
  }

  /* ---- sign-in with a magic link ---------------------------------------- */
  function sendLink(email) {
    return fetch(URL + '/auth/v1/otp', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      /* never create an account from the page: only the account that already
         exists can ask for a link, so the site cannot mint new sign-ins */
      body: JSON.stringify({ email: email, create_user: false })
    }).then(function (r) {
      if (r.ok) return { ok: true };
      return r.text().then(function (t) { return { ok: false, message: t.slice(0, 200) }; });
    }).catch(function (e) { return { ok: false, message: String(e.message || e) }; });
  }

  /* a magic link comes back with the tokens in the hash */
  function takeHashSession() {
    if (!location.hash || location.hash.indexOf('access_token') < 0) return null;
    var p = {};
    location.hash.slice(1).split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    if (!p.access_token) return null;
    var s = { access_token: p.access_token, refresh_token: p.refresh_token, expires_at: Date.now() + (parseInt(p.expires_in, 10) || 3600) * 1000 };
    saveSession(s);
    history.replaceState(null, '', location.pathname + location.search);
    return s;
  }

  function refresh() {
    var s = session();
    if (!s || !s.refresh_token) return Promise.resolve(null);
    return fetch(URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j) { saveSession(null); return null; }
        var n = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
        saveSession(n);
        return n;
      }).catch(function () { return null; });
  }

  function currentUser() {
    var s = session();
    if (!s) return Promise.resolve(null);
    if (s.expires_at && s.expires_at - 60000 < Date.now()) {
      return refresh().then(function (n) { return n ? whoami(n.access_token) : null; });
    }
    return whoami(s.access_token);
  }

  function whoami(token) {
    return fetch(URL + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + token } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (u) { return u && u.email ? u : null; })
      .catch(function () { return null; });
  }

  function signOut() { saveSession(null); }

  /* password sign-in: no email, no wait */
  /* set or change the password on the signed-in account */
  function updatePassword(email, password) {
    var s = session();
    if (!s) return Promise.resolve({ ok: false, message: 'مش مسجل دخول.' });
    return fetch(URL + '/auth/v1/user', {
      method: 'PUT',
      headers: { apikey: KEY, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { return { ok: false, message: t.slice(0, 200) }; });
      return { ok: true };
    }).catch(function (e) { return { ok: false, message: String(e.message || e) }; });
  }

  function signInPassword(email, password) {
    return fetch(URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { return { ok: false, message: t.slice(0, 200) }; });
      return r.json().then(function (j) {
        saveSession({
          access_token: j.access_token,
          refresh_token: j.refresh_token,
          expires_at: Date.now() + (j.expires_in || 3600) * 1000
        });
        return { ok: true };
      });
    }).catch(function (e) { return { ok: false, message: String(e.message || e) }; });
  }

  /* ---- writes (only work for a signed-in user) --------------------------- */
  function upload(bucket, path, blob, contentType) {
    return fetch(URL + '/storage/v1/object/' + bucket + '/' + path, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + session().access_token,
        'Content-Type': contentType || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: blob
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('رفع الملف: ' + r.status + ' ' + t.slice(0, 120)); });
      return URL + '/storage/v1/object/public/' + bucket + '/' + path;
    });
  }

  function upsertProjects(projects, positions) {
    var rows = projects.map(function (p, i) {
      return {
        slug: p.slug,
        title_ar: typeof p.ar === 'string' ? p.ar : (p.ar && p.ar.v) || '',
        title_en: typeof p.en === 'string' ? p.en : (p.en && p.en.v) || '',
        kind: String(plain(p.kind) || ''),
        year: String(plain(p.year) || ''),
        summary: String(plain(p.summary) || ''),
        body: plainList(p.body, []),
        facts: plainList(p.facts, ['k', 'v']),
        drawings: (p.plan ? [{ role: 'plan', image: p.plan }] : []).concat(plainList(p.drawings, ['kind', 'caption'])),
        images: (p.images || []).filter(Boolean),
        hero_url: p.hero || null,
        video_url: p.video || null,
        sort_order: positions ? positions[i] : i,
        published: true
      };
    });
    function post(list) {
      return fetch(URL + '/rest/v1/projects?on_conflict=slug', {
        method: 'POST',
        headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify(list)
      });
    }
    return post(rows).then(function (r) {
      if (r.ok) return true;
      return r.text().then(function (t) {
        /* the table may not have a video column yet: save the rest, and say so */
        if (r.status === 400 && t.indexOf('images') >= 0 && t.indexOf('video_url') < 0) {
          var noImg = rows.map(function (row) { var c = {}; Object.keys(row).forEach(function (k) { if (k !== 'images') c[k] = row[k]; }); return c; });
          return post(noImg).then(function (ri) {
            if (!ri.ok) return ri.text().then(function (ti) { throw new Error('حفظ المشاريع: ' + ri.status + ' ' + ti.slice(0, 160)); });
            return true;
          });
        }
        if (r.status === 400 && t.indexOf('video_url') >= 0) {
          var stripped = rows.map(function (row) { var c = {}; Object.keys(row).forEach(function (k) { if (k !== 'video_url') c[k] = row[k]; }); return c; });
          return post(stripped).then(function (r2) {
            if (!r2.ok) return r2.text().then(function (t2) { throw new Error('حفظ المشاريع: ' + r2.status + ' ' + t2.slice(0, 160)); });
            throw new Error('اتحفظ المحتوى، لكن الفيديو محتاج عمود video_url في جدول projects عشان يتحفظ.');
          });
        }
        throw new Error('حفظ المشاريع: ' + r.status + ' ' + t.slice(0, 160));
      });
    });
  }

  /* the fields a projects row cannot hold: kept with the site record instead */
  function extrasOf(projects) {
    var out = {};
    (projects || []).forEach(function (p) {
      if (!p || !p.slug) return;
      var e = {};
      if (p.idea) e.idea = p.idea;
      var boards = (p.boards || []).filter(function (b) { return b && b.src; });
      if (boards.length) e.boards = boards;
      if (p.behance) e.behance = p.behance;
      var links = (p.links || []).filter(function (l) { return l && (l.url || l.title || l.note); });
      if (links.length) e.links = links;
      if (Object.keys(e).length) out[p.slug] = e;
    });
    return out;
  }

  function saveSite(data) {
    var payload = { site: data.site, sections: data.sections, certs: data.certs, links: data.links,
                    contacts: data.contacts || [],
                    cv_pdf: data.cv_pdf || null,
                    project_extras: extrasOf(data.projects),
                    en: data.en, updated_at: new Date().toISOString() };
    return fetch(URL + '/rest/v1/site_content?on_conflict=id', {
      method: 'POST',
      headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify([{ id: 'main', data: payload }])
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('حفظ المحتوى: ' + r.status + ' ' + t.slice(0, 160)); });
      return true;
    });
  }

  return {
    URL: URL, KEY: KEY,
    content: content, session: session, saveSession: saveSession,
    sendLink: sendLink, takeHashSession: takeHashSession, currentUser: currentUser,
    signOut: signOut, signInPassword: signInPassword, updatePassword: updatePassword, upload: upload, upsertProjects: upsertProjects, saveSite: saveSite,
    fileContent: fileRecord
  };
})();
