/* AreaPulse — shared UI behaviour */
(function () {
  // mobile nav
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('mainNav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () { nav.classList.toggle('open'); });
  }

  // user dropdown
  var pill = document.getElementById('userPillBtn');
  var dd = document.getElementById('userDropdown');
  if (pill && dd) {
    pill.addEventListener('click', function (e) {
      e.stopPropagation();
      dd.hidden = !dd.hidden;
    });
    document.addEventListener('click', function () { dd.hidden = true; });
  }

  // password visibility toggles
  document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = btn.parentElement.querySelector('input');
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.classList.toggle('is-on');
    });
  });

  // Account-suspension banner — shown on every page for a suspended citizen.
  if (window.AP_USER) {
    fetch('/me/moderation').then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      if (!m || !m.banned) return;
      var bar = document.createElement('div');
      bar.setAttribute('role', 'alert');
      bar.style.cssText = 'background:#B91C1C;color:#fff;text-align:center;font-size:13.5px;' +
        'font-weight:600;padding:9px 16px;position:sticky;top:0;z-index:2000;';
      bar.textContent = m.permanent
        ? 'Your account is permanently suspended for a policy violation. You can browse but not submit reports.'
        : 'Your account is suspended for 24 hours after 3 policy violations. You can browse but not submit reports.';
      document.body.insertBefore(bar, document.body.firstChild);
    }).catch(function () {});
  }

  // role selector (login / signin)
  document.querySelectorAll('[data-role-grid]').forEach(function (grid) {
    var hidden = grid.querySelector('input[type=hidden]');
    grid.querySelectorAll('.role-card').forEach(function (card) {
      card.addEventListener('click', function () {
        grid.querySelectorAll('.role-card').forEach(function (c) { c.classList.remove('selected'); });
        card.classList.add('selected');
        if (hidden) hidden.value = card.dataset.role || '';
      });
    });
  });
})();
