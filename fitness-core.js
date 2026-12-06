// Ziada Analysis - Fitness Coach Core State, Audio, Autosave & Print Engine
(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyCvhDAm6YtDvmj6D7q-SyJakij9gDSe3o4",
    authDomain: "ziada-analysis-82e34.firebaseapp.com",
    projectId: "ziada-analysis-82e34",
    storageBucket: "ziada-analysis-82e34.firebasestorage.app",
    messagingSenderId: "763163562341",
    appId: "1:763163562341:web:a4ca77775d3ea05a0b518c"
  };
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const db = firebase.firestore();

  const AUTOSAVE_KEY = 'ziada_autosave_fitness_v1';
  let autosaveTimer = null;
  let isRestoring = false;
  let pendingRecovery = null;
  let audioCtx = null;

  function makeDefaultState() {
    return {
      savedAt: new Date().toISOString(),
      currentTab: 'load',
      teamName: 'الفريق الأول',
      sessionDurationMin: 75,
      players: [
        { id: 'p1', name: 'أحمد حسن #10', pos: 'صانع ألعاب', mas: 16.5, vift: 19.5, s10: 1.78, s30: 4.10, agility: 9.8, cmj: 42, rsaBest: 5.95, rsaMean: 6.22, height: 177, weightBefore: 72.5, weightAfter: 71.1, fluidTakenL: 0.5, fatPct: 10.2, musclePct: 45.8, baseFatPct: 11.5 },
        { id: 'p2', name: 'محمود طارق #9', pos: 'مهاجم', mas: 15.8, vift: 18.8, s10: 1.72, s30: 3.98, agility: 9.6, cmj: 46, rsaBest: 5.85, rsaMean: 6.18, height: 182, weightBefore: 78.0, weightAfter: 76.2, fluidTakenL: 0.4, fatPct: 10.8, musclePct: 46.5, baseFatPct: 12.0 },
        { id: 'p3', name: 'كريم وليد #6', pos: 'ارتكاز', mas: 17.2, vift: 20.5, s10: 1.84, s30: 4.22, agility: 10.1, cmj: 39, rsaBest: 6.08, rsaMean: 6.28, height: 179, weightBefore: 74.0, weightAfter: 72.9, fluidTakenL: 0.6, fatPct: 9.5, musclePct: 46.2, baseFatPct: 10.4 },
        { id: 'p4', name: 'يوسف سامي #4', pos: 'مدافع', mas: 15.2, vift: 18.0, s10: 1.80, s30: 4.15, agility: 10.3, cmj: 44, rsaBest: 6.02, rsaMean: 6.38, height: 186, weightBefore: 81.5, weightAfter: 80.1, fluidTakenL: 0.5, fatPct: 11.4, musclePct: 47.0, baseFatPct: 12.2 }
      ],
      // سجلات RPE اليومية
      loadLogs: [
        { id: 'l1', date: new Date().toISOString().slice(0, 10), playerName: 'أحمد حسن #10', rpe: 7, duration: 75, sleep: 8, soreness: 3, painArea: 'لا يوجد', chronicLoad: 480 },
        { id: 'l2', date: new Date().toISOString().slice(0, 10), playerName: 'محمود طارق #9', rpe: 8, duration: 75, sleep: 6, soreness: 5, painArea: 'خلفية يمنى', chronicLoad: 430 },
        { id: 'l3', date: new Date().toISOString().slice(0, 10), playerName: 'كريم وليد #6', rpe: 6, duration: 75, sleep: 8, soreness: 2, painArea: 'لا يوجد', chronicLoad: 510 }
      ],
      // مخطط الأسبوع التدريبي (Microcycle)
      microcycle: [
        { day: 'MD-4', focus: 'قوة وتحمل خاص (مساحات صغيرة)', targetRpe: 8, duration: 85 },
        { day: 'MD-3', focus: 'تحمل سرعة وتكتيك مساحات كبيرة', targetRpe: 8.5, duration: 90 },
        { day: 'MD-2', focus: 'سرعة رد فعل + تكتيك متوسط', targetRpe: 6, duration: 65 },
        { day: 'MD-1', focus: 'تنشيط وكرات ثابتة (Activation)', targetRpe: 4, duration: 50 },
        { day: 'MD', focus: 'المباراة الرسمية (90 دقيقة)', targetRpe: 9.5, duration: 95 },
        { day: 'MD+1', focus: 'استشفاء للأساسيين + تعويضي للبدلاء', targetRpe: 3, duration: 45 },
        { day: 'MD+2', focus: 'راحة سلبية / إطالات', targetRpe: 1, duration: 0 }
      ],
      // برنامج الجيم والوقاية
      gymProgramTitle: 'برنامج القوة والوقاية الأسبوعي',
      gymTargetPlayer: 'الفريق بالكامل',
      gymExercises: [
        { name: 'Nordic Hamstring (وقاية خلفية)', sets: '3', reps: '6-8', load: 'وزن الجسم', rest: '90 ث', note: 'نزول بطيء 3 ثوانٍ' },
        { name: 'Copenhagen Adductor (وقاية ضامة)', sets: '3', reps: '10 لكل جانب', load: 'وزن الجسم', rest: '60 ث', note: 'ثبات الحوض' },
        { name: 'Trap Bar Deadlift (قوة انفجارية)', sets: '4', reps: '5', load: '80% 1RM', rest: '120 ث', note: 'سرعة في الصعود' },
        { name: 'Bulgarian Split Squat', sets: '3', reps: '8 لكل رجل', load: '70% 1RM', rest: '90 ث', note: 'توازن الركبة' }
      ],
      // سجل الإصابات والعودة للملاعب (RTP)
      injuries: [
        { id: 'inj1', playerName: 'عمر خالد #7', type: 'شد درجة 1 في العضلة الخلفية', date: new Date().toISOString().slice(0, 10), expectedDays: 14, stage: 2, notes: 'بدأ الجري الخفيف بدون ألم — متابعة قبل الانتقال للمرحلة 3' }
      ]
    };
  }

  const state = makeDefaultState();
  const listeners = [];

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function showToast(msg) {
    const t = document.getElementById('toastMsg');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function playTone(freq = 880, durMs = 140, type = 'sine') {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durMs / 1000);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + durMs / 1000);
    } catch (e) {}
  }

  function notifyAll() {
    listeners.forEach(fn => { try { fn(); } catch (e) {} });
  }

  function onUpdate(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function switchTab(tabId, btnEl) {
    state.currentTab = tabId;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    const targetBtn = btnEl || document.getElementById('tabBtn-' + tabId);
    if (targetBtn) targetBtn.classList.add('active');
    const targetPane = document.getElementById(tabId + 'Tab');
    if (targetPane) targetPane.classList.add('active');
    notifyAll();
    scheduleAutoSave();
  }

  function saveNow() {
    if (isRestoring || (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM)) return;
    const badge = document.getElementById('autosaveBadge');
    try {
      state.savedAt = new Date().toISOString();
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
    } catch (e) {}
    if (badge) {
      badge.classList.remove('saving');
      badge.innerHTML = '<i class="fa-solid fa-cloud-check"></i> محفوظ تلقائياً';
    }
  }

  function scheduleAutoSave() {
    if (isRestoring || (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM)) return;
    const badge = document.getElementById('autosaveBadge');
    if (badge) {
      badge.classList.add('saving');
      badge.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري الحفظ...';
    }
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(saveNow, 450);
  }

  function checkSavedProject() {
    if (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM) return;
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s || !s.savedAt) return;
      pendingRecovery = s;
      const dt = new Date(s.savedAt).toLocaleString('ar-EG');
      const meta = document.getElementById('recoveryMetaInfo');
      if (meta) {
        meta.innerHTML =
          `<div><b>آخر حفظ:</b> ${dt}</div>` +
          `<div><b>اللاعبون:</b> ${(s.players || []).length} | <b>سجلات الأحمال:</b> ${(s.loadLogs || []).length}</div>` +
          `<div><b>تمارين الجيم:</b> ${(s.gymExercises || []).length} | <b>الإصابات:</b> ${(s.injuries || []).length}</div>`;
      }
      const modal = document.getElementById('recoveryModal');
      if (modal) modal.style.display = 'flex';
    } catch (e) {
      localStorage.removeItem(AUTOSAVE_KEY);
    }
  }

  function restoreSaved() {
    if (window.ZiadaPlan && !ZiadaPlan.canAutoSave()) {
      ZiadaPlan.requireGold('استرجاع بيانات استوديو المعد البدني المحفوظة');
      return;
    }
    if (!pendingRecovery) return;
    isRestoring = true;
    Object.assign(state, makeDefaultState(), pendingRecovery);
    document.getElementById('recoveryModal').style.display = 'none';
    switchTab(state.currentTab || 'load');
    notifyAll();
    isRestoring = false;
    showToast('تم استرجاع بيانات المعد البدني بنجاح ✓');
  }

  function startFresh() {
    localStorage.removeItem(AUTOSAVE_KEY);
    pendingRecovery = null;
    Object.assign(state, makeDefaultState());
    document.getElementById('recoveryModal').style.display = 'none';
    notifyAll();
    showToast('تم بدء جلسة جديدة');
  }

  function printReport(title, bodyHtml, featureLabel) {
    if (window.ZiadaPlan && !ZiadaPlan.checkExport('pdf', featureLabel || title)) return;
    document.getElementById('printMainTitle').textContent = title;
    document.getElementById('printDate').textContent = `التاريخ: ${new Date().toLocaleDateString('ar-EG', { dateStyle: 'full' })}`;
    document.getElementById('printBodyWrap').innerHTML = bodyHtml;
    document.getElementById('appUI').style.display = 'none';
    document.getElementById('printArea').style.display = 'block';
    setTimeout(() => {
      window.print();
      document.getElementById('printArea').style.display = 'none';
      document.getElementById('appUI').style.display = 'block';
    }, 280);
  }

  window.addEventListener('beforeunload', saveNow);

  window.FitnessApp = {
    db,
    state,
    escapeHtml,
    showToast,
    playTone,
    onUpdate,
    notifyAll,
    switchTab,
    scheduleAutoSave,
    saveNow,
    restoreSaved,
    startFresh,
    printReport
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkSavedProject);
  } else {
    checkSavedProject();
  }
})();