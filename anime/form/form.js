/* アニメアフレコクラス 申込みフォーム（2026-12-18）
   ・見学・体験の日程は、クラスのページ（../index.html）の「クラス詳細」から自動で読み込む
     → クラス詳細の日程を書き換えれば、フォームの選択肢も自動で変わる（過ぎた日は出ない）
   ・送信先は Google スプレッドシートの Apps Script（下の SEND_URL に設定する） */

// ▼ スプレッドシート側で「ウェブアプリ」として公開したときのURLを、'' の中に貼る
const SEND_URL = 'https://script.google.com/macros/s/AKfycbwebgVynklOoAhFSOsNMU5fPa7KJPMZe6MmVJqLbcH6YiEgMwy7h2Dcz69CjQ4iLxqdiA/exec';

(function () {
  'use strict';

  const form = document.getElementById('entry-form');
  const confirmBox = document.getElementById('confirm');
  const doneBox = document.getElementById('done');
  const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  const CLASSES = [
    ['monday', '月曜クラス'],
    ['tuesday', '火曜クラス'],
    ['saturday', '土曜クラス'],
  ];

  /* ---------- 都道府県 ---------- */
  const PREFS = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県 海外'.split(' ');
  const prefSel = form.elements.pref;
  PREFS.forEach((p) => prefSel.add(new Option(p, p)));

  /* ---------- 見学・体験の日程をクラス詳細から読み込む ---------- */
  let schedule = []; // [{klass, groups:[{label, badge, dates:[{value, text}]}]}]

  function toDate(month, day, today) {
    let d = new Date(today.getFullYear(), month - 1, day);
    // 3か月以上前になる日付は、翌年の日付とみなす（12月に1月・2月の日程を書く場合など）
    if (d < new Date(today.getFullYear(), today.getMonth() - 3, today.getDate())) {
      d = new Date(today.getFullYear() + 1, month - 1, day);
    }
    return d;
  }

  async function loadSchedule() {
    const box = document.getElementById('visit-dates');
    try {
      const res = await fetch('../index.html', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const today = new Date(); today.setHours(0, 0, 0, 0);

      schedule = CLASSES.map(([id, klass]) => {
        const card = doc.getElementById(id);
        const groups = [];
        if (card) {
          card.querySelectorAll('.info-list li:not(.note)').forEach((li) => {
            const text = li.textContent;
            const label = (text.split(/[：:]/)[0] || '').trim();
            const badge = li.querySelector('.visit-badge') ? li.querySelector('.visit-badge').textContent.trim() : '';
            const seen = new Set();
            const dates = [];
            for (const m of text.matchAll(/(\d{1,2})月(\d{1,2})日/g)) {
              const d = toDate(+m[1], +m[2], today);
              const key = d.getTime();
              if (d < today || seen.has(key)) continue;
              seen.add(key);
              const t = `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
              dates.push({ text: t, value: `${klass} ${t}` });
            }
            if (dates.length) groups.push({ label: /日程|クラス|クール/.test(label) && label.length <= 14 ? label : '', badge, dates });
          });
        }
        return { klass, groups };
      });
      renderDates();
    } catch (e) {
      box.innerHTML = '<p class="f-help">日程を読み込めませんでした。お手数ですが、下の「上記以外の日程を相談したい」を選び、ご希望日を「ご質問・ご相談など」欄にご記入ください。</p>';
    }
  }

  function renderDates() {
    const box = document.getElementById('visit-dates');
    const chosen = (form.querySelector('input[name="klass"]:checked') || {}).value;
    const checked = new Set([...form.querySelectorAll('#visit-dates input:checked')].map((i) => i.value));
    const list = schedule.filter((s) => !chosen || chosen === s.klass || !CLASSES.some((c) => c[1] === chosen));
    box.innerHTML = '';
    let count = 0;
    list.forEach((s) => {
      const g = document.createElement('div');
      g.className = 'date-group';
      g.innerHTML = `<p class="date-group-title">${s.klass}</p>`;
      if (!s.groups.length) {
        g.insertAdjacentHTML('beforeend', '<p class="f-help">現在、選べる日程がありません。下の「上記以外の日程を相談したい」をお選びください。</p>');
      }
      s.groups.forEach((grp) => {
        if (grp.label && s.groups.length > 1) {
          g.insertAdjacentHTML('beforeend', `<p class="date-sub">${grp.label}${grp.badge ? ` <span class="date-badge">${grp.badge}</span>` : ''}</p>`);
        }
        const ul = document.createElement('div');
        ul.className = 'date-list';
        grp.dates.forEach((d) => {
          const lab = document.createElement('label');
          lab.className = 'choice';
          lab.innerHTML = '<input type="checkbox" name="visit_dates"><span></span>';
          lab.querySelector('input').value = d.value;
          lab.querySelector('input').checked = checked.has(d.value);
          lab.querySelector('span').textContent = d.text;
          ul.appendChild(lab);
          count++;
        });
        g.appendChild(ul);
      });
      box.appendChild(g);
    });
    if (!list.length) box.innerHTML = '<p class="f-help">日程を読み込めませんでした。</p>';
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
    form.querySelector('[data-show="visit"]').hidden = !(purpose === '見学' || purpose === '体験');
    form.querySelector('[data-show="join"]').hidden = purpose !== '受講';
    form.elements.source_other.hidden = !document.getElementById('src-other').checked;
  }

  form.addEventListener('change', (e) => {
    if (e.target.name === 'klass') renderDates();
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
    need('klass', val('klass'), 'ご希望のクラスを選んでください。');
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
      ['ご希望のクラス', val('klass')],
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
      const first = errors[0][0];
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
      body.append('website', form.elements.website.value); // 迷惑投稿よけ
      if (SEND_URL) {
        await fetch(SEND_URL, { method: 'POST', mode: 'no-cors', body });
      } else {
        console.warn('SEND_URL が未設定のため、送信はしていません（確認用）。', Object.fromEntries(body));
      }
      if (typeof gtag === 'function') gtag('event', 'generate_lead', { form: 'anime', purpose: val('purpose') });
      confirmBox.hidden = true;
      doneBox.hidden = false;
      window.scrollTo(0, 0);
    } catch (err) {
      sendErr.hidden = false;
      btn.disabled = false;
      btn.firstChild.textContent = '送信する';
    }
  });

  updateConditional();
  loadSchedule();
})();
