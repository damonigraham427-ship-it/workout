// Workout Elements section landing — LIST VIEW, EDITABLE IN PLACE
// (Damoni, Nov 28, 2026: the pie is eliminated — Workout portal only —
// and "I need to be able to change those entries in time so it has to
// be editable"). Every entry the landing shows can be changed right
// here, in the same edit-and-save style as the front-page Pending
// build. Each edit performs the SAME operation the list pages perform,
// on the same keys, in the same shapes, so this page and the list
// pages always agree:
//   ladder steps  — date per step (ladderDates:<file>, set or cleared,
//                   exactly ladder.js); his added steps (ladderAdded:
//                   <file>: add, rename with date/sets key migration,
//                   delete with its date removed, exactly ladder.js);
//                   sets per step (ladderSets:<file> {v, d} — the shape
//                   the Pending editor writes; blank erases the record)
//   note items    — the item list (workoutNotes:<file>: add, rename,
//                   delete, with progress entries moving with the name
//                   or going with the item, exactly notes.js, including
//                   the data file's progressRenames / retired /
//                   noteRenames housekeeping on read)
//   progress      — dated entries per item (noteProgress:<file>: add,
//                   edit date + text, delete, exactly notes.js)
// Seeded step texts and group names live in the published data files;
// no page renames those (same limit as the list pages themselves).
(function () {
  var PALETTE = ['#2563eb', '#0891b2', '#059669', '#65a30d', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0d9488', '#475569', '#9333ea', '#b45309', '#0e7490', '#15803d'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shortTitle(e) { var t = e.title || e.file; var pre = (e.category || '') + ' \u2014 '; if (t.indexOf(pre) === 0) t = t.slice(pre.length); ['Upper Body \u2014 ', 'Lower Body \u2014 ', 'Abdomen \u2014 '].forEach(function (pre2) { if (t.indexOf(pre2) === 0) t = t.slice(pre2.length); }); return t; }
  function ls(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function saveKey(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function fmtProgDate(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? (+p[1]) + '/' + (+p[2]) + '/' + p[0] : String(iso || ''); }
  function todayStr() { var n = new Date(); function z(x) { return (x < 10 ? '0' : '') + x; } return n.getFullYear() + '-' + z(n.getMonth() + 1) + '-' + z(n.getDate()); }
  function sortProg(arr) { arr.sort(function (x, y) { return (x.d < y.d ? -1 : x.d > y.d ? 1 : 0); }); }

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
    // Sync can land AFTER this page first renders; the groups are
    // computed by a function that can run again when the stored keys
    // change, and a watcher re-runs it.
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
        var setsAll = ls('ladderSets:' + f) || {};
        g.rows = []; // {group, text, own, date, setsV}
        (g.data.groups || []).forEach(function (gr) {
          var steps = (gr.steps || []).map(function (s) { return { text: s, own: false }; })
            .concat((added[gr.name] || []).map(function (s) { return { text: s, own: true }; }));
          steps.forEach(function (st) {
            var rec = setsAll[gr.name + '|' + st.text];
            var setsV = null;
            if (rec !== undefined && rec !== null) setsV = (typeof rec === 'object') ? rec.v : rec;
            g.rows.push({ group: gr.name, text: st.text, own: st.own, date: dates[gr.name + '|' + st.text] || '', setsV: setsV });
          });
        });
        g.total = g.rows.length;
        g.dated = g.rows.filter(function (r) { return !!r.date; }).length;
        g.pct = g.total ? Math.round(100 * g.dated / g.total) : 0;
      } else {
        g.kind = 'notes';
        // The notes.js read pipeline, verbatim in effect: progress
        // key renames, stored list (seed entries appended), retired
        // entries dropped, item renames applied — saving whenever the
        // housekeeping changes something, exactly as the list page.
        var prog = ls('noteProgress:' + f) || {};
        var dirty = false;
        if (g.data && g.data.progressRenames && typeof g.data.progressRenames === 'object') {
          Object.keys(g.data.progressRenames).forEach(function (oldKey) {
            var newKey = g.data.progressRenames[oldKey];
            if (!Array.isArray(prog[oldKey])) return;
            var seen = {}, merged = [];
            (prog[newKey] || []).concat(prog[oldKey]).forEach(function (en) {
              var sig = en.d + '\n' + en.t;
              if (seen[sig]) return;
              seen[sig] = 1; merged.push(en);
            });
            sortProg(merged);
            prog[newKey] = merged;
            delete prog[oldKey];
            dirty = true;
          });
          if (dirty) saveKey('noteProgress:' + f, prog);
        }
        var stored = ls('workoutNotes:' + f);
        var items, listDirty = false;
        if (Array.isArray(stored)) {
          items = stored.slice();
          (g.data.notes || []).forEach(function (n) { if (items.indexOf(n) === -1) { items.push(n); listDirty = true; } });
        } else items = (g.data.notes || []).slice();
        if (g.data && Array.isArray(g.data.retired) && g.data.retired.length) {
          var before = items.length;
          items = items.filter(function (n) { return g.data.retired.indexOf(n) === -1; });
          if (items.length !== before) listDirty = true;
        }
        if (g.data && g.data.noteRenames && typeof g.data.noteRenames === 'object') {
          Object.keys(g.data.noteRenames).forEach(function (oldName) {
            var newName = g.data.noteRenames[oldName];
            var i = items.indexOf(oldName);
            if (i === -1) return;
            if (items.indexOf(newName) === -1) items[i] = newName; else items.splice(i, 1);
            listDirty = true;
          });
        }
        if (listDirty) saveKey('workoutNotes:' + f, items);
        g.itemsAll = items;
        g.prog = prog;
        g.rows = items.map(function (t) {
          var arr = Array.isArray(prog[t]) ? prog[t].slice() : [];
          sortProg(arr);
          return { text: t, latest: arr.length ? arr[arr.length - 1] : null };
        });
        g.total = g.rows.length;
        g.dated = 0;
        g.pct = null;
      }
    });
    }
    computeGroups();

    // ---------- editor state ----------
    var editing = null;     // {gi, ri} row whose editor is open
    var editingProg = null; // {gi, ri, j} progress entry being edited
    var armedKey = null;    // two-tap arm: 'step:<gi>:<ri>' or 'item:<gi>:<ri>'
    var editMsg = '';       // refusal note shown inside the open editor

    function rerender() { computeGroups(); renderAll(); }
    function key2(g, r) { return r.group + '|' + r.text; }

    // ---------- ladder operations (mirror ladder.js) ----------
    function opSaveDate(g, r, val) {
      var all = ls('ladderDates:' + g.entry.file) || {};
      if (val) all[key2(g, r)] = val; else delete all[key2(g, r)];
      saveKey('ladderDates:' + g.entry.file, all);
    }
    function opSaveSets(g, r, v) {
      var all = ls('ladderSets:' + g.entry.file) || {};
      var k = key2(g, r);
      if (v === '') delete all[k];
      else {
        var prev = all[k];
        var d = (prev && typeof prev === 'object' && prev.d) ? prev.d : todayStr();
        all[k] = { v: v, d: d };
      }
      saveKey('ladderSets:' + g.entry.file, all);
    }
    function opAddStep(g, groupName, text) {
      var added = ls('ladderAdded:' + g.entry.file) || {};
      if (!Array.isArray(added[groupName])) added[groupName] = [];
      added[groupName].push(text);
      saveKey('ladderAdded:' + g.entry.file, added);
    }
    function opRenameStep(g, r, newText) {
      var aKey = 'ladderAdded:' + g.entry.file;
      var added = ls(aKey) || {};
      var arr = Array.isArray(added[r.group]) ? added[r.group] : [];
      var i = arr.indexOf(r.text);
      if (i < 0) return false;
      arr[i] = newText;
      added[r.group] = arr;
      saveKey(aKey, added);
      ['ladderDates:', 'ladderSets:'].forEach(function (pre) {
        var all = ls(pre + g.entry.file) || {};
        var oldK = r.group + '|' + r.text, newK = r.group + '|' + newText;
        if (all[oldK] !== undefined) {
          if (all[newK] === undefined) all[newK] = all[oldK];
          delete all[oldK];
          saveKey(pre + g.entry.file, all);
        }
      });
      return true;
    }
    function opDeleteStep(g, r) {
      var aKey = 'ladderAdded:' + g.entry.file;
      var added = ls(aKey) || {};
      added[r.group] = (added[r.group] || []).filter(function (s) { return s !== r.text; });
      saveKey(aKey, added);
      var dates = ls('ladderDates:' + g.entry.file) || {};
      delete dates[key2(g, r)];
      saveKey('ladderDates:' + g.entry.file, dates);
    }
    // ---------- notes operations (mirror notes.js) ----------
    function opAddItem(g, text) {
      var items = g.itemsAll.slice();
      items.push(text);
      saveKey('workoutNotes:' + g.entry.file, items);
    }
    function opRenameItem(g, r, newText) {
      var items = g.itemsAll.slice();
      var i = items.indexOf(r.text);
      if (i < 0) return 'gone';
      if (items.indexOf(newText) !== -1) return 'dupe';
      items[i] = newText;
      saveKey('workoutNotes:' + g.entry.file, items);
      var prog = ls('noteProgress:' + g.entry.file) || {};
      if (prog[r.text]) {
        var moved = prog[r.text];
        delete prog[r.text];
        prog[newText] = (prog[newText] || []).concat(moved);
        sortProg(prog[newText]);
        saveKey('noteProgress:' + g.entry.file, prog);
      }
      return 'ok';
    }
    function opDeleteItem(g, r) {
      var items = g.itemsAll.slice();
      var i = items.indexOf(r.text);
      if (i >= 0) items.splice(i, 1);
      saveKey('workoutNotes:' + g.entry.file, items);
      var prog = ls('noteProgress:' + g.entry.file) || {};
      if (prog[r.text]) { delete prog[r.text]; saveKey('noteProgress:' + g.entry.file, prog); }
    }
    function opAddProg(g, itemText, d, t) {
      var prog = ls('noteProgress:' + g.entry.file) || {};
      if (!Array.isArray(prog[itemText])) prog[itemText] = [];
      prog[itemText].push({ d: d || todayStr(), t: t });
      sortProg(prog[itemText]);
      saveKey('noteProgress:' + g.entry.file, prog);
    }
    function opEditProg(g, itemText, j, d, t) {
      var prog = ls('noteProgress:' + g.entry.file) || {};
      if (!Array.isArray(prog[itemText]) || !prog[itemText][j]) return;
      prog[itemText][j] = { d: d || prog[itemText][j].d, t: t };
      sortProg(prog[itemText]);
      saveKey('noteProgress:' + g.entry.file, prog);
    }
    function opDeleteProg(g, itemText, j) {
      var prog = ls('noteProgress:' + g.entry.file) || {};
      if (!Array.isArray(prog[itemText])) return;
      prog[itemText].splice(j, 1);
      saveKey('noteProgress:' + g.entry.file, prog);
    }

    function openHref(g) { return g.kind === 'ladder' ? 'ladder.html?ladder=' + encodeURIComponent(g.entry.file) : 'notes.html?notes=' + encodeURIComponent(g.entry.file); }
    function isEditing(gi, ri) { return editing && editing.gi === gi && editing.ri === ri; }

    function ladderEditor(g, gi, r, ri) {
      var h = '<div class="tp-topic-row tp-editor">';
      h += '<div class="tp-ed-block"><span class="tp-ed-label">Date for this step:</span>' +
        '<input type="date" class="le-date" data-gi="' + gi + '" data-ri="' + ri + '" value="' + esc(r.date || '') + '">' +
        '<button type="button" data-act="save-date" data-gi="' + gi + '" data-ri="' + ri + '">Save date</button>' +
        '<span class="tp-ed-hint">Blank date = no date.</span></div>';
      h += '<div class="tp-ed-block"><span class="tp-ed-label">Sets logged:</span>' +
        '<input type="text" class="le-sets" data-gi="' + gi + '" data-ri="' + ri + '" placeholder="Sets, e.g. 2.5" value="' + esc(r.setsV === null || r.setsV === undefined ? '' : String(r.setsV)) + '">' +
        '<button type="button" data-act="save-sets" data-gi="' + gi + '" data-ri="' + ri + '">Save sets</button>' +
        '<span class="tp-ed-hint">Blank = erase the sets record.</span></div>';
      if (r.own) {
        h += '<div class="tp-ed-block"><span class="tp-ed-label">Step name (your added step):</span>' +
          '<input type="text" class="le-step" data-gi="' + gi + '" data-ri="' + ri + '" value="' + esc(r.text) + '">' +
          '<button type="button" data-act="save-step" data-gi="' + gi + '" data-ri="' + ri + '">Save step name</button></div>';
        var armK = 'step:' + gi + ':' + ri;
        h += '<div class="tp-ed-block"><button type="button" data-act="del-step" data-gi="' + gi + '" data-ri="' + ri + '">' + (armedKey === armK ? 'Tap again to delete step' : 'Delete step') + '</button>' +
          '<button type="button" data-act="cancel" data-gi="' + gi + '" data-ri="' + ri + '">Cancel</button></div>';
      } else {
        h += '<div class="tp-ed-block"><span class="tp-ed-hint">Seeded step — its name comes from the list file and is not renamed here.</span>' +
          '<button type="button" data-act="cancel" data-gi="' + gi + '" data-ri="' + ri + '">Cancel</button></div>';
      }
      if (editMsg) h += '<div class="tp-ed-block tp-ed-msg">' + esc(editMsg) + '</div>';
      return h + '</div>';
    }

    function notesEditor(g, gi, r, ri) {
      var entries = (g.prog && Array.isArray(g.prog[r.text])) ? g.prog[r.text] : [];
      var h = '<div class="tp-topic-row tp-editor">';
      h += '<div class="tp-ed-block"><span class="tp-ed-label">Item name:</span>' +
        '<input type="text" class="ne-name" data-gi="' + gi + '" data-ri="' + ri + '" value="' + esc(r.text) + '">' +
        '<button type="button" data-act="save-item" data-gi="' + gi + '" data-ri="' + ri + '">Save name</button>' +
        '<button type="button" data-act="cancel" data-gi="' + gi + '" data-ri="' + ri + '">Cancel</button></div>';
      var armK = 'item:' + gi + ':' + ri;
      h += '<div class="tp-ed-block"><button type="button" data-act="del-item" data-gi="' + gi + '" data-ri="' + ri + '">' + (armedKey === armK ? 'Tap again to delete item (its progress goes with it)' : 'Delete item') + '</button></div>';
      h += '<div class="tp-ed-block"><span class="tp-ed-label">Progress entries:</span></div>';
      if (!entries.length) h += '<div class="tp-ed-block tp-ed-hint">No progress logged yet.</div>';
      entries.forEach(function (en, j) {
        if (editingProg && editingProg.gi === gi && editingProg.ri === ri && editingProg.j === j) {
          h += '<div class="tp-ed-block"><input type="date" class="ne-pdate" data-gi="' + gi + '" data-ri="' + ri + '" data-j="' + j + '" value="' + esc(en.d || '') + '">' +
            '<input type="text" class="ne-ptext" data-gi="' + gi + '" data-ri="' + ri + '" data-j="' + j + '" value="' + esc(en.t) + '">' +
            '<button type="button" data-act="save-prog" data-gi="' + gi + '" data-ri="' + ri + '" data-j="' + j + '">Save</button>' +
            '<button type="button" data-act="cancel-prog" data-gi="' + gi + '" data-ri="' + ri + '" data-j="' + j + '">Cancel</button></div>';
        } else {
          h += '<div class="tp-ed-block"><strong>' + esc(fmtProgDate(en.d)) + '</strong> \u2014 ' + esc(en.t) +
            ' <button type="button" data-act="edit-prog" data-gi="' + gi + '" data-ri="' + ri + '" data-j="' + j + '">Edit</button>' +
            ' <button type="button" data-act="del-prog" data-gi="' + gi + '" data-ri="' + ri + '" data-j="' + j + '">\u2715</button></div>';
        }
      });
      if (editMsg) h += '<div class="tp-ed-block tp-ed-msg">' + esc(editMsg) + '</div>';
      return h + '</div>';
    }

    function renderAll() {
      var totalSteps = groups.reduce(function (s, g) { return s + (g.kind === 'ladder' ? g.total : 0); }, 0);
      var totalDated = groups.reduce(function (s, g) { return s + (g.kind === 'ladder' ? g.dated : 0); }, 0);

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
        html += '<p class="tp-detail-counts"><a class="tp-practice" href="' + openHref(g) + '">Open list</a></p>';
        if (g.kind === 'ladder') {
          var curGroup = null;
          function closeGroup() {
            if (curGroup === null) return;
            html += '<div class="tp-topic-row tp-add-row"><input type="text" class="ls-add-input" data-gi="' + gi + '" data-group="' + esc(curGroup) + '" placeholder="Add a step to ' + esc(curGroup) + '\u2026"><button type="button" data-act="add-step" data-gi="' + gi + '" data-group="' + esc(curGroup) + '">Add step</button></div>';
          }
          g.rows.forEach(function (r, ri) {
            if (r.group !== curGroup) { closeGroup(); curGroup = r.group; html += '<p class="tp-detail-group" style="color:' + g.color + '">' + esc(curGroup) + '</p>'; }
            var meta = (r.date ? esc(r.date) : 'no date') + (r.setsV === null || r.setsV === undefined ? '' : ' \u00B7 Sets logged: ' + esc(String(r.setsV)));
            html += '<div class="tp-topic-row"><span class="tp-topic-name">' + esc(r.text) + (r.own ? ' \u00B7 yours' : '') + '</span><span class="tp-topic-meta">' + meta + '</span><button type="button" data-act="edit" data-gi="' + gi + '" data-ri="' + ri + '">Edit</button></div>';
            if (isEditing(gi, ri)) html += ladderEditor(g, gi, r, ri);
          });
          closeGroup();
          if (!g.rows.length) html += '<p class="tp-detail-hint">No entries yet.</p>';
        } else {
          g.rows.forEach(function (r, ri) {
            html += '<div class="tp-topic-row"><span class="tp-topic-name">' + esc(r.text) + '</span><button type="button" data-act="edit" data-gi="' + gi + '" data-ri="' + ri + '">Edit</button></div>';
            if (r.latest) html += '<div class="tp-topic-row"><span class="tp-topic-meta">' + esc(fmtProgDate(r.latest.d)) + ' \u2014 ' + esc(r.latest.t) + '</span></div>';
            html += '<div class="tp-topic-row tp-prog-add"><input type="date" class="tp-prog-date" data-gi="' + gi + '" data-ri="' + ri + '" value="' + todayStr() + '"><input type="text" class="tp-prog-text" data-gi="' + gi + '" data-ri="' + ri + '" placeholder="Add progress\u2026"><button type="button" class="tp-prog-btn" data-gi="' + gi + '" data-ri="' + ri + '">Add</button></div>';
            if (isEditing(gi, ri)) html += notesEditor(g, gi, r, ri);
          });
          if (!g.rows.length) html += '<p class="tp-detail-hint">No entries yet.</p>';
          html += '<div class="tp-topic-row tp-add-row"><input type="text" class="ns-add-input" data-gi="' + gi + '" placeholder="Add an item\u2026"><button type="button" data-act="add-item" data-gi="' + gi + '">Add item</button></div>';
        }
      });
      box.innerHTML = html;
      wire(box);
    }

    function q(box, sel) { return box.querySelector(sel); }
    function inputVal(box, cls, gi, ri, j) {
      var sel = '.' + cls + '[data-gi="' + gi + '"][data-ri="' + ri + '"]' + (j === undefined ? '' : '[data-j="' + j + '"]');
      var n = box.querySelector(sel);
      return n ? n.value : '';
    }

    function wire(box) {
      box.querySelectorAll('.tp-prog-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var gi = +btn.getAttribute('data-gi'), ri = +btn.getAttribute('data-ri');
          var g2 = groups[gi];
          if (!g2 || g2.kind !== 'notes') return;
          var item = g2.rows[ri];
          if (!item) return;
          var t = inputVal(box, 'tp-prog-text', gi, ri).trim();
          if (!t) return;
          var d = inputVal(box, 'tp-prog-date', gi, ri).trim() || todayStr();
          opAddProg(g2, item.text, d, t);
          rerender();
        });
      });
      box.querySelectorAll('button[data-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-act');
          var gi = +btn.getAttribute('data-gi');
          var ri = btn.getAttribute('data-ri') === null ? -1 : +btn.getAttribute('data-ri');
          var j = btn.getAttribute('data-j') === null ? -1 : +btn.getAttribute('data-j');
          var g = groups[gi];
          if (!g) return;
          var r = (ri >= 0 && g.rows) ? g.rows[ri] : null;
          editMsg = '';
          if (act === 'edit') { editing = isEditing(gi, ri) ? null : { gi: gi, ri: ri }; editingProg = null; armedKey = null; renderAll(); return; }
          if (act === 'cancel') { editing = null; editingProg = null; armedKey = null; renderAll(); return; }
          if (act === 'add-step') {
            var grp = btn.getAttribute('data-group');
            var inp = q(box, '.ls-add-input[data-gi="' + gi + '"][data-group="' + grp + '"]');
            var t1 = inp ? inp.value.trim() : '';
            if (!t1) return;
            opAddStep(g, grp, t1);
            rerender();
            return;
          }
          if (act === 'add-item') {
            var inp2 = q(box, '.ns-add-input[data-gi="' + gi + '"]');
            var t2 = inp2 ? inp2.value.trim() : '';
            if (!t2) return;
            opAddItem(g, t2);
            rerender();
            return;
          }
          if (!r) return;
          if (act === 'save-date') { opSaveDate(g, r, inputVal(box, 'le-date', gi, ri).trim()); editing = null; rerender(); return; }
          if (act === 'save-sets') { opSaveSets(g, r, inputVal(box, 'le-sets', gi, ri).trim()); editing = null; rerender(); return; }
          if (act === 'save-step') {
            var nv = inputVal(box, 'le-step', gi, ri).trim();
            if (nv && nv !== r.text && opRenameStep(g, r, nv)) editing = null;
            rerender();
            return;
          }
          if (act === 'del-step') {
            var k1 = 'step:' + gi + ':' + ri;
            if (armedKey !== k1) { armedKey = k1; renderAll(); return; }
            armedKey = null; editing = null;
            opDeleteStep(g, r);
            rerender();
            return;
          }
          if (act === 'save-item') {
            var nm = inputVal(box, 'ne-name', gi, ri).trim();
            if (!nm || nm === r.text) { editing = null; renderAll(); return; }
            var res = opRenameItem(g, r, nm);
            if (res === 'dupe') { editMsg = 'Another entry already has that name.'; renderAll(); return; }
            editing = null;
            rerender();
            return;
          }
          if (act === 'del-item') {
            var k2 = 'item:' + gi + ':' + ri;
            if (armedKey !== k2) { armedKey = k2; renderAll(); return; }
            armedKey = null; editing = null; editingProg = null;
            opDeleteItem(g, r);
            rerender();
            return;
          }
          if (act === 'edit-prog') { editingProg = { gi: gi, ri: ri, j: j }; renderAll(); return; }
          if (act === 'cancel-prog') { editingProg = null; renderAll(); return; }
          if (act === 'save-prog') {
            var pt = inputVal(box, 'ne-ptext', gi, ri, j).trim();
            if (!pt) return;
            opEditProg(g, r.text, j, inputVal(box, 'ne-pdate', gi, ri, j).trim(), pt);
            editingProg = null;
            rerender();
            return;
          }
          if (act === 'del-prog') { opDeleteProg(g, r.text, j); rerender(); return; }
        });
      });
    }
    renderAll();

    // Watcher: if his synced data lands (or changes in another tab) after
    // this page first drew, recompute and re-render so the view always
    // matches the list pages.
    function stateSig() {
      var s = '';
      groups.forEach(function (g) {
        var f = g.entry.file;
        s += f + '|' + (localStorage.getItem('workoutNotes:' + f) || '') + '|' + (localStorage.getItem('noteProgress:' + f) || '') + '|' + (localStorage.getItem('ladderDates:' + f) || '') + '|' + (localStorage.getItem('ladderAdded:' + f) || '') + '|' + (localStorage.getItem('ladderSets:' + f) || '') + ';';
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
