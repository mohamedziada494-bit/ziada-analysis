// Ziada Analysis - Fitness Coach: Test Battery, MAS Running Groups & Beep Pacer
(function () {
  if (!window.FitnessApp || (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM)) return;
  const { state, escapeHtml, showToast, playTone, onUpdate, scheduleAutoSave, printReport } = window.FitnessApp;

  let masIntensity = 110;
  let masWorkSec = 15;
  let masRestSec = 15;
  let masSets = 2;

  let pacerTimer = null;
  let pacerRunning = false;
  let pacerPhase = 'work';
  let pacerSecLeft = 15;
  let pacerRep = 1;
  let pacerMaxReps = 12;

  function calcFatigueIndex(best, mean) {
    const b = parseFloat(best), m = parseFloat(mean);
    if (!b || !m || b <= 0) return '-';
    const fi = (((m - b) / b) * 100).toFixed(1);
    return `${fi}%`;
  }

  function calcMasDistanceMeters(masKmh, intensityPct, workSec) {
    const speedMs = (parseFloat(masKmh) || 0) / 3.6;
    return Math.round(speedMs * (intensityPct / 100) * workSec);
  }

  function renderTestsTab() {
    const tab = document.getElementById('testsTab');
    if (!tab) return;

    const players = state.players || [];
    const sortedByMas = [...players].sort((a, b) => (parseFloat(b.mas) || 0) - (parseFloat(a.mas) || 0));
    const groupSize = Math.max(1, Math.ceil(sortedByMas.length / 3));
    const groups = [
      { name: 'المجموعة A (الأسرع)', cls: 'pill-green', list: sortedByMas.slice(0, groupSize) },
      { name: 'المجموعة B (المتوسطة)', cls: 'pill-cyan', list: sortedByMas.slice(groupSize, groupSize * 2) },
      { name: 'المجموعة C (التأسيسية)', cls: 'pill-amber', list: sortedByMas.slice(groupSize * 2) }
    ].filter(g => g.list.length > 0);

    tab.innerHTML = `
      <div class="fit-card" style="margin-bottom:14px;">
        <div class="fit-card-title">
          <span><i class="fa-solid fa-clipboard-check"></i> بطارية الاختبارات البدنية (السرعة، الرشاقة، الوثب، MAS، وRSA)</span>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn-chip" style="border-color:var(--primary); color:var(--primary);" onclick="FitTests.addPlayer()"><i class="fa-solid fa-user-plus"></i> إضافة لاعب</button>
            <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitTests.exportTestsPDF()"><i class="fa-solid fa-file-pdf"></i> طباعة النتائج PDF</button>
          </div>
        </div>

        <div class="data-table-wrap">
          <table class="data-table" style="min-width:820px;">
            <thead>
              <tr>
                <th>اللاعب</th><th>المركز</th><th>MAS (كم/س)</th><th>30-15 VIFT</th><th>10م (ث)</th><th>30م (ث)</th><th>رشاقة (ث)</th><th>وثب CMJ (سم)</th><th>RSA أفضل</th><th>RSA متوسط</th><th>هبوط (FI)</th><th>حذف</th>
              </tr>
            </thead>
            <tbody>
              ${players.map((p, i) => `
                <tr>
                  <td><input type="text" class="input-ui" style="min-width:120px;" value="${escapeHtml(p.name)}" oninput="FitTests.updatePlayer(${i},'name',this.value)"></td>
                  <td><input type="text" class="input-ui" style="width:82px;" value="${escapeHtml(p.pos || '')}" oninput="FitTests.updatePlayer(${i},'pos',this.value)"></td>
                  <td><input type="number" step="0.1" class="input-ui" style="width:68px; text-align:center; color:#4ade80; font-weight:800;" value="${p.mas || ''}" oninput="FitTests.updatePlayer(${i},'mas',this.value,true)"></td>
                  <td><input type="number" step="0.5" class="input-ui" style="width:68px; text-align:center;" value="${p.vift || ''}" oninput="FitTests.updatePlayer(${i},'vift',this.value)"></td>
                  <td><input type="number" step="0.01" class="input-ui" style="width:66px; text-align:center;" value="${p.s10 || ''}" oninput="FitTests.updatePlayer(${i},'s10',this.value)"></td>
                  <td><input type="number" step="0.01" class="input-ui" style="width:66px; text-align:center;" value="${p.s30 || ''}" oninput="FitTests.updatePlayer(${i},'s30',this.value)"></td>
                  <td><input type="number" step="0.1" class="input-ui" style="width:66px; text-align:center;" value="${p.agility || ''}" oninput="FitTests.updatePlayer(${i},'agility',this.value)"></td>
                  <td><input type="number" step="1" class="input-ui" style="width:66px; text-align:center;" value="${p.cmj || ''}" oninput="FitTests.updatePlayer(${i},'cmj',this.value)"></td>
                  <td><input type="number" step="0.01" class="input-ui" style="width:66px; text-align:center;" value="${p.rsaBest || ''}" oninput="FitTests.updatePlayer(${i},'rsaBest',this.value,true)"></td>
                  <td><input type="number" step="0.01" class="input-ui" style="width:66px; text-align:center;" value="${p.rsaMean || ''}" oninput="FitTests.updatePlayer(${i},'rsaMean',this.value,true)"></td>
                  <td style="font-weight:900; color:var(--accent); direction:ltr;">${calcFatigueIndex(p.rsaBest, p.rsaMean)}</td>
                  <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitTests.deletePlayer(${i})"><i class="fa-solid fa-trash"></i></button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="fit-grid-2">
        <!-- مولّد مجموعات الجري MAS -->
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-person-running"></i> مولّد مجموعات الجري والمسافات (MAS)</span>
          </div>
          <div class="form-row-4">
            <div class="field-box"><label>الشدة (% MAS):</label><input type="number" id="masIntInp" class="input-ui" value="${masIntensity}" min="70" max="140" step="5" oninput="FitTests.updateMasCalc()"></div>
            <div class="field-box"><label>زمن الجري (ث):</label><input type="number" id="masWorkInp" class="input-ui" value="${masWorkSec}" min="5" max="120" oninput="FitTests.updateMasCalc()"></div>
            <div class="field-box"><label>زمن الراحة (ث):</label><input type="number" id="masRestInp" class="input-ui" value="${masRestSec}" min="5" max="120" oninput="FitTests.updateMasCalc()"></div>
            <div class="field-box"><label>المجموعات:</label><input type="number" id="masSetsInp" class="input-ui" value="${masSets}" min="1" max="10" oninput="FitTests.updateMasCalc()"></div>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            ${groups.map(g => {
              const avgMas = (g.list.reduce((a, p) => a + (parseFloat(p.mas) || 0), 0) / g.list.length).toFixed(1);
              const distM = calcMasDistanceMeters(avgMas, masIntensity, masWorkSec);
              return `
                <div style="background:#0b1220; border:1px solid #1e293b; border-radius:10px; padding:11px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:7px;">
                    <span class="pill ${g.cls}">${g.name} (متوسط MAS: ${avgMas} كم/س)</span>
                    <b style="color:#4ade80; font-size:15px;">المسافة المطلوبة: ${distM} متر / ${masWorkSec} ثانية</b>
                  </div>
                  <div style="font-size:12px; color:#cbd5e1;">
                    ${g.list.map(p => `<span style="display:inline-block; background:#1e293b; padding:2px 8px; border-radius:6px; margin:2px;">${escapeHtml(p.name)} (${calcMasDistanceMeters(p.mas, masIntensity, masWorkSec)}م)</span>`).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- مشغّل صافرة اليويو / الجري المتقطع -->
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-volume-high" style="color:var(--accent);"></i> صافرة الجري المتقطع (Interval / Yo-Yo Pacer)</span>
          </div>
          <div style="background:#070b12; border:2px solid #1e293b; border-radius:12px; padding:18px; text-align:center;">
            <div id="pacerPhaseText" style="font-size:14px; font-weight:800; color:var(--cyan); margin-bottom:6px;">جاهز للبدء — تكرار 1 / ${pacerMaxReps}</div>
            <div id="pacerClock" style="font-family:monospace; font-size:48px; font-weight:900; color:#4ade80; direction:ltr;">00:${String(pacerSecLeft).padStart(2,'0')}</div>
          </div>
          <div class="form-row-3">
            <div class="field-box"><label>زمن الجري (ث):</label><input type="number" id="pacerWorkInp" class="input-ui" value="${masWorkSec}" min="5"></div>
            <div class="field-box"><label>زمن الراحة (ث):</label><input type="number" id="pacerRestInp" class="input-ui" value="${masRestSec}" min="5"></div>
            <div class="field-box"><label>عدد التكرارات:</label><input type="number" id="pacerRepsInp" class="input-ui" value="${pacerMaxReps}" min="1" max="60"></div>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" id="pacerStartBtn" class="btn-action" style="flex:1;" onclick="FitTests.togglePacer()"><i class="fa-solid fa-play"></i> تشغيل الصافرة</button>
            <button type="button" class="btn-chip" onclick="FitTests.resetPacer()"><i class="fa-solid fa-rotate-right"></i> إعادة</button>
          </div>
        </div>
      </div>
    `;
  }

  function updatePacerUI() {
    const clk = document.getElementById('pacerClock');
    const ph = document.getElementById('pacerPhaseText');
    if (!clk || !ph) return;
    clk.textContent = `00:${String(Math.max(0, pacerSecLeft)).padStart(2, '0')}`;
    clk.style.color = pacerRunning ? (pacerPhase === 'work' ? '#4ade80' : '#fbbf24') : '#38bdf8';
    ph.textContent = pacerRunning
      ? (pacerPhase === 'work' ? `🔥 جري الآن — تكرار ${pacerRep} / ${pacerMaxReps}` : `😮‍💨 راحة — تكرار ${pacerRep} / ${pacerMaxReps}`)
      : `جاهز — تكرار ${pacerRep} / ${pacerMaxReps}`;
  }

  window.FitTests = {
    addPlayer() {
      const name = prompt('اسم اللاعب الجديد ورقمه (مثال: علي محمد #8):');
      if (!name || !name.trim()) return;
      state.players.push({
        id: 'p_' + Date.now(), name: name.trim(), pos: 'وسط',
        mas: 16.0, vift: 19.0, s10: 1.80, s30: 4.15, agility: 10.0, cmj: 40, rsaBest: 6.00, rsaMean: 6.25,
        height: 178, weightBefore: 74, weightAfter: 72.8, fluidTakenL: 0.5, fatPct: 10.5, musclePct: 45.5, baseFatPct: 11.2
      });
      renderTestsTab();
      scheduleAutoSave();
      showToast('تمت إضافة اللاعب ✓');
    },

    deletePlayer(idx) {
      if (!confirm('حذف هذا اللاعب من القائمة؟')) return;
      state.players.splice(idx, 1);
      renderTestsTab();
      scheduleAutoSave();
    },

    updatePlayer(idx, field, val, rerender = false) {
      if (!state.players[idx]) return;
      state.players[idx][field] = (field === 'name' || field === 'pos') ? val : (parseFloat(val) || 0);
      scheduleAutoSave();
      if (rerender) renderTestsTab();
    },

    updateMasCalc() {
      masIntensity = parseInt(document.getElementById('masIntInp').value, 10) || 110;
      masWorkSec = parseInt(document.getElementById('masWorkInp').value, 10) || 15;
      masRestSec = parseInt(document.getElementById('masRestInp').value, 10) || 15;
      masSets = parseInt(document.getElementById('masSetsInp').value, 10) || 2;
      renderTestsTab();
    },

    togglePacer() {
      const btn = document.getElementById('pacerStartBtn');
      if (pacerRunning) {
        clearInterval(pacerTimer);
        pacerRunning = false;
        if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> استكمال';
        updatePacerUI();
        return;
      }
      const w = Math.max(5, parseInt(document.getElementById('pacerWorkInp').value, 10) || 15);
      const r = Math.max(5, parseInt(document.getElementById('pacerRestInp').value, 10) || 15);
      pacerMaxReps = Math.max(1, parseInt(document.getElementById('pacerRepsInp').value, 10) || 12);
      if (pacerSecLeft <= 0 || pacerRep > pacerMaxReps) { pacerPhase = 'work'; pacerSecLeft = w; pacerRep = 1; }
      pacerRunning = true;
      playTone(1150, 260);
      if (btn) btn.innerHTML = '<i class="fa-solid fa-pause"></i> إيقاف';
      updatePacerUI();

      pacerTimer = setInterval(() => {
        pacerSecLeft--;
        if (pacerSecLeft <= 3 && pacerSecLeft > 0) playTone(660, 90);
        if (pacerSecLeft <= 0) {
          if (pacerPhase === 'work') {
            if (pacerRep >= pacerMaxReps) {
              clearInterval(pacerTimer);
              pacerRunning = false;
              playTone(1350, 450);
              if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> تشغيل الصافرة';
              showToast('انتهت مجموعة الجري بنجاح ✓');
              updatePacerUI();
              return;
            }
            pacerPhase = 'rest'; pacerSecLeft = r; playTone(520, 300);
          } else {
            pacerRep++; pacerPhase = 'work'; pacerSecLeft = w; playTone(1150, 260);
          }
        }
        updatePacerUI();
      }, 1000);
    },

    resetPacer() {
      clearInterval(pacerTimer);
      pacerRunning = false;
      pacerPhase = 'work';
      pacerRep = 1;
      pacerSecLeft = Math.max(5, parseInt(document.getElementById('pacerWorkInp')?.value, 10) || 15);
      const btn = document.getElementById('pacerStartBtn');
      if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> تشغيل الصافرة';
      updatePacerUI();
    },

    exportTestsPDF() {
      const rows = (state.players || []).map(p => `
        <tr>
          <td><b>${escapeHtml(p.name)}</b></td><td>${escapeHtml(p.pos)}</td><td><b>${p.mas}</b></td><td>${p.vift}</td>
          <td>${p.s10}</td><td>${p.s30}</td><td>${p.agility}</td><td>${p.cmj}</td>
          <td>${calcFatigueIndex(p.rsaBest, p.rsaMean)}</td>
          <td><b>${calcMasDistanceMeters(p.mas, masIntensity, masWorkSec)} م</b></td>
        </tr>
      `).join('');
      const html = `
        <p style="margin-bottom:8px; font-weight:700;">إعدادات الجري الحالية: ${masIntensity}% MAS | زمن الجري: ${masWorkSec}ث | الراحة: ${masRestSec}ث</p>
        <table class="print-table">
          <thead><tr><th>اللاعب</th><th>المركز</th><th>MAS</th><th>VIFT</th><th>10م</th><th>30م</th><th>رشاقة</th><th>CMJ</th><th>RSA FI</th><th>مسافة الجري</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      printReport('تقرير بطارية الاختبارات البدنية ومسافات MAS', html, 'تقرير الاختبارات البدنية PDF');
    }
  };

  onUpdate(() => { if (state.currentTab === 'tests') renderTestsTab(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderTestsTab);
  else renderTestsTab();
})();