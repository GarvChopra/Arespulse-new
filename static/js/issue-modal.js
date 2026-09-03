/* AreaPulse — shared issue detail modal.
   window.APIssueModal.open(id [, seed] [, opts])
     opts.full = true  → detailed view (My Reports): adds the responsible
                         authority card + AI Draft Complaint.
     default           → compact view (All Issues).
   Consumes the full /issue/<id>/detail payload:
     { issue, timeline, matched_agency, maps_link }                          */
(function () {
  var scrim, box;
  function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : t; return d.innerHTML; }
  function ago(ts) {
    if (!ts) return ''; var s = Date.now() / 1000 - ts;
    if (s < 3600) return Math.max(1, Math.floor(s / 60)) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hours ago';
    return Math.floor(s / 86400) + 'd ago';
  }
  function apId(i) { return 'AP-' + String(i.id).padStart(5, '0'); }
  function titleCase(t) { return String(t || '').replace(/(^|[\s_-])\w/g, function (c) { return c.toUpperCase(); }).replace(/[_-]/g, ' '); }
  // Headline: prefer the issue's own AI `title`; else first sentence of the
  // description, capped. Full description still shows in its own section.
  function headline(i) {
    if (i && i.title && String(i.title).trim()) return String(i.title).trim();
    var t = String((i && i.description) || 'Reported issue').trim();
    var m = t.match(/^[\s\S]{0,90}?[.!?](\s|$)/);
    if (m) return m[0].trim().replace(/[.!?]$/, '');
    return t.length > 84 ? t.slice(0, 84).replace(/\s\S*$/, '') + '…' : t;
  }
  function badge(i) {
    if (i.status === 'resolved') return ['RESOLVED', 'b-resolved'];
    if (i.is_escalated || i.escalated || i.status === 'escalated') return ['ESCALATED', 'b-escalated'];
    if (['acknowledged', 'in_progress'].indexOf(i.status) > -1) return ['IN PROGRESS', 'b-progress'];
    if (i.is_verified || i.verified) return ['VERIFIED', 'b-new'];
    return ['OPEN', 'b-open'];
  }
  // Prefer the server timeline states when present; fall back to deriving from status.
  function steps(i, timeline) {
    if (timeline && timeline.length === 4) {
      return timeline.map(function (t) { return t.state === 'done'; });
    }
    var v = i.is_verified || i.verified || ['acknowledged', 'in_progress', 'resolved'].indexOf(i.status) > -1;
    var e = i.is_escalated || i.escalated || i.status === 'escalated';
    var r = i.status === 'resolved';
    return [true, v, e || r, r];
  }

  function ensure() {
    if (scrim) return;
    scrim = document.createElement('div');
    scrim.className = 'imd-scrim'; scrim.hidden = true;
    scrim.innerHTML = '<div class="imd" id="imdBox"></div>';
    document.body.appendChild(scrim);
    box = scrim.querySelector('#imdBox');
    scrim.addEventListener('click', function (e) { if (e.target === scrim) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function close() { if (scrim) { scrim.hidden = true; document.body.style.overflow = ''; } }

  var SEV = { high: ['HIGH', 's-high'], medium: ['MEDIUM', 's-med'], low: ['LOW', 's-low'] };

  function render(i, detail, opts) {
    detail = detail || {}; opts = opts || {};
    var b = badge(i), st = steps(i, detail.timeline);
    var sev = SEV[(i.severity || 'medium').toLowerCase()] || SEV.medium;
    var STEP = [
      ['Open', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>'],
      ['Verified', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/></svg>'],
      ['Escalated', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m3 17 6-6 4 4 8-8M17 7h4v4"/></svg>'],
      ['Resolved', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m5 13 4 4L19 7"/></svg>']
    ];
    var img = i.has_image ? '<img class="imd-img" src="/issue/' + i.id + '/image" alt="" onerror="this.style.display=\'none\'">' : '';
    var when = i.timestamp ? new Date(i.timestamp * 1000).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

    var gps = (i.lat != null && i.lng != null)
      ? i.lat.toFixed(4) + '° N, ' + i.lng.toFixed(4) + '° E'
      : 'Not provided';
    var mapsLink = detail.maps_link || (i.lat != null && i.lng != null ? 'https://maps.google.com/?q=' + i.lat + ',' + i.lng : '');

    var ag = detail.matched_agency || {};
    var agencyHtml = '';
    if (opts.full && ag && ag.name) {
      agencyHtml =
        '<div class="imd-label">RESPONSIBLE AUTHORITY</div>' +
        '<div class="imd-agency">' +
          '<div class="ag-name">' + esc(ag.name) + '</div>' +
          (ag.focus || ag.department ? '<div class="ag-focus">' + esc(ag.focus || ag.department) + '</div>' : '') +
          '<div class="ag-actions">' +
            (ag.phone ? '<a class="ag-btn" href="tel:' + esc(ag.phone) + '">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9Z"/></svg>' +
              esc(ag.phone) + '</a>' : '') +
            (ag.email ? '<a class="ag-btn" href="mailto:' + esc(ag.email) + '">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/></svg>Email</a>' : '') +
            '<button class="ag-btn ag-btn-primary" id="imdDraftBtn">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v4M12 17v4M5 12H1M23 12h-4"/><path d="m18.4 5.6-2.9 2.9M8.5 15.5l-2.9 2.9M18.4 18.4l-2.9-2.9M8.5 8.5 5.6 5.6"/></svg>' +
              'AI Draft Complaint</button>' +
          '</div>' +
          '<div class="ag-draft" id="imdDraft" hidden></div>' +
        '</div>';
    }

    box.innerHTML =
      '<div class="imd-inner">' +
        '<div class="imd-top"><span class="imd-id">#' + apId(i) + '</span><span class="imd-badge ' + b[1] + '">' + b[0] + '</span>' +
        '<span class="imd-badge imd-sev ' + sev[1] + '">' + sev[0] + '</span>' +
        '<svg class="imd-x" id="imdX" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></div>' +
        '<div class="imd-body"><div>' +
          '<h3>' + esc(headline(i)) + '</h3>' +
          '<div class="imd-loc"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s7-5.686 7-11a7 7 0 1 0-14 0c0 5.314 7 11 7 11Z"/></svg>' + esc(i.area || 'Delhi') + (i.landmark ? ' · ' + esc(i.landmark) : '') + '</div>' +
          '<div class="imd-time"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' + ago(i.timestamp) + (i.user ? '  ·  Reported by: ' + esc(i.user) : '') + '</div>' +
        '</div>' +
        '<div class="imd-up" id="imdUpBox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span class="n" id="imdUpN">' + (i.upvotes || 0) + '</span><span class="l">UPVOTES</span></div>' +
        '</div>' +
        img +
        '<div class="imd-label">DESCRIPTION</div><div class="imd-desc">' + esc(i.description || '—') + '</div>' +
        '<div class="imd-grid">' +
          '<div><div class="k">CATEGORY</div><div class="v">' + esc(titleCase(i.tag || 'other')) + '</div></div>' +
          '<div><div class="k">SEVERITY</div><div class="v">' + esc((i.severity || 'medium').toUpperCase()) + '</div></div>' +
          '<div><div class="k">STATUS</div><div class="v">' + esc(titleCase(i.status || 'open')) + '</div></div>' +
          '<div><div class="k">REPORTED ON</div><div class="v">' + when + '</div></div>' +
          '<div><div class="k">REPORTED BY</div><div class="v">' + esc(i.user || 'anonymous') + '</div></div>' +
          '<div><div class="k">LOCATION</div><div class="v">' + esc(gps) + '</div>' +
            (mapsLink ? '<div class="vs"><a href="' + esc(mapsLink) + '" target="_blank" rel="noopener">View on map ↗</a></div>' : '') + '</div>' +
        '</div>' +
        '<div class="imd-label">RESOLUTION PROGRESS</div>' +
        '<div class="imd-status">' + STEP.map(function (s, idx) {
          return '<div class="imd-step ' + (st[idx] ? 'done' : '') + '"><span class="d">' + s[1] + '</span><span class="nm">' + s[0] + '</span></div>';
        }).join('') + '</div>' +
        agencyHtml +
      '</div>' +
      '<div class="imd-actions">' +
        '<button class="act-up" id="imdUpBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>Upvote</button>' +
        '<button class="act-close" id="imdCloseBtn">Close</button>' +
      '</div>';

    box.querySelector('#imdX').addEventListener('click', close);
    box.querySelector('#imdCloseBtn').addEventListener('click', close);
    function doVote() {
      fetch('/upvote/' + i.id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: window.AP_USER || 'anonymous' }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var delta = d.action === 'removed' ? -1 : 1;
          i.upvotes = Math.max(0, (i.upvotes || 0) + delta);
          box.querySelector('#imdUpN').textContent = i.upvotes;
          box.querySelector('#imdUpBox').classList.toggle('voted', delta > 0);
          box.querySelector('#imdUpBtn').classList.toggle('voted', delta > 0);
        }).catch(function () {});
    }
    box.querySelector('#imdUpBtn').addEventListener('click', doVote);
    box.querySelector('#imdUpBox').addEventListener('click', doVote);

    var draftBtn = box.querySelector('#imdDraftBtn');
    if (draftBtn) {
      draftBtn.addEventListener('click', function () {
        var out = box.querySelector('#imdDraft');
        draftBtn.disabled = true;
        var label = draftBtn.querySelector('svg') ? draftBtn.innerHTML : '';
        draftBtn.textContent = 'Drafting…';
        fetch('/ai/draft-complaint/' + i.id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            draftBtn.disabled = false;
            draftBtn.innerHTML = label || 'AI Draft Complaint';
            if (d.error || (!d.subject && !d.body_text)) { out.hidden = false; out.textContent = d.error || 'Could not draft a complaint.'; return; }
            out.hidden = false;
            out.innerHTML =
              '<div class="dr-subj">' + esc(d.subject || '') + '</div>' +
              '<pre class="dr-body">' + esc(d.body_text || '') + '</pre>' +
              '<button class="ag-btn dr-copy" id="imdDraftCopy">Copy letter</button>';
            var cp = out.querySelector('#imdDraftCopy');
            cp.addEventListener('click', function () {
              var full = (d.subject ? 'Subject: ' + d.subject + '\n\n' : '') + (d.body_text || '');
              (navigator.clipboard ? navigator.clipboard.writeText(full) : Promise.reject()).then(
                function () { cp.textContent = 'Copied ✓'; }, function () { cp.textContent = 'Copy failed'; });
            });
          })
          .catch(function () {
            draftBtn.disabled = false;
            draftBtn.innerHTML = label || 'AI Draft Complaint';
            var out = box.querySelector('#imdDraft'); out.hidden = false; out.textContent = 'Could not reach the AI service.';
          });
      });
    }
  }

  function open(id, seed, opts) {
    opts = opts || {};
    ensure();
    scrim.hidden = false; document.body.style.overflow = 'hidden';
    if (seed) render(seed, null, opts);
    else box.innerHTML = '<div class="imd-loading">Loading…</div>';
    fetch('/issue/' + id + '/detail').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && d.issue) render(Object.assign({}, seed || {}, d.issue), d, opts);
      else if (!seed) box.innerHTML = '<div class="imd-loading">Could not load this issue.</div>';
    }).catch(function () { if (!seed) box.innerHTML = '<div class="imd-loading">Could not load this issue.</div>'; });
  }

  window.APIssueModal = { open: open, close: close };
})();
