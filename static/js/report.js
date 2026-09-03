/* AreaPulse — report form (Figma 535-71) */
(function () {
  var FALLBACK_AREAS = ['Connaught Place', 'Karol Bagh', 'Lajpat Nagar', 'Dwarka', 'Rohini',
    'Saket', 'Hauz Khas', 'Nehru Place', 'Chandni Chowk', 'Civil Lines', 'ITO', 'Vasant Kunj'];

  var sel = document.getElementById('rf-area');
  fetch('/areas').then(function (r) { return r.json(); }).then(function (d) {
    var list = Array.isArray(d) ? d : (d && d.areas) || [];
    list = list.map(function (a) { return typeof a === 'string' ? a : (a.name || a.area); }).filter(Boolean);
    if (!list.length) list = FALLBACK_AREAS;
    list.forEach(function (a) { var o = document.createElement('option'); o.value = a; o.textContent = a; sel.appendChild(o); });
  }).catch(function () {
    FALLBACK_AREAS.forEach(function (a) { var o = document.createElement('option'); o.value = a; o.textContent = a; sel.appendChild(o); });
  });

  // file
  var file = document.getElementById('rfFile'), drop = document.getElementById('rfDrop');
  file.addEventListener('change', function () {
    if (file.files[0]) {
      document.getElementById('rfDropText').textContent = file.files[0].name;
      drop.classList.add('has-file');
    }
  });

  // pin on map
  var pinBtn = document.getElementById('rfPin');
  pinBtn.addEventListener('click', function () {
    var lat = document.getElementById('rf-lat'), lng = document.getElementById('rf-lng');
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(function (p) {
        lat.value = p.coords.latitude.toFixed(6); lng.value = p.coords.longitude.toFixed(6);
        pinBtn.classList.add('pinned');
        pinBtn.childNodes[0].nodeValue = 'Location pinned ✓ ';
      }, function () {
        lat.value = '28.6139'; lng.value = '77.2090';
        pinBtn.classList.add('pinned'); pinBtn.childNodes[0].nodeValue = 'Location set (Delhi) ';
      });
    }
  });
  document.getElementById('rfAuto').addEventListener('click', function () { pinBtn.click(); });

  // ── AI moderation result modal ─────────────────────────────────────────────
  var ICONS = {
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.7 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
    info:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
    suspend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>'
  };
  var scrim = document.getElementById('modScrim');
  var card  = document.getElementById('modCard');

  function closeMod() { scrim.hidden = true; document.body.style.overflow = ''; }

  function showMod(opts) {
    // opts: {kind:'warning'|'info'|'suspend', title, reason, strikes, limit, note, actions:[{label,href|onClick,primary}]}
    card.className = 'mod-card is-' + opts.kind;
    document.getElementById('modIco').innerHTML = ICONS[opts.kind] || ICONS.info;
    document.getElementById('modTitle').textContent = opts.title;
    document.getElementById('modReason').textContent = opts.reason || '';

    var sw = document.getElementById('modStrikes');
    if (opts.strikes != null && opts.limit) {
      sw.hidden = false;
      var dots = '';
      for (var k = 0; k < opts.limit; k++) {
        var cls = k < opts.strikes ? (opts.strikes >= opts.limit ? 'max' : 'used') : '';
        dots += '<span class="' + cls + '"></span>';
      }
      document.getElementById('modStrikeDots').innerHTML = dots;
      document.getElementById('modStrikeLabel').textContent =
        opts.strikes >= opts.limit
          ? 'Strike ' + opts.limit + ' of ' + opts.limit + ' — limit reached'
          : 'Strike ' + opts.strikes + ' of ' + opts.limit;
    } else {
      sw.hidden = true;
    }

    var note = document.getElementById('modNote');
    if (opts.note) { note.hidden = false; note.textContent = opts.note; }
    else { note.hidden = true; }

    var act = document.getElementById('modActions');
    act.innerHTML = '';
    (opts.actions || [{ label: 'OK', primary: true, onClick: closeMod }]).forEach(function (a) {
      var el;
      if (a.href) { el = document.createElement('a'); el.href = a.href; }
      else { el = document.createElement('button'); el.type = 'button'; el.addEventListener('click', a.onClick || closeMod); }
      el.className = a.primary ? 'mod-btn-primary' : 'mod-btn-ghost';
      el.textContent = a.label;
      act.appendChild(el);
    });

    scrim.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  scrim.addEventListener('click', function (e) { if (e.target === scrim && !card.classList.contains('is-suspend')) closeMod(); });

  // On load: if this account is already suspended, block the form up front.
  fetch('/me/moderation').then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
    if (!m) return;
    if (m.banned) {
      btn.disabled = true; btn.textContent = 'Account suspended';
      showMod({
        kind: 'suspend',
        title: 'Account suspended',
        reason: m.reason || 'Your account has been suspended for repeated policy violations.',
        strikes: m.strike_limit, limit: m.strike_limit,
        note: m.permanent
          ? 'This suspension is permanent. Contact support if you believe this is a mistake.'
          : 'Your account is suspended for 24 hours. You can still browse AreaPulse but cannot submit new reports until it lifts.',
        actions: [{ label: 'Back to home', href: '/', primary: true }]
      });
    } else if (m.strikes > 0) {
      var warn = document.createElement('div');
      warn.className = 'rm-msg';
      warn.style.cssText = 'display:block;background:#FFF7ED;border:1px solid #FED7AA;color:#9A3412;';
      warn.textContent = '⚠ ' + m.strikes + ' of ' + m.strike_limit +
        ' policy strikes on your account. ' + (m.strike_limit - m.strikes) +
        ' more will suspend it for 24 hours.';
      form.insertBefore(warn, form.firstChild);
    }
  }).catch(function () {});

  function resetBtn() {
    btn.disabled = false;
    btn.innerHTML = 'Submit Report <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/></svg>';
  }

  function handleRejection(j) {
    resetBtn();
    var reason = j.error || 'Your report could not be accepted.';
    var strikes = j.strikes || 0, limit = j.strike_limit || 3;

    // Suspension takeover — no dismiss, must leave.
    if (j.banned || j.action === 'ban') {
      var permanent = /permanent/i.test(reason);
      showMod({
        kind: 'suspend',
        title: 'Account suspended',
        reason: reason,
        strikes: limit, limit: limit,
        note: permanent
          ? 'This suspension is permanent because an AI-generated image was submitted. Contact support if you believe this is a mistake.'
          : 'Your account is suspended for 24 hours after 3 policy violations. You can still browse AreaPulse, but cannot submit new reports until the suspension lifts.',
        actions: [{ label: 'Back to home', href: '/', primary: true }]
      });
      return;
    }

    // Rate limit — informational, no strike.
    if (j.violation === 'rate_limit') {
      showMod({ kind: 'info', title: 'Slow down a moment', reason: reason,
        actions: [{ label: 'Got it', primary: true, onClick: closeMod }] });
      return;
    }

    // Strike-bearing violation (spam / AI-ish / duplicate / mismatch / false report).
    if (strikes > 0) {
      var left = Math.max(0, limit - strikes);
      showMod({
        kind: 'warning',
        title: 'Report not accepted',
        reason: reason,
        strikes: strikes, limit: limit,
        note: left === 1
          ? 'This is a recorded policy violation. One more and your account will be suspended for 24 hours.'
          : 'This is a recorded policy violation (' + left + ' remaining before your account is suspended).',
        actions: [{ label: 'Edit report', primary: true, onClick: closeMod }]
      });
      return;
    }

    // Plain validation error (too short, etc.) — no strike.
    showMod({ kind: 'info', title: 'Report not accepted', reason: reason,
      actions: [{ label: 'Edit report', primary: true, onClick: closeMod }] });
  }

  // ── submit ─────────────────────────────────────────────────────────────────
  var form = document.getElementById('reportForm'), msg = document.getElementById('rfMsg'),
    btn = document.getElementById('rfSubmit');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.hidden = true;
    if (!form.description.value.trim()) return;
    btn.disabled = true; btn.textContent = 'Submitting…';
    fetch('/report', { method: 'POST', body: new FormData(form) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; })
        .catch(function () { return { ok: r.ok, j: {} }; }); })
      .then(function (res) {
        var j = res.j || {};
        if (res.ok && j.status === 'merged') {
          resetBtn();
          // Geographic duplicate — merged into an existing report.
          showMod({
            kind: 'info',
            title: 'Already reported',
            reason: j.message || 'This issue is already on the map nearby. We added your report as corroboration.',
            actions: [
              { label: 'View that report', href: '/issues-all', primary: true },
              { label: 'Back to my reports', href: '/my-reports' }
            ]
          });
          return;
        }
        if (res.ok) {
          msg.hidden = false; msg.className = 'rm-msg ok';
          msg.textContent = 'Report submitted. Redirecting…';
          var nid = j.id || '';
          setTimeout(function () { location.href = '/my-reports?submitted=' + nid; }, 1600);
          return;
        }
        handleRejection(j);
      })
      .catch(function () {
        resetBtn();
        showMod({ kind: 'info', title: 'Something went wrong',
          reason: 'We could not reach the server. Please check your connection and try again.',
          actions: [{ label: 'Close', primary: true, onClick: closeMod }] });
      });
  });
})();
