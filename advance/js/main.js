// アドバンスクラスLP：スケジュールの終了判定／スマホメニュー／スマホ固定申込ボタン

// 開催日を過ぎた回を「終了」表示にする（日本時間の日付で比較。当日は終了にしない）
(function () {
  var today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  var items = document.querySelectorAll('#sched-list li[data-date]');
  Array.prototype.forEach.call(items, function (li) {
    var done = li.getAttribute('data-date') < today;
    li.classList.toggle('is-done', done);
    li.querySelector('.s-time').textContent = done ? '終了' : '15:00〜17:00';
  });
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

// スマホ固定申込ボタン：ヒーローの申込ボタンが画面の上へ消えたら表示
(function () {
  var bar = document.getElementById('fixed-cta');
  var hero = document.getElementById('hero-cta');
  if (!bar || !hero) return;
  var ticking = false;
  function update() {
    ticking = false;
    bar.classList.toggle('is-visible', hero.getBoundingClientRect().bottom < 0);
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();
})();
