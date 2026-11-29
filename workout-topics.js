// Workout Elements section landing — LIST VIEW (Damoni, Nov 28, 2026:
// "The pie isn't efficient in this case just eliminate them"). The
// circle/pie is GONE from this portal's section landings (Workout
// portal only — every other portal keeps its pies). The landing now
// shows every list in the section directly, with the same rows the
// circle's panel used to show per slice.
// Display change only: this page still only READS the saved data —
// ladderDates:<file> (dates he enters per step), ladderAdded:<file>
// (his own entries), workoutNotes:<file> (his edited bullets) — with
// the same merge rules as ladder.js / notes.js, plus the panel's
// inline add-progress writes to noteProgress:<file> exactly as before.
// No logged data is deleted or altered by removing the pie.
(function () {
  var PALETTE = ['#2563eb', '#0891b2', '#059669', '#65a30d', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0d9488', '#475569', '#9333ea', '#b45309', '#0e7490', '#15803d'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shortTitle(e) { var t = e.title || e.file; var pre = (e.category || '') + ' \u2014 '; if (t.indexOf(pre) === 0) t = t.slice(pre.length); ['Upper Body \u2014 ', 'Lower Body \u2014 ', 'Abdomen \u2014 '].forEach(function (pre2) { if (t.indexOf(pre2) === 0) t = t.slice(pre2.length); }); return t; }
  function ls(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function fmtProgDate(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? (+p[1]) + '/' + (+p[2]) + '/' + p[0] : String(iso || ''); }
  function todayStr() { var n = new Date(); function z(x) { return (x < 10 ? '0' : '') + x; } return n.getFullYear() + '-' + z(n.getMonth() + 1) + '-' + z(n.getDate()); }

  fetch('index.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (idx) {
    var body = new URLSearchParams(location.search).get('body');
    if (['upper', 'abdomen', 'lower', 'running'].indexOf(body) === -1) { location.replace('workout.html'); return; }
    var regionName = { upper: 'Upper Body', abdomen: 'Abdomen', lower: 'Lower Body', running: 'Running' }[body];
    document.title = 'Workout Elements \u2014 ' + regionName;
    var h1 = document.getElementById('tp-title');
    if (h1) h1.textContent = 'Workout Elements \u2014 ' + regionName;
    var entries = (idx.exams || []).filter(function (e) { return e.category === 'Workout Elements' && e.region === body; });
    return Promise.all(entries.map(function (e) {
      return fetch(e.file, { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (d) { return { entry: e, data: d || {} }; })
        .catch(function () { return { entry: e, data: {} }; });
    }));
  }).then(function (groups) {
    // Sync can land AFTER this page first renders (sync.js applies the
    // cloud merge whenever it arrives and does not reload the page). The
    // view must show HIS lists, not the seed files — so the groups are
    // computed by a function that can run again when the stored keys
    // change, and a watcher re-runs it (Damoni, Nov 26, 2026: a slice
    // showed the 1-item seed while his synced list has 5 entries).
    function computeGroups() {
    groups.forEach(function (g, gi) {
      g.color = PALETTE[gi % PALETTE.length];
      g.name = shortTitle(g.entry);
      g.section = g.entry.chapter || '';
      var f = g.entry.file;
      if (g.entry.ladder) {
        g.kind = 'ladder';
        var dates = ls('ladderDates:' + f) || {};
        var added = ls('ladderAdded:' + f) || {};
        g.rows = []; // {group, text, date}
        (g.data.groups || []).forEach(function (gr) {
          var steps = (gr.steps || []).map(function (s) { return { text: s, own: false }; })
            .concat((added[gr.name] || []).map(function (s) { return { text: s, own: true }; }));
          steps.forEach(function (st) {
            g.rows.push({ group: gr.name, text: st.text, own: st.own, date: dates[gr.name + '|' + st.text] || '' });
          });
        });
        g.total = g.rows.length;
        g.dated = g.rows.filter(function (r) { return !!r.date; }).length;
        g.pct = g.total ? Math.round(100 * g.dated / g.total) : 0;
      } else {
        g.kind = 'notes';
        var stored = ls('workoutNotes:' + f);
        var items;
        if (Array.isArray(stored)) {
          items = stored.slice();
          (g.data.notes || []).forEach(function (n) { if (items.indexOf(n) === -1) items.push(n); });
        } else items = (g.data.notes || []).slice();
        var prog = ls('noteProgress:' + f) || {};
        g.rows = items.map(function (t) {
          var arr = Array.isArray(prog[t]) ? prog[t].slice() : [];
          arr.sort(function (x, y) { return (x.d < y.d ? -1 : x.d > y.d ? 1 : 0); });
          return { text: t, latest: arr.length ? arr[arr.length - 1] : null };
        });
        g.total = g.rows.length;
        g.dated = 0;
        g.pct = null;
      }
    });
    }
    computeGroups();

    function openHref(g) { return g.kind === 'ladder' ? 'ladder.html?ladder=' + encodeURIComponent(g.entry.file) : 'notes.html?notes=' + encodeURIComponent(g.entry.file); }

    function renderAll() {
      var totalSteps = groups.reduce(function (s, g) { return s + (g.kind === 'ladder' ? g.total : 0); }, 0);
      var totalDated = groups.reduce(function (s, g) { return s + (g.kind === 'ladder' ? g.dated : 0); }, 0);

      // UP NEXT: first ladder (index order) that still has steps without dates.
      var up = null;
      groups.forEach(function (g) { if (!up && g.kind === 'ladder' && g.dated < g.total) up = g; });
      var upEl = document.getElementById('tp-upnext');
      if (upEl) {
        if (up) {
          upEl.hidden = false;
          upEl.innerHTML = 'UP NEXT: <strong>' + esc(up.name) + '</strong> \u00B7 ' + (up.total - up.dated) + ' steps without dates' +
            ' <a class="tp-practice" href="ladder.html?ladder=' + encodeURIComponent(up.entry.file) + '">Open list</a>';
        } else { upEl.hidden = true; upEl.innerHTML = ''; }
      }

      var box = document.getElementById('tp-detail');
      var html = '<p class="tp-detail-head">Whole section</p>' +
        '<p class="tp-detail-counts"><span style="color:#15803d">Dated ' + totalDated + '</span> \u00B7 <span style="color:#2563eb">Undated ' + (totalSteps - totalDated) + '</span> of ' + totalSteps + ' ladder steps \u00B7 ' + groups.length + ' lists</p>';

      groups.forEach(function (g, gi) {
        html += '<p class="tp-detail-head" style="margin-top:1rem"><span class="tp-chip-color" style="background:' + g.color + '"></span> ' + esc(g.name) +
          (g.section && g.section !== g.name ? ' <span class="tp-topic-meta">' + esc(g.section) + '</span>' : '') + '</p>';
        if (g.kind === 'ladder') {
          html += '<p class="tp-detail-counts"><span style="color:' + g.color + ';font-weight:700">' + g.pct + '% dated</span> \u00B7 ' + g.dated + ' dated \u00B7 ' + (g.total - g.dated) + ' without a date</p>';
        } else {
          html += '<p class="tp-detail-counts">' + g.total + (g.total === 1 ? ' item' : ' items') + ' \u00B7 note list</p>';
        }
        html += '<p class="tp-detail-counts"><a class="tp-practice" href="' + openHref(g) + '">Open list \u2014 ' + (g.kind === 'ladder' ? 'enter dates there' : 'edit there') + '</a></p>';
        if (g.kind === 'ladder') {
          var curGroup = null;
          g.rows.forEach(function (r) {
            if (r.group !== curGroup) { curGroup = r.group; html += '<p class="tp-detail-group" style="color:' + g.color + '">' + esc(curGroup) + '</p>'; }
            html += '<div class="tp-topic-row"><span class="tp-topic-name">' + esc(r.text) + (r.own ? ' \u00B7 yours' : '') + '</span><span class="tp-topic-meta">' + (r.date ? esc(r.date) : 'no date') + '</span></div>';
          });
          if (!g.rows.length) html += '<p class="tp-detail-hint">No entries yet.</p>';
        } else {
          // Note list: his items, each with ONLY its newest progress
          // entry under it, plus an inline add-progress row per item —
          // progress updates from this screen, saved to the same
          // noteProgress data the note page reads.
          g.rows.forEach(function (r, ri) {
            html += '<div class="tp-topic-row"><span class="tp-topic-name">' + esc(r.text) + '</span></div>';
            if (r.latest) html += '<div class="tp-topic-row"><span class="tp-topic-meta">' + esc(fmtProgDate(r.latest.d)) + ' \u2014 ' + esc(r.latest.t) + '</span></div>';
            html += '<div class="tp-topic-row tp-prog-add"><input type="date" class="tp-prog-date" data-gi="' + gi + '" data-ri="' + ri + '" value="' + todayStr() + '"><input type="text" class="tp-prog-text" data-gi="' + gi + '" data-ri="' + ri + '" placeholder="Add progress\u2026"><button type="button" class="tp-prog-btn" data-gi="' + gi + '" data-ri="' + ri + '">Add</button></div>';
          });
          if (!g.rows.length) html += '<p class="tp-detail-hint">No entries yet.</p>';
        }
      });
      box.innerHTML = html;
      box.querySelectorAll('.tp-prog-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var gi = +btn.getAttribute('data-gi'), ri = +btn.getAttribute('data-ri');
          var g2 = groups[gi];
          if (!g2 || g2.kind !== 'notes') return;
          var item = g2.rows[ri];
          if (!item) return;
          var dIn = box.querySelector('.tp-prog-date[data-gi="' + gi + '"][data-ri="' + ri + '"]');
          var tIn = box.querySelector('.tp-prog-text[data-gi="' + gi + '"][data-ri="' + ri + '"]');
          var t = (tIn.value || '').trim();
          if (!t) { tIn.focus(); return; }
          var d = (dIn.value || '').trim() || todayStr();
          var key = 'noteProgress:' + g2.entry.file;
          var all = ls(key) || {};
          if (!Array.isArray(all[item.text])) all[item.text] = [];
          all[item.text].push({ d: d, t: t });
          all[item.text].sort(function (x, y) { return (x.d < y.d ? -1 : x.d > y.d ? 1 : 0); });
          try { localStorage.setItem(key, JSON.stringify(all)); } catch (e) { return; }
          computeGroups(); renderAll();
        });
      });
    }
    renderAll();

    // Watcher: if his synced data lands (or changes in another tab) after
    // this page first drew, recompute and re-render so the view always
    // matches the note page.
    function stateSig() {
      var s = '';
      groups.forEach(function (g) {
        var f = g.entry.file;
        s += f + '|' + (localStorage.getItem('workoutNotes:' + f) || '') + '|' + (localStorage.getItem('noteProgress:' + f) || '') + '|' + (localStorage.getItem('ladderDates:' + f) || '') + '|' + (localStorage.getItem('ladderAdded:' + f) || '') + ';';
      });
      return s;
    }
    var lastSig = stateSig();
    function refreshIfChanged() {
      var s = stateSig();
      if (s !== lastSig) { lastSig = s; computeGroups(); renderAll(); }
    }
    var watchTicks = 0;
    var watchTimer = setInterval(function () { refreshIfChanged(); if (++watchTicks > 24) clearInterval(watchTimer); }, 750);
    window.addEventListener('storage', refreshIfChanged);
  }).catch(function () { document.getElementById('tp-note').textContent = 'Could not load the exam list.'; });
})();
