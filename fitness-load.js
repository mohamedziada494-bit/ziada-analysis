// Ziada Analysis - Fitness Coach: Load Management (RPE, ACWR, Permanent Account QR Check-in & Microcycle)
(function () {
  if (!window.FitnessApp) return;
  const { db, state, escapeHtml, showToast, playTone, onUpdate, scheduleAutoSave, printReport } = window.FitnessApp;

  let activeQrRoomId = null;
  let qrRoomUnsub = null;
  let qrSyncedCount = 0;

  // ==========================================
  // 1. واجهة تليفون اللاعب عند مسح QR Code
  // ==========================================
  function initPlayerCheckinView() {
    document.getElementById('appUI').style.display = 'none';
    const ui = document.getElementById('playerCheckinUI');
    ui.style.display = 'block';

    let selectedRpe = 7;
    const painAreas = ['لا يوجد', 'خلفية يمنى', 'خلفية يسرى', 'أمامية', 'ضامة', 'سمانة', 'كاحل', 'ركبة', 'أسفل الظهر'];

    ui.innerHTML = `
      <div class="checkin-card">
        <div style="text-align:center;">
          <div style="font-size:36px;">⚽📋</div>
          <h2 style="color:var(--primary); font-size:19px;">تسجيل حمل المران والاستشفاء</h2>
          <p style="font-size:12px; color:var(--text-muted); margin-top:4px;">غرفة الكابتن: <b style="color:var(--accent); direction:ltr;">${escapeHtml(FIT_JOIN_ROOM)}</b></p>
        </div>

        <div class="field-box">
          <label>اسم اللاعب ورقم القميص:</label>
          <input type="text" id="chkPlayerName" class="input-ui" placeholder="مثال: أحمد حسن #10">
        </div>

        <div class="field-box">
          <label>درجة صعوبة وإجهاد المران اليوم (RPE من 1 إلى 10):</label>
          <div class="rpe-scale-grid" id="chkRpeGrid">
            ${[1,2,3,4,5,6,7,8,9,10].map(n => `<button type="button" class="rpe-btn ${n===7?'active':''}" data-rpe="${n}">${n}</button>`).join('')}
          </div>
          <small id="chkRpeDesc" style="color:var(--accent); font-weight:700; text-align:center;">7 — مجهود قوي</small>
        </div>

        <div class="form-row-2">
          <div class="field-box">
            <label>جودة النوم (1-10):</label>
            <input type="number" id="chkSleep" class="input-ui" value="8" min="1" max="10">
          </div>
          <div class="field-box">
            <label>إجهاد العضلات (1-10):</label>
            <input type="number" id="chkSoreness" class="input-ui" value="3" min="1" max="10">
          </div>
        </div>

        <div class="field-box">
          <label>هل يوجد شد أو ألم عضلي؟</label>
          <select id="chkPainArea" class="input-ui">
            ${painAreas.map(a => `<option value="${a}">${a}</option>`).join('')}
          </select>
        </div>

        <button type="button" id="chkSubmitBtn" class="btn-action" style="width:100%; padding:12px; font-size:15px;">
          <i class="fa-solid fa-paper-plane"></i> إرسال التقرير للمعد البدني
        </button>
        <div id="chkSuccessMsg" style="display:none; text-align:center; color:#4ade80; font-weight:800; font-size:14px; padding:10px; background:rgba(16,185,129,0.12); border-radius:10px;">
          ✓ تم إرسال بياناتك بنجاح! شكراً يا بطل.
        </div>
      </div>
    `;

    const rpeLabels = {
      1:'1 — راحة تامة', 2:'2 — سهل جداً', 3:'3 — خفيف', 4:'4 — متوسط خفيف', 5:'5 — متوسط',
      6:'6 — فوق المتوسط', 7:'7 — مجهود قوي', 8:'8 — شاق جداً', 9:'9 — شبه أقصى', 10:'10 — أقصى مجهود'
    };

    ui.querySelectorAll('.rpe-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedRpe = parseInt(btn.dataset.rpe, 10);
        ui.querySelectorAll('.rpe-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('chkRpeDesc').textContent = rpeLabels[selectedRpe] || '';
      });
    });

    document.getElementById('chkSubmitBtn').addEventListener('click', async () => {
      const name = document.getElementById('chkPlayerName').value.trim();
      if (!name) return alert('يرجى كتابة اسمك أولاً!');
      const btn = document.getElementById('chkSubmitBtn');
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري الإرسال...';

      const subId = 'sub_' + Date.now() + '_' + Math.floor(Math.random() * 999);
      const payload = {
        id: subId,
        date: new Date().toISOString().slice(0, 10),
        playerName: name,
        rpe: selectedRpe,
        sleep: Math.min(10, Math.max(1, parseInt(document.getElementById('chkSleep').value, 10) || 7)),
        soreness: Math.min(10, Math.max(1, parseInt(document.getElementById('chkSoreness').value, 10) || 3)),
        painArea: document.getElementById('chkPainArea').value || 'لا يوجد',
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
        btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> إرسال التقرير للمعد البدني';
      }
    });
  }

  if (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPlayerCheckinView);
    else initPlayerCheckinView();
    return;
  }

  // ==========================================
  // 2. نظام الـ QR الثابت لكل حساب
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

    const existingIds = new Set((state.loadLogs || []).map(l => l.id));
    let added = false;
    let lastAdded = null;

    keys.forEach(k => {
      if (!existingIds.has(k)) {
        const s = subs[k];
        if (!s || !s.playerName) return;
        state.loadLogs.unshift({
          id: k,
          fromQr: true,
          date: s.date || new Date().toISOString().slice(0, 10),
          playerName: s.playerName,
          rpe: Number(s.rpe) || 7,
          duration: state.sessionDurationMin || 75,
          sleep: Number(s.sleep) || 8,
          soreness: Number(s.soreness) || 3,
          painArea: s.painArea || 'لا يوجد',
          chronicLoad: 480
        });
        existingIds.add(k);
        added = true;
        lastAdded = s;
      }
    });

    if (added) {
      if (playAlert && lastAdded) {
        playTone(1050, 120);
        showToast(`📥 وصل تقرير: ${lastAdded.playerName} (RPE: ${lastAdded.rpe})`);
      }
      renderLoadTab();
      scheduleAutoSave();
    } else {
      const pill = document.getElementById('fitQrStatusPill');
      if (pill && activeQrRoomId) pill.textContent = `ثابت: ${activeQrRoomId} (${qrSyncedCount})`;
    }
  }

  async function initPermanentFitQr(showNotice = false) {
    if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockQrRooms', 'غرفة فحص أحمال اللاعبين بالـ QR')) return;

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
      await roomRef.set({
        permanent: true,
        updatedAt: Date.now()
      }, { merge: true });

      const snap = await roomRef.get();
      if (snap.exists) mergeSubmissionsFromRoom(snap.data(), false);

      if (showNotice) showToast(`تمت مزامنة الـ QR الثابت — إجمالي الردود: ${qrSyncedCount} ✓`);
    } catch (err) {
      console.error('Fitness QR Init Error:', err);
      if (showNotice) alert('تأكد من إعدادات Firestore لغرفة fitness_checkin_rooms:\n' + err.message);
    }
  }

  // ==========================================
  // 3. واجهة المعد البدني (تاب الأحمال والـ QR)
  // ==========================================
  function getAcwrBadge(srpe, chronic) {
    const ch = Math.max(100, parseFloat(chronic) || 450);
    const ratio = +(srpe / ch).toFixed(2);
    if (ratio < 0.8) return { ratio, cls: 'pill-cyan', label: 'حمل منخفض' };
    if (ratio <= 1.3) return { ratio, cls: 'pill-green', label: 'منطقة أمان' };
    if (ratio <= 1.5) return { ratio, cls: 'pill-amber', label: 'تنبيه حمل' };
    return { ratio, cls: 'pill-red', label: 'خطر إصابة' };
  }

  function renderLoadTab() {
    const tab = document.getElementById('loadTab');
    if (!tab) return;

    const logs = state.loadLogs || [];
    const avgRpe = logs.length ? (logs.reduce((a, b) => a + (Number(b.rpe) || 0), 0) / logs.length).toFixed(1) : '0.0';
    const avgSrpe = logs.length ? Math.round(logs.reduce((a, b) => a + (Number(b.rpe) * Number(b.duration)), 0) / logs.length) : 0;
    const highRiskCount = logs.filter(l => getAcwrBadge(l.rpe * l.duration, l.chronicLoad).ratio > 1.3).length;
    const painAlerts = logs.filter(l => l.painArea && l.painArea !== 'لا يوجد').length;

    const playerOptions = (state.players || []).map(p => `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`).join('');

    tab.innerHTML = `
      <div class="kpi-strip" style="margin-bottom:14px;">
        <div class="kpi-box"><small>متوسط RPE اليوم</small><b>${avgRpe} / 10</b></div>
        <div class="kpi-box"><small>متوسط الحمل (sRPE)</small><b style="color:var(--primary);">${avgSrpe} AU</b></div>
        <div class="kpi-box"><small>تنبيهات ACWR (>1.3)</small><b style="color:${highRiskCount ? 'var(--danger)' : '#4ade80'};">${highRiskCount}</b></div>
        <div class="kpi-box"><small>شكاوى ألم عضلي</small><b style="color:${painAlerts ? 'var(--accent)' : '#4ade80'};">${painAlerts}</b></div>
      </div>

      <div class="fit-grid-2">
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-plus-circle"></i> تسجيل حمل لاعب (sRPE & ACWR)</span>
            <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitLoad.exportLoadPDF()">
              <i class="fa-solid fa-file-pdf"></i> تقرير الأحمال PDF
            </button>
          </div>

          <div class="form-row-3">
            <div class="field-box">
              <label>اللاعب:</label>
              <input type="text" id="flPlayerName" list="flPlayersDatalist" class="input-ui" placeholder="اختر أو اكتب الاسم">
              <datalist id="flPlayersDatalist">${playerOptions}</datalist>
            </div>
            <div class="field-box">
              <label>درجة الإجهاد RPE (1-10):</label>
              <input type="number" id="flRpe" class="input-ui" value="7" min="1" max="10" step="0.5">
            </div>
            <div class="field-box">
              <label>مدة المران (دقيقة):</label>
              <input type="number" id="flDuration" class="input-ui" value="${state.sessionDurationMin || 75}" min="10" max="180">
            </div>
          </div>

          <div class="form-row-4">
            <div class="field-box"><label>النوم (1-10):</label><input type="number" id="flSleep" class="input-ui" value="8" min="1" max="10"></div>
            <div class="field-box"><label>إجهاد العضلات:</label><input type="number" id="flSoreness" class="input-ui" value="3" min="1" max="10"></div>
            <div class="field-box"><label>الحمل المزمن (28 يوم):</label><input type="number" id="flChronic" class="input-ui" value="480" min="100"></div>
            <div class="field-box">
              <label>مكان الألم:</label>
              <select id="flPain" class="input-ui">
                <option value="لا يوجد">لا يوجد</option>
                <option value="خلفية يمنى">خلفية يمنى</option>
                <option value="خلفية يسرى">خلفية يسرى</option>
                <option value="أمامية">أمامية</option>
                <option value="ضامة">ضامة</option>
                <option value="سمانة">سمانة</option>
                <option value="كاحل">كاحل</option>
                <option value="ركبة">ركبة</option>
              </select>
            </div>
          </div>

          <button type="button" class="btn-action" onclick="FitLoad.addManualLog()">
            <i class="fa-solid fa-check"></i> إضافة السجل وحساب ACWR
          </button>

          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>اللاعب</th><th>RPE</th><th>المدة</th><th>sRPE</th><th>ACWR</th><th>النوم/العضلات</th><th>الألم</th><th>حذف</th>
                </tr>
              </thead>
              <tbody>
                ${logs.length ? logs.map((l, idx) => {
                  const srpe = Math.round((Number(l.rpe) || 0) * (Number(l.duration) || 0));
                  const acwr = getAcwrBadge(srpe, l.chronicLoad);
                  return `<tr>
                    <td style="font-weight:800; text-align:right;">${escapeHtml(l.playerName)}</td>
                    <td><b>${l.rpe}</b></td>
                    <td>${l.duration} ق</td>
                    <td style="color:var(--cyan); font-weight:900;">${srpe}</td>
                    <td><span class="pill ${acwr.cls}">${acwr.ratio} (${acwr.label})</span></td>
                    <td>${l.sleep || '-'} / ${l.soreness || '-'}</td>
                    <td style="color:${l.painArea !== 'لا يوجد' ? '#fbbf24' : '#94a3b8'}; font-weight:700;">${escapeHtml(l.painArea || 'لا يوجد')}</td>
                    <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitLoad.deleteLog(${idx})"><i class="fa-solid fa-trash"></i></button></td>
                  </tr>`;
                }).join('') : '<tr><td colspan="8" style="color:var(--text-muted); padding:16px;">لا توجد سجلات بعد.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:14px;">
          <!-- كارت QR Check-in الثابت لكل حساب -->
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-qrcode" style="color:var(--cyan);"></i> الـ QR الثابت لفحص ما بعد المران</span>
              <span class="pill pill-cyan" id="fitQrStatusPill">${activeQrRoomId ? `ثابت: ${activeQrRoomId} (${qrSyncedCount})` : 'جاري التحميل...'}</span>
            </div>
            <div class="qr-panel">
              <p style="font-size:12px; color:#cbd5e1;">كود QR ثابت خاص بحسابك لا يتغير — يسجل اللاعبون عليه حتى وأنت مغلق للمنصة وتجد النتائج جاهزة للطباعة فور فتحك.</p>
              <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
                <button type="button" class="btn-action" style="background:linear-gradient(135deg,#0284c7,#2563eb);" onclick="FitLoad.createQrRoom()">
                  <i class="fa-solid fa-rotate"></i> تحديث ومزامنة الـ QR الثابت
                </button>
                ${activeQrRoomId ? `<button type="button" class="btn-chip" onclick="FitLoad.copyQrLink()"><i class="fa-solid fa-copy"></i> نسخ الرابط</button>` : ''}
                ${activeQrRoomId ? `<button type="button" class="btn-chip" style="border-color:var(--danger); color:#fca5a5;" onclick="FitLoad.clearQrSubmissions()"><i class="fa-solid fa-broom"></i> تفريغ الردود ليوم جديد</button>` : ''}
              </div>
              <div id="fitQrCanvasWrap" class="qr-canvas-box" style="display:${activeQrRoomId ? 'inline-block' : 'none'};"></div>
            </div>
          </div>

          <!-- مخطط الأسبوع التدريبي Microcycle -->
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-wave-square"></i> مخطط الأسبوع التدريبي (Microcycle)</span>
            </div>
            <canvas id="microcycleCanvas" width="520" height="175" style="width:100%; height:auto; background:#070b12; border-radius:10px; border:1px solid #1e293b;"></canvas>
            <div class="data-table-wrap">
              <table class="data-table" style="min-width:420px;">
                <thead><tr><th>اليوم</th><th>الهدف البدني</th><th>RPE مستهدف</th><th>المدة (ق)</th><th>الحمل</th></tr></thead>
                <tbody>
                  ${(state.microcycle || []).map((m, idx) => `
                    <tr>
                      <td style="font-weight:900; color:var(--primary);">${escapeHtml(m.day)}</td>
                      <td><input type="text" class="input-ui" value="${escapeHtml(m.focus)}" oninput="FitLoad.updateMicro(${idx},'focus',this.value)"></td>
                      <td style="width:74px;"><input type="number" step="0.5" min="1" max="10" class="input-ui" style="text-align:center;" value="${m.targetRpe}" oninput="FitLoad.updateMicro(${idx},'targetRpe',this.value)"></td>
                      <td style="width:74px;"><input type="number" min="0" max="150" class="input-ui" style="text-align:center;" value="${m.duration}" oninput="FitLoad.updateMicro(${idx},'duration',this.value)"></td>
                      <td style="font-weight:800; color:var(--cyan);">${Math.round((Number(m.targetRpe)||0) * (Number(m.duration)||0))}</td>
                    </tr>
                  `).join('')}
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
    new QRCode(box, { text: joinUrl, width: 150, height: 150, colorDark: '#020617', colorLight: '#ffffff' });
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
    addManualLog() {
      const name = document.getElementById('flPlayerName').value.trim();
      if (!name) return alert('اختر أو اكتب اسم اللاعب أولاً!');
      const rpe = parseFloat(document.getElementById('flRpe').value) || 7;
      const dur = parseInt(document.getElementById('flDuration').value, 10) || 75;
      state.sessionDurationMin = dur;
      state.loadLogs.unshift({
        id: 'l_' + Date.now(),
        date: new Date().toISOString().slice(0, 10),
        playerName: name,
        rpe,
        duration: dur,
        sleep: parseInt(document.getElementById('flSleep').value, 10) || 8,
        soreness: parseInt(document.getElementById('flSoreness').value, 10) || 3,
        painArea: document.getElementById('flPain').value || 'لا يوجد',
        chronicLoad: parseInt(document.getElementById('flChronic').value, 10) || 480
      });
      renderLoadTab();
      scheduleAutoSave();
      showToast(`تم تسجيل حمل ${name} ✓`);
    },

    deleteLog(idx) {
      state.loadLogs.splice(idx, 1);
      renderLoadTab();
      scheduleAutoSave();
    },

    updateMicro(idx, field, val) {
      if (!state.microcycle[idx]) return;
      state.microcycle[idx][field] = (field === 'focus') ? val : Number(val);
      drawMicrocycleChart();
      scheduleAutoSave();
    },

    createQrRoom() {
      initPermanentFitQr(true);
    },

    async clearQrSubmissions() {
      if (!activeQrRoomId) return;
      if (!confirm('هل تريد تفريغ ردود الـ QR لبدء مران/يوم جديد؟\n(سيظل نفس الـ QR الثابت شغالاً بدون تغيير)')) return;
      try {
        await db.collection('fitness_checkin_rooms').doc(activeQrRoomId).update({ submissions: {} });
        state.loadLogs = (state.loadLogs || []).filter(l => !l.fromQr);
        qrSyncedCount = 0;
        renderLoadTab();
        scheduleAutoSave();
        showToast('تم تفريغ ردود الـ QR لبدء يوم جديد ✓');
      } catch (err) {
        alert('تعذر تفريغ الردود: ' + err.message);
      }
    },

    copyQrLink() {
      if (!activeQrRoomId) return;
      const url = `${window.location.href.split('?')[0]}?fitRoom=${activeQrRoomId}`;
      navigator.clipboard.writeText(url).then(() => showToast('تم نسخ رابط الـ QR الثابت ✓'));
    },

    exportLoadPDF() {
      const rows = (state.loadLogs || []).map(l => {
        const srpe = Math.round(l.rpe * l.duration);
        const acwr = getAcwrBadge(srpe, l.chronicLoad);
        return `<tr><td><b>${escapeHtml(l.playerName)}</b></td><td>${l.rpe}</td><td>${l.duration} ق</td><td><b>${srpe}</b></td><td>${acwr.ratio} (${acwr.label})</td><td>${l.sleep} / ${l.soreness}</td><td>${escapeHtml(l.painArea)}</td></tr>`;
      }).join('');
      const html = `
        <table class="print-table">
          <thead><tr><th>اللاعب</th><th>RPE</th><th>المدة</th><th>sRPE</th><th>ACWR</th><th>النوم/العضلات</th><th>الألم</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="7">لا توجد سجلات</td></tr>'}</tbody>
        </table>
      `;
      printReport('تقرير الأحمال اليومية والاستشفاء (RPE & ACWR)', html, 'تقرير الأحمال البدنية PDF');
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