/* AreaPulse — live issue map (Figma 978-156 / maps.png / MAPpopup-2.png) */
(function () {
  var cfg = window.AP_MAP || {};
  var DELHI = [28.6139, 77.209];

  var map = L.map('leafletMap', { zoomControl: false, attributionControl: false }).setView(DELHI, 11);
  L.control.attribution({ position: 'bottomright', prefix: false }).addAttribution('&copy; AreaPulse').addTo(map);

  // ---- base layers (map style switcher) ----
  var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  var LAYERS = {
    satellite: ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}',
    street: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    terrain: ESRI + 'World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    dark: ESRI + 'Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    traffic: ESRI + 'World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    grayscale: ESRI + 'Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
  };
  var current = null;
  function setStyle(name) {
    if (current) map.removeLayer(current);
    if (cfg.maptilerKey && name === 'satellite') {
      current = L.tileLayer('https://api.maptiler.com/maps/' + (cfg.maptilerStyle || 'hybrid') +
        '/{z}/{x}/{y}.png?key=' + cfg.maptilerKey, { maxZoom: 20, tileSize: 512, zoomOffset: -1 });
    } else {
      current = L.tileLayer(LAYERS[name] || LAYERS.satellite, { maxZoom: 19 });
    }
    current.addTo(map);
  }
  setStyle('satellite');

  var styleBtn = document.getElementById('mapStyleBtn'), stylePop = document.getElementById('mapStylePop');
  styleBtn.addEventListener('click', function (e) { e.stopPropagation(); stylePop.hidden = !stylePop.hidden; });
  document.getElementById('mapStyleClose').addEventListener('click', function () { stylePop.hidden = true; });
  document.addEventListener('click', function (e) { if (!stylePop.contains(e.target) && e.target !== styleBtn) stylePop.hidden = true; });
  document.getElementById('mapStyleGrid').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#mapStyleGrid button').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on'); setStyle(b.dataset.style); stylePop.hidden = true;
  });

  // ---- helpers ----
  var COLORS = { open: '#E4483B', acknowledged: '#F5A524', in_progress: '#F5A524', escalated: '#F5A524', resolved: '#1E9E54' };
  function pinIcon(color) {
    return L.divIcon({ className: 'ap-pin', iconSize: [20, 26], iconAnchor: [10, 25], popupAnchor: [0, -23],
      html: '<svg viewBox="0 0 26 34"><path d="M13 0C5.8 0 0 5.8 0 13c0 9.2 13 21 13 21s13-11.8 13-21C26 5.8 20.2 0 13 0Z" fill="' + color + '"/><circle cx="13" cy="13" r="5" fill="#fff"/></svg>' });
  }
  function timeAgo(ts) {
    if (!ts) return ''; var s = Date.now() / 1000 - ts;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hours ago';
    return Math.floor(s / 86400) + 'd ago';
  }
  function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : t; return d.innerHTML; }
  // A short headline for the panel/card. Prefers the issue's own `title`
  // (AI-generated summary); otherwise the first sentence of the description,
  // capped ~90 chars. The full text still shows in the DESCRIPTION section.
  function headline(i) {
    if (i && i.title && String(i.title).trim()) return String(i.title).trim();
    var t = String((i && i.description) || 'Reported issue').trim();
    var m = t.match(/^[\s\S]{0,90}?[.!?](\s|$)/);
    if (m) return m[0].trim().replace(/[.!?]$/, '');
    return t.length > 84 ? t.slice(0, 84).replace(/\s\S*$/, '') + '…' : t;
  }
  function isActive(i) { return (i.status || 'open') !== 'resolved'; }
  function apId(i) { return 'AP-' + String(i.id).padStart(5, '0'); }

  var ALL = [], byId = {}, markerById = {};
  var markers = (typeof L.markerClusterGroup === 'function'
    ? L.markerClusterGroup({
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 46,
        disableClusteringAtZoom: 16
      })
    : L.layerGroup()).addTo(map);
  var state = { tag: '', q: '', view: 'active', limit: 8 };

  function apply() {
    var rows = ALL.filter(function (i) {
      if (state.tag && (i.tag || '') !== state.tag) return false;
      if (state.q) { var h = ((i.description||'')+' '+(i.area||'')+' '+(i.tag||'')).toLowerCase(); if (h.indexOf(state.q) === -1) return false; }
      return state.view === 'active' ? isActive(i) : !isActive(i);
    });
    var mapRows = ALL.filter(function (i) {
      if (state.tag && (i.tag || '') !== state.tag) return false;
      if (state.q) { var h = ((i.description||'')+' '+(i.area||'')).toLowerCase(); if (h.indexOf(state.q) === -1) return false; }
      return true;
    });
    markers.clearLayers(); markerById = {};
    mapRows.forEach(function (i) {
      if (i.lat == null || i.lng == null) return;
      var m = L.marker([i.lat, i.lng], { icon: pinIcon(COLORS[i.status] || COLORS.open) });
      m.bindPopup(popupHtml(i), { closeButton: false, minWidth: 252, maxWidth: 252, autoPanPadding: [24, 24] });
      m.on('popupopen', function () {
        if (this._icon) this._icon.classList.add('ap-active');
        var link = document.getElementById('pop-more-' + i.id);
        if (link) link.onclick = function (ev) { ev.preventDefault(); openIssue(i.id); };
      });
      m.on('popupclose', function () { if (this._icon) this._icon.classList.remove('ap-active'); });
      markers.addLayer(m); markerById[i.id] = m;
    });
    renderList(rows.slice(0, state.limit));
    document.getElementById('rpMore').parentElement.style.display = rows.length > state.limit ? '' : 'none';
  }

  function popupHtml(i) {
    var img = i.has_image
      ? '<div class="ap-pop-imgwrap"><img src="/issue/' + i.id + '/image" alt="" onerror="this.parentElement.style.display=\'none\'"></div>' : '';
    return '<div class="ap-pop">' + img + '<div class="ap-pop-body"><h4>' + esc(headline(i)) + '</h4>' +
      '<div class="ap-pop-meta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>' +
      esc(i.area || 'Delhi') + '<span class="ap-pop-time">' + timeAgo(i.timestamp) + '</span></div>' +
      '<a href="#" id="pop-more-' + i.id + '" style="display:inline-block;margin-top:10px;font-size:12.5px;font-weight:600;color:#2D9C5E">View full details &rarr;</a>' +
      '</div></div>';
  }

  function badge(i) {
    if (!isActive(i)) return '<span class="rc-badge badge-res">RESOLVED</span>';
    if (['acknowledged','in_progress','escalated'].indexOf(i.status) > -1) return '<span class="rc-badge badge-prog">IN PROGRESS</span>';
    return '<span class="rc-badge badge-new">NEW</span>';
  }
  function renderList(rows) {
    var el = document.getElementById('rpList');
    if (!rows.length) { el.innerHTML = '<p style="color:#9CA3AF;font-size:14px;padding:20px 4px">No issues to show.</p>'; return; }
    el.innerHTML = rows.map(function (i) {
      return '<div class="rp-card" data-id="' + i.id + '">' +
        '<div class="rc-top"><span class="rc-id">#' + apId(i) + '</span>' + badge(i) + '</div>' +
        '<div class="rc-title">' + esc(headline(i)) + '</div>' +
        '<div class="rc-foot"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s7-5.686 7-11a7 7 0 1 0-14 0c0 5.314 7 11 7 11Z"/></svg>' +
        esc(i.area || 'Delhi') + '<span class="rc-time">' + timeAgo(i.timestamp) + '</span></div></div>';
    }).join('');
    el.querySelectorAll('.rp-card').forEach(function (c) {
      c.addEventListener('click', function () { openIssue(c.dataset.id); });
    });
  }

  function recount() {
    document.getElementById('sbTotal').textContent = ALL.length.toLocaleString('en-IN');
    var active = ALL.filter(isActive).length;
    document.getElementById('cntActive').textContent = active;
    document.getElementById('cntResolved').textContent = ALL.length - active;
    document.getElementById('statNew').textContent = active;
    document.getElementById('statResolved').textContent = ALL.length - active;
    document.querySelectorAll('.cat-count').forEach(function (el) {
      var t = el.dataset.count;
      el.textContent = (t ? ALL.filter(function (i) { return (i.tag || '') === t; }).length : ALL.length).toLocaleString('en-IN');
    });
  }

  // ---- issue detail panel (MAPpopup-2) ----
  var shell = document.querySelector('.map-shell');
  var canvas = document.querySelector('.map-canvas');
  var panelBody = document.getElementById('issuePanelBody');
  function closePanel() { shell.classList.remove('panel-open'); }
  function closeAi() { shell.classList.remove('ai-open'); }
  shell.addEventListener('click', function (e) {
    if (e.target === shell || (e.target.classList && e.target.classList.contains('map-shell'))) { closePanel(); closeAi(); }
  });

  function stepState(i) {
    var open = true;
    var prog = ['acknowledged','in_progress','resolved'].indexOf(i.status) > -1 || i.is_verified || i.verified;
    var esc_ = i.is_escalated || i.escalated || i.status === 'escalated';
    var res = i.status === 'resolved';
    return [open, prog, esc_ || res, res];
  }

  function renderPanel(i) {
    // Panel uses the real status word (design MAPpopup-2: "OPEN"); the list keeps "NEW".
    var b = badge(i).replace('rc-badge ', 'ip-badge ').replace('>NEW<', '>OPEN<');
    var st = stepState(i);
    var STEPS = [
      ['Open', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>'],
      ['In Progress', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16"/></svg>'],
      ['Escalated', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m3 17 6-6 4 4 8-8M17 7h4v4"/></svg>'],
      ['Resolved', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m5 13 4 4L19 7"/></svg>']
    ];
    var img = i.has_image ? '<img class="ip-img" src="/issue/' + i.id + '/image" alt="" onerror="this.style.display=\'none\'">' : '';
    var when = i.timestamp ? new Date(i.timestamp * 1000).toLocaleString('en-IN', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';
    var lat = i.lat != null ? i.lat.toFixed(4) + '° N' : '—';
    var lng = i.lng != null ? i.lng.toFixed(4) + '° E' : '';
    panelBody.innerHTML =
      '<div class="ip-top"><span class="ip-id">#' + apId(i) + '</span>' + b +
      '<svg class="ip-x" id="ipClose" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></div>' +
      '<div class="ip-body"><div>' +
        '<h3>' + esc(headline(i)) + '</h3>' +
        '<div class="ip-loc"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s7-5.686 7-11a7 7 0 1 0-14 0c0 5.314 7 11 7 11Z"/></svg>' + esc(i.area || 'Delhi') + '</div>' +
        '<div class="ip-time"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' + timeAgo(i.timestamp) +
          (i.user ? '  &#183;  Reported by: ' + esc(i.user) : '') + '</div>' +
      '</div>' +
      '<div class="ip-up" id="ipUp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m12 19V5M5 12l7-7 7 7"/></svg>' +
        '<span class="n" id="ipUpN">' + (i.upvotes || 0) + '</span><span class="l">UPVOTES</span></div>' +
      '</div>' +
      img +
      '<div class="ip-label">DESCRIPTION</div><div class="ip-desc">' + esc(i.description || '—') + '</div>' +
      '<div class="ip-info">' +
        '<div><div class="k">CATEGORY</div><div class="v"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg>' + esc((i.tag || 'other')) + '</div></div>' +
        '<div><div class="k">LOCATION</div><div class="v">' + lat + '</div><div class="vs">' + lng + (i.area ? '<br>' + esc(i.area) + ', Delhi' : '') + '</div></div>' +
        '<div><div class="k">REPORTED ON</div><div class="v">' + when + '</div></div>' +
      '</div>' +
      '<div class="ip-label">STATUS</div>' +
      '<div class="ip-status">' + STEPS.map(function (s, idx) {
        return '<div class="ip-step ' + (st[idx] ? 'done' : '') + '"><span class="d">' + s[1] + '</span><span class="nm">' + s[0] + '</span></div>';
      }).join('') + '</div>' +
      '<div class="ip-actions">' +
        '<button class="ip-act-up" id="ipUpBtn2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>Upvote</button>' +
        '<button class="ip-act-locate" id="ipLocate"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>Show on Map</button>' +
      '</div>' +
      '<div class="ip-skyline"></div>';

    document.getElementById('ipClose').addEventListener('click', closePanel);
    var ipLoc = document.getElementById('ipLocate');
    if (ipLoc && i.lat != null) ipLoc.addEventListener('click', function () { map.flyTo([i.lat, i.lng], 16); });
    var upBox = document.getElementById('ipUp'), upBtn2 = document.getElementById('ipUpBtn2');
    function vote() {
      fetch('/upvote/' + i.id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: window.AP_USER || 'anonymous' }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok) {
            var delta = res.j.action === 'removed' ? -1 : 1;
            var n = Math.max(0, (i.upvotes || 0) + delta);
            i.upvotes = n; document.getElementById('ipUpN').textContent = n;
            upBox.classList.toggle('voted', delta > 0);
            if (upBtn2) upBtn2.classList.toggle('voted', delta > 0);
          }
        }).catch(function () {});
    }
    upBox.addEventListener('click', vote);
    if (upBtn2) upBtn2.addEventListener('click', vote);
  }

  function openIssue(id) {
    var local = byId[id];
    shell.classList.add('panel-open'); shell.classList.remove('ai-open');
    if (local) renderPanel(local);
    fetch('/issue/' + id + '/detail').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && d.issue) { byId[id] = Object.assign({}, local || {}, d.issue); renderPanel(byId[id]); }
    }).catch(function () {});
    if (local && local.lat != null) map.flyTo([local.lat, local.lng], 14);
  }

  // ---- controls ----
  document.getElementById('sbCats').addEventListener('click', function (e) {
    var b = e.target.closest('.cat'); if (!b) return;
    document.querySelectorAll('.cat').forEach(function (c) { c.classList.remove('active'); });
    b.classList.add('active'); state.tag = b.dataset.tag; state.limit = 8; apply();
  });
  document.getElementById('sbSearch').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); state.limit = 8; apply(); });
  document.getElementById('rpToggle').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#rpToggle button').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on'); state.view = b.dataset.view; state.limit = 8; apply();
  });
  document.getElementById('rpMore').addEventListener('click', function () { state.limit += 8; apply(); });
  document.getElementById('mtZoomIn').addEventListener('click', function () { map.zoomIn(); });
  document.getElementById('mtZoomOut').addEventListener('click', function () { map.zoomOut(); });
  document.getElementById('mtFull').addEventListener('click', function () {
    var el = document.querySelector('.map-canvas');
    if (!document.fullscreenElement) { el.requestFullscreen && el.requestFullscreen(); } else { document.exitFullscreen(); }
    setTimeout(function () { map.invalidateSize(); }, 300);
  });
  document.getElementById('fabLocate').addEventListener('click', function () { map.locate({ setView: true, maxZoom: 14 }); });

  // ---- AI Ask drawer ----
  var aiBody = document.getElementById('aiBody');
  document.getElementById('fabAi').addEventListener('click', function () {
    shell.classList.add('ai-open'); shell.classList.remove('panel-open');
    try { document.getElementById('aiInput').focus({ preventScroll: true }); }
    catch (e) { document.getElementById('aiInput').focus(); }
  });
  document.getElementById('aiClose').addEventListener('click', function () { shell.classList.remove('ai-open'); });
  document.getElementById('aiForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var inp = document.getElementById('aiInput'); var q = inp.value.trim(); if (!q) return;
    var hint = aiBody.querySelector('.aid-hint'); if (hint) hint.remove();
    var qEl = document.createElement('div'); qEl.className = 'aid-msg q'; qEl.textContent = q; aiBody.appendChild(qEl);
    var aEl = document.createElement('div'); aEl.className = 'aid-msg a'; aEl.textContent = 'Thinking…'; aiBody.appendChild(aEl);
    aiBody.scrollTop = aiBody.scrollHeight; inp.value = '';
    fetch('/ai/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var txt = d.answer || d.text || d.message || (typeof d === 'string' ? d : 'No answer available.');
        txt = String(txt).replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').trim();
        aEl.textContent = txt || 'No answer available.'; aiBody.scrollTop = aiBody.scrollHeight;
      })
      .catch(function () { aEl.textContent = 'Could not reach the AI service.'; });
  });

  // ---- load ----
  fetch('/issues').then(function (r) { return r.json(); }).then(function (data) {
    ALL = (data || []).map(function (i) {
      if (i.lat == null || i.lng == null) {
        i.lat = DELHI[0] + (Math.random() - 0.5) * 0.28;
        i.lng = DELHI[1] + (Math.random() - 0.5) * 0.34;
      }
      byId[i.id] = i; return i;
    });
    if (ALL.length) { recount(); apply(); }
    else { document.getElementById('rpList').innerHTML = '<p style="color:#9CA3AF;font-size:14px;padding:20px 4px">No issues reported yet.</p>'; }
    setTimeout(function () { map.invalidateSize(); }, 200);
    var q = new URLSearchParams(location.search).get('issue');
    if (q) openIssue(q);
  }).catch(function () {});
})();
