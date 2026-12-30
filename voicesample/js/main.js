// ボイスサンプル制作ワークショップLP：設定値の反映／スマホメニュー

// 設定値の反映（値は js/config.js）
(function () {
  var c = window.WS_CONFIG || {};
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  each('[data-link]', function (a) {
    var url = c[a.getAttribute('data-link')];
    if (url) { a.href = url; return; }
    if (a.classList.contains('btn')) {
      a.setAttribute('aria-disabled', 'true');
      a.querySelector('.btn-text').textContent = '受付準備中';
    } else {
      a.hidden = true;
    }
  });
  each('[data-entry-note]', function (p) { p.hidden = !c.entryUrl; });

  if (c.deadline) {
    document.getElementById('deadline').textContent = c.deadline;
    document.getElementById('deadline-row').hidden = false;
  }
})();

// スマホメニュー
(function () {
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('global-nav');
  if (!btn || !nav) return;
  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  }
  btn.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
  nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') setOpen(false); });
})();
