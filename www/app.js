(function() {
  const HISTORY_KEY = 'bahasamaster6_v1_history';
  const MISTAKE_KEY = 'bahasamaster6_v1_mistakes';
  const LETTERS = ['A', 'B', 'C', 'D', 'E'];
  const DEMO_QUESTION_IDS = [
    'BI-GRP1-1', 'BI-GRP1-2',
    'PUS-BI-13',
    'PUS-BI-16', 'PUS-BI-18',
    'PUS-BI-25', 'PUS-BI-26',
    'PUS-BI-28', 'PUS-BI-29',
    'BI-GRP5-1'
  ];

  function isLicensed() {
    return !window.LicenseManager || window.LicenseManager.isActive();
  }

  function buildDemoQuestions() {
    const map = {};
    (window.BANK_SOAL || []).forEach(q => { map[q.id] = q; });
    const list = DEMO_QUESTION_IDS.map(id => map[id]).filter(Boolean);
    return list.length >= 10 ? list.slice(0, 10) : (window.BANK_SOAL || []).slice(0, 10);
  }

  const TOPICS = [
    { id: 'all', name: 'Semua Kompetensi TKA', icon: '🎯', code: 'ALL' },
    { id: 'tekstual', name: 'Pemahaman Tekstual (A.1–A.4)', icon: '🔍', code: 'K1' },
    { id: 'inferensial', name: 'Pemahaman Inferensial (B.1–B.3)', icon: '🧠', code: 'K2' },
    { id: 'evaluasi', name: 'Evaluasi & Apresiasi (C.1–C.3)', icon: '⚖️', code: 'K3' }
  ];

  let config = {
    topic: 'all',
    qType: 'all',      // 'all' | 'pg' | 'mcma' | 'category'
    mode: 'session',   // 'session' | 'tryout' | 'infinite' | 'remedial'
    count: 10
  };

  let quiz = {
    active: false,
    mode: 'session',
    topic: 'all',
    qType: 'all',
    questions: [],
    answers: [],
    flags: [],
    usedIds: new Set(),
    currentIndex: 0,
    timerId: null,
    secondsLeft: 0,
    secondsElapsed: 0
  };

  let lastResult = null;
  let reviewFilter = 'all';

  const $ = (id) => document.getElementById(id);
  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function formatTextHTML(text) {
    return escapeHtml(text).replace(/\n/g, '<br>');
  }

  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
  }
  function saveJSON(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }
  function saveHistory(entry) {
    const list = loadJSON(HISTORY_KEY);
    list.unshift(entry);
    if (list.length > 50) list.pop();
    saveJSON(HISTORY_KEY, list);
  }
  function saveMistake(q) {
    const list = loadJSON(MISTAKE_KEY);
    const exists = list.some(m => m.question === q.question);
    if (!exists) {
      list.unshift(q);
      if (list.length > 60) list.pop();
      saveJSON(MISTAKE_KEY, list);
    }
  }
  function removeMistakeByQuestion(qText) {
    const list = loadJSON(MISTAKE_KEY).filter(m => m.question !== qText);
    saveJSON(MISTAKE_KEY, list);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function typeLabel(t) {
    if (t === 'mcma') return 'PGK MCMA';
    if (t === 'category') return 'PGK Kategori (S/TS)';
    return 'Pilihan Ganda';
  }

  function isAnswered(q, ans) {
    if (ans === null || ans === undefined) return false;
    if (q.type === 'pg') return typeof ans === 'number';
    if (q.type === 'mcma') return Array.isArray(ans) && ans.length > 0;
    if (q.type === 'category') return Array.isArray(ans) && ans.length === q.statements.length && ans.every(v => v === true || v === false);
    return false;
  }

  function isCorrect(q, ans) {
    if (!isAnswered(q, ans)) return false;
    if (q.type === 'pg') return ans === q.answerIndex;
    if (q.type === 'mcma') {
      const a = [...ans].sort((x, y) => x - y);
      const b = [...q.answerIndices].sort((x, y) => x - y);
      return a.length === b.length && a.every((v, i) => v === b[i]);
    }
    if (q.type === 'category') {
      return q.statements.every((st, i) => ans[i] === st.answer);
    }
    return false;
  }

  let toastTimer = null;
  function showToast(msg, duration = 2600) {
    const el = $('appToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  function getActiveViewId() {
    const active = document.querySelector('.view.active');
    return active ? active.id : 'view-home';
  }

  function syncSecureScreen() {
    const nb = window.NativeBridge;
    if (!nb) return;
    const viewId = getActiveViewId();
    const licOpen = $('licenseModal') && $('licenseModal').classList.contains('open');
    const affOpen = $('affiliateModal') && $('affiliateModal').classList.contains('open');
    const remOpen = $('reminderModal') && $('reminderModal').classList.contains('open');
    const shouldLock = (viewId === 'view-quiz' || viewId === 'view-result') && !licOpen && !affOpen && !remOpen;
    nb.setSecureScreen(shouldLock);
    const secBadge = $('quizSecureBadge');
    if (secBadge) {
      secBadge.style.display = (nb.isNative() && viewId === 'view-quiz') ? 'inline-block' : 'none';
    }
  }

  // =========================================================================
  // SINKRONISASI RIWAYAT LAYAR (history.pushState) + TOMBOL BACK ANDROID
  // =========================================================================
  let suppressPopHandler = false;

  function initHistoryRoot() {
    try {
      if (!history.state || !history.state.bmView) {
        history.replaceState({ bmView: 'view-home' }, '');
      }
    } catch {}
  }

  function pushModalHistory(modalName) {
    try {
      if (!history.state || history.state.bmModal !== modalName) {
        history.pushState({ bmView: getActiveViewId(), bmModal: modalName }, '');
      }
    } catch {}
  }

  function unwindModalHistory(modalName) {
    try {
      if (history.state && history.state.bmModal === modalName) {
        suppressPopHandler = true;
        history.back();
        setTimeout(() => { suppressPopHandler = false; }, 120);
      }
    } catch {}
  }

  function syncScreenHistory(viewId) {
    try {
      const curState = history.state || {};
      if (viewId === 'view-home') {
        if (curState.bmView && curState.bmView !== 'view-home') {
          suppressPopHandler = true;
          history.back();
          setTimeout(() => {
            suppressPopHandler = false;
            try { history.replaceState({ bmView: 'view-home' }, ''); } catch {}
          }, 120);
        } else {
          history.replaceState({ bmView: 'view-home' }, '');
        }
      } else {
        if (!curState.bmView || curState.bmView === 'view-home') {
          history.pushState({ bmView: viewId }, '');
        } else if (curState.bmView !== viewId || curState.bmModal) {
          history.replaceState({ bmView: viewId }, '');
        }
      }
    } catch {}
  }

  function openExitAppModal() {
    const modal = $('exitAppModal');
    if (!modal) {
      if (window.NativeBridge) window.NativeBridge.exitApp();
      return;
    }
    modal.classList.add('open');
  }

  function closeExitAppModal() {
    const modal = $('exitAppModal');
    if (modal) modal.classList.remove('open');
  }

  function confirmExitAppNow() {
    closeExitAppModal();
    if (window.NativeBridge) {
      window.NativeBridge.exitApp();
    } else {
      try { window.close(); } catch {}
    }
  }

  function openExitQuizModal() {
    const modal = $('exitQuizModal');
    const titleEl = $('exitQuizTitle');
    const descEl = $('exitQuizDesc');
    if (!modal) {
      stopTimer(); quiz.active = false; showView('view-home', 'view-home');
      return;
    }
    if (titleEl) {
      titleEl.textContent = quiz.mode === 'demo' ? 'Keluar dari Coba Gratis?' : 'Keluar dari Latihan?';
    }
    if (descEl) {
      descEl.textContent = quiz.mode === 'demo'
        ? 'Progres sesi ini belum disimpan, tetapi kamu masih bisa memulainya lagi dari Beranda.'
        : 'Progres dan jawaban pada sesi ini tidak akan disimpan jika kamu keluar sekarang.';
    }
    modal.classList.add('open');
    pushModalHistory('exitQuiz');
  }

  function closeExitQuizModal(fromPop) {
    const modal = $('exitQuizModal');
    if (modal) modal.classList.remove('open');
    if (!fromPop) unwindModalHistory('exitQuiz');
  }

  function confirmExitQuizNow() {
    const modal = $('exitQuizModal');
    if (modal) modal.classList.remove('open');
    stopTimer();
    quiz.active = false;
    showView('view-home', 'view-home');
  }

  function closeAllOverlays(fromPop) {
    if ($('exitAppModal') && $('exitAppModal').classList.contains('open')) {
      closeExitAppModal();
      return true;
    }
    if ($('exitQuizModal') && $('exitQuizModal').classList.contains('open')) {
      closeExitQuizModal(fromPop);
      return true;
    }
    if ($('reminderModal') && $('reminderModal').classList.contains('open')) {
      $('reminderModal').classList.remove('open');
      if (!fromPop) unwindModalHistory('reminder');
      syncSecureScreen();
      return true;
    }
    if ($('affiliateModal') && $('affiliateModal').classList.contains('open')) {
      $('affiliateModal').classList.remove('open');
      if (!fromPop) unwindModalHistory('affiliate');
      syncSecureScreen();
      return true;
    }
    if ($('navModal') && $('navModal').classList.contains('open')) {
      $('navModal').classList.remove('open');
      if (!fromPop) unwindModalHistory('nav');
      return true;
    }
    if ($('licenseModal') && $('licenseModal').classList.contains('open')) {
      if (window.LicenseManager && window.LicenseManager.canUseDemo && window.LicenseManager.canUseDemo()) {
        $('licenseModal').classList.remove('open');
        if (!fromPop) unwindModalHistory('license');
        syncSecureScreen();
        return true;
      }
      openExitAppModal();
      return true;
    }
    return false;
  }

  function handleAndroidBack() {
    if (closeAllOverlays(false)) return true;

    const curView = getActiveViewId();
    if (curView === 'view-quiz') {
      openExitQuizModal();
      return true;
    }
    if (curView !== 'view-home') {
      showView('view-home', 'view-home');
      return true;
    }
    openExitAppModal();
    return true;
  }

  window.addEventListener('popstate', () => {
    if (suppressPopHandler) return;
    if (closeAllOverlays(true)) return;

    const curView = getActiveViewId();
    if (curView === 'view-quiz' && quiz.active) {
      try { history.pushState({ bmView: 'view-quiz' }, ''); } catch {}
      openExitQuizModal();
      return;
    }
    if (curView !== 'view-home') {
      showView('view-home', 'view-home', true);
    }
  });

  function showView(viewId, navTarget, fromPop = false) {
    if (!isLicensed()) {
      const lm = window.LicenseManager;
      const allowHome = (viewId === 'view-home' && lm && lm.canUseDemo());
      const allowDemoQuiz = (viewId === 'view-quiz' && quiz.mode === 'demo');
      const allowDemoResult = (viewId === 'view-result' && lastResult && lastResult.mode === 'demo');
      if (!allowHome && !allowDemoQuiz && !allowDemoResult) {
        if (lm) {
          const msg = lm.canUseDemo()
            ? 'Fasilitas ini khusus versi penuh. Selesaikan Coba Gratis 10 Soal di Beranda atau aktivasi lisensi sekarang!'
            : 'Sesi Coba Gratis 10 Soal sudah selesai digunakan. Aktifkan lisensi untuk membuka seluruh fitur penuh!';
          lm.openModal(msg);
        }
        return;
      }
    }
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    $(viewId).classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.target === navTarget));
    $('bottomNav').style.display = (viewId === 'view-quiz') ? 'none' : 'grid';
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!fromPop) syncScreenHistory(viewId);
    if (viewId === 'view-home') renderHome();
    if (viewId === 'view-eval') { renderMistakes(); renderHistory(); }
    syncSecureScreen();
  }

  function updateDemoHomeCard() {
    const card = $('demoHeroCard');
    const btnStart = $('btnStartDemo');
    const desc = $('demoHeroDesc');
    if (!card) return;
    if (isLicensed()) {
      card.style.display = 'none';
      return;
    }
    card.style.display = 'block';
    const canDemo = window.LicenseManager && window.LicenseManager.canUseDemo();
    if (btnStart) {
      if (canDemo) {
        btnStart.textContent = '🚀 Mulai Coba Gratis 10 Soal';
        btnStart.style.background = '';
      } else {
        btnStart.textContent = '🔒 Coba Gratis Selesai — Aktivasi Penuh';
        btnStart.style.background = 'linear-gradient(135deg, #dc2626, #b91c1c)';
      }
    }
    if (desc) {
      desc.innerHTML = canDemo
        ? 'Rasakan langsung latihan 10 soal kurasi (Teks, Infografis, Puisi, PG, MCMA &amp; Kategori + Pembahasan Lengkap) sebanyak <strong>1× kesempatan</strong> sebelum aktivasi penuh.'
        : 'Sesi Coba Gratis 10 Soal telah selesai digunakan. Aktifkan lisensi untuk membuka seluruh bacaan, soal anti-ulang &amp; fitur penuh.';
    }
  }

  function renderHome() {
    updateDemoHomeCard();
    updateReminderHomeCard();
    const hist = loadJSON(HISTORY_KEY);
    const mistakes = loadJSON(MISTAKE_KEY);
    const totalQ = hist.reduce((s, h) => s + h.total, 0);
    const avgScore = hist.length ? Math.round(hist.reduce((s, h) => s + h.score, 0) / hist.length) : 0;

    $('statTotalQ').textContent = totalQ;
    $('statAvg').textContent = avgScore;
    $('statMistakes').textContent = mistakes.length;

    const btnRem = $('btnQuickRemedial');
    if (mistakes.length > 0) {
      btnRem.style.display = 'flex';
      $('remedialCountBadge').textContent = mistakes.length;
    } else {
      btnRem.style.display = 'none';
    }

    const listEl = $('homeTopicList');
    listEl.innerHTML = '';
    TOPICS.filter(t => t.id !== 'all').forEach(t => {
      const staticCount = window.BANK_SOAL.filter(q => q.topic === t.id).length;
      const div = document.createElement('div');
      div.className = 'topic-item demo-lockable';
      div.innerHTML = `
        <div class="topic-left">
          <div class="topic-icon">${t.icon}</div>
          <div>
            <div class="topic-name">${t.name}</div>
            <div class="topic-sub"><span class="pill ${t.code}" style="font-size:10.5px;padding:2px 7px;">Kompetensi ${t.code.slice(1)}</span> • ${staticCount} soal bank + tak terbatas</div>
          </div>
        </div>
        <span style="color:var(--primary);font-weight:800;font-size:13px;">Latih ›</span>
      `;
      div.onclick = () => {
        if (!isLicensed()) {
          window.LicenseManager.openModal('Latihan per kompetensi khusus versi penuh. Coba dulu 10 Soal Gratis di atas atau aktivasi lisensi sekarang!');
          return;
        }
        config.topic = t.id;
        config.qType = 'all';
        config.mode = 'session';
        config.count = 10;
        syncSetupChips();
        showView('view-setup', 'view-setup');
      };
      listEl.appendChild(div);
    });
  }

  function syncSetupChips() {
    document.querySelectorAll('#chipTopic .chip').forEach(c => c.classList.toggle('active', c.dataset.val === config.topic));
    document.querySelectorAll('#chipType .chip').forEach(c => c.classList.toggle('active', c.dataset.val === config.qType));
    document.querySelectorAll('#chipMode .chip').forEach(c => c.classList.toggle('active', c.dataset.val === config.mode));
    document.querySelectorAll('#chipCount .chip').forEach(c => c.classList.toggle('active', Number(c.dataset.val) === config.count));
    $('countGroup').style.display = (config.mode === 'session') ? 'block' : 'none';
  }

  function initSetup() {
    const topicBox = $('chipTopic');
    TOPICS.forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'chip';
      btn.dataset.val = t.id;
      btn.textContent = `${t.icon} ${t.name.split(' (')[0]}`;
      btn.onclick = () => { config.topic = t.id; syncSetupChips(); };
      topicBox.appendChild(btn);
    });

    document.querySelectorAll('#chipType .chip').forEach(c => c.onclick = () => { config.qType = c.dataset.val; syncSetupChips(); });
    document.querySelectorAll('#chipMode .chip').forEach(c => c.onclick = () => { config.mode = c.dataset.val; syncSetupChips(); });
    document.querySelectorAll('#chipCount .chip').forEach(c => c.onclick = () => { config.count = Number(c.dataset.val); syncSetupChips(); });

    $('btnStartQuiz').onclick = () => startQuiz({ ...config });
    syncSetupChips();
  }

  function filterBank(opts) {
    return window.BANK_SOAL.filter(q =>
      (opts.topic === 'all' || q.topic === opts.topic) &&
      (opts.qType === 'all' || q.type === opts.qType)
    );
  }

  function buildQuestionSet(opts, targetCount) {
    const seenSet = window.QuestionGenerator.getSeenSet ? window.QuestionGenerator.getSeenSet() : new Set();
    const sessionFps = new Set();
    const pool = filterBank(opts).filter(q => !seenSet.has(q.id));
    const groups = {};
    const singles = [];

    pool.forEach(q => {
      if (q.groupId) {
        if (!groups[q.groupId]) groups[q.groupId] = [];
        groups[q.groupId].push(q);
      } else {
        singles.push(q);
      }
    });

    const blocks = [...Object.values(groups), ...singles.map(s => [s])];
    const shuffledBlocks = shuffle(blocks);
    const selected = [];

    for (const blk of shuffledBlocks) {
      if (selected.length + blk.length <= targetCount) {
        selected.push(...blk);
      }
      if (selected.length >= targetCount) break;
    }

    while (selected.length < targetCount) {
      selected.push(window.QuestionGenerator.generate(opts.topic, opts.qType, sessionFps));
    }
    return selected;
  }

  function getNextInfiniteQuestion(opts, usedIds) {
    const pool = filterBank(opts).filter(q => !usedIds.has(q.id));
    if (pool.length > 0 && Math.random() < 0.5) {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      usedIds.add(picked.id);
      return picked;
    }
    return window.QuestionGenerator.generate(opts.topic, opts.qType);
  }

  function startQuiz(opts, customQuestions = null) {
    const isDemo = opts.mode === 'demo';
    if (isDemo) {
      if (!isLicensed() && window.LicenseManager && !window.LicenseManager.canUseDemo()) {
        window.LicenseManager.openModal('Sesi Coba Gratis 10 Soal sudah selesai digunakan. Silakan aktivasi lisensi untuk melanjutkan!');
        return;
      }
    } else {
      if (window.LicenseManager && !window.LicenseManager.check('Fitur latihan ini khusus versi penuh. Selesaikan Coba Gratis 10 Soal di Beranda atau aktivasi lisensi sekarang!')) return;
    }
    stopTimer();
    const isTryout = opts.mode === 'tryout';
    const isInfinite = opts.mode === 'infinite';
    const isRemedial = opts.mode === 'remedial';
    const totalCount = isDemo ? 10 : (isTryout ? 30 : (isInfinite ? 1 : opts.count));

    quiz = {
      active: true,
      mode: opts.mode,
      topic: opts.topic || 'all',
      qType: opts.qType || 'all',
      questions: [],
      answers: [],
      flags: [],
      usedIds: new Set(),
      currentIndex: 0,
      timerId: null,
      secondsLeft: isTryout ? 75 * 60 : 0,
      secondsElapsed: 0
    };

    if (isDemo) {
      const demoQs = buildDemoQuestions();
      quiz.questions = demoQs;
      quiz.answers = new Array(demoQs.length).fill(null);
      quiz.flags = new Array(demoQs.length).fill(false);
    } else if (isRemedial && customQuestions) {
      quiz.questions = customQuestions;
      quiz.answers = new Array(customQuestions.length).fill(null);
      quiz.flags = new Array(customQuestions.length).fill(false);
    } else if (isInfinite) {
      quiz.questions.push(getNextInfiniteQuestion(opts, quiz.usedIds));
      quiz.answers.push(null);
      quiz.flags.push(false);
    } else {
      quiz.questions = buildQuestionSet(opts, totalCount);
      quiz.answers = new Array(quiz.questions.length).fill(null);
      quiz.flags = new Array(quiz.questions.length).fill(false);
    }

    startTimer();
    showView('view-quiz', '');
    renderQuizQuestion();
  }

  function startTimer() {
    updateTimerDisplay();
    quiz.timerId = setInterval(() => {
      if (quiz.mode === 'tryout') {
        quiz.secondsLeft--;
        quiz.secondsElapsed++;
        updateTimerDisplay();
        if (quiz.secondsLeft <= 0) finishQuiz(true);
      } else {
        quiz.secondsElapsed++;
        updateTimerDisplay();
      }
    }, 1000);
  }

  function stopTimer() {
    if (quiz.timerId) { clearInterval(quiz.timerId); quiz.timerId = null; }
  }

  function updateTimerDisplay() {
    $('quizTimer').textContent = '⏱ ' + formatTime(quiz.mode === 'tryout' ? Math.max(0, quiz.secondsLeft) : quiz.secondsElapsed);
  }

  function renderQuizQuestion() {
    const idx = quiz.currentIndex;
    const q = quiz.questions[idx];
    const isInf = quiz.mode === 'infinite';

    $('quizCounter').textContent = isInf ? `Soal #${idx + 1} (∞)` : (quiz.mode === 'demo' ? `Demo ${idx + 1} / ${quiz.questions.length}` : `Soal ${idx + 1} / ${quiz.questions.length}`);
    const badge = $('quizLevelBadge');
    badge.textContent = `${q.topicName} • ${q.subCode || q.compCode}`;
    badge.className = 'pill ' + (q.compCode || 'K1');
    $('quizTypeBadge').textContent = typeLabel(q.type);

    const btnFlag = $('btnFlagRagu');
    btnFlag.classList.toggle('flagged', !!quiz.flags[idx]);
    btnFlag.textContent = quiz.flags[idx] ? '🚩 Ragu-Ragu ✓' : '🚩 Ragu-Ragu';

    const pct = isInf ? 100 : (((idx + 1) / quiz.questions.length) * 100);
    $('quizProgressFill').style.width = pct + '%';

    const grpBanner = $('quizGroupBanner');
    if (q.groupTitle) {
      grpBanner.style.display = 'block';
      grpBanner.textContent = '📎 ' + q.groupTitle;
    } else {
      grpBanner.style.display = 'none';
    }

    $('quizVisualBox').innerHTML = q.visual ? window.VisualRenderer.render(q.visual) : '';
    $('quizQuestionText').innerHTML = formatTextHTML(q.question);

    const hintEl = $('quizTypeHint');
    const area = $('quizAnswerArea');
    area.innerHTML = '';

    if (q.type === 'pg') {
      hintEl.textContent = 'Pilih SATU jawaban yang paling tepat berdasarkan teks:';
      q.options.forEach((optText, i) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn' + (quiz.answers[idx] === i ? ' selected' : '');
        btn.innerHTML = `<span class="opt-letter">${LETTERS[i]}</span><span>${formatTextHTML(optText)}</span>`;
        btn.onclick = () => { quiz.answers[idx] = i; renderQuizQuestion(); };
        area.appendChild(btn);
      });
    } else if (q.type === 'mcma') {
      hintEl.textContent = '☑️ Centang SEMUA pernyataan yang benar (bisa lebih dari satu):';
      const cur = Array.isArray(quiz.answers[idx]) ? quiz.answers[idx] : [];
      q.options.forEach((optText, i) => {
        const checked = cur.includes(i);
        const btn = document.createElement('button');
        btn.className = 'option-btn mcma-opt' + (checked ? ' selected' : '');
        btn.innerHTML = `<span class="opt-letter">${checked ? '✓' : ''}</span><span>${formatTextHTML(optText)}</span>`;
        btn.onclick = () => {
          const next = checked ? cur.filter(x => x !== i) : [...cur, i];
          quiz.answers[idx] = next.length ? next : null;
          renderQuizQuestion();
        };
        area.appendChild(btn);
      });
    } else if (q.type === 'category') {
      hintEl.textContent = `⚖️ Tentukan ${q.trueLabel || 'Sesuai'} atau ${q.falseLabel || 'Tidak Sesuai'} untuk setiap pernyataan di bawah ini:`;
      const cur = Array.isArray(quiz.answers[idx]) ? [...quiz.answers[idx]] : new Array(q.statements.length).fill(null);
      q.statements.forEach((st, i) => {
        const row = document.createElement('div');
        row.className = 'cat-row';
        row.innerHTML = `
          <div class="cat-text">${i + 1}. ${formatTextHTML(st.text)}</div>
          <div class="cat-btns">
            <button class="cat-btn ${cur[i] === true ? 'active-true' : ''}" data-val="true">✓ ${q.trueLabel || 'Sesuai'}</button>
            <button class="cat-btn ${cur[i] === false ? 'active-false' : ''}" data-val="false">✗ ${q.falseLabel || 'Tidak Sesuai'}</button>
          </div>
        `;
        row.querySelectorAll('.cat-btn').forEach(b => {
          b.onclick = () => {
            cur[i] = (b.dataset.val === 'true');
            quiz.answers[idx] = cur;
            renderQuizQuestion();
          };
        });
        area.appendChild(row);
      });
    }

    $('btnPrevQ').disabled = idx === 0;
    $('btnPrevQ').style.opacity = idx === 0 ? '0.45' : '1';
    if (isInf) {
      $('btnNextQ').textContent = 'Soal Berikutnya →';
      $('btnFinishNow').style.display = 'inline-flex';
    } else if (idx === quiz.questions.length - 1) {
      $('btnNextQ').textContent = 'Selesai & Lihat Nilai ✓';
      $('btnFinishNow').style.display = 'none';
    } else {
      $('btnNextQ').textContent = 'Selanjutnya →';
      $('btnFinishNow').style.display = 'inline-flex';
    }
  }

  function openNavModal() {
    const grid = $('navNumGrid');
    grid.innerHTML = '';
    quiz.questions.forEach((q, i) => {
      const cell = document.createElement('button');
      const ans = isAnswered(q, quiz.answers[i]);
      const flg = quiz.flags[i];
      cell.className = 'num-cell' + (flg ? ' flagged' : (ans ? ' answered' : '')) + (i === quiz.currentIndex ? ' current' : '');
      cell.textContent = i + 1;
      cell.onclick = () => {
        quiz.currentIndex = i;
        $('navModal').classList.remove('open');
        renderQuizQuestion();
      };
      grid.appendChild(cell);
    });
    $('navModal').classList.add('open');
    pushModalHistory('nav');
  }

  function nextQuestion() {
    if (quiz.mode === 'infinite') {
      if (quiz.currentIndex === quiz.questions.length - 1) {
        quiz.questions.push(getNextInfiniteQuestion(quiz, quiz.usedIds));
        quiz.answers.push(null);
        quiz.flags.push(false);
      }
      quiz.currentIndex++;
      renderQuizQuestion();
    } else if (quiz.currentIndex < quiz.questions.length - 1) {
      quiz.currentIndex++;
      renderQuizQuestion();
    } else {
      finishQuiz(false);
    }
  }

  function prevQuestion() {
    if (quiz.currentIndex > 0) { quiz.currentIndex--; renderQuizQuestion(); }
  }

  function finishQuiz(autoTimeout) {
    if (quiz.mode === 'infinite' && quiz.questions.length > 1 && !isAnswered(quiz.questions[quiz.questions.length - 1], quiz.answers[quiz.questions.length - 1])) {
      quiz.questions.pop(); quiz.answers.pop(); quiz.flags.pop();
    }
    if (!autoTimeout) {
      const unanswered = quiz.questions.filter((q, i) => !isAnswered(q, quiz.answers[i])).length;
      if (unanswered > 0 && !confirm(`Masih ada ${unanswered} soal belum lengkap/dijawab. Selesaikan dan lihat nilai serta kunci jawaban sekarang?`)) return;
    }

    stopTimer();
    quiz.active = false;

    let correct = 0, wrong = 0, empty = 0;
    const topicStats = {};

    const items = quiz.questions.map((q, i) => {
      const ua = quiz.answers[i];
      let status = 'unanswered';
      if (!isAnswered(q, ua)) {
        empty++;
        saveMistake(q);
      } else if (isCorrect(q, ua)) {
        correct++;
        status = 'correct';
        if (window.QuestionGenerator.recordSeen) window.QuestionGenerator.recordSeen(q.fingerprint || q.id);
        if (quiz.mode === 'remedial') removeMistakeByQuestion(q.question);
      } else {
        wrong++;
        status = 'wrong';
        saveMistake(q);
      }

      if (!topicStats[q.topicName]) topicStats[q.topicName] = { correct: 0, total: 0 };
      topicStats[q.topicName].total++;
      if (status === 'correct') topicStats[q.topicName].correct++;

      return { q, userAnswer: ua, status };
    });

    const total = items.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;

    lastResult = {
      date: new Date().toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
      mode: quiz.mode, score, correct, wrong, empty, total,
      duration: quiz.secondsElapsed, topicStats, items
    };

    saveHistory({
      date: lastResult.date, mode: quiz.mode,
      topicName: quiz.mode === 'demo' ? 'Coba Gratis 10 Soal' : (quiz.mode === 'remedial' ? 'Remedial Buku Salah' : (TOPICS.find(t => t.id === quiz.topic)?.name.split(' (')[0] || 'Semua Kompetensi')),
      score, correct, total, duration: quiz.secondsElapsed
    });

    if (quiz.mode === 'demo' && !isLicensed() && window.LicenseManager && window.LicenseManager.markDemoUsed) {
      window.LicenseManager.markDemoUsed(true);
    }

    if (window.NativeBridge) {
      if (score >= 70) window.NativeBridge.hapticSuccess();
      else window.NativeBridge.hapticWarning();
    }
    reviewFilter = 'all';
    renderResult();
    showView('view-result', 'view-setup');
  }

  function formatAnswerSummary(q, ans, isKey) {
    if (q.type === 'pg') {
      const idx = isKey ? q.answerIndex : ans;
      return (typeof idx === 'number') ? `${LETTERS[idx]}. ${q.options[idx]}` : 'Tidak dijawab';
    }
    if (q.type === 'mcma') {
      const arr = isKey ? q.answerIndices : (Array.isArray(ans) ? ans : []);
      if (!arr.length) return 'Tidak dijawab';
      return [...arr].sort((a, b) => a - b).map(i => `${LETTERS[i]}`).join(', ');
    }
    if (q.type === 'category') {
      const arr = isKey ? q.statements.map(s => s.answer) : (Array.isArray(ans) ? ans : []);
      if (!arr.length) return 'Tidak dijawab';
      return arr.map((v, i) => `(${i + 1}) ${v === true ? (q.trueLabel || 'Sesuai') : (v === false ? (q.falseLabel || 'Tidak Sesuai') : '-')}`).join(' • ');
    }
    return '-';
  }

  function renderResult() {
    if (!lastResult) return;
    const r = lastResult;
    $('resScore').textContent = r.score;
    let grade = 'Tetap Semangat, Cek Buku Kesalahan! 💪';
    if (r.score === 100) grade = 'Sempurna! Siap TKA Literasi! 🏆';
    else if (r.score >= 85) grade = 'Sangat Baik! Pertahankan! 🌟';
    else if (r.score >= 70) grade = 'Baik! Sedikit Lagi Sempurna 👍';

    $('resGrade').textContent = grade;
    $('resSummary').textContent = `Benar: ${r.correct}  •  Salah: ${r.wrong}  •  Kosong: ${r.empty}  •  Waktu: ${formatTime(r.duration)}`;
    const demoBanner = $('demoResultBanner');
    const isDemoLockedRes = (r.mode === 'demo' && !isLicensed());
    if (demoBanner) demoBanner.style.display = isDemoLockedRes ? 'block' : 'none';
    if ($('btnRetrySame')) {
      $('btnRetrySame').textContent = isDemoLockedRes ? '🔓 Aktivasi Penuh' : 'Latihan Lagi ↻';
    }

    const tb = $('resTopicBreakdown');
    tb.innerHTML = '';
    Object.entries(r.topicStats).forEach(([name, st]) => {
      const pct = Math.round((st.correct / st.total) * 100);
      tb.innerHTML += `
        <div class="topic-bar-row">
          <div class="topic-bar-head"><span>${name}</span><span>${st.correct}/${st.total} (${pct}%)</span></div>
          <div class="progress-track" style="margin-bottom:0;height:7px;">
            <div class="progress-fill" style="width:${pct}%;background:${pct >= 75 ? 'var(--success)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)'}"></div>
          </div>
        </div>
      `;
    });
    renderReviewList();
  }

  function renderReviewList() {
    if (!lastResult) return;
    document.querySelectorAll('#reviewFilterChips .chip').forEach(c => c.classList.toggle('active', c.dataset.filter === reviewFilter));
    const box = $('resReviewList');
    box.innerHTML = '';
    const filtered = lastResult.items.filter(it => reviewFilter === 'wrong' ? it.status !== 'correct' : (reviewFilter === 'correct' ? it.status === 'correct' : true));
    if (!filtered.length) { box.innerHTML = `<div class="empty-state">Tidak ada soal pada filter ini.</div>`; return; }

    filtered.forEach(it => {
      const origNum = lastResult.items.indexOf(it) + 1;
      const q = it.q;
      const badgeText = it.status === 'correct' ? '✓ Benar' : (it.status === 'wrong' ? '✗ Salah' : '○ Kosong');
      const badgeColor = it.status === 'correct' ? 'var(--success)' : (it.status === 'wrong' ? 'var(--danger)' : 'var(--warning)');
      const div = document.createElement('div');
      div.className = `review-item ${it.status}`;
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="pill ${q.compCode || 'K1'}">No. ${origNum} • ${q.subCode || q.compCode} • ${typeLabel(q.type)}</span>
          <span style="font-size:12px;font-weight:800;color:${badgeColor};">${badgeText}</span>
        </div>
        ${q.visual ? window.VisualRenderer.render(q.visual) : ''}
        <div class="review-q">${formatTextHTML(q.question)}</div>
        <div class="review-ans ${it.status === 'correct' ? 'ok' : 'bad'}">Jawabanmu: ${formatTextHTML(formatAnswerSummary(q, it.userAnswer, false))}</div>
        <div class="review-ans ok">Kunci Jawaban: ${formatTextHTML(formatAnswerSummary(q, null, true))}</div>
        <div class="review-exp"><strong>Pembahasan:</strong> ${formatTextHTML(q.explanation)}</div>
      `;
      box.appendChild(div);
    });
  }

  function renderMateriAndTrik() {
    const box = $('materiList');
    box.innerHTML = '';
    window.MATERI_DATA.forEach((m, idx) => {
      const item = document.createElement('div');
      item.className = 'accordion-item' + (idx === 0 ? ' open' : '');
      const secsHtml = m.sections.map(s => `
        <div class="materi-sec">
          <h4>${formatTextHTML(s.heading)}</h4>
          <ul>${s.points.map(p => `<li>${formatTextHTML(p)}</li>`).join('')}</ul>
        </div>
      `).join('');
      item.innerHTML = `
        <button class="accordion-header">
          <div class="topic-left">
            <div class="topic-icon">${m.icon}</div>
            <div>
              <div class="topic-name">${formatTextHTML(m.title)} <span class="pill ${m.code}" style="font-size:10.5px;">${m.badge}</span></div>
              <div class="topic-sub">${formatTextHTML(m.summary)}</div>
            </div>
          </div>
          <span style="font-size:17px;color:var(--text-muted);font-weight:700;">▾</span>
        </button>
        <div class="accordion-body">
          ${secsHtml}
          <button class="btn btn-primary btn-sm" style="margin-top:11px;" data-topic="${m.id}">Latih Kompetensi Ini →</button>
        </div>
      `;
      item.querySelector('.accordion-header').onclick = () => item.classList.toggle('open');
      item.querySelector('button[data-topic]').onclick = () => startQuiz({ topic: m.id, qType: 'all', mode: 'session', count: 10 });
      box.appendChild(item);
    });

    const t = window.TRIK_TKA;
    $('trikContent').innerHTML = `
      <div class="card">
        <h2 class="card-title">📝 5 Langkah Mengerjakan Soal Literasi</h2>
        ${t.langkah5.map(l => `<div style="margin-bottom:8px;font-size:13.2px;line-height:1.5;"><strong>${l.code}</strong><br><span style="color:var(--text-muted);">${l.desc}</span></div>`).join('')}
      </div>
      <div class="card">
        <h2 class="card-title">🎯 Trik 3 Bentuk Soal TKA Bahasa Indonesia</h2>
        ${t.bentuk.map(b => `<div style="margin-bottom:9px;font-size:13.2px;"><strong>${b.name}</strong><br><span style="color:var(--text-muted);">${b.tips}</span></div>`).join('')}
      </div>
      <div class="card">
        <h2 class="card-title">⚠️ 5 Jebakan yang Sering Muncul</h2>
        ${t.jebakan.map(j => `<div class="trap-card"><strong>${j.trap}</strong><br>Bentuk: ${j.example}<br><span style="color:#15803d;font-weight:700;">Solusi: ${j.fix}</span></div>`).join('')}
      </div>
    `;
  }

  function renderMistakes() {
    const list = loadJSON(MISTAKE_KEY);
    const box = $('mistakeList');
    $('btnStartRemedial').disabled = list.length === 0;
    $('btnStartRemedial').style.opacity = list.length === 0 ? '0.5' : '1';
    if (!list.length) {
      box.innerHTML = `<div class="empty-state">Buku kesalahan masih kosong. Hebat! 🎉</div>`;
      return;
    }
    box.innerHTML = '';
    list.forEach((q, idx) => {
      const div = document.createElement('div');
      div.className = 'review-item wrong';
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="pill ${q.compCode || 'K1'}">${q.topicName} • ${q.subCode || ''} • ${typeLabel(q.type)}</span>
          <button class="btn btn-outline btn-sm" style="padding:4px 9px;font-size:11.5px;" data-del="${idx}">Hapus</button>
        </div>
        <div class="review-q">${formatTextHTML(q.question)}</div>
        <div class="review-ans ok">Kunci: ${formatTextHTML(formatAnswerSummary(q, null, true))}</div>
        <div class="review-exp">${formatTextHTML(q.explanation)}</div>
      `;
      div.querySelector('button[data-del]').onclick = () => {
        removeMistakeByQuestion(q.question);
        renderMistakes();
      };
      box.appendChild(div);
    });
  }

  function renderHistory() {
    const hist = loadJSON(HISTORY_KEY);
    const box = $('historyList');
    if (!hist.length) { box.innerHTML = `<div class="empty-state">Belum ada riwayat nilai.</div>`; return; }
    box.innerHTML = '';
    hist.forEach(h => {
      const modeName = h.mode === 'demo' ? 'Coba Gratis (Demo)' : (h.mode === 'tryout' ? 'Tryout CBT TKA' : (h.mode === 'infinite' ? 'Tak Terbatas' : (h.mode === 'remedial' ? 'Remedial' : 'Latihan Sesi')));
      const color = h.score >= 80 ? 'var(--success)' : h.score >= 60 ? 'var(--warning)' : 'var(--danger)';
      const div = document.createElement('div');
      div.className = 'card';
      div.style.padding = '13px';
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:800;font-size:14px;">${modeName} • ${h.topicName}</div>
            <div style="font-size:11.8px;color:var(--text-muted);margin-top:3px;">${h.date} • Benar ${h.correct}/${h.total} • ${formatTime(h.duration)}</div>
          </div>
          <div style="font-size:23px;font-weight:900;color:${color};">${h.score}</div>
        </div>
      `;
      box.appendChild(div);
    });
  }

  // =========================================================================
  // PENGINGAT BELAJAR HARIAN (100% OFFLINE) & PENGATURAN NATIVE
  // =========================================================================
  function updateReminderHomeCard() {
    const nb = window.NativeBridge;
    const badge = $('homeReminderBadge');
    const sub = $('homeReminderSub');
    if (!nb || !badge || !sub) return;
    const cfg = nb.reminder.getConfig();
    if (cfg.enabled) {
      badge.textContent = `Aktif • ${cfg.time}`;
      badge.classList.add('on');
      sub.textContent = `Berbunyi otomatis tiap pukul ${cfg.time} (100% offline)`;
    } else {
      badge.textContent = 'Nonaktif';
      badge.classList.remove('on');
      sub.textContent = 'Alarm belajar 100% offline • Atur jam latihan & efek sentuhan';
    }
  }

  function refreshReminderModalUI() {
    const nb = window.NativeBridge;
    if (!nb) return;
    const cfg = nb.reminder.getConfig();
    if ($('remEnableToggle')) $('remEnableToggle').checked = !!cfg.enabled;
    if ($('remTimeInput')) $('remTimeInput').value = cfg.time || '19:00';
    if ($('remMessageInput')) $('remMessageInput').value = cfg.message || '';
    if ($('hapticEnableToggle')) $('hapticEnableToggle').checked = nb.isHapticEnabled();

    document.querySelectorAll('#remPresetChips .chip').forEach(c => {
      c.classList.toggle('active', c.dataset.time === (cfg.time || '19:00'));
    });

    const exactWarn = $('remExactWarn');
    if (exactWarn) {
      const prec = nb.reminder.getAlarmPrecision();
      exactWarn.style.display = (prec === 'inexact') ? 'block' : 'none';
    }
  }

  function initReminderModal() {
    const openBtn = $('btnOpenReminder');
    const modal = $('reminderModal');
    const closeBtn = $('btnCloseReminder');
    const saveBtn = $('btnSaveReminder');
    const testBtn = $('btnTestReminder');
    const exactBtn = $('btnAllowExactAlarm');
    const statusBox = $('remStatusInfo');

    const showRemStatus = (msg, ok) => {
      if (!statusBox) return;
      statusBox.textContent = msg;
      statusBox.style.display = 'block';
      statusBox.style.background = ok ? '#dcfce7' : '#fee2e2';
      statusBox.style.color = ok ? '#15803d' : '#dc2626';
    };

    if (openBtn && modal) {
      openBtn.onclick = () => {
        if (statusBox) statusBox.style.display = 'none';
        refreshReminderModalUI();
        modal.classList.add('open');
        pushModalHistory('reminder');
        syncSecureScreen();
      };
    }
    if (closeBtn && modal) {
      closeBtn.onclick = () => { modal.classList.remove('open'); unwindModalHistory('reminder'); syncSecureScreen(); };
    }
    if (modal) {
      modal.onclick = (e) => { if (e.target === modal) { modal.classList.remove('open'); unwindModalHistory('reminder'); syncSecureScreen(); } };
    }

    document.querySelectorAll('#remPresetChips .chip').forEach(c => {
      c.onclick = () => {
        if ($('remTimeInput')) $('remTimeInput').value = c.dataset.time;
        document.querySelectorAll('#remPresetChips .chip').forEach(x => x.classList.toggle('active', x === c));
      };
    });

    if ($('remTimeInput')) {
      $('remTimeInput').addEventListener('change', () => {
        const val = $('remTimeInput').value;
        document.querySelectorAll('#remPresetChips .chip').forEach(x => x.classList.toggle('active', x.dataset.time === val));
      });
    }

    if ($('hapticEnableToggle')) {
      $('hapticEnableToggle').onchange = () => {
        if (window.NativeBridge) {
          const on = $('hapticEnableToggle').checked;
          window.NativeBridge.setHapticEnabled(on);
          if (on) window.NativeBridge.tap(15);
          showToast(on ? 'Efek sentuhan & klik diaktifkan' : 'Efek sentuhan & klik dimatikan');
        }
      };
    }

    if (exactBtn) {
      exactBtn.onclick = () => {
        if (window.NativeBridge) window.NativeBridge.reminder.requestExactAlarms();
      };
    }

    if (saveBtn) {
      saveBtn.onclick = async () => {
        const nb = window.NativeBridge;
        if (!nb) return;
        const cfg = {
          enabled: !!($('remEnableToggle') && $('remEnableToggle').checked),
          time: ($('remTimeInput') && $('remTimeInput').value) || '19:00',
          message: ($('remMessageInput') && $('remMessageInput').value.trim()) || 'Yuk latihan 10 soal TKA Bahasa Indonesia hari ini agar makin mahir membaca & siap ujian!'
        };
        const res = await nb.reminder.apply(cfg);
        updateReminderHomeCard();
        refreshReminderModalUI();
        if (!cfg.enabled) {
          showRemStatus('✓ Pengingat belajar harian dimatikan.', true);
          showToast('Pengingat belajar dimatikan');
        } else if (res.native) {
          nb.hapticSuccess();
          showRemStatus(`✓ Pengingat harian aktif pukul ${cfg.time}! Tetap berbunyi 100% offline walau aplikasi ditutup.`, true);
          showToast(`Pengingat aktif pukul ${cfg.time}`);
        } else {
          showRemStatus(`✓ Pengaturan disimpan pukul ${cfg.time}. (Alarm offline penuh aktif di aplikasi APK Android.)`, true);
        }
      };
    }

    if (testBtn) {
      testBtn.onclick = async () => {
        const nb = window.NativeBridge;
        if (!nb) return;
        const msg = ($('remMessageInput') && $('remMessageInput').value.trim()) || '';
        const res = await nb.reminder.test(msg);
        if (res.ok) {
          nb.hapticSuccess();
          showRemStatus('✓ Notifikasi tes dikirim! Cek bilah notifikasi di bagian atas HP Anda.', true);
        } else {
          nb.hapticWarning();
          showRemStatus('⚠️ Izin notifikasi belum aktif (atau dibuka di browser biasa). Izinkan notifikasi di Pengaturan HP.', false);
        }
      };
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && modal && modal.classList.contains('open')) {
        refreshReminderModalUI();
      }
    });

    window.addEventListener('appmint:notification-action', (e) => {
      if (e && e.detail && e.detail.actionId === 'start_latihan') {
        if (isLicensed()) {
          startQuiz({ topic: 'all', qType: 'all', mode: 'session', count: 10 });
        } else if (window.LicenseManager && window.LicenseManager.canUseDemo()) {
          startQuiz({ topic: 'all', qType: 'all', mode: 'demo', count: 10 });
        }
      }
    });
  }

  // =========================================================================
  // SIMPAN & BAGIKAN FILE DENGAN NAMA RAPI (RAPOR PNG & RIWAYAT CSV)
  // =========================================================================
  function getIsoDateStamp() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function buildReportCanvas(r) {
    const topics = Object.entries(r.topicStats || {});
    const W = 1080;
    const H = Math.max(1220, 930 + topics.length * 105);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#f3f7f6';
    ctx.fillRect(0, 0, W, H);

    // Top Header Banner (Teal-Cyan BahasaMaster theme)
    const hdrGrad = ctx.createLinearGradient(0, 0, W, 380);
    hdrGrad.addColorStop(0, '#0f766e');
    hdrGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = hdrGrad;
    roundRectPath(ctx, 40, 40, W - 80, 440, 38);
    ctx.fill();

    // Header Text
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '700 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAPOR HASIL LATIHAN TKA 2026', W / 2, 108);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 42px sans-serif';
    ctx.fillText('BahasaMaster 6 SD', W / 2, 162);

    const modeName = r.mode === 'demo' ? 'Mode Coba Gratis (10 Soal)' : (r.mode === 'tryout' ? 'Tryout CBT TKA Resmi' : (r.mode === 'infinite' ? 'Latihan Tak Terbatas' : (r.mode === 'remedial' ? 'Remedial Buku Salah' : 'Latihan Sesi Terukur')));
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 26px sans-serif';
    ctx.fillText(`${modeName}  •  ${r.date}`, W / 2, 208);

    // Score Circle
    const cx = W / 2, cy = 340, rad = 102;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 84px sans-serif';
    ctx.fillText(String(r.score), cx, cy + 20);
    ctx.font = '700 24px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText('dari 100', cx, cy + 56);

    // Grade pill
    let grade = 'Tetap Semangat, Terus Berlatih!';
    if (r.score === 100) grade = 'Sempurna! Siap TKA Literasi 2026!';
    else if (r.score >= 85) grade = 'Sangat Baik! Pertahankan!';
    else if (r.score >= 70) grade = 'Baik! Sedikit Lagi Sempurna!';

    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, 40, 510, W - 80, 175, 28);
    ctx.fill();
    ctx.strokeStyle = '#dce5e3';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#115e59';
    ctx.font = '800 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(grade, W / 2, 568);

    // 4 Stat boxes
    const stats = [
      { lbl: 'BENAR', val: String(r.correct), col: '#16a34a' },
      { lbl: 'SALAH', val: String(r.wrong), col: '#dc2626' },
      { lbl: 'KOSONG', val: String(r.empty), col: '#d97706' },
      { lbl: 'WAKTU', val: formatTime(r.duration), col: '#0284c7' }
    ];
    const boxW = (W - 140) / 4;
    stats.forEach((st, i) => {
      const bx = 70 + i * boxW + boxW / 2;
      ctx.fillStyle = st.col;
      ctx.font = '900 36px sans-serif';
      ctx.fillText(st.val, bx, 628);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 20px sans-serif';
      ctx.fillText(st.lbl, bx, 660);
    });

    // Breakdown Card
    const cardY = 715;
    const cardH = Math.max(220, 120 + topics.length * 100);
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, 40, cardY, W - 80, cardH, 28);
    ctx.fill();
    ctx.strokeStyle = '#dce5e3';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 30px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Analisis Penguasaan Kompetensi Literasi', 82, cardY + 62);

    topics.forEach(([name, st], idx) => {
      const rowY = cardY + 120 + idx * 96;
      const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
      const barCol = pct >= 75 ? '#16a34a' : (pct >= 50 ? '#d97706' : '#dc2626');

      ctx.fillStyle = '#1e293b';
      ctx.font = '700 26px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(name, 82, rowY);

      ctx.fillStyle = barCol;
      ctx.font = '800 26px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${st.correct}/${st.total} (${pct}%)`, W - 82, rowY);

      // Track
      const trackW = W - 164;
      ctx.fillStyle = '#e2e8f0';
      roundRectPath(ctx, 82, rowY + 16, trackW, 22, 11);
      ctx.fill();

      // Fill
      const fillW = Math.max(pct > 0 ? 22 : 0, Math.round((trackW * pct) / 100));
      if (fillW > 0) {
        ctx.fillStyle = barCol;
        roundRectPath(ctx, 82, rowY + 16, fillW, 22, 11);
        ctx.fill();
      }
    });

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = '700 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BahasaMaster 6 SD v4.3  •  100% Offline Tanpa Iklan  •  Bimbingan Belajar TKA 2026', W / 2, H - 48);

    return canvas;
  }

  function exportReportPng() {
    if (!lastResult) return;
    const canvas = buildReportCanvas(lastResult);
    const fname = `Rapor_BahasaMaster6SD_${getIsoDateStamp()}_Skor${lastResult.score}.png`;
    const dataUrl = canvas.toDataURL('image/png');
    const ok = window.NativeBridge
      ? window.NativeBridge.files.saveDataUrl(dataUrl, fname)
      : false;
    if (ok) {
      if (window.NativeBridge) window.NativeBridge.hapticSuccess();
      showToast(`Menyimpan ${fname}...`);
    } else {
      showToast('Gagal menyimpan rapor PNG');
    }
  }

  async function shareReportPng() {
    if (!lastResult) return;
    const canvas = buildReportCanvas(lastResult);
    const fname = `Rapor_BahasaMaster6SD_${getIsoDateStamp()}_Skor${lastResult.score}.png`;
    const summaryText = `Rapor Latihan BahasaMaster 6 SD
Nilai: ${lastResult.score}/100 (Benar ${lastResult.correct}/${lastResult.total}, Waktu ${formatTime(lastResult.duration)})`;
    if (window.NativeBridge) {
      const res = await window.NativeBridge.files.sharePngCanvas(canvas, fname, 'Rapor BahasaMaster 6 SD', summaryText);
      if (res && res.method === 'savedOnly') {
        showToast(`Rapor disimpan sebagai ${fname}`);
      }
    } else {
      exportReportPng();
    }
  }

  function exportHistoryCsv() {
    const hist = loadJSON(HISTORY_KEY);
    if (!hist.length) {
      showToast('Riwayat nilai masih kosong');
      return;
    }
    const escCsv = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const header = ['No', 'Tanggal', 'Mode Latihan', 'Kompetensi / Topik', 'Nilai', 'Benar', 'Total Soal', 'Durasi'];
    const rows = [header.map(escCsv).join(',')];
    hist.forEach((h, i) => {
      const modeName = h.mode === 'demo' ? 'Coba Gratis (Demo)' : (h.mode === 'tryout' ? 'Tryout CBT TKA' : (h.mode === 'infinite' ? 'Tak Terbatas' : (h.mode === 'remedial' ? 'Remedial' : 'Latihan Sesi')));
      rows.push([i + 1, h.date, modeName, h.topicName, h.score, h.correct, h.total, formatTime(h.duration)].map(escCsv).join(','));
    });
    const csv = '\uFEFF' + rows.join('\n');
    const fname = `Riwayat_BahasaMaster6SD_${getIsoDateStamp()}.csv`;
    const ok = window.NativeBridge
      ? window.NativeBridge.files.saveTextFile(csv, fname, 'text/csv;charset=utf-8')
      : false;
    if (ok) {
      if (window.NativeBridge) window.NativeBridge.hapticSuccess();
      showToast(`Menyimpan ${fname}...`);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHistoryRoot();
    initSetup();
    renderMateriAndTrik();
    initReminderModal();
    renderHome();
    if (window.NativeBridge) {
      window.NativeBridge.initBackHandler(handleAndroidBack);
    }
    window.addEventListener('modalStateChanged', syncSecureScreen);
    syncSecureScreen();

    document.querySelectorAll('.nav-btn').forEach(btn => btn.onclick = () => showView(btn.dataset.target, btn.dataset.target));

    if ($('btnStartDemo')) {
      $('btnStartDemo').onclick = () => startQuiz({ topic: 'all', qType: 'all', mode: 'demo', count: 10 });
    }
    if ($('btnDemoActivateNow')) {
      $('btnDemoActivateNow').onclick = () => {
        if (window.LicenseManager) window.LicenseManager.openModal('Pilih paket langganan untuk mengaktifkan akses penuh BahasaMaster 6 SD!');
      };
    }
    if ($('btnResultActivateNow')) {
      $('btnResultActivateNow').onclick = () => {
        if (window.LicenseManager) window.LicenseManager.openModal('Sesi Coba Gratis 10 Soal selesai! Aktifkan lisensi sekarang untuk membuka seluruh bacaan, soal & fitur penuh.');
      };
    }
    window.addEventListener('licenseStateChanged', () => {
      updateDemoHomeCard();
      if (lastResult && $('view-result').classList.contains('active')) renderResult();
    });

    $('btnQuickTryout').onclick = () => startQuiz({ topic: 'all', qType: 'all', mode: 'tryout', count: 30 });
    $('btnQuick10').onclick = () => startQuiz({ topic: 'all', qType: 'all', mode: 'session', count: 10 });
    $('btnQuickInfinite').onclick = () => startQuiz({ topic: 'all', qType: 'all', mode: 'infinite', count: 1 });
    $('btnQuickRemedial').onclick = () => {
      const m = loadJSON(MISTAKE_KEY);
      if (m.length) startQuiz({ mode: 'remedial' }, shuffle(m).slice(0, 15));
    };

    $('btnPrevQ').onclick = prevQuestion;
    $('btnNextQ').onclick = nextQuestion;
    $('btnFinishNow').onclick = () => finishQuiz(false);
    $('btnFlagRagu').onclick = () => {
      quiz.flags[quiz.currentIndex] = !quiz.flags[quiz.currentIndex];
      if (quiz.flags[quiz.currentIndex] && window.NativeBridge) window.NativeBridge.hapticWarning();
      renderQuizQuestion();
    };
    $('btnOpenNav').onclick = openNavModal;
    $('btnCloseNav').onclick = () => { $('navModal').classList.remove('open'); unwindModalHistory('nav'); };
    $('navModal').onclick = (e) => { if (e.target === $('navModal')) { $('navModal').classList.remove('open'); unwindModalHistory('nav'); } };
    $('btnExitQuiz').onclick = openExitQuizModal;
    if ($('btnCancelExitQuiz')) $('btnCancelExitQuiz').onclick = closeExitQuizModal;
    if ($('btnConfirmExitQuiz')) $('btnConfirmExitQuiz').onclick = confirmExitQuizNow;
    if ($('exitQuizModal')) {
      $('exitQuizModal').onclick = (e) => { if (e.target === $('exitQuizModal')) closeExitQuizModal(); };
    }
    if ($('btnCancelExitApp')) $('btnCancelExitApp').onclick = closeExitAppModal;
    if ($('btnConfirmExitApp')) $('btnConfirmExitApp').onclick = confirmExitAppNow;
    if ($('exitAppModal')) {
      $('exitAppModal').onclick = (e) => { if (e.target === $('exitAppModal')) closeExitAppModal(); };
    }
    if ($('btnSaveReportPng')) $('btnSaveReportPng').onclick = exportReportPng;
    if ($('btnShareReportPng')) $('btnShareReportPng').onclick = shareReportPng;
    if ($('btnExportHistoryCsv')) $('btnExportHistoryCsv').onclick = exportHistoryCsv;

    document.querySelectorAll('#reviewFilterChips .chip').forEach(c => c.onclick = () => { reviewFilter = c.dataset.filter; renderReviewList(); });
    $('btnRetrySame').onclick = () => {
      if (lastResult && lastResult.mode === 'demo' && !isLicensed()) {
        if (window.LicenseManager) window.LicenseManager.openModal('Sesi Coba Gratis 10 Soal sudah selesai digunakan. Aktifkan lisensi untuk melanjutkan belajar!');
        return;
      }
      startQuiz({ topic: quiz.topic, qType: quiz.qType, mode: (quiz.mode === 'remedial' || quiz.mode === 'demo') ? 'session' : quiz.mode, count: 10 });
    };
    $('btnBackHome').onclick = () => showView('view-home', 'view-home');

    $('tabMateriBtn').onclick = () => {
      $('tabMateriBtn').classList.add('active'); $('tabTrikBtn').classList.remove('active');
      $('materiPanel').style.display = 'block'; $('trikPanel').style.display = 'none';
    };
    $('tabTrikBtn').onclick = () => {
      $('tabTrikBtn').classList.add('active'); $('tabMateriBtn').classList.remove('active');
      $('materiPanel').style.display = 'none'; $('trikPanel').style.display = 'block';
    };

    $('tabMistakeBtn').onclick = () => {
      $('tabMistakeBtn').classList.add('active'); $('tabHistoryBtn').classList.remove('active');
      $('mistakePanel').style.display = 'block'; $('historyPanel').style.display = 'none';
    };
    $('tabHistoryBtn').onclick = () => {
      $('tabHistoryBtn').classList.add('active'); $('tabMistakeBtn').classList.remove('active');
      $('mistakePanel').style.display = 'none'; $('historyPanel').style.display = 'block';
    };

    $('btnStartRemedial').onclick = () => {
      const m = loadJSON(MISTAKE_KEY);
      if (m.length) startQuiz({ mode: 'remedial' }, shuffle(m).slice(0, 15));
    };
    $('btnClearMistakes').onclick = () => {
      if (confirm('Kosongkan semua soal di Buku Kesalahan?')) { localStorage.removeItem(MISTAKE_KEY); renderMistakes(); }
    };
    $('btnClearHistory').onclick = () => {
      if (confirm('Hapus semua riwayat nilai?')) { localStorage.removeItem(HISTORY_KEY); renderHistory(); }
    };
  });
})();
