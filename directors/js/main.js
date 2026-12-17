// ディレクターズクラスLP：スマホメニュー／スマホ固定CTA／写真未配置時の表示
(function () {
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('global-nav');
  if (btn && nav) {
    function close() {
      nav.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'メニューを開く');
    }
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') close(); });
  }
})();

// スマホ固定CTA：ヒーローの申込ボタンが画面外に出たら表示、最終申込ボタンが画面内に入ったら非表示
(function () {
  var bar = document.getElementById('fixed-cta');
  var heroCta = document.getElementById('hero-cta');
  var finalCta = document.getElementById('final-cta');
  if (!bar || !heroCta || !finalCta) return;
  var link = bar.querySelector('a');
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    var heroGone = heroCta.getBoundingClientRect().bottom < 0;
    var f = finalCta.getBoundingClientRect();
    var finalIn = f.top < vh; // 最終申込ボタンが画面に入った後（その下も含む）は出さない
    var show = heroGone && !finalIn;
    bar.classList.toggle('is-visible', show);
    bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    link.tabIndex = show ? 0 : -1;
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();

// 写真が未配置・読み込み失敗のときは、壊れた画像アイコンを出さず枠の色だけ見せる
(function () {
  var imgs = document.querySelectorAll('figure img');
  Array.prototype.forEach.call(imgs, function (img) {
    function hide() { img.style.visibility = 'hidden'; }
    if (img.complete && img.naturalWidth === 0) hide();
    img.addEventListener('error', hide);
  });
})();
