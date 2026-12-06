// Ziada Analysis - Fitness Coach: Anthropometry & Hydration + Injury & Return-to-Play (RTP)
(function () {
  if (!window.FitnessApp || (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM)) return;
  const { state, escapeHtml, showToast, onUpdate, scheduleAutoSave, printReport } = window.FitnessApp;

  const RTP_STAGES = [
    { num: 1, title: '1. علاج واستشفاء', cls: 'pill-red' },
    { num: 2, title: '2. جري فردي بالملعب', cls: 'pill-amber' },
    { num: 3, title: '3. تدريبات بدون التحام', cls: 'pill-cyan' },
    { num: 4, title: '4. مران جماعي جزئي', cls: 'pill-cyan' },
    { num: 5, title: '5. جاهز للمباريات ✓', cls: 'pill-green' }
  ];

  // ==========================================
  // التاب 4: القياسات الجسمانية والترطيب
  // ==========================================
  function calcHydration(p) {
    const wb = parseFloat(p.weightBefore) || 0;
    const wa = parseFloat(p.weightAfter) || 0;
    const taken = parseFloat(p.fluidTakenL) || 0;
    if (!wb || !wa) return { lossKg: 0, sweatL: 0, dehydPct: 0, needL: 0, badge: { cls: 'pill-green', txt: 'جيد' } };
    const lossKg = Math.max(0, +(wb - wa).toFixed(2));
    const sweatL = +(lossKg + taken).toFixed(2);
    const dehydPct = +((lossKg / wb) * 100).toFixed(2);
    const needL = +(lossKg * 1.5).toFixed(2);
    let badge = { cls: 'pill-green', txt: 'ترطيب ممتاز' };
    if (dehydPct >= 2) badge = { cls: 'pill-red', txt: 'جفاف مرتفع!' };
    else if (dehydPct >= 1) badge = { cls: 'pill-amber', txt: 'جفاف متوسط' };
    return { lossKg, sweatL, dehydPct, needL, badge };
  }

  function renderBodyTab() {
    const tab = document.getElementById('bodyTab');
    if (!tab) return;

    const players = state.players || [];
    const avgFat = players.length ? (players.reduce((a, p) => a + (parseFloat(p.fatPct) || 0), 0) / players.length).toFixed(1) : '0.0';
    const avgMus = players.length ? (players.reduce((a, p) => a + (parseFloat(p.musclePct) || 0), 0) / players.length).toFixed(1) : '0.0';
    const dehydAlerts = players.filter(p => calcHydration(p).dehydPct >= 2).length;

    tab.innerHTML = `
      <div class="kpi-strip" style="margin-bottom:14px;">
        <div class="kpi-box"><small>متوسط نسبة الدهون</small><b>${avgFat}%</b></div>
        <div class="kpi-box"><small>متوسط الكتلة العضلية</small><b style="color:var(--primary);">${avgMus}%</b></div>
        <div class="kpi-box"><small>حالات جفاف (>2%)</small><b style="color:${dehydAlerts ? 'var(--danger)' : '#4ade80'};">${dehydAlerts}</b></div>
        <div class="kpi-box"><small>عدد اللاعبين المقاسين</small><b>${players.length}</b></div>
      </div>

      <div class="fit-card" style="margin-bottom:14px;">
        <div class="fit-card-title">
          <span><i class="fa-solid fa-droplet" style="color:var(--cyan);"></i> جدول القياسات الجسمانية وفقدان السوائل (قبل / بعد المران)</span>
          <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitBodyRtp.exportBodyPDF()">
            <i class="fa-solid fa-file-pdf"></i> تقرير القياسات PDF
          </button>
        </div>

        <div class="data-table-wrap">
          <table class="data-table" style="min-width:860px;">
            <thead>
              <tr>
                <th>اللاعب</th><th>الطول (سم)</th><th>دهون بداية%</th><th>دهون حالية%</th><th>عضلات%</th><th>وزن قبل (كجم)</th><th>وزن بعد (كجم)</th><th>ماء مشروب (لتر)</th><th>نسبة الجفاف</th><th>التعويض المطلوب</th>
              </tr>
            </thead>
            <tbody>
              ${players.map((p, i) => {
                const h = calcHydration(p);
                return `
                  <tr>
                    <td style="font-weight:800; text-align:right;">${escapeHtml(p.name)}</td>
                    <td><input type="number" class="input-ui" style="width:66px; text-align:center;" value="${p.height || ''}" oninput="FitBodyRtp.updateBody(${i},'height',this.value)"></td>
                    <td><input type="number" step="0.1" class="input-ui" style="width:66px; text-align:center;" value="${p.baseFatPct || ''}" oninput="FitBodyRtp.updateBody(${i},'baseFatPct',this.value,true)"></td>
                    <td><input type="number" step="0.1" class="input-ui" style="width:66px; text-align:center; color:#4ade80; font-weight:800;" value="${p.fatPct || ''}" oninput="FitBodyRtp.updateBody(${i},'fatPct',this.value,true)"></td>
                    <td><input type="number" step="0.1" class="input-ui" style="width:66px; text-align:center;" value="${p.musclePct || ''}" oninput="FitBodyRtp.updateBody(${i},'musclePct',this.value)"></td>
                    <td><input type="number" step="0.1" class="input-ui" style="width:70px; text-align:center;" value="${p.weightBefore || ''}" oninput="FitBodyRtp.updateBody(${i},'weightBefore',this.value,true)"></td>
                    <td><input type="number" step="0.1" class="input-ui" style="width:70px; text-align:center;" value="${p.weightAfter || ''}" oninput="FitBodyRtp.updateBody(${i},'weightAfter',this.value,true)"></td>
                    <td><input type="number" step="0.1" class="input-ui" style="width:66px; text-align:center;" value="${p.fluidTakenL || ''}" oninput="FitBodyRtp.updateBody(${i},'fluidTakenL',this.value,true)"></td>
                    <td><span class="pill ${h.badge.cls}">${h.dehydPct}% (${h.badge.txt})</span></td>
                    <td style="font-weight:900; color:var(--cyan); direction:ltr;">${h.needL} L</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="fit-card">
        <div class="fit-card-title"><span><i class="fa-solid fa-chart-column"></i> مقارنة نسبة الدهون (بداية الموسم مقابل الحالي)</span></div>
        <canvas id="fatCompareCanvas" width="900" height="210" style="width:100%; height:auto; background:#070b12; border-radius:10px; border:1px solid #1e293b;"></canvas>
      </div>
    `;

    drawFatCompareChart();
  }

  function drawFatCompareChart() {
    const c = document.getElementById('fatCompareCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    const players = state.players || [];
    if (!players.length) return;

    const maxVal = Math.max(16, ...players.map(p => Math.max(parseFloat(p.baseFatPct) || 0, parseFloat(p.fatPct) || 0))) + 2;
    const padX = 36, padTop = 30, padBot = 34;
    const slotW = (W - padX * 2) / players.length;

    players.forEach((p, i) => {
      const bVal = parseFloat(p.baseFatPct) || 0;
      const cVal = parseFloat(p.fatPct) || 0;
      const bH = ((H - padTop - padBot) * bVal) / maxVal;
      const cH = ((H - padTop - padBot) * cVal) / maxVal;
      const cx = padX + i * slotW + slotW / 2;
      const bw = Math.min(34, slotW * 0.28);

      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - bw - 3, H - padBot - bH, bw, bH);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(cx + 3, H - padBot - cH, bw, cH);

      ctx.font = '800 12px Cairo, Arial'; ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1'; ctx.fillText(bVal + '%', cx - bw / 2 - 3, H - padBot - bH - 6);
      ctx.fillStyle = '#4ade80'; ctx.fillText(cVal + '%', cx + bw / 2 + 3, H - padBot - cH - 6);
      ctx.fillStyle = '#e2e8f0'; ctx.fillText((p.name || '').split(' ')[0], cx, H - 12);
    });
  }

  // ==========================================
  // التاب 5: الإصابات ومراحل العودة للملاعب (RTP)
  // ==========================================
  function renderRtpTab() {
    const tab = document.getElementById('rtpTab');
    if (!tab) return;

    const injuries = state.injuries || [];
    const rehabCount = injuries.filter(x => x.stage <= 2).length;
    const pitchCount = injuries.filter(x => x.stage === 3 || x.stage === 4).length;
    const readyCount = injuries.filter(x => x.stage === 5).length;
    const playerOpts = (state.players || []).map(p => `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`).join('');

    tab.innerHTML = `
      <div class="kpi-strip" style="margin-bottom:14px;">
        <div class="kpi-box"><small>إجمالي السجل الطبي</small><b>${injuries.length}</b></div>
        <div class="kpi-box"><small>علاج وجري فردي (1-2)</small><b style="color:var(--danger);">${rehabCount}</b></div>
        <div class="kpi-box"><small>تأهيل ملعب وجماعي (3-4)</small><b style="color:var(--cyan);">${pitchCount}</b></div>
        <div class="kpi-box"><small>جاهز للمباريات (5)</small><b style="color:#4ade80;">${readyCount}</b></div>
      </div>

      <div class="fit-grid-2">
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-kit-medical" style="color:var(--danger);"></i> تسجيل إصابة جديدة ومتابعة التأهيل</span>
          </div>
          <div class="form-row-2">
            <div class="field-box">
              <label>اسم اللاعب:</label>
              <input type="text" id="rtpPlayerName" list="rtpPlayersDatalist" class="input-ui" placeholder="اختر أو اكتب الاسم">
              <datalist id="rtpPlayersDatalist">${playerOpts}</datalist>
            </div>
            <div class="field-box">
              <label>نوع الإصابة ومكانها:</label>
              <input type="text" id="rtpType" class="input-ui" placeholder="مثال: شد خلفية درجة 1 / التواء كاحل">
            </div>
          </div>
          <div class="form-row-3">
            <div class="field-box"><label>تاريخ الإصابة:</label><input type="date" id="rtpDate" class="input-ui" value="${new Date().toISOString().slice(0, 10)}"></div>
            <div class="field-box"><label>الغياب المتوقع (أيام):</label><input type="number" id="rtpDays" class="input-ui" value="14" min="1"></div>
            <div class="field-box">
              <label>المرحلة الحالية:</label>
              <select id="rtpStage" class="input-ui">
                ${RTP_STAGES.map(s => `<option value="${s.num}">${s.title}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field-box">
            <label>ملاحظات وتوصيات المعد البدني للمدير الفني:</label>
            <textarea id="rtpNotes" class="input-ui" rows="2" placeholder="مثال: مسموح بـ 20 دقيقة جري خفيف بدون سبرنت..."></textarea>
          </div>
          <button type="button" class="btn-action" onclick="FitBodyRtp.addInjury()">
            <i class="fa-solid fa-plus"></i> إضافة لسجل الإصابات والـ RTP
          </button>
        </div>

        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-notes-medical"></i> قائمة المصابين ومراحل العودة (Return to Play)</span>
            <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitBodyRtp.exportRtpPDF()">
              <i class="fa-solid fa-file-pdf"></i> تقرير للمدير الفني PDF
            </button>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            ${injuries.length ? injuries.map((inj, idx) => {
              const stObj = RTP_STAGES.find(s => s.num === Number(inj.stage)) || RTP_STAGES[0];
              const pct = Math.round((Number(inj.stage) / 5) * 100);
              return `
                <div style="background:#0b1220; border:1px solid #1e293b; border-radius:11px; padding:12px; display:flex; flex-direction:column; gap:8px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <div>
                      <b style="font-size:14px; color:#fff;">${escapeHtml(inj.playerName)}</b>
                      <span style="font-size:12px; color:var(--text-muted); margin-right:6px;">(${escapeHtml(inj.type)})</span>
                    </div>
                    <span class="pill ${stObj.cls}">${stObj.title}</span>
                  </div>

                  <div style="width:100%; height:8px; background:#1f2937; border-radius:999px; overflow:hidden;">
                    <div style="width:${pct}%; height:100%; background:linear-gradient(90deg,#f59e0b,#10b981); transition:width 0.2s;"></div>
                  </div>

                  <div style="font-size:11.5px; color:#cbd5e1;">
                    <b>التاريخ:</b> ${escapeHtml(inj.date)} | <b>الغياب المتوقع:</b> ${inj.expectedDays || '-'} يوم
                    ${inj.notes ? `<div style="margin-top:4px; color:#fde68a;">💬 ${escapeHtml(inj.notes)}</div>` : ''}
                  </div>

                  <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:space-between; align-items:center;">
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                      ${RTP_STAGES.map(s => `<button type="button" class="btn-chip ${Number(inj.stage)===s.num?'active':''}" style="padding:3px 8px; font-size:11px;" onclick="FitBodyRtp.setStage(${idx}, ${s.num})">م${s.num}</button>`).join('')}
                    </div>
                    <button type="button" class="btn-chip" style="color:#fca5a5; border-color:rgba(239,68,68,0.45);" onclick="FitBodyRtp.deleteInjury(${idx})">
                      <i class="fa-solid fa-check"></i> تم التعافي / حذف
                    </button>
                  </div>
                </div>
              `;
            }).join('') : '<div style="text-align:center; color:#4ade80; padding:24px; font-weight:800;">🎉 لا توجد إصابات حالياً — جميع اللاعبين جاهزون!</div>'}
          </div>
        </div>
      </div>
    `;
  }

  window.FitBodyRtp = {
    updateBody(idx, field, val, rerender = false) {
      if (!state.players[idx]) return;
      state.players[idx][field] = parseFloat(val) || 0;
      scheduleAutoSave();
      if (rerender) renderBodyTab();
    },

    exportBodyPDF() {
      const rows = (state.players || []).map(p => {
        const h = calcHydration(p);
        return `<tr><td><b>${escapeHtml(p.name)}</b></td><td>${p.height || '-'}</td><td>${p.baseFatPct || '-'}%</td><td><b>${p.fatPct || '-'}%</b></td><td>${p.musclePct || '-'}%</td><td>${p.weightBefore || '-'}</td><td>${p.weightAfter || '-'}</td><td><b>${h.dehydPct}%</b></td><td><b>${h.needL} لتر</b></td></tr>`;
      }).join('');
      const html = `
        <table class="print-table">
          <thead><tr><th>اللاعب</th><th>الطول</th><th>دهون بداية</th><th>دهون حالية</th><th>عضلات</th><th>وزن قبل</th><th>وزن بعد</th><th>الجفاف</th><th>التعويض</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      printReport('تقرير القياسات الجسمانية والترطيب', html, 'تقرير القياسات والترطيب PDF');
    },

    addInjury() {
      const name = document.getElementById('rtpPlayerName').value.trim();
      const type = document.getElementById('rtpType').value.trim();
      if (!name || !type) return alert('اكتب اسم اللاعب ونوع الإصابة أولاً!');
      state.injuries.unshift({
        id: 'inj_' + Date.now(),
        playerName: name,
        type,
        date: document.getElementById('rtpDate').value || new Date().toISOString().slice(0, 10),
        expectedDays: parseInt(document.getElementById('rtpDays').value, 10) || 14,
        stage: parseInt(document.getElementById('rtpStage').value, 10) || 1,
        notes: document.getElementById('rtpNotes').value.trim()
      });
      renderRtpTab();
      scheduleAutoSave();
      showToast(`تم تسجيل إصابة ${name} ✓`);
    },

    setStage(idx, stageNum) {
      if (!state.injuries[idx]) return;
      state.injuries[idx].stage = stageNum;
      renderRtpTab();
      scheduleAutoSave();
      showToast(`تم التحديث للمرحلة ${stageNum}/5 ✓`);
    },

    deleteInjury(idx) {
      if (!confirm('تأكيد إزالة اللاعب من قائمة الإصابات؟')) return;
      state.injuries.splice(idx, 1);
      renderRtpTab();
      scheduleAutoSave();
    },

    exportRtpPDF() {
      const rows = (state.injuries || []).map(inj => {
        const stObj = RTP_STAGES.find(s => s.num === Number(inj.stage)) || RTP_STAGES[0];
        return `<tr><td><b>${escapeHtml(inj.playerName)}</b></td><td>${escapeHtml(inj.type)}</td><td>${escapeHtml(inj.date)}</td><td>${inj.expectedDays || '-'} يوم</td><td><b>${stObj.title}</b></td><td>${escapeHtml(inj.notes || '-')}</td></tr>`;
      }).join('');
      const html = `
        <table class="print-table">
          <thead><tr><th>اللاعب</th><th>الإصابة</th><th>التاريخ</th><th>الغياب المتوقع</th><th>مرحلة الـ RTP</th><th>توصيات للمدير الفني</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="6">لا توجد إصابات — جميع اللاعبين جاهزون</td></tr>'}</tbody>
        </table>
      `;
      printReport('تقرير الإصابات والعودة للملاعب (Return to Play)', html, 'تقرير الإصابات والعودة للملاعب PDF');
    }
  };

  onUpdate(() => {
    if (state.currentTab === 'body') renderBodyTab();
    if (state.currentTab === 'rtp') renderRtpTab();
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { renderBodyTab(); renderRtpTab(); });
  } else {
    renderBodyTab();
    renderRtpTab();
  }
})();