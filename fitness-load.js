// Ziada Analysis - Fitness Coach: Objective Coach Drill Load, Qualitative Load Badges, Formula Box, Auto ACWR & Pain-Only QR
(function () {
  if (!window.FitnessApp) return;
  const { db, state, escapeHtml, showToast, playTone, onUpdate, scheduleAutoSave, printReport } = window.FitnessApp;

  let activeQrRoomId = null;
  let qrRoomUnsub = null;
  let qrSyncedCount = 0;
  let dateFilter = 'today'; // 'today' | 'all'

  const INTENSITY_PRESETS = [
    { label: 'منخفض', val: 2, color: '#38bdf8' },
    { label: 'خفيف', val: 3.5, color: '#4ade80' },
    { label: 'متوسط', val: 5.5, color: '#fbbf24' },
    { label: 'عالي', val: 8, color: '#fb923c' },
    { label: 'أقصى', val: 9.5, color: '#f87171' }
  ];

  const PAIN_AREAS = ['لا يوجد', 'خلفية يمنى', 'خلفية يسرى', 'أمامية', 'ضامة', 'سمانة', 'كاحل', 'ركبة', 'أسفل الظهر'];

  function closestIntensityVal(v) {
    const num = Number(v);
    if (!num) return 5.5;
    let best = INTENSITY_PRESETS[0].val;
    let minDiff = Math.abs(num - best);
    INTENSITY_PRESETS.forEach(p => {
      const d = Math.abs(num - p.val);
      if (d < minDiff) { minDiff = d; best = p.val; }
    });
    return best;
  }

  function getIntensityWord(avgVal) {
    if (!avgVal || avgVal <= 0) return '—';
    if (avgVal <= 2.7) return 'منخفض';
    if (avgVal <= 4.5) return 'خفيف';
    if (avgVal <= 6.7) return 'متوسط';
    if (avgVal <= 8.7) return 'عالي';
    return 'أقصى';
  }

  // تصنيف حمل الفقرة الواحدة (وصف + رقم + لون)
  function getDrillLoadMeta(load) {
    const v = Math.round(Number(load) || 0);
    if (v <= 0) return { label: 'بدون', val: 0, bg: 'rgba(148,163,184,0.14)', color: '#94a3b8', border: 'rgba(148,163,184,0.35)' };
    if (v <= 40) return { label: 'منخفض', val: v, bg: 'rgba(56,189,248,0.16)', color: '#38bdf8', border: 'rgba(56,189,248,0.45)' };
    if (v <= 80) return { label: 'خفيف', val: v, bg: 'rgba(16,185,129,0.16)', color: '#4ade80', border: 'rgba(16,185,129,0.45)' };
    if (v <= 140) return { label: 'متوسط', val: v, bg: 'rgba(245,158,11,0.16)', color: '#fbbf24', border: 'rgba(245,158,11,0.45)' };
    if (v <= 220) return { label: 'عالي', val: v, bg: 'rgba(249,115,22,0.18)', color: '#fb923c', border: 'rgba(249,115,22,0.5)' };
    return { label: 'أقصى', val: v, bg: 'rgba(239,68,68,0.18)', color: '#f87171', border: 'rgba(239,68,68,0.5)' };
  }

  // تصنيف إجمالي حمل المران / اليوم الكامل (وصف + رقم + لون)
  function getSessionLoadMeta(load) {
    const v = Math.round(Number(load) || 0);
    if (v <= 0) return { label: 'راحة', val: 0, bg: 'rgba(148,163,184,0.14)', color: '#94a3b8', border: 'rgba(148,163,184,0.35)' };
    if (v <= 200) return { label: 'منخفض', val: v, bg: 'rgba(56,189,248,0.16)', color: '#38bdf8', border: 'rgba(56,189,248,0.45)' };
    if (v <= 350) return { label: 'خفيف', val: v, bg: 'rgba(16,185,129,0.16)', color: '#4ade80', border: 'rgba(16,185,129,0.45)' };
    if (v <= 550) return { label: 'متوسط', val: v, bg: 'rgba(245,158,11,0.16)', color: '#fbbf24', border: 'rgba(245,158,11,0.45)' };
    if (v <= 750) return { label: 'عالي', val: v, bg: 'rgba(249,115,22,0.18)', color: '#fb923c', border: 'rgba(249,115,22,0.5)' };
    return { label: 'أقصى', val: v, bg: 'rgba(239,68,68,0.18)', color: '#f87171', border: 'rgba(239,68,68,0.5)' };
  }

  function renderLoadBadgeHtml(meta) {
    return `<span class="pill" style="background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border}; white-space:nowrap;">${meta.label} <span style="opacity:0.9; font-weight:900;">(${meta.val})</span></span>`;
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function ensureDefaults() {
    if (!Array.isArray(state.players) || !state.players.length) {
      state.players = [
        { id: 'p1', name: 'أحمد حسن #10', pos: 'وسط' },
        { id: 'p2', name: 'محمود طارق #9', pos: 'مهاجم' },
        { id: 'p3', name: 'كريم وليد #6', pos: 'وسط' },
        { id: 'p4', name: 'يوسف سامي #4', pos: 'مدافع' }
      ];
    }
    if (!Array.isArray(state.todayDrills) || !state.todayDrills.length) {
      state.todayDrills = [
        { id: 'd1', name: 'إحماء وإطالات حركية', minutes: 15, intensity: 3.5 },
        { id: 'd2', name: 'تكتيك وتمركز جماعي', minutes: 20, intensity: 5.5 },
        { id: 'd3', name: 'تقسيمة مساحات صغيرة (SSG)', minutes: 25, intensity: 8 },
        { id: 'd4', name: 'سبرنتات وجري متقطع', minutes: 10, intensity: 9.5 }
      ];
    }
    if (!state.attendanceMap || typeof state.attendanceMap !== 'object') {
      state.attendanceMap = {};
    }
    if (!Array.isArray(state.loadLogs)) state.loadLogs = [];
  }

  // ==========================================
  // 1. واجهة تليفون اللاعب (QR فحص الألم السريع في 5 ثواني)
  // ==========================================
  function initPlayerCheckinView() {
    document.getElementById('appUI').style.display = 'none';
    const ui = document.getElementById('playerCheckinUI');
    ui.style.display = 'block';

    ui.innerHTML = `
      <div class="checkin-card">
        <div style="text-align:center;">
          <div style="font-size:36px;">🩺⚽</div>
          <h2 style="color:var(--primary); font-size:19px;">فحص الجاهزية والألم العضلي (5 ثوانٍ)</h2>
          <p style="font-size:12px; color:var(--text-muted); margin-top:4px;">غرفة الكابتن: <b style="color:var(--accent); direction:ltr;">${escapeHtml(FIT_JOIN_ROOM)}</b></p>
        </div>

        <div class="field-box">
          <label>اسم اللاعب ورقم القميص:</label>
          <input type="text" id="chkPlayerName" class="input-ui" placeholder="مثال: أحمد حسن #10">
        </div>

        <div class="field-box">
          <label>هل تشعر بأي شد أو ألم عضلي اليوم؟</label>
          <select id="chkPainArea" class="input-ui">
            ${PAIN_AREAS.map(a => `<option value="${a}">${a}</option>`).join('')}
          </select>
        </div>

        <div class="field-box">
          <label>الحالة البدنية العامة (اختياري):</label>
          <select id="chkWellness" class="input-ui">
            <option value="جاهز تماماً">🟢 جاهز تماماً (نوم ممتاز ولا يوجد إرهاق)</option>
            <option value="إرهاق خفيف">🟡 إرهاق عضلي خفيف</option>
            <option value="إرهاق شديد">🔴 إرهاق شديد / قلة نوم</option>
          </select>
        </div>

        <button type="button" id="chkSubmitBtn" class="btn-action" style="width:100%; padding:12px; font-size:15px;">
          <i class="fa-solid fa-paper-plane"></i> إرسال للمعد البدني
        </button>
        <div id="chkSuccessMsg" style="display:none; text-align:center; color:#4ade80; font-weight:800; font-size:14px; padding:10px; background:rgba(16,185,129,0.12); border-radius:10px;">
          ✓ تم استلام حالتك بنجاح! شكراً يا بطل.
        </div>
      </div>
    `;

    document.getElementById('chkSubmitBtn').addEventListener('click', async () => {
      const name = document.getElementById('chkPlayerName').value.trim();
      if (!name) return alert('يرجى كتابة اسمك أولاً!');
      const btn = document.getElementById('chkSubmitBtn');
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري الإرسال...';

      const subId = 'pain_' + Date.now() + '_' + Math.floor(Math.random() * 999);
      const payload = {
        id: subId,
        date: todayStr(),
        playerName: name,
        painArea: document.getElementById('chkPainArea').value || 'لا يوجد',
        wellness: document.getElementById('chkWellness').value || 'جاهز تماماً',
        sentAt: Date.now()
      };

      try {
        await db.collection('fitness_checkin_rooms').doc(FIT_JOIN_ROOM).set({
          submissions: { [subId]: payload }
        }, { merge: true });
        document.getElementById('chkSuccessMsg').style.display = 'block';
        btn.style.display = 'none';
      } catch (err) {
        alert('تعذر الإرسال (تأكد من الاتصال بالإنترنت): ' + err.message);
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> إرسال للمعد البدني';
      }
    });
  }

  if (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPlayerCheckinView);
    else initPlayerCheckinView();
    return;
  }

  // ==========================================
  // 2. نظام الـ QR الثابت (استقبال شكاوى الألم)
  // ==========================================
  function getPermanentFitRoomId() {
    try {
      const u = JSON.parse(localStorage.getItem('ziada_active_user') || 'null');
      if (u && u.uid) {
        const cleanUid = String(u.uid).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
        return 'FIT_' + cleanUid;
      }
    } catch (e) {}
    let fallback = localStorage.getItem('ziada_fixed_fitness_room');
    if (!fallback) {
      fallback = 'FIT_' + Math.random().toString(36).substring(2, 10).toUpperCase();
      localStorage.setItem('ziada_fixed_fitness_room', fallback);
    }
    return fallback;
  }

  function mergeSubmissionsFromRoom(data, playAlert = false) {
    const subs = (data && data.submissions && typeof data.submissions === 'object') ? data.submissions : {};
    const keys = Object.keys(subs).sort((a, b) => (subs[a].sentAt || 0) - (subs[b].sentAt || 0));
    qrSyncedCount = keys.length;

    if (!state.qrPainReports || typeof state.qrPainReports !== 'object') state.qrPainReports = {};
    let changed = false;
    let lastAdded = null;

    keys.forEach(k => {
      const s = subs[k];
      if (!s || !s.playerName) return;
      if (!state.qrPainReports[k]) {
        state.qrPainReports[k] = s;
        changed = true;
        lastAdded = s;

        const existingLog = state.loadLogs.find(l => l.date === (s.date || todayStr()) && l.playerName.trim() === s.playerName.trim());
        if (existingLog) {
          existingLog.painArea = s.painArea || 'لا يوجد';
          existingLog.wellness = s.wellness || 'جاهز تماماً';
        }
      }
    });

    if (changed) {
      if (playAlert && lastAdded) {
        playTone(1050, 120);
        showToast(`🩺 وصل فحص: ${lastAdded.playerName} (${lastAdded.painArea})`);
      }
      renderLoadTab();
      scheduleAutoSave();
    } else {
      const pill = document.getElementById('fitQrStatusPill');
      if (pill && activeQrRoomId) pill.textContent = `ثابت: ${activeQrRoomId} (${qrSyncedCount})`;
    }
  }

  async function initPermanentFitQr(showNotice = false) {
    if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockQrRooms', 'غرفة فحص اللاعبين بالـ QR')) return;

    activeQrRoomId = getPermanentFitRoomId();
    const roomRef = db.collection('fitness_checkin_rooms').doc(activeQrRoomId);
    renderLoadTab();

    let isFirstSnap = true;
    if (qrRoomUnsub) qrRoomUnsub();
    qrRoomUnsub = roomRef.onSnapshot(
      snap => {
        if (!snap.exists) return;
        mergeSubmissionsFromRoom(snap.data(), !isFirstSnap);
        isFirstSnap = false;
      },
      err => {
        console.error('Fitness QR Snapshot Error:', err);
        if (showNotice) showToast('خطأ في الاتصال بالغرفة: ' + err.message);
      }
    );

    try {
      await roomRef.set({ permanent: true, updatedAt: Date.now() }, { merge: true });
      const snap = await roomRef.get();
      if (snap.exists) mergeSubmissionsFromRoom(snap.data(), false);
      if (showNotice) showToast(`تمت مزامنة الـ QR الثابت — إجمالي الفحوصات: ${qrSyncedCount} ✓`);
    } catch (err) {
      console.error('Fitness QR Init Error:', err);
    }
  }

  // ==========================================
  // 3. حسابات الحمل الموضوعي والـ ACWR التلقائي
  // ==========================================
  function calcSessionFromDrills() {
    const drills = state.todayDrills || [];
    let totalMin = 0;
    let totalLoad = 0;
    drills.forEach(d => {
      const m = Math.max(0, Number(d.minutes) || 0);
      const inten = closestIntensityVal(d.intensity);
      totalMin += m;
      totalLoad += m * inten;
    });
    const roundedLoad = Math.round(totalLoad);
    const avgIntensity = totalMin > 0 ? +(totalLoad / totalMin).toFixed(1) : 0;
    const loadMeta = getSessionLoadMeta(roundedLoad);
    return { totalMin, totalLoad: roundedLoad, avgIntensity, avgWord: getIntensityWord(avgIntensity), loadMeta };
  }

  function refreshLiveLoadDisplays() {
    const sess = calcSessionFromDrills();
    const kpiLoad = document.getElementById('kpiTodayLoad');
    const kpiDur = document.getElementById('kpiTodayDurInt');
    const applyBtn = document.getElementById('applySquadLoadBtn');
    if (kpiLoad) {
      kpiLoad.style.color = sess.loadMeta.color;
      kpiLoad.textContent = `${sess.loadMeta.label} (${sess.totalLoad})`;
    }
    if (kpiDur) kpiDur.textContent = `${sess.totalMin} ق • ${sess.avgWord}`;
    if (applyBtn) {
      applyBtn.innerHTML = `<i class="fa-solid fa-bolt"></i> تطبيق حمل المران (${sess.loadMeta.label} — ${sess.totalLoad}) على الحاضرين الآن`;
    }
  }

  function calcAutoChronicLoad(playerName, excludeId = null) {
    const prev = (state.loadLogs || []).filter(l =>
      l.playerName === playerName && l.id !== excludeId && (Number(l.rpe) * Number(l.duration)) > 0
    );
    if (!prev.length) return 450;
    const last28 = prev.slice(0, 28);
    const sum = last28.reduce((acc, l) => acc + (Number(l.rpe) * Number(l.duration)), 0);
    return Math.max(150, Math.round(sum / last28.length));
  }

  function getAcwrBadge(srpe, chronic) {
    const ch = Math.max(100, parseFloat(chronic) || 450);
    const ratio = +(srpe / ch).toFixed(2);
    if (ratio < 0.8) return { ratio, cls: 'pill-cyan', label: 'حمل منخفض' };
    if (ratio <= 1.3) return { ratio, cls: 'pill-green', label: 'منطقة أمان' };
    if (ratio <= 1.5) return { ratio, cls: 'pill-amber', label: 'تنبيه حمل' };
    return { ratio, cls: 'pill-red', label: 'خطر إصابة' };
  }

  function getReadinessStatus(acwrRatio, painArea, wellness) {
    if (painArea && painArea !== 'لا يوجد') return { cls: 'pill-red', text: '🔴 فحص طبي' };
    if (acwrRatio > 1.4 || wellness === 'إرهاق شديد') return { cls: 'pill-amber', text: '🟡 تخفيف حمل' };
    return { cls: 'pill-green', text: '🟢 جاهز' };
  }

  // ==========================================
  // 4. عرض واجهة تابة الأحمال المطورة
  // ==========================================
  function renderLoadTab() {
    ensureDefaults();
    const tab = document.getElementById('loadTab');
    if (!tab) return;

    const today = todayStr();
    const sess = calcSessionFromDrills();
    const allLogs = state.loadLogs || [];
    const visibleLogs = dateFilter === 'today' ? allLogs.filter(l => l.date === today) : allLogs;

    const highRiskCount = visibleLogs.filter(l => getAcwrBadge(l.rpe * l.duration, l.chronicLoad).ratio > 1.3).length;
    const painAlerts = visibleLogs.filter(l => l.painArea && l.painArea !== 'لا يوجد').length;

    const painReportsList = Object.values(state.qrPainReports || {}).filter(r => r.date === today);

    tab.innerHTML = `
      <div class="kpi-strip" style="margin-bottom:14px;">
        <div class="kpi-box"><small>حمل مران اليوم (المدرب)</small><b id="kpiTodayLoad" style="direction:rtl; color:${sess.loadMeta.color};">${sess.loadMeta.label} (${sess.totalLoad})</b></div>
        <div class="kpi-box"><small>مدة ومستوى المران</small><b id="kpiTodayDurInt" style="direction:rtl;">${sess.totalMin} ق • ${sess.avgWord}</b></div>
        <div class="kpi-box"><small>تنبيهات ACWR (>1.3)</small><b style="color:${highRiskCount ? 'var(--danger)' : '#4ade80'};">${highRiskCount}</b></div>
        <div class="kpi-box"><small>شكاوى ألم عضلي</small><b style="color:${painAlerts ? 'var(--accent)' : '#4ade80'};">${painAlerts}</b></div>
      </div>

      <div class="fit-grid-2">
        <!-- العمود الأيمن: حاسبة فقرات المران + التوزيع على الفريق + السجل -->
        <div style="display:flex; flex-direction:column; gap:14px;">

          <!-- 1. حاسبة حمل المران بالفقرات -->
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-stopwatch-20"></i> 1. حساب حمل المران بالفقرات (بإيد المدرب)</span>
              <button type="button" class="btn-chip" onclick="FitLoad.addDrill()"><i class="fa-solid fa-plus"></i> إضافة فقرة</button>
            </div>

            <!-- كارت شرح المعادلة بتصميم بصري واضح -->
            <div style="background:linear-gradient(135deg, rgba(16,185,129,0.10), rgba(56,189,248,0.08)); border:1px solid rgba(56,189,248,0.32); border-radius:12px; padding:11px 13px; display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                <span style="font-size:12px; font-weight:900; color:#38bdf8; display:inline-flex; align-items:center; gap:6px;">
                  <i class="fa-solid fa-calculator"></i> معادلة حساب الحمل التدريبي:
                </span>
                <div style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:12px; font-weight:900;">
                  <span style="background:#0b1220; border:1px solid #334155; color:#fde047; padding:3px 9px; border-radius:7px;">مستوى الشدة</span>
                  <span style="color:#94a3b8;">×</span>
                  <span style="background:#0b1220; border:1px solid #334155; color:#38bdf8; padding:3px 9px; border-radius:7px;">المدة (دقيقة)</span>
                  <span style="color:#94a3b8;">=</span>
                  <span style="background:rgba(16,185,129,0.18); border:1px solid rgba(16,185,129,0.5); color:#4ade80; padding:3px 10px; border-radius:7px;">الحمل التدريبي (AU)</span>
                </div>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px; border-top:1px dashed rgba(148,163,184,0.22); padding-top:7px; font-size:11px; color:#cbd5e1;">
                <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                  <span style="color:#94a3b8; font-weight:700;">درجة كل شدة:</span>
                  ${INTENSITY_PRESETS.map(p => `<span style="background:#070b12; border:1px solid #1e293b; color:${p.color}; padding:1px 7px; border-radius:999px; font-weight:800;">${p.label} = ${p.val}</span>`).join('')}
                </div>
                <span style="color:#94a3b8;">مثال: تقسيمة <b style="color:#fb923c;">عالي (8)</b> × 25 ق = <b style="color:#fb923c;">عالي (200)</b></span>
              </div>
            </div>

            <div class="data-table-wrap">
              <table class="data-table" style="min-width:460px;">
                <thead><tr><th>فقرة التمرين</th><th>مستوى الشدة</th><th>المدة (ق)</th><th>الحمل</th><th>حذف</th></tr></thead>
                <tbody>
                  ${state.todayDrills.map((d, idx) => {
                    const selVal = closestIntensityVal(d.intensity);
                    const drillMeta = getDrillLoadMeta((Number(d.minutes) || 0) * selVal);
                    return `
                    <tr>
                      <td><input type="text" class="input-ui" value="${escapeHtml(d.name)}" oninput="FitLoad.updateDrill(${idx},'name',this.value)"></td>
                      <td style="width:112px;">
                        <select class="input-ui" style="font-weight:800; text-align:center;" onchange="FitLoad.updateDrill(${idx},'intensity',this.value)">
                          ${INTENSITY_PRESETS.map(p => `<option value="${p.val}" ${selVal===p.val?'selected':''}>${p.label}</option>`).join('')}
                        </select>
                      </td>
                      <td style="width:72px;"><input type="number" min="0" max="120" class="input-ui" style="text-align:center;" value="${d.minutes}" oninput="FitLoad.updateDrill(${idx},'minutes',this.value)"></td>
                      <td id="drillLoad_${idx}">${renderLoadBadgeHtml(drillMeta)}</td>
                      <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitLoad.removeDrill(${idx})"><i class="fa-solid fa-trash"></i></button></td>
                    </tr>
                  `}).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- 2. توزيع الحمل على قائمة الفريق بضغطة زر -->
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-users-gear"></i> 2. توزيع حمل اليوم على اللاعبين</span>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="text" id="newSquadPlayerInput" class="input-ui" style="width:155px; padding:4px 8px;" placeholder="اسم لاعب جديد...">
                <button type="button" class="btn-chip" onclick="FitLoad.addSquadPlayer()"><i class="fa-solid fa-user-plus"></i> إضافة</button>
              </div>
            </div>

            <div class="data-table-wrap">
              <table class="data-table" style="min-width:460px;">
                <thead><tr><th>اللاعب</th><th>نسبة المشاركة اليوم</th><th>حذف</th></tr></thead>
                <tbody>
                  ${state.players.map((p, idx) => {
                    const ratio = state.attendanceMap[p.name] !== undefined ? state.attendanceMap[p.name] : 1;
                    return `<tr>
                      <td style="font-weight:800; text-align:right;">${escapeHtml(p.name)}</td>
                      <td>
                        <div style="display:flex; gap:4px; justify-content:center; flex-wrap:wrap;">
                          ${[
                            { v: 1, lbl: 'كامل 100%', c: '#10b981' },
                            { v: 0.5, lbl: 'جزئي 50%', c: '#38bdf8' },
                            { v: 0.3, lbl: 'استشفاء 30%', c: '#f59e0b' },
                            { v: 0, lbl: 'غياب', c: '#ef4444' }
                          ].map(opt => `
                            <button type="button" class="btn-chip" style="padding:3px 8px; font-size:11px; ${ratio===opt.v ? `background:${opt.c}; color:#070b12; border-color:${opt.c}; font-weight:900;` : ''}" onclick="FitLoad.setAttendanceByIdx(${idx}, ${opt.v})">${opt.lbl}</button>
                          `).join('')}
                        </div>
                      </td>
                      <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitLoad.removeSquadPlayer(${idx})"><i class="fa-solid fa-xmark"></i></button></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>

            <button type="button" id="applySquadLoadBtn" class="btn-action" style="width:100%; padding:10px; font-size:14px;" onclick="FitLoad.applySessionToSquad()">
              <i class="fa-solid fa-bolt"></i> تطبيق حمل المران (${sess.loadMeta.label} — ${sess.totalLoad}) على الحاضرين الآن
            </button>
          </div>

          <!-- 3. جدول سجل الأحمال والجاهزية -->
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-clipboard-check"></i> 3. سجل الأحمال والجاهزية (ACWR)</span>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="btn-chip ${dateFilter==='today'?'active':''}" onclick="FitLoad.setDateFilter('today')">اليوم فقط</button>
                <button type="button" class="btn-chip ${dateFilter==='all'?'active':''}" onclick="FitLoad.setDateFilter('all')">كل السجل</button>
                <button type="button" class="btn-chip" style="border-color:#22c55e; color:#4ade80;" onclick="FitLoad.copyWhatsAppSummary()"><i class="fa-brands fa-whatsapp"></i> ملخص للمدير الفني</button>
                <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitLoad.exportLoadPDF()"><i class="fa-solid fa-file-pdf"></i> PDF</button>
              </div>
            </div>

            <div class="data-table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>اللاعب</th><th>المدة</th><th>الحمل</th><th>المزمن</th><th>ACWR</th><th>الألم</th><th>القرار</th><th>حذف</th></tr>
                </thead>
                <tbody>
                  ${visibleLogs.length ? visibleLogs.map((l) => {
                    const realIdx = allLogs.indexOf(l);
                    const srpe = Math.round((Number(l.rpe) || 0) * (Number(l.duration) || 0));
                    const loadMeta = getSessionLoadMeta(srpe);
                    const acwr = getAcwrBadge(srpe, l.chronicLoad);
                    const ready = getReadinessStatus(acwr.ratio, l.painArea, l.wellness);
                    return `<tr>
                      <td style="font-weight:800; text-align:right;">${escapeHtml(l.playerName)}<div style="font-size:10px; color:var(--text-muted);">${l.date || ''}</div></td>
                      <td>${l.duration} ق</td>
                      <td>${renderLoadBadgeHtml(loadMeta)}</td>
                      <td style="color:var(--text-muted);">${l.chronicLoad}</td>
                      <td><span class="pill ${acwr.cls}">${acwr.ratio}</span></td>
                      <td>
                        <select class="input-ui" style="padding:3px 5px; font-size:11px; color:${l.painArea && l.painArea!=='لا يوجد'?'#fbbf24':'#cbd5e1'};" onchange="FitLoad.updateLogPain(${realIdx}, this.value)">
                          ${PAIN_AREAS.map(a => `<option value="${a}" ${(l.painArea||'لا يوجد')===a?'selected':''}>${a}</option>`).join('')}
                        </select>
                      </td>
                      <td><span class="pill ${ready.cls}">${ready.text}</span></td>
                      <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitLoad.deleteLog(${realIdx})"><i class="fa-solid fa-trash"></i></button></td>
                    </tr>`;
                  }).join('') : '<tr><td colspan="8" style="color:var(--text-muted); padding:16px;">اضغط «تطبيق حمل المران» أعلاه لتسجيل أحمال اليوم تلقائياً.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- العمود الأيسر: QR فحص الألم + مخطط الأسبوع -->
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-qrcode" style="color:var(--cyan);"></i> الـ QR الثابت لفحص الألم (اختياري)</span>
              <span class="pill pill-cyan" id="fitQrStatusPill">${activeQrRoomId ? `ثابت: ${activeQrRoomId} (${qrSyncedCount})` : 'جاري التحميل...'}</span>
            </div>
            <div class="qr-panel">
              <p style="font-size:12px; color:#cbd5e1;">اللاعب يمسح الكود في 5 ثوانٍ للإبلاغ فقط لو عنده <b>شد أو ألم عضلي</b> — أما الحمل فيُحسب بدقة من فقرات تمرينك أنت.</p>
              <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
                <button type="button" class="btn-action" style="background:linear-gradient(135deg,#0284c7,#2563eb);" onclick="FitLoad.createQrRoom()">
                  <i class="fa-solid fa-rotate"></i> مزامنة الـ QR
                </button>
                ${activeQrRoomId ? `<button type="button" class="btn-chip" onclick="FitLoad.copyQrLink()"><i class="fa-solid fa-copy"></i> نسخ الرابط</button>` : ''}
                ${activeQrRoomId ? `<button type="button" class="btn-chip" style="border-color:var(--danger); color:#fca5a5;" onclick="FitLoad.clearQrSubmissions()"><i class="fa-solid fa-broom"></i> تفريغ اليوم</button>` : ''}
              </div>
              <div id="fitQrCanvasWrap" class="qr-canvas-box" style="display:${activeQrRoomId ? 'inline-block' : 'none'};"></div>
              ${painReportsList.length ? `
                <div style="width:100%; text-align:right; background:#070b12; border:1px solid #1e293b; border-radius:8px; padding:8px; font-size:11.5px;">
                  <b style="color:var(--accent);">فحوصات اليوم الواردة (${painReportsList.length}):</b>
                  ${painReportsList.map(r => `<div style="margin-top:4px; color:#e2e8f0;">• <b>${escapeHtml(r.playerName)}</b>: <span style="color:${r.painArea!=='لا يوجد'?'#f87171':'#4ade80'};">${escapeHtml(r.painArea)}</span> (${escapeHtml(r.wellness || '')})</div>`).join('')}
                </div>
              ` : ''}
            </div>
          </div>

          <!-- مخطط الأسبوع التدريبي Microcycle -->
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-wave-square"></i> مخطط الأسبوع التدريبي (Microcycle)</span>
            </div>
            <canvas id="microcycleCanvas" width="520" height="175" style="width:100%; height:auto; background:#070b12; border-radius:10px; border:1px solid #1e293b;"></canvas>
            <div class="data-table-wrap">
              <table class="data-table" style="min-width:440px;">
                <thead><tr><th>اليوم</th><th>الهدف البدني</th><th>الشدة</th><th>المدة (ق)</th><th>الحمل</th></tr></thead>
                <tbody>
                  ${(state.microcycle || []).map((m, idx) => {
                    const mLoadMeta = getSessionLoadMeta((Number(m.targetRpe) || 0) * (Number(m.duration) || 0));
                    return `
                    <tr>
                      <td style="font-weight:900; color:var(--primary);">${escapeHtml(m.day)}</td>
                      <td><input type="text" class="input-ui" value="${escapeHtml(m.focus)}" oninput="FitLoad.updateMicro(${idx},'focus',this.value)"></td>
                      <td style="width:70px;"><input type="number" step="0.5" min="1" max="10" class="input-ui" style="text-align:center;" value="${m.targetRpe}" oninput="FitLoad.updateMicro(${idx},'targetRpe',this.value)"></td>
                      <td style="width:70px;"><input type="number" min="0" max="150" class="input-ui" style="text-align:center;" value="${m.duration}" oninput="FitLoad.updateMicro(${idx},'duration',this.value)"></td>
                      <td id="microLoad_${idx}">${renderLoadBadgeHtml(mLoadMeta)}</td>
                    </tr>
                  `}).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    if (activeQrRoomId) renderQrIntoBox(activeQrRoomId);
    drawMicrocycleChart();
  }

  function renderQrIntoBox(roomId) {
    const box = document.getElementById('fitQrCanvasWrap');
    if (!box || typeof QRCode === 'undefined') return;
    box.innerHTML = '';
    box.style.display = 'inline-block';
    const joinUrl = `${window.location.href.split('?')[0]}?fitRoom=${roomId}`;
    new QRCode(box, { text: joinUrl, width: 145, height: 145, colorDark: '#020617', colorLight: '#ffffff' });
  }

  function drawMicrocycleChart() {
    const c = document.getElementById('microcycleCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    const items = state.microcycle || [];
    if (!items.length) return;

    const loads = items.map(m => Math.round((Number(m.targetRpe) || 0) * (Number(m.duration) || 0)));
    const maxLoad = Math.max(600, ...loads);
    const padX = 28, padTop = 26, padBot = 30;
    const barW = (W - padX * 2) / items.length;

    items.forEach((m, i) => {
      const val = loads[i];
      const bh = ((H - padTop - padBot) * val) / maxLoad;
      const x = padX + i * barW + barW * 0.18;
      const bw = barW * 0.64;
      const y = H - padBot - bh;

      ctx.fillStyle = m.day === 'MD' ? '#ef4444' : (val >= 650 ? '#f59e0b' : '#10b981');
      ctx.fillRect(x, y, bw, bh);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 11px Cairo, Arial';
      ctx.textAlign = 'center';
      ctx.fillText(val, x + bw / 2, y - 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(m.day, x + bw / 2, H - 10);
    });
  }

  window.FitLoad = {
    addDrill() {
      state.todayDrills.push({ id: 'd_' + Date.now(), name: 'فقرة تدريبية جديدة', minutes: 15, intensity: 5.5 });
      renderLoadTab();
      scheduleAutoSave();
    },

    updateDrill(idx, field, val) {
      if (!state.todayDrills[idx]) return;
      state.todayDrills[idx][field] = field === 'name' ? val : Number(val);
      const d = state.todayDrills[idx];
      const cell = document.getElementById(`drillLoad_${idx}`);
      if (cell) {
        const meta = getDrillLoadMeta((Number(d.minutes) || 0) * closestIntensityVal(d.intensity));
        cell.innerHTML = renderLoadBadgeHtml(meta);
      }
      refreshLiveLoadDisplays();
      scheduleAutoSave();
    },

    removeDrill(idx) {
      state.todayDrills.splice(idx, 1);
      renderLoadTab();
      scheduleAutoSave();
    },

    addSquadPlayer() {
      const inp = document.getElementById('newSquadPlayerInput');
      const name = (inp?.value || '').trim();
      if (!name) return showToast('اكتب اسم اللاعب أولاً');
      if (!state.players.some(p => p.name === name)) {
        state.players.push({ id: 'p_' + Date.now(), name, pos: 'لاعب' });
      }
      renderLoadTab();
      scheduleAutoSave();
      showToast(`تمت إضافة ${name} لقائمة الفريق ✓`);
    },

    removeSquadPlayer(idx) {
      state.players.splice(idx, 1);
      renderLoadTab();
      scheduleAutoSave();
    },

    setAttendanceByIdx(idx, ratio) {
      const p = state.players[idx];
      if (!p) return;
      state.attendanceMap[p.name] = ratio;
      renderLoadTab();
      scheduleAutoSave();
    },

    applySessionToSquad() {
      const sess = calcSessionFromDrills();
      if (sess.totalMin <= 0) return alert('أضف فقرات المران ومدتها أولاً!');
      const today = todayStr();
      const painByPlayer = {};
      Object.values(state.qrPainReports || {}).forEach(r => {
        if (r.date === today) painByPlayer[r.playerName.trim()] = r;
      });

      let count = 0;
      state.players.forEach(p => {
        const ratio = state.attendanceMap[p.name] !== undefined ? state.attendanceMap[p.name] : 1;
        if (ratio <= 0) return;

        const pDur = Math.max(5, Math.round(sess.totalMin * ratio));
        const pRpe = sess.avgIntensity;
        const logId = `coach_${today}_${p.name}`;
        const chronic = calcAutoChronicLoad(p.name, logId);
        const qrInfo = painByPlayer[p.name.trim()];

        const existingIdx = state.loadLogs.findIndex(l => l.id === logId);
        const entry = {
          id: logId,
          date: today,
          playerName: p.name,
          rpe: pRpe,
          duration: pDur,
          chronicLoad: chronic,
          painArea: qrInfo ? qrInfo.painArea : (existingIdx >= 0 ? state.loadLogs[existingIdx].painArea : 'لا يوجد'),
          wellness: qrInfo ? qrInfo.wellness : 'جاهز تماماً'
        };

        if (existingIdx >= 0) state.loadLogs[existingIdx] = entry;
        else state.loadLogs.unshift(entry);
        count++;
      });

      renderLoadTab();
      scheduleAutoSave();
      showToast(`تم تسجيل حمل المران (${sess.loadMeta.label} — ${sess.totalLoad}) لـ ${count} لاعب ✓`);
    },

    updateLogPain(idx, painVal) {
      if (!state.loadLogs[idx]) return;
      state.loadLogs[idx].painArea = painVal;
      renderLoadTab();
      scheduleAutoSave();
    },

    deleteLog(idx) {
      state.loadLogs.splice(idx, 1);
      renderLoadTab();
      scheduleAutoSave();
    },

    setDateFilter(mode) {
      dateFilter = mode;
      renderLoadTab();
    },

    updateMicro(idx, field, val) {
      if (!state.microcycle[idx]) return;
      state.microcycle[idx][field] = (field === 'focus') ? val : Number(val);
      const cell = document.getElementById(`microLoad_${idx}`);
      if (cell) {
        const m = state.microcycle[idx];
        const meta = getSessionLoadMeta((Number(m.targetRpe) || 0) * (Number(m.duration) || 0));
        cell.innerHTML = renderLoadBadgeHtml(meta);
      }
      drawMicrocycleChart();
      scheduleAutoSave();
    },

    copyWhatsAppSummary() {
      const today = todayStr();
      const logs = (state.loadLogs || []).filter(l => l.date === today);
      if (!logs.length) return showToast('لا توجد سجلات لليوم لنسخها');
      const sess = calcSessionFromDrills();
      const alerts = logs.filter(l => (l.painArea && l.painArea !== 'لا يوجد') || getAcwrBadge(l.rpe * l.duration, l.chronicLoad).ratio > 1.3);

      let txt = `📊 *تقرير الأحمال والجاهزية — ${today}*\n`;
      txt += `⏱️ مدة المران: ${sess.totalMin} دقيقة (${sess.avgWord}) | الحمل: ${sess.loadMeta.label} (${sess.totalLoad})\n`;
      txt += `👥 عدد الحاضرين: ${logs.length} لاعب\n`;
      if (alerts.length) {
        txt += `\n⚠️ *تنبيهات للمدير الفني (${alerts.length}):*\n`;
        alerts.forEach(l => {
          const acwr = getAcwrBadge(l.rpe * l.duration, l.chronicLoad).ratio;
          const reason = l.painArea && l.painArea !== 'لا يوجد' ? `ألم (${l.painArea})` : `حمل مرتفع (ACWR: ${acwr})`;
          txt += `• ${l.playerName} — ${reason}\n`;
        });
      } else {
        txt += `\n✅ جميع اللاعبين في منطقة الأمان وجاهزون تماماً.`;
      }
      navigator.clipboard.writeText(txt).then(() => showToast('تم نسخ ملخص الواتساب للمدير الفني ✓'));
    },

    createQrRoom() {
      initPermanentFitQr(true);
    },

    async clearQrSubmissions() {
      if (!activeQrRoomId) return;
      if (!confirm('هل تريد تفريغ فحوصات الـ QR لبدء يوم جديد؟')) return;
      try {
        await db.collection('fitness_checkin_rooms').doc(activeQrRoomId).update({ submissions: {} });
        state.qrPainReports = {};
        qrSyncedCount = 0;
        renderLoadTab();
        scheduleAutoSave();
        showToast('تم تفريغ فحوصات اليوم ✓');
      } catch (err) {
        alert('تعذر التفريغ: ' + err.message);
      }
    },

    copyQrLink() {
      if (!activeQrRoomId) return;
      const url = `${window.location.href.split('?')[0]}?fitRoom=${activeQrRoomId}`;
      navigator.clipboard.writeText(url).then(() => showToast('تم نسخ رابط فحص الألم ✓'));
    },

    exportLoadPDF() {
      const today = todayStr();
      const logs = dateFilter === 'today' ? (state.loadLogs || []).filter(l => l.date === today) : (state.loadLogs || []);
      const rows = logs.map(l => {
        const srpe = Math.round(l.rpe * l.duration);
        const loadMeta = getSessionLoadMeta(srpe);
        const acwr = getAcwrBadge(srpe, l.chronicLoad);
        const ready = getReadinessStatus(acwr.ratio, l.painArea, l.wellness);
        return `<tr><td><b>${escapeHtml(l.playerName)}</b></td><td>${l.duration} ق</td><td><b>${loadMeta.label} (${loadMeta.val})</b></td><td>${l.chronicLoad}</td><td>${acwr.ratio} (${acwr.label})</td><td>${escapeHtml(l.painArea || 'لا يوجد')}</td><td>${ready.text}</td></tr>`;
      }).join('');
      const html = `
        <table class="print-table">
          <thead><tr><th>اللاعب</th><th>المدة</th><th>الحمل</th><th>المزمن</th><th>ACWR</th><th>الألم</th><th>القرار</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="7">لا توجد سجلات</td></tr>'}</tbody>
        </table>
      `;
      printReport('تقرير الأحمال الموضوعية والجاهزية (Coach Load & ACWR)', html, 'تقرير الأحمال البدنية PDF');
    }
  };

  onUpdate(() => { if (state.currentTab === 'load') renderLoadTab(); });

  function bootLoadTab() {
    renderLoadTab();
    initPermanentFitQr(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootLoadTab);
  else bootLoadTab();
})();