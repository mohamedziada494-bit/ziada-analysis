// Ziada Analysis - Fitness Coach: 1RM Calculator, Gym & Prevention Builder + HD Card Export
(function () {
  if (!window.FitnessApp || (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM)) return;
  const { state, escapeHtml, showToast, onUpdate, scheduleAutoSave, printReport } = window.FitnessApp;

  let rmWeight = 80;
  let rmReps = 5;

  const GYM_PRESETS = {
    prevention: {
      title: 'برنامج الوقاية من الإصابات (FIFA 11+ & Hamstring)',
      exercises: [
        { name: 'Nordic Hamstring (وقاية خلفية)', sets: '3', reps: '6-8', load: 'وزن الجسم', rest: '90 ث', note: 'نزول بطيء 3 ثوانٍ' },
        { name: 'Copenhagen Adductor (وقاية ضامة)', sets: '3', reps: '10 لكل جانب', load: 'وزن الجسم', rest: '60 ث', note: 'ثبات الحوض كامل' },
        { name: 'Single-Leg RDL (توازن وخلفيات)', sets: '3', reps: '8 لكل رجل', load: 'دمبل خفيف', rest: '60 ث', note: 'استقامة الظهر' },
        { name: 'Side Plank + Hip Abduction', sets: '3', reps: '30 ث/جانب', load: 'وزن الجسم', rest: '45 ث', note: 'شد الجذع Core' }
      ]
    },
    strength: {
      title: 'برنامج القوة القصوى للجزء السفلي (Max Strength)',
      exercises: [
        { name: 'Trap Bar Deadlift', sets: '4', reps: '5', load: '85% 1RM', rest: '150 ث', note: 'صعود انفجاري' },
        { name: 'Back Squat / Front Squat', sets: '4', reps: '6', load: '80% 1RM', rest: '120 ث', note: 'نزول متحكم فيه' },
        { name: 'Bulgarian Split Squat', sets: '3', reps: '8 لكل رجل', load: '70% 1RM', rest: '90 ث', note: 'ثبات الركبة' },
        { name: 'Hanging Leg Raises (Core)', sets: '3', reps: '12', load: 'وزن الجسم', rest: '60 ث', note: 'بدون مرجحة' }
      ]
    },
    power: {
      title: 'برنامج القوة الانفجارية والسرعة (Explosive Power)',
      exercises: [
        { name: 'Box Jumps (وثب صندوق)', sets: '4', reps: '5', load: 'وزن الجسم', rest: '90 ث', note: 'هبوط ناعم وراحة كاملة' },
        { name: 'Trap Bar Jump Squat', sets: '4', reps: '4', load: '40% 1RM', rest: '120 ث', note: 'أقصى سرعة انطلاق' },
        { name: 'Medicine Ball Rotational Slam', sets: '3', reps: '8 لكل جانب', load: '5 كجم', rest: '60 ث', note: 'تدوير الجذع بقوة' },
        { name: 'Broad Jumps (وثب أفقي)', sets: '3', reps: '5', load: 'وزن الجسم', rest: '90 ث', note: 'أقصى مسافة أفقية' }
      ]
    },
    recovery: {
      title: 'جلسة استشفاء ومرونة ما بعد المباراة (MD+1)',
      exercises: [
        { name: 'Foam Rolling (فوم رولر كامل)', sets: '1', reps: '10 دقائق', load: 'خفيف', rest: '-', note: 'خلفيات + أماميات + سمانة' },
        { name: '90/90 Hip Mobility (مرونة الحوض)', sets: '2', reps: '10 لكل جانب', load: 'وزن الجسم', rest: '30 ث', note: 'تنفس هادئ' },
        { name: 'World’s Greatest Stretch', sets: '2', reps: '6 لكل جانب', load: 'وزن الجسم', rest: '30 ث', note: 'إطالة ديناميكية' },
        { name: 'Static Hamstring & Groin Stretch', sets: '2', reps: '45 ث/عضلة', load: 'وزن الجسم', rest: '-', note: 'بدون ألم حاد' }
      ]
    }
  };

  function calc1RM(w, r) {
    const weight = parseFloat(w) || 0;
    const reps = Math.max(1, parseInt(r, 10) || 1);
    if (reps === 1) return Math.round(weight);
    return Math.round(weight * (1 + reps / 30));
  }

  function renderGymTab() {
    const tab = document.getElementById('gymTab');
    if (!tab) return;

    const est1RM = calc1RM(rmWeight, rmReps);
    const zones = [
      { label: 'قوة قصوى (90%)', pct: 0.90, reps: '2 - 4 تكرار', cls: 'pill-red' },
      { label: 'قوة أساسية (85%)', pct: 0.85, reps: '4 - 6 تكرار', cls: 'pill-amber' },
      { label: 'تضخيم عضلي (75%)', pct: 0.75, reps: '8 - 12 تكرار', cls: 'pill-cyan' },
      { label: 'قوة انفجارية (60%)', pct: 0.60, reps: '4 - 6 سريعة', cls: 'pill-green' },
      { label: 'تحمل عضلي (50%)', pct: 0.50, reps: '15+ تكرار', cls: 'pill-cyan' }
    ];

    const playerOpts = ['الفريق بالكامل', ...(state.players || []).map(p => p.name)]
      .map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    tab.innerHTML = `
      <div class="fit-grid-2">
        <!-- مصمم برنامج الجيم والوقاية -->
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-dumbbell"></i> صانع برامج الجيم والوقاية من الإصابات</span>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn-chip" style="border-color:var(--primary); color:var(--primary);" onclick="FitGym.exportGymCardHD()"><i class="fa-solid fa-image"></i> كارت واتساب HD</button>
              <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitGym.exportGymPDF()"><i class="fa-solid fa-file-pdf"></i> طباعة PDF</button>
            </div>
          </div>

          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <span style="font-size:11.5px; font-weight:800; color:var(--accent);">قوالب جاهزة:</span>
            <button type="button" class="btn-chip" onclick="FitGym.loadPreset('prevention')">🛡️ وقاية (FIFA 11+ / Nordic)</button>
            <button type="button" class="btn-chip" onclick="FitGym.loadPreset('strength')">🏋️ قوة قصوى</button>
            <button type="button" class="btn-chip" onclick="FitGym.loadPreset('power')">⚡ قوة انفجارية</button>
            <button type="button" class="btn-chip" onclick="FitGym.loadPreset('recovery')">🧘 استشفاء MD+1</button>
          </div>

          <div class="form-row-2">
            <div class="field-box">
              <label>عنوان البرنامج:</label>
              <input type="text" class="input-ui" value="${escapeHtml(state.gymProgramTitle || '')}" oninput="FitGym.updateMeta('gymProgramTitle', this.value)">
            </div>
            <div class="field-box">
              <label>اللاعب / المجموعة المستهدفة:</label>
              <input type="text" list="gymPlayerList" class="input-ui" value="${escapeHtml(state.gymTargetPlayer || 'الفريق بالكامل')}" oninput="FitGym.updateMeta('gymTargetPlayer', this.value)">
              <datalist id="gymPlayerList">${playerOpts}</datalist>
            </div>
          </div>

          <div class="data-table-wrap">
            <table class="data-table" style="min-width:600px;">
              <thead>
                <tr><th>التمرين</th><th style="width:62px;">مجموعات</th><th style="width:88px;">تكرار</th><th style="width:88px;">الوزن / الشدة</th><th style="width:72px;">الراحة</th><th>ملاحظة فنية</th><th style="width:42px;">حذف</th></tr>
              </thead>
              <tbody>
                ${(state.gymExercises || []).map((ex, i) => `
                  <tr>
                    <td><input type="text" class="input-ui" value="${escapeHtml(ex.name)}" oninput="FitGym.updateEx(${i},'name',this.value)"></td>
                    <td><input type="text" class="input-ui" style="text-align:center;" value="${escapeHtml(ex.sets)}" oninput="FitGym.updateEx(${i},'sets',this.value)"></td>
                    <td><input type="text" class="input-ui" style="text-align:center;" value="${escapeHtml(ex.reps)}" oninput="FitGym.updateEx(${i},'reps',this.value)"></td>
                    <td><input type="text" class="input-ui" style="text-align:center; color:var(--accent);" value="${escapeHtml(ex.load)}" oninput="FitGym.updateEx(${i},'load',this.value)"></td>
                    <td><input type="text" class="input-ui" style="text-align:center;" value="${escapeHtml(ex.rest)}" oninput="FitGym.updateEx(${i},'rest',this.value)"></td>
                    <td><input type="text" class="input-ui" value="${escapeHtml(ex.note)}" oninput="FitGym.updateEx(${i},'note',this.value)"></td>
                    <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitGym.deleteEx(${i})"><i class="fa-solid fa-trash"></i></button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <button type="button" class="btn-action" onclick="FitGym.addEx()">
            <i class="fa-solid fa-plus"></i> إضافة تمرين جديد للبرنامج
          </button>
        </div>

        <!-- حاسبة 1RM -->
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-calculator" style="color:var(--accent);"></i> حاسبة أقصى وزن (1RM) وتوزيع الأحمال</span>
          </div>

          <div class="form-row-2">
            <div class="field-box"><label>الوزن المرفوع (كجم):</label><input type="number" id="rmWeightInp" class="input-ui" value="${rmWeight}" min="5" max="400" oninput="FitGym.recalc1RM()"></div>
            <div class="field-box"><label>عدد التكرارات الصحيحة (1-15):</label><input type="number" id="rmRepsInp" class="input-ui" value="${rmReps}" min="1" max="15" oninput="FitGym.recalc1RM()"></div>
          </div>

          <div style="background:linear-gradient(135deg,#0b1220,#172554); border:1.5px solid var(--cyan); border-radius:12px; padding:14px; text-align:center;">
            <small style="color:#cbd5e1; font-weight:700; display:block;">أقصى وزن تقديري لتكرار واحد (Estimated 1RM)</small>
            <b style="font-size:38px; font-weight:900; color:#4ade80; direction:ltr; display:inline-block;">${est1RM} kg</b>
          </div>

          <div class="data-table-wrap">
            <table class="data-table" style="min-width:340px;">
              <thead><tr><th>الهدف التدريبي</th><th>الوزن المقترح</th><th>التكرارات</th></tr></thead>
              <tbody>
                ${zones.map(z => `
                  <tr>
                    <td><span class="pill ${z.cls}">${z.label}</span></td>
                    <td style="font-weight:900; font-size:14px; color:#fff; direction:ltr;">${Math.round(est1RM * z.pct)} kg</td>
                    <td style="color:var(--text-muted); font-weight:700;">${z.reps}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.FitGym = {
    recalc1RM() {
      rmWeight = parseFloat(document.getElementById('rmWeightInp')?.value) || 0;
      rmReps = parseInt(document.getElementById('rmRepsInp')?.value, 10) || 1;
      renderGymTab();
    },

    updateMeta(field, val) {
      state[field] = val;
      scheduleAutoSave();
    },

    updateEx(idx, field, val) {
      if (!state.gymExercises[idx]) return;
      state.gymExercises[idx][field] = val;
      scheduleAutoSave();
    },

    addEx() {
      state.gymExercises.push({ name: 'تمرين جديد', sets: '3', reps: '10', load: '70%', rest: '60 ث', note: '' });
      renderGymTab();
      scheduleAutoSave();
    },

    deleteEx(idx) {
      state.gymExercises.splice(idx, 1);
      renderGymTab();
      scheduleAutoSave();
    },

    loadPreset(key) {
      const p = GYM_PRESETS[key];
      if (!p) return;
      state.gymProgramTitle = p.title;
      state.gymExercises = p.exercises.map(e => ({ ...e }));
      renderGymTab();
      scheduleAutoSave();
      showToast(`تم تحميل: ${p.title} ✓`);
    },

    exportGymPDF() {
      const rows = (state.gymExercises || []).map((ex, i) => `
        <tr><td>${i + 1}</td><td><b>${escapeHtml(ex.name)}</b></td><td>${escapeHtml(ex.sets)}</td><td>${escapeHtml(ex.reps)}</td><td><b>${escapeHtml(ex.load)}</b></td><td>${escapeHtml(ex.rest)}</td><td>${escapeHtml(ex.note)}</td></tr>
      `).join('');
      const html = `
        <p style="margin-bottom:8px; font-weight:800;">اللاعب / المجموعة: ${escapeHtml(state.gymTargetPlayer || 'الفريق بالكامل')}</p>
        <table class="print-table">
          <thead><tr><th>#</th><th>التمرين</th><th>مجموعات</th><th>تكرار</th><th>الوزن / الشدة</th><th>الراحة</th><th>ملاحظات</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      printReport(state.gymProgramTitle || 'برنامج الجيم والوقاية', html, 'تقرير برنامج الجيم PDF');
    },

    exportGymCardHD() {
      if (window.ZiadaPlan && !ZiadaPlan.checkExport('image', 'كارت برنامج الجيم HD')) return;
      const exs = state.gymExercises || [];
      const W = 1200, rowH = 68, H = Math.max(540, 260 + exs.length * rowH);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#070b12'); grad.addColorStop(1, '#111827');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, W - 48, H - 48);

      ctx.direction = 'rtl'; ctx.textAlign = 'center';
      ctx.fillStyle = '#10b981'; ctx.font = '900 22px Cairo, Arial';
      ctx.fillText('ZIADA ANALYSIS PRO — استوديو المعد البدني', W / 2, 72);
      ctx.fillStyle = '#ffffff'; ctx.font = '900 34px Cairo, Arial';
      ctx.fillText(state.gymProgramTitle || 'برنامج الجيم والوقاية', W / 2, 120);
      ctx.fillStyle = '#38bdf8'; ctx.font = '800 20px Cairo, Arial';
      ctx.fillText(`المستهدف: ${state.gymTargetPlayer || 'الفريق بالكامل'}  |  ${new Date().toLocaleDateString('ar-EG')}`, W / 2, 160);

      let y = 205;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(48, y, W - 96, 44);
      ctx.fillStyle = '#facc15'; ctx.font = '800 18px Cairo, Arial';
      ctx.textAlign = 'right'; ctx.fillText('التمرين', W - 70, y + 29);
      ctx.textAlign = 'center';
      ctx.fillText('مجموعات × تكرار', 540, y + 29);
      ctx.fillText('الشدة / الوزن', 330, y + 29);
      ctx.fillText('الراحة', 140, y + 29);

      y += 52;
      exs.forEach((ex, i) => {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(16,185,129,0.06)';
        ctx.fillRect(48, y, W - 96, rowH - 8);
        ctx.fillStyle = '#ffffff'; ctx.font = '800 19px Cairo, Arial'; ctx.textAlign = 'right';
        ctx.fillText(`${i + 1}. ${ex.name}`, W - 70, y + 26);
        if (ex.note) {
          ctx.fillStyle = '#94a3b8'; ctx.font = '600 14px Cairo, Arial';
          ctx.fillText(ex.note, W - 70, y + 48);
        }
        ctx.textAlign = 'center'; ctx.fillStyle = '#38bdf8'; ctx.font = '800 18px Cairo, Arial';
        ctx.fillText(`${ex.sets} × ${ex.reps}`, 540, y + 34);
        ctx.fillStyle = '#facc15'; ctx.fillText(ex.load || '-', 330, y + 34);
        ctx.fillStyle = '#4ade80'; ctx.fillText(ex.rest || '-', 140, y + 34);
        y += rowH;
      });

      const a = document.createElement('a');
      a.download = `Ziada_Gym_Program_HD_${Date.now()}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      showToast('تم حفظ كارت برنامج الجيم HD لواتساب ✓');
    }
  };

  onUpdate(() => { if (state.currentTab === 'gym') renderGymTab(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderGymTab);
  else renderGymTab();
})();