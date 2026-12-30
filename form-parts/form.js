/* 声優コース 各クラスの申込みフォーム 共通プログラム（2026-12-22）
   ・クラスごとの違いは、各クラスの form/index.html の中の FORM_CONFIG に書く
   ・見学・体験の日程は、クラスのページ（../index.html）の「クラス詳細」から自動で読み込む
     → クラス詳細の日程を書き換えれば、フォームの選択肢も自動で変わる（過ぎた日は出ない）
   ・送信先は、アニメアフレコの申込みフォームと同じ Google スプレッドシートの受け取り役 */

// ▼ スプレッドシート側で「ウェブアプリ」として公開したときのURLを、'' の中に貼る
const SEND_URL = 'https://script.google.com/macros/s/AKfycbwebgVynklOoAhFSOsNMU5fPa7KJPMZe6MmVJqLbcH6YiEgMwy7h2Dcz69CjQ4iLxqdiA/exec';

(function () {
  'use strict';

  const form = document.getElementById('entry-form');
  const confirmBox = document.getElementById('confirm');
  const doneBox = document.getElementById('done');
  const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  const CONFIG = window.FORM_CONFIG;
  // classes: { name, items（日程が書いてある場所）, filter（日程として読む行の目印）, card（「見学のみ」の判定をする場所）}
  const CLASSES = CONFIG.classes;
  const SINGLE = CLASSES.length === 1;

  /* ---------- 都道府県 ---------- */
  const PREFS = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県 海外'.split(' ');
  const prefSel = form.elements.pref;
  PREFS.forEach((p) => prefSel.add(new Option(p, p)));

  /* ---------- 見学・体験の日程をクラス詳細から読み込む ---------- */
  let schedule = []; // [{klass, dates:[{value, text}]}]
  const visitOnly = new Set(); // 「見学のみ」と書いてあるクラス

  // 年が書いていない日付は、今日にいちばん近い年とみなす（12月に1月・2月の日程を書く場合など）
  function toDate(month, day, today) {
    return [-1, 0, 1]
      .map((n) => new Date(today.getFullYear() + n, month - 1, day))
      .sort((x, y) => Math.abs(x - today) - Math.abs(y - today))[0];
  }

  async function loadSchedule() {
    const box = document.getElementById('visit-dates');
    if (!box) return; // 見学・体験を受け付けていないクラス
    try {
      const res = await fetch('../index.html', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const today = new Date(); today.setHours(0, 0, 0, 0);

      schedule = CLASSES.map((c) => {
        const seen = new Set();
        const dates = [];
        doc.querySelectorAll(c.items).forEach((li) => {
          const text = li.textContent;
          if (c.filter && !text.includes(c.filter)) return;
          for (const m of text.matchAll(/(\d{1,2})月(\d{1,2})日/g)) {
            const d = toDate(+m[1], +m[2], today);
            if (d < today || seen.has(d.getTime())) continue;
            seen.add(d.getTime());
            const t = `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
            dates.push({ at: d.getTime(), text: t, value: SINGLE ? t : `${c.name} ${t}` });
          }
        });
        dates.sort((x, y) => x.at - y.at);
        const card = c.card && doc.querySelector(c.card);
        if (card && card.textContent.includes('見学のみ')) visitOnly.add(c.name);
        return { klass: c.name, dates };
      });
      renderDates();
      updateLimit();
      updateConditional();
    } catch (e) {
      box.innerHTML = '<p class="f-help">日程を読み込めませんでした。お手数ですが、下の「上記以外の日程を相談したい」を選び、ご希望日を「ご質問・ご相談など」欄にご記入ください。</p>';
    }
  }

  function renderDates() {
    const box = document.getElementById('visit-dates');
    if (!box) return;
    const chosen = val('klass');
    const checked = new Set([...box.querySelectorAll('input:checked')].map((i) => i.value));
    const list = schedule.filter((s) => SINGLE || !CLASSES.some((c) => c.name === chosen) || chosen === s.klass);
    box.innerHTML = '';
    list.forEach((s) => {
      const g = document.createElement('div');
      g.className = 'date-group';
      if (!SINGLE) g.innerHTML = `<p class="date-group-title">${s.klass}</p>`;
      if (!s.dates.length) {
        g.insertAdjacentHTML('beforeend', '<p class="f-help">現在、選べる日程がありません。下の「上記以外の日程を相談したい」をお選びください。</p>');
      }
      const ul = document.createElement('div');
      ul.className = 'date-list';
      s.dates.forEach((d) => {
        const lab = document.createElement('label');
        lab.className = 'choice';
        lab.innerHTML = '<input type="checkbox" name="visit_dates"><span></span>';
        lab.querySelector('input').value = d.value;
        lab.querySelector('input').checked = checked.has(d.value);
        lab.querySelector('span').textContent = d.text;
        ul.appendChild(lab);
      });
      g.appendChild(ul);
      box.appendChild(g);
    });
  }

  // 「見学のみ」のクラスを選んだときは、受講・体験を選べないようにする
  function updateLimit() {
    const note = document.getElementById('limit-note');
    if (!note) return;
    const limited = visitOnly.has(val('klass'));
    form.querySelectorAll('[name="purpose"]').forEach((i) => {
      i.disabled = limited && (i.value === '受講' || i.value === '体験');
      if (i.disabled) i.checked = false;
    });
    note.hidden = !limited;
  }

  /* ---------- 表示の切り替え ---------- */
  function val(name) {
    const els = [...form.querySelectorAll(`[name="${name}"]`)];
    if (!els.length) return '';
    if (els[0].type === 'radio' || els[0].type === 'checkbox') {
      return els.filter((i) => i.checked).map((i) => i.value).join('、');
    }
    return (els[0].value || '').trim();
  }

  function updateConditional() {
    const purpose = val('purpose');
    const visitRow = form.querySelector('[data-show="visit"]');
    if (visitRow) visitRow.hidden = !(purpose === '見学' || purpose === '体験');
    form.querySelector('[data-show="join"]').hidden = purpose !== '受講';
    form.elements.source_other.hidden = !document.getElementById('src-other').checked;
  }

  form.addEventListener('change', (e) => {
    if (e.target.name === 'klass') { renderDates(); updateLimit(); }
    updateConditional();
    const row = e.target.closest('.is-error');
    if (row) clearError(row);
  });
  form.addEventListener('input', (e) => {
    const row = e.target.closest('.is-error');
    if (row) clearError(row);
  });

  // 生年月日から年齢を自動で入れる（手で直すこともできる）
  const ageInput = form.elements.age;
  form.elements.birthday.addEventListener('change', () => {
    const b = new Date(form.elements.birthday.value);
    if (isNaN(b)) return;
    const t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
    if (age > 0 && age < 121) ageInput.value = age;
  });

  // フリガナはカタカナにそろえる
  form.elements.kana.addEventListener('blur', (e) => {
    e.target.value = e.target.value.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  });

  /* ---------- 入力チェック ---------- */
  function setError(row, msg) {
    row.classList.add('is-error');
    if (!row.querySelector('.err-msg')) {
      const p = document.createElement('p');
      p.className = 'err-msg';
      p.textContent = msg;
      row.appendChild(p);
    }
  }
  function clearError(row) {
    row.classList.remove('is-error');
    const p = row.querySelector('.err-msg');
    if (p) p.remove();
  }

  function validate() {
    form.querySelectorAll('.is-error').forEach(clearError);
    const errors = [];
    const need = (field, ok, msg) => {
      if (!ok) errors.push([form.querySelector(`[data-field="${field}"]`), msg]);
    };
    const purpose = val('purpose');
    need('purpose', purpose, 'お申込み内容を選んでください。');
    if (!SINGLE) need('klass', val('klass'), 'ご希望のクラスを選んでください。');
    if (purpose === '見学' || purpose === '体験') need('visit_dates', val('visit_dates'), 'ご希望日を1つ以上選んでください。');
    if (purpose === '受講') need('proc1', form.elements.proc_date1.value, '第1希望の日付を入れてください。');

    const email = val('email');
    need('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'メールアドレスを正しく入れてください。');
    need('email2', val('email2') && val('email2') === email, '確認用のメールアドレスが一致しません。');
    need('name', val('name'), 'お名前を入れてください。');
    need('kana', val('kana'), 'フリガナを入れてください。');
    need('gender', val('gender'), '性別を選んでください。');
    need('birthday', form.elements.birthday.value, '生年月日を入れてください。');
    need('age', /^\d{1,3}$/.test(val('age')), '年齢を数字で入れてください。');
    need('pref', val('pref'), '都道府県を選んでください。');
    need('city', val('city'), '市区町村を入れてください。');
    need('tel', /^[0-9０-９+\-－ー() ]{10,}$/.test(val('tel')), '電話番号を入れてください。');
    need('experience', val('experience'), '経験の有無を選んでください。');
    need('career', val('career'), '経歴または最終学歴を入れてください。');
    need('source', val('source') && (!document.getElementById('src-other').checked || val('source_other')),
      val('source') ? '「その他」の内容をご記入ください。' : '1つ以上選んでください。');
    need('mailmag', val('mailmag'), 'どれか1つを選んでください。');

    errors.forEach(([row, msg]) => row && setError(row, msg));
    return errors;
  }

  /* ---------- 送る内容（この順番でスプレッドシートに並ぶ） ---------- */
  function fmtDate(v) {
    if (!v) return '';
    const d = new Date(v + 'T00:00:00');
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
  }
  function collect() {
    const purpose = val('purpose');
    const isVisit = purpose === '見学' || purpose === '体験';
    const isJoin = purpose === '受講';
    const proc = (n) => [fmtDate(form.elements['proc_date' + n].value), val('proc_time' + n)].filter(Boolean).join(' ');
    const source = val('source').replace('その他', document.getElementById('src-other').checked ? `その他（${val('source_other')}）` : 'その他');
    return [
      ['お申込み内容', purpose],
      ['ご希望のクラス', SINGLE ? CLASSES[0].name : val('klass')],
      ['見学・体験のご希望日', isVisit ? val('visit_dates') : ''],
      ['お手続き 第1希望', isJoin ? proc(1) : ''],
      ['お手続き 第2希望', isJoin ? proc(2) : ''],
      ['お手続きの方法', isJoin ? val('proc_method') : ''],
      ['メールアドレス', val('email')],
      ['お名前', val('name')],
      ['フリガナ', val('kana')],
      ['性別', val('gender')],
      ['生年月日', fmtDate(form.elements.birthday.value)],
      ['年齢', val('age')],
      ['都道府県', val('pref')],
      ['市区町村', val('city')],
      ['電話番号', val('tel')],
      ['経験の有無', val('experience')],
      ['経歴・最終学歴', val('career')],
      ['当スタジオを知ったきっかけ', source],
      ['メールマガジン', val('mailmag')],
      ['ご質問・ご相談など', val('message')],
      // フォーム独自の項目（FORM_CONFIG の extra：[項目名, 入力欄の name]。なければ何も足さない）
      ...(CONFIG.extra || []).map(([label, name]) => [label, val(name)]),
    ];
  }

  /* ---------- 確認 → 送信 ---------- */
  let data = [];
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errors = validate();
    const errBox = document.getElementById('form-error');
    if (errors.length) {
      errBox.hidden = false;
      const first = form.querySelector('.is-error');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    errBox.hidden = true;
    data = collect();
    const dl = document.getElementById('confirm-list');
    dl.innerHTML = '';
    data.filter(([, v]) => v).forEach(([k, v]) => {
      const div = document.createElement('div');
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      div.append(dt, dd); dl.appendChild(div);
    });
    form.hidden = true;
    confirmBox.hidden = false;
    window.scrollTo(0, 0);
  });

  document.getElementById('back-btn').addEventListener('click', () => {
    confirmBox.hidden = true;
    form.hidden = false;
    window.scrollTo(0, 0);
  });

  document.getElementById('send-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const sendErr = document.getElementById('send-error');
    btn.disabled = true;
    btn.firstChild.textContent = '送信しています…';
    sendErr.hidden = true;
    try {
      const body = new URLSearchParams();
      data.forEach(([k, v]) => body.append(k, v));
      body.append('formId', CONFIG.id); // どのクラスのフォームか
      body.append('website', form.elements.website.value); // 迷惑投稿よけ
      // FORM_CONFIG に sendUrl があるフォームは、そこへ送る（空のままなら送信エラーにして、申込みが消えるのを防ぐ）
      const ownUrl = 'sendUrl' in CONFIG;
      const url = ownUrl ? CONFIG.sendUrl : SEND_URL;
      if (ownUrl && !url) throw new Error('sendUrl が未設定です');
      if (url) {
        await fetch(url, { method: 'POST', mode: 'no-cors', body });
      } else {
        console.warn('SEND_URL が未設定のため、送信はしていません（確認用）。', Object.fromEntries(body));
      }
      if (typeof gtag === 'function') gtag('event', 'generate_lead', { form: CONFIG.id, purpose: val('purpose') });
      confirmBox.hidden = true;
      doneBox.hidden = false;
      window.scrollTo(0, 0);
    } catch (err) {
      sendErr.hidden = false;
      btn.disabled = false;
      btn.firstChild.textContent = '送信する';
    }
  });

  // クラスページのボタンから来たときは、そのクラスを選んだ状態にする（例：form/?class=basic）
  const from = new URLSearchParams(location.search).get('class');
  const preset = !SINGLE && CLASSES.find((c) => c.key === from);
  if (preset) form.querySelector(`[name="klass"][value="${preset.name}"]`).checked = true;

  updateConditional();
  loadSchedule();
})();
