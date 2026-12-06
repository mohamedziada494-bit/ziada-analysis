// Ziada Analysis - Performance Developer: Dynamic Mental & Reaction Engine
(function () {
  if (window.__ziadaPerfMentalLoaded) return;
  window.__ziadaPerfMentalLoaded = true;

  const SO_STORAGE_KEY = 'ziada_perf_mental_cfg_v1';

  const DEFAULT_COLORS = [
    { hex: '#ef4444', name: 'أحمر', active: true, custom: false },
    { hex: '#2563eb', name: 'أزرق', active: true, custom: false },
    { hex: '#16a34a', name: 'أخضر', active: true, custom: false },
    { hex: '#eab308', name: 'أصفر', active: true, custom: false },
    { hex: '#9333ea', name: 'بنفسجي', active: false, custom: false },
    { hex: '#f97316', name: 'برتقالي', active: false, custom: false }
  ];

  const MODE_TITLES = {
    colors: 'إعدادات تمرين: الألوان',
    numbers: 'إعدادات تمرين: الأرقام',
    arrows: 'إعدادات تمرين: الاتجاهات',
    shapes: 'إعدادات تمرين: الأشكال',
    stroop: 'إعدادات تمرين: تأثير ستروب',
    math: 'إعدادات تمرين: الحساب الذهني',
    gonogo: 'إعدادات تمرين: انطلق / توقف',
    dual: 'إعدادات تمرين: المهمة المزدوجة'
  };

  const COLOR_MODES = new Set(['colors', 'numbers', 'shapes', 'stroop', 'dual']);
  let soColorsState = DEFAULT_COLORS.map(c => ({ ...c }));
  let lastStimSignature = '';

  function contrastColor(hex) {
    try {
      const c = String(hex || '#000000').replace('#', '');
      const r = parseInt(c.substr(0, 2), 16);
      const g = parseInt(c.substr(2, 2), 16);
      const b = parseInt(c.substr(4, 2), 16);
      return (r * 299 + g * 587 + b * 114) / 1000 > 175 ? '#070b12' : '#ffffff';
    } catch (e) {
      return '#ffffff';
    }
  }

  window.renderStimulusOnFullscreen = function (stim, beep, voice) {
    const fs = document.getElementById('soFullscreen');
    const el = document.getElementById('soFsStimulus');
    const sub = document.getElementById('soFsSub');
    if (!fs || !el || !sub) return;

    const txt = String(stim.text || '');
    fs.style.background = stim.bg || '#020617';
    if (txt.length <= 2) el.style.fontSize = 'clamp(5.5rem, 22vw, 15rem)';
    else if (txt.length <= 6) el.style.fontSize = 'clamp(3.8rem, 15vw, 10.5rem)';
    else el.style.fontSize = 'clamp(2.4rem, 9.5vw, 6.5rem)';

    el.style.color = stim.textColor || '#ffffff';
    el.textContent = txt;

    if (stim.sub) {
      sub.style.display = 'inline-block';
      sub.textContent = stim.sub;
    } else {
      sub.style.display = 'none';
    }
    if (beep && typeof playTone === 'function') playTone(980, 140);
    if (voice && stim.speak && typeof speakArabic === 'function') speakArabic(stim.speak);
  };

  if (typeof JOIN_RX_ROOM !== 'undefined' && JOIN_RX_ROOM) return;

  function injectStyles() {
    if (document.getElementById('perfMentalExtraStyles')) return;
    const st = document.createElement('style');
    st.id = 'perfMentalExtraStyles';
    st.textContent = `
      .so-mode-options-box { background:#0b1220; border:1.5px solid rgba(249,115,22,0.48); border-radius:12px; padding:13px; display:flex; flex-direction:column; gap:11px; animation:fadeIn 0.2s ease; }
      .so-mode-opt-head { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-bottom:1px solid #1e293b; padding-bottom:8px; }
      .so-mode-opt-head b { font-size:13px; color:#facc15; display:flex; align-items:center; gap:7px; }
      .so-mode-pane { display:none; flex-direction:column; gap:10px; }
      .so-mode-pane.active { display:flex; }
      .so-chip-grid { display:flex; flex-wrap:wrap; gap:6px; }
      .so-toggle-chip { display:inline-flex; align-items:center; gap:6px; padding:5px 11px; border-radius:20px; border:1.5px solid #334155; background:#070b12; color:#94a3b8; font-size:12px; font-weight:800; cursor:pointer; transition:0.18s; }
      .so-toggle-chip.active { background:rgba(56,189,248,0.16); border-color:#38bdf8; color:#fff; box-shadow:0 0 10px rgba(56,189,248,0.2); }
      .so-color-del { color:#fca5a5; font-size:11px; margin-right:3px; padding:0 4px; border-radius:50%; font-weight:900; }
      .so-color-del:hover { background:#dc2626; color:#fff; }
      .so-add-color-row { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-top:4px; }
      .so-mini-preview { border-radius:10px; padding:12px; text-align:center; border:1.5px solid #334155; background:#020617; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:78px; transition:0.2s; }
      .so-mini-preview-main { font-size:28px; font-weight:900; line-height:1.15; }
      .so-mini-preview-sub { font-size:12px; font-weight:800; margin-top:5px; background:rgba(0,0,0,0.38); padding:2px 12px; border-radius:999px; color:#fff; }
      .so-check-row { display:flex; gap:14px; flex-wrap:wrap; font-size:12px; font-weight:700; color:#e2e8f0; }
      .so-check-row label { display:flex; align-items:center; gap:6px; cursor:pointer; }
      .so-settings-grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
      .so-timing-box { background:#0b1220; border:1px solid #1f2937; border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:10px; }
      @media (max-width:720px) { .so-settings-grid-3 { grid-template-columns:1fr; } }
    `;
    document.head.appendChild(st);
  }

  function buildUpgradedMentalCardHTML() {
    return `
      <div class="so-card-title">
        <span><i class="fa-solid fa-brain"></i> 1. اختر التمرين وتحكم في جميع أوبشناته</span>
        <button type="button" class="preset-chip" style="border-color:var(--cyan); color:var(--cyan);" onclick="soPreviewSample()">
          <i class="fa-solid fa-eye"></i> معاينة إشارة
        </button>
      </div>

      <div class="so-modes-grid" id="soModesGrid">
        <button type="button" class="so-mode-btn active" data-somode="colors" onclick="setSoMode('colors', this)"><i class="fa-solid fa-palette" style="color:#ef4444;"></i> ألوان</button>
        <button type="button" class="so-mode-btn" data-somode="numbers" onclick="setSoMode('numbers', this)"><i class="fa-solid fa-hashtag" style="color:#38bdf8;"></i> أرقام</button>
        <button type="button" class="so-mode-btn" data-somode="arrows" onclick="setSoMode('arrows', this)"><i class="fa-solid fa-arrows-up-down-left-right" style="color:#10b981;"></i> اتجاهات</button>
        <button type="button" class="so-mode-btn" data-somode="shapes" onclick="setSoMode('shapes', this)"><i class="fa-solid fa-shapes" style="color:#facc15;"></i> أشكال</button>
        <button type="button" class="so-mode-btn" data-somode="stroop" onclick="setSoMode('stroop', this)"><i class="fa-solid fa-eye-low-vision" style="color:#ec4899;"></i> تأثير ستروب</button>
        <button type="button" class="so-mode-btn" data-somode="math" onclick="setSoMode('math', this)"><i class="fa-solid fa-calculator" style="color:#a855f7;"></i> حساب ذهني</button>
        <button type="button" class="so-mode-btn" data-somode="gonogo" onclick="setSoMode('gonogo', this)"><i class="fa-solid fa-traffic-light" style="color:#4ade80;"></i> انطلق/توقف</button>
        <button type="button" class="so-mode-btn" data-somode="dual" onclick="setSoMode('dual', this)"><i class="fa-solid fa-layer-group" style="color:#f97316;"></i> مهمة مزدوجة</button>
      </div>

      <div class="so-mode-options-box">
        <div class="so-mode-opt-head">
          <b id="soActiveModeHeading"><i class="fa-solid fa-sliders"></i> إعدادات تمرين: الألوان</b>
          <label style="font-size:11.5px; color:#cbd5e1; display:inline-flex; align-items:center; gap:5px; cursor:pointer;">
            <input type="checkbox" id="soNoRepeat" checked onchange="soSaveSettings()"> منع تكرار نفس الإشارة متتالية
          </label>
        </div>

        <div id="soColorPaletteSection" style="display:flex; flex-direction:column; gap:7px;">
          <label style="font-size:11.5px; font-weight:800; color:var(--cyan);">الألوان المفعلة (اضغط لتفعيل/إلغاء أي لون أو أضف لوناً مخصصاً):</label>
          <div class="so-chip-grid" id="soColorsRow"></div>
          <div class="so-add-color-row">
            <input type="color" id="soNewColorHex" value="#ec4899" style="width:36px; height:32px; border:1px solid #475569; border-radius:7px; background:transparent; cursor:pointer;">
            <input type="text" id="soNewColorName" class="input-ui" style="flex:1; min-width:130px;" placeholder="اسم لون جديد (مثال: وردي / سماوي / أبيض)">
            <button type="button" class="preset-chip" style="border-color:var(--success); color:#4ade80;" onclick="soAddCustomColor()">
              <i class="fa-solid fa-plus"></i> إضافة لون
            </button>
          </div>
        </div>

        <div class="so-mode-pane active" id="soPane-colors">
          <div class="so-settings-grid">
            <div class="load-field">
              <label>شكل عرض اللون:</label>
              <select id="soColorDisplayStyle" class="input-ui" onchange="soPreviewSample(); soSaveSettings();">
                <option value="bg_with_name" selected>خلفية ملونة بالكامل + اسم اللون</option>
                <option value="bg_only">خلفية ملونة فقط (بدون نص)</option>
                <option value="text_on_dark">اسم اللون ملوناً على خلفية داكنة</option>
              </select>
            </div>
            <div class="load-field">
              <label>تلميح إضافي أسفل اللون (اختياري):</label>
              <input type="text" id="soColorSubHint" class="input-ui" placeholder="مثال: المس القمع المطابق" oninput="soPreviewSample(); soSaveSettings();">
            </div>
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-numbers">
          <div class="so-settings-grid-3">
            <div class="load-field"><label>من رقم:</label><input type="number" id="soNumMin" class="input-ui" value="1" min="0" max="99" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field"><label>إلى رقم:</label><input type="number" id="soNumMax" class="input-ui" value="9" min="1" max="99" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field">
              <label>تصفية الأرقام:</label>
              <select id="soNumFilter" class="input-ui" onchange="soSyncModeSubUI(); soPreviewSample(); soSaveSettings();">
                <option value="all" selected>جميع الأرقام</option>
                <option value="even">زوجية فقط</option>
                <option value="odd">فردية فقط</option>
                <option value="custom">أرقام مخصصة</option>
              </select>
            </div>
          </div>
          <div class="load-field" id="soNumCustomWrap" style="display:none;">
            <label>الأرقام المخصصة (مفصولة بفاصلة):</label>
            <input type="text" id="soNumCustomList" class="input-ui" dir="ltr" value="2, 4, 7, 10, 14" oninput="soPreviewSample(); soSaveSettings();">
          </div>
          <div class="so-settings-grid">
            <div class="load-field">
              <label>خلفية الرقم:</label>
              <select id="soNumBgMode" class="input-ui" onchange="soPreviewSample(); soSaveSettings();">
                <option value="colors" selected>ألوان الأقماع المفعلة</option>
                <option value="dark">خلفية داكنة ثابتة (رقم مضيء)</option>
              </select>
            </div>
            <div class="load-field">
              <label>تلميح أسفل الرقم (اختياري):</label>
              <input type="text" id="soNumSubHint" class="input-ui" placeholder="مثال: اذهب للبوابة بنفس الرقم" oninput="soPreviewSample(); soSaveSettings();">
            </div>
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-arrows">
          <label style="font-size:11.5px; font-weight:800; color:var(--cyan);">الاتجاهات المفعلة:</label>
          <div class="so-chip-grid" id="soArrowsChips">
            <button type="button" class="so-toggle-chip active" data-sym="⬆️" data-name="أمام" onclick="soToggleChip(this,'soArrowsChips',2)">⬆️ أمام</button>
            <button type="button" class="so-toggle-chip active" data-sym="⬇️" data-name="خلف" onclick="soToggleChip(this,'soArrowsChips',2)">⬇️ خلف</button>
            <button type="button" class="so-toggle-chip active" data-sym="⬅️" data-name="يسار" onclick="soToggleChip(this,'soArrowsChips',2)">⬅️ يسار</button>
            <button type="button" class="so-toggle-chip active" data-sym="➡️" data-name="يمين" onclick="soToggleChip(this,'soArrowsChips',2)">➡️ يمين</button>
            <button type="button" class="so-toggle-chip active" data-sym="↗️" data-name="أمام يمين" onclick="soToggleChip(this,'soArrowsChips',2)">↗️ أمام يمين</button>
            <button type="button" class="so-toggle-chip active" data-sym="↖️" data-name="أمام يسار" onclick="soToggleChip(this,'soArrowsChips',2)">↖️ أمام يسار</button>
            <button type="button" class="so-toggle-chip" data-sym="↘️" data-name="خلف يمين" onclick="soToggleChip(this,'soArrowsChips',2)">↘️ خلف يمين</button>
            <button type="button" class="so-toggle-chip" data-sym="↙️" data-name="خلف يسار" onclick="soToggleChip(this,'soArrowsChips',2)">↙️ خلف يسار</button>
          </div>
          <div class="so-check-row">
            <label><input type="checkbox" id="soArrowShowName" checked onchange="soPreviewSample(); soSaveSettings();"> إظهار اسم الاتجاه</label>
            <label><input type="checkbox" id="soArrowReverseMode" onchange="soPreviewSample(); soSaveSettings();"> تحدي العكس (خلفية حمراء = نفّذ عكس السهم!)</label>
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-shapes">
          <label style="font-size:11.5px; font-weight:800; color:var(--cyan);">الأشكال المفعلة:</label>
          <div class="so-chip-grid" id="soShapesChips">
            <button type="button" class="so-toggle-chip active" data-sym="●" data-name="دائرة" onclick="soToggleChip(this,'soShapesChips',2)">● دائرة</button>
            <button type="button" class="so-toggle-chip active" data-sym="▲" data-name="مثلث" onclick="soToggleChip(this,'soShapesChips',2)">▲ مثلث</button>
            <button type="button" class="so-toggle-chip active" data-sym="■" data-name="مربع" onclick="soToggleChip(this,'soShapesChips',2)">■ مربع</button>
            <button type="button" class="so-toggle-chip active" data-sym="★" data-name="نجمة" onclick="soToggleChip(this,'soShapesChips',2)">★ نجمة</button>
            <button type="button" class="so-toggle-chip" data-sym="◆" data-name="معين" onclick="soToggleChip(this,'soShapesChips',2)">◆ معين</button>
            <button type="button" class="so-toggle-chip" data-sym="✚" data-name="زائد" onclick="soToggleChip(this,'soShapesChips',2)">✚ زائد</button>
            <button type="button" class="so-toggle-chip" data-sym="✖" data-name="إكس" onclick="soToggleChip(this,'soShapesChips',2)">✖ إكس</button>
          </div>
          <div class="so-check-row">
            <label><input type="checkbox" id="soShapeShowLabel" checked onchange="soPreviewSample(); soSaveSettings();"> إظهار اسم الشكل واللون أسفله</label>
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-stroop">
          <div class="so-settings-grid">
            <div class="load-field">
              <label>قاعدة الاستجابة:</label>
              <select id="soStroopRule" class="input-ui" onchange="soPreviewSample(); soSaveSettings();">
                <option value="bg_color" selected>لون الخلفية (وتجاهل الكلمة)</option>
                <option value="ink_color">لون الخط على خلفية داكنة (وتجاهل الكلمة)</option>
                <option value="word_text">الكلمة المكتوبة (وتجاهل اللون)</option>
              </select>
            </div>
            <div class="load-field">
              <label>نسبة التعارض:</label>
              <select id="soStroopConflict" class="input-ui" onchange="soPreviewSample(); soSaveSettings();">
                <option value="100" selected>تعارض دائم 100% (أصعب)</option>
                <option value="70">مختلط (70% تعارض / 30% تطابق)</option>
              </select>
            </div>
          </div>
          <div class="so-check-row">
            <label><input type="checkbox" id="soStroopShowHint" checked onchange="soPreviewSample(); soSaveSettings();"> إظهار تلميح القاعدة للاعب</label>
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-math">
          <label style="font-size:11.5px; font-weight:800; color:var(--cyan);">العمليات الحسابية المفعلة:</label>
          <div class="so-chip-grid" id="soMathOpsChips">
            <button type="button" class="so-toggle-chip active" data-op="+" onclick="soToggleChip(this,'soMathOpsChips',1)">➕ جمع (+)</button>
            <button type="button" class="so-toggle-chip" data-op="-" onclick="soToggleChip(this,'soMathOpsChips',1)">➖ طرح (-)</button>
            <button type="button" class="so-toggle-chip" data-op="×" onclick="soToggleChip(this,'soMathOpsChips',1)">✖ ضرب (×)</button>
          </div>
          <div class="so-settings-grid-3">
            <div class="load-field"><label>أقل رقم:</label><input type="number" id="soMathMin" class="input-ui" value="1" min="1" max="50" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field"><label>أكبر رقم:</label><input type="number" id="soMathMax" class="input-ui" value="9" min="2" max="50" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field">
              <label>عرض التلميح:</label>
              <select id="soMathShowRule" class="input-ui" onchange="soPreviewSample(); soSaveSettings();">
                <option value="yes" selected>إظهار القاعدة</option>
                <option value="no">إخفاء القاعدة</option>
              </select>
            </div>
          </div>
          <div class="load-field">
            <label>قاعدة الحركة للاعب:</label>
            <input type="text" id="soMathRuleText" class="input-ui" value="زوجي = يمين | فردي = يسار" oninput="soPreviewSample(); soSaveSettings();">
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-gonogo">
          <div class="so-settings-grid-3">
            <div class="load-field"><label>نص الانطلاق:</label><input type="text" id="soGoText" class="input-ui" value="انطلق!" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field"><label>نص التوقف:</label><input type="text" id="soNoGoText" class="input-ui" value="توقف!" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field">
              <label>نسبة الانطلاق:</label>
              <select id="soGoRatio" class="input-ui" onchange="soPreviewSample(); soSaveSettings();">
                <option value="80">80% انطلق / 20% توقف</option>
                <option value="70" selected>70% انطلق / 30% توقف</option>
                <option value="60">60% انطلق / 40% توقف</option>
                <option value="50">50% انطلق / 50% توقف</option>
              </select>
            </div>
          </div>
          <div class="so-settings-grid">
            <div class="load-field"><label>لون الانطلاق:</label><input type="color" id="soGoColor" value="#16a34a" style="width:100%; height:32px; border:1px solid #334155; border-radius:7px; background:transparent; cursor:pointer;" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field"><label>لون التوقف:</label><input type="color" id="soNoGoColor" value="#dc2626" style="width:100%; height:32px; border:1px solid #334155; border-radius:7px; background:transparent; cursor:pointer;" oninput="soPreviewSample(); soSaveSettings();"></div>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <label style="font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:6px; cursor:pointer; color:#fde047;">
              <input type="checkbox" id="soGoThirdEnabled" onchange="soPreviewSample(); soSaveSettings();"> إشارة ثالثة صفراء (دوران/تغيير اتجاه):
            </label>
            <input type="text" id="soGoThirdText" class="input-ui" style="flex:1; min-width:120px;" value="غيّر الاتجاه 🔄" oninput="soPreviewSample(); soSaveSettings();">
          </div>
        </div>

        <div class="so-mode-pane" id="soPane-dual">
          <div class="so-settings-grid">
            <div class="load-field">
              <label>المهمة الأولى (الرئيسية):</label>
              <select id="soDualPrimary" class="input-ui" onchange="soSyncModeSubUI(); soPreviewSample(); soSaveSettings();">
                <option value="num_color" selected>رقم + لون خلفية</option>
                <option value="color_only">لون خلفية فقط</option>
                <option value="shape_color">شكل + لون</option>
                <option value="math_op">معادلة حسابية</option>
              </select>
            </div>
            <div class="load-field">
              <label>المهمة الثانية (الإضافية):</label>
              <select id="soDualSecondary" class="input-ui" onchange="soSyncModeSubUI(); soPreviewSample(); soSaveSettings();">
                <option value="lr" selected>يمين ➡️ / ⬅️ يسار</option>
                <option value="dirs4">4 اتجاهات (أمام/خلف/يمين/يسار)</option>
                <option value="foot">قدم يمنى / قدم يسرى</option>
                <option value="custom_actions">أوامر مهارية مخصصة</option>
              </select>
            </div>
          </div>
          <div class="so-settings-grid" id="soDualNumRangeWrap">
            <div class="load-field"><label>الرقم من:</label><input type="number" id="soDualMin" class="input-ui" value="1" min="0" max="99" oninput="soPreviewSample(); soSaveSettings();"></div>
            <div class="load-field"><label>الرقم إلى:</label><input type="number" id="soDualMax" class="input-ui" value="4" min="1" max="99" oninput="soPreviewSample(); soSaveSettings();"></div>
          </div>
          <div class="load-field" id="soDualCustomWrap" style="display:none;">
            <label>الأوامر المهارية المخصصة (مفصولة بفاصلة):</label>
            <input type="text" id="soDualCustomList" class="input-ui" value="لمسة واحدة, دوران 180°, تمريرة أرضية, تسديد مباشر" oninput="soPreviewSample(); soSaveSettings();">
          </div>
        </div>

        <div class="so-mini-preview" id="soMiniPreview">
          <div class="so-mini-preview-main" id="soMiniPreviewMain">أحمر</div>
          <div class="so-mini-preview-sub" id="soMiniPreviewSub" style="display:none;"></div>
        </div>
      </div>

      <div class="so-timing-box">
        <div style="font-size:12.5px; font-weight:800; color:var(--cyan);"><i class="fa-solid fa-clock"></i> إعدادات الزمن والتكرار والصوت</div>
        <div class="so-settings-grid">
          <div class="load-field">
            <label>طريقة الانتقال للإشارة التالية:</label>
            <select id="soTriggerType" class="input-ui" onchange="soSyncTimingUI(); soSaveSettings();">
              <option value="auto_random" selected>تلقائي بفاصل عشوائي (من - إلى)</option>
              <option value="auto_fixed">تلقائي بفاصل ثابت</option>
              <option value="tap">عند لمس الشاشة (قياس رد الفعل ms)</option>
            </select>
          </div>
          <div class="load-field"><label>عدد التكرارات (الإشارات):</label><input type="number" id="soTotalReps" class="input-ui" value="20" min="3" max="200" oninput="soSaveSettings()"></div>
          <div class="load-field" id="soMinSecWrap"><label id="soMinSecLabel">أقل فاصل زمني (ثانية):</label><input type="number" id="soMinSec" class="input-ui" value="1.5" step="0.1" min="0.3" oninput="soSaveSettings()"></div>
          <div class="load-field" id="soMaxSecWrap"><label>أقصى فاصل زمني (ثانية):</label><input type="number" id="soMaxSec" class="input-ui" value="3.0" step="0.1" min="0.4" oninput="soSaveSettings()"></div>
        </div>

        <div class="so-check-row">
          <label><input type="checkbox" id="soBeepEnabled" checked onchange="soSaveSettings()"> صوت تنبيه (Beep)</label>
          <label><input type="checkbox" id="soVoiceEnabled" onchange="soSaveSettings()"> نطق الإشارة صوتياً (عربي)</label>
          <label><input type="checkbox" id="soDarkGap" checked onchange="soSaveSettings()"> فاصل أسود قصير بين الإشارات</label>
        </div>
      </div>

      <div class="so-stats-strip">
        <div class="so-stat-box"><small>متوسط رد الفعل</small><b id="soAvgMs">-</b></div>
        <div class="so-stat-box"><small>أسرع استجابة</small><b id="soBestMs" style="color:#4ade80;">-</b></div>
        <div class="so-stat-box"><small>إجمالي الاستجابات</small><b id="soRepsDone" style="color:var(--accent);">0</b></div>
      </div>

      <button type="button" class="btn-action" style="width:100%; justify-content:center; padding:13px; font-size:15px; background:linear-gradient(135deg,#ea580c,#f97316);" onclick="startSwitchedOnSingle()">
        <i class="fa-solid fa-play"></i> تشغيل على هذا الجهاز (شاشة كاملة)
      </button>
    `;
  }

  function renderSoColorsRow() {
    const row = document.getElementById('soColorsRow');
    if (!row) return;
    row.innerHTML = soColorsState.map((c, idx) => `
      <button type="button" class="so-color-toggle ${c.active ? 'active' : ''}" onclick="soToggleColorIdx(${idx})">
        <span class="so-swatch" style="background:${c.hex};"></span>
        <span>${escapeHtml(c.name)}</span>
        ${c.custom ? `<span class="so-color-del" title="حذف اللون" onclick="event.stopPropagation(); soRemoveCustomColor(${idx});">×</span>` : ''}
      </button>
    `).join('');
  }

  window.soToggleColorIdx = function (idx) {
    const item = soColorsState[idx];
    if (!item) return;
    const activeCnt = soColorsState.filter(c => c.active).length;
    if (item.active && activeCnt <= 2) {
      if (typeof showToast === 'function') showToast('اترك لونين مفعلين على الأقل');
      return;
    }
    item.active = !item.active;
    renderSoColorsRow();
    soPreviewSample();
    soSaveSettings();
  };

  window.soAddCustomColor = function () {
    const hex = document.getElementById('soNewColorHex').value || '#ec4899';
    const nameInp = document.getElementById('soNewColorName');
    const name = nameInp.value.trim();
    if (!name) return alert('اكتب اسم اللون الجديد أولاً (مثال: وردي أو أبيض).');
    soColorsState.push({ hex, name, active: true, custom: true });
    nameInp.value = '';
    renderSoColorsRow();
    soPreviewSample();
    soSaveSettings();
    if (typeof showToast === 'function') showToast(`تمت إضافة لون "${name}" ✓`);
  };

  window.soRemoveCustomColor = function (idx) {
    const activeCnt = soColorsState.filter(c => c.active).length;
    if (soColorsState[idx]?.active && activeCnt <= 2) return showToast('اترك لونين مفعلين على الأقل');
    soColorsState.splice(idx, 1);
    renderSoColorsRow();
    soPreviewSample();
    soSaveSettings();
  };

  window.soToggleChip = function (btn, containerId, minRequired) {
    const activeBtns = document.querySelectorAll(`#${containerId} .so-toggle-chip.active`);
    if (btn.classList.contains('active') && activeBtns.length <= minRequired) {
      if (typeof showToast === 'function') showToast(`يجب إبقاء ${minRequired} على الأقل مفعل`);
      return;
    }
    btn.classList.toggle('active');
    soPreviewSample();
    soSaveSettings();
  };

  window.soSyncModeSubUI = function () {
    const nf = document.getElementById('soNumFilter')?.value;
    const nw = document.getElementById('soNumCustomWrap');
    if (nw) nw.style.display = nf === 'custom' ? 'flex' : 'none';

    const dp = document.getElementById('soDualPrimary')?.value;
    const ds = document.getElementById('soDualSecondary')?.value;
    const dnr = document.getElementById('soDualNumRangeWrap');
    const dcw = document.getElementById('soDualCustomWrap');
    if (dnr) dnr.style.display = (dp === 'num_color' || dp === 'math_op') ? 'grid' : 'none';
    if (dcw) dcw.style.display = ds === 'custom_actions' ? 'flex' : 'none';
  };

  window.soSyncTimingUI = function () {
    const trig = document.getElementById('soTriggerType')?.value || 'auto_random';
    const minW = document.getElementById('soMinSecWrap');
    const maxW = document.getElementById('soMaxSecWrap');
    const minLbl = document.getElementById('soMinSecLabel');
    if (!minW || !maxW || !minLbl) return;

    if (trig === 'auto_fixed') {
      minW.style.display = 'flex';
      maxW.style.display = 'none';
      minLbl.textContent = 'الفاصل الزمني الثابت (ثانية):';
    } else if (trig === 'tap') {
      minW.style.display = 'flex';
      maxW.style.display = 'none';
      minLbl.textContent = 'تأخير بعد اللمس (بوابات QR - ثانية):';
    } else {
      minW.style.display = 'flex';
      maxW.style.display = 'flex';
      minLbl.textContent = 'أقل فاصل زمني (ثانية):';
    }
  };

  window.getSelectedSoColors = function () {
    const act = soColorsState.filter(c => c.active);
    return act.length ? act : DEFAULT_COLORS.slice(0, 2);
  };

  window.setSoMode = function (mode, btn) {
    soActiveMode = mode;
    document.querySelectorAll('#soModesGrid .so-mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.somode === mode);
    });
    document.querySelectorAll('.so-mode-pane').forEach(p => p.classList.remove('active'));
    const pane = document.getElementById(`soPane-${mode}`);
    if (pane) pane.classList.add('active');

    const head = document.getElementById('soActiveModeHeading');
    if (head) head.innerHTML = `<i class="fa-solid fa-sliders"></i> ${MODE_TITLES[mode] || 'إعدادات التمرين'}`;

    const colSec = document.getElementById('soColorPaletteSection');
    if (colSec) colSec.style.display = COLOR_MODES.has(mode) ? 'flex' : 'none';

    soSyncModeSubUI();
    soPreviewSample();
    soSaveSettings();
  };

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function buildRawStimulus() {
    const cols = getSelectedSoColors();
    const col = pick(cols);

    if (soActiveMode === 'colors') {
      const style = document.getElementById('soColorDisplayStyle')?.value || 'bg_with_name';
      const sub = (document.getElementById('soColorSubHint')?.value || '').trim();
      if (style === 'bg_only') return { bg: col.hex, text: '', textColor: contrastColor(col.hex), sub, speak: col.name };
      if (style === 'text_on_dark') return { bg: '#020617', text: col.name, textColor: col.hex, sub, speak: col.name };
      return { bg: col.hex, text: col.name, textColor: contrastColor(col.hex), sub, speak: col.name };
    }

    if (soActiveMode === 'numbers') {
      const filter = document.getElementById('soNumFilter')?.value || 'all';
      const bgMode = document.getElementById('soNumBgMode')?.value || 'colors';
      const sub = (document.getElementById('soNumSubHint')?.value || '').trim();
      let pool = [];
      if (filter === 'custom') {
        pool = (document.getElementById('soNumCustomList')?.value || '').split(/[،,\s]+/).map(s => s.trim()).filter(Boolean);
      } else {
        let minN = parseInt(document.getElementById('soNumMin')?.value, 10);
        let maxN = parseInt(document.getElementById('soNumMax')?.value, 10);
        if (isNaN(minN)) minN = 1;
        if (isNaN(maxN) || maxN < minN) maxN = minN + 8;
        for (let n = minN; n <= Math.min(minN + 120, maxN); n++) {
          if (filter === 'even' && n % 2 !== 0) continue;
          if (filter === 'odd' && n % 2 === 0) continue;
          pool.push(String(n));
        }
      }
      if (!pool.length) pool = ['1', '2', '3', '4', '5'];
      const chosen = pick(pool);
      const isDark = bgMode === 'dark';
      return {
        bg: isDark ? '#020617' : col.hex,
        text: chosen,
        textColor: isDark ? '#38bdf8' : contrastColor(col.hex),
        sub,
        speak: chosen
      };
    }

    if (soActiveMode === 'arrows') {
      const chips = Array.from(document.querySelectorAll('#soArrowsChips .so-toggle-chip.active'));
      const dirs = chips.length
        ? chips.map(b => ({ sym: b.dataset.sym, name: b.dataset.name }))
        : [{ sym: '➡️', name: 'يمين' }, { sym: '⬅️', name: 'يسار' }];
      const d = pick(dirs);
      const showName = document.getElementById('soArrowShowName')?.checked !== false;
      const revChallenge = !!document.getElementById('soArrowReverseMode')?.checked;
      const isRevNow = revChallenge && Math.random() < 0.35;
      const sub = isRevNow ? `عكس الاتجاه! (${d.name})` : (showName ? d.name : '');
      return {
        bg: isRevNow ? '#991b1b' : '#0f172a',
        text: d.sym,
        textColor: isRevNow ? '#fde047' : '#38bdf8',
        sub,
        speak: isRevNow ? `عكس ${d.name}` : d.name
      };
    }

    if (soActiveMode === 'shapes') {
      const chips = Array.from(document.querySelectorAll('#soShapesChips .so-toggle-chip.active'));
      const shapes = chips.length
        ? chips.map(b => ({ sym: b.dataset.sym, name: b.dataset.name }))
        : [{ sym: '●', name: 'دائرة' }, { sym: '▲', name: 'مثلث' }];
      const sh = pick(shapes);
      const showLbl = document.getElementById('soShapeShowLabel')?.checked !== false;
      return {
        bg: '#020617',
        text: sh.sym,
        textColor: col.hex,
        sub: showLbl ? `${sh.name} ${col.name}` : '',
        speak: `${sh.name} ${col.name}`
      };
    }

    if (soActiveMode === 'stroop') {
      const rule = document.getElementById('soStroopRule')?.value || 'bg_color';
      const conflictPct = parseInt(document.getElementById('soStroopConflict')?.value, 10) || 100;
      const showHint = document.getElementById('soStroopShowHint')?.checked !== false;
      const wordCol = pick(cols);
      let visualCol = wordCol;
      if (cols.length > 1 && Math.random() * 100 < conflictPct) {
        const others = cols.filter(c => c.hex !== wordCol.hex);
        visualCol = pick(others);
      }
      if (rule === 'ink_color') {
        return {
          bg: '#020617',
          text: wordCol.name,
          textColor: visualCol.hex,
          sub: showHint ? 'تفاعل مع لون الخط وتجاهل الكلمة!' : '',
          speak: visualCol.name
        };
      }
      if (rule === 'word_text') {
        return {
          bg: visualCol.hex,
          text: wordCol.name,
          textColor: contrastColor(visualCol.hex),
          sub: showHint ? 'تفاعل مع الكلمة المكتوبة وتجاهل اللون!' : '',
          speak: wordCol.name
        };
      }
      return {
        bg: visualCol.hex,
        text: wordCol.name,
        textColor: contrastColor(visualCol.hex),
        sub: showHint ? 'تفاعل مع لون الخلفية وتجاهل الكلمة!' : '',
        speak: visualCol.name
      };
    }

    if (soActiveMode === 'math') {
      const opBtns = Array.from(document.querySelectorAll('#soMathOpsChips .so-toggle-chip.active'));
      const ops = opBtns.length ? opBtns.map(b => b.dataset.op) : ['+'];
      const op = pick(ops);
      let minN = parseInt(document.getElementById('soMathMin')?.value, 10);
      let maxN = parseInt(document.getElementById('soMathMax')?.value, 10);
      if (isNaN(minN)) minN = 1;
      if (isNaN(maxN) || maxN < minN) maxN = minN + 8;
      let a = Math.floor(Math.random() * (maxN - minN + 1)) + minN;
      let b = Math.floor(Math.random() * (maxN - minN + 1)) + minN;
      if (op === '-' && b > a) { const tmp = a; a = b; b = tmp; }
      const showRule = (document.getElementById('soMathShowRule')?.value || 'yes') === 'yes';
      const ruleTxt = (document.getElementById('soMathRuleText')?.value || '').trim();
      const opSpeak = op === '+' ? 'زائد' : (op === '-' ? 'ناقص' : 'في');
      return {
        bg: '#0f172a',
        text: `${a} ${op} ${b}`,
        textColor: '#facc15',
        sub: showRule ? ruleTxt : '',
        speak: `${a} ${opSpeak} ${b}`
      };
    }

    if (soActiveMode === 'gonogo') {
      const goRatio = parseInt(document.getElementById('soGoRatio')?.value, 10) || 70;
      const goTxt = (document.getElementById('soGoText')?.value || 'انطلق!').trim();
      const noGoTxt = (document.getElementById('soNoGoText')?.value || 'توقف!').trim();
      const goCol = document.getElementById('soGoColor')?.value || '#16a34a';
      const noGoCol = document.getElementById('soNoGoColor')?.value || '#dc2626';
      const thirdOn = !!document.getElementById('soGoThirdEnabled')?.checked;
      const thirdTxt = (document.getElementById('soGoThirdText')?.value || 'غيّر الاتجاه 🔄').trim();

      const roll = Math.random() * 100;
      if (thirdOn && roll < 20) {
        return { bg: '#eab308', text: thirdTxt, textColor: '#070b12', sub: 'إشارة خاصة ⚡', speak: thirdTxt };
      }
      const adjRoll = thirdOn ? ((roll - 20) / 80) * 100 : roll;
      if (adjRoll < goRatio) {
        return { bg: goCol, text: goTxt, textColor: contrastColor(goCol), sub: 'GO ⚡', speak: goTxt };
      }
      return { bg: noGoCol, text: noGoTxt, textColor: contrastColor(noGoCol), sub: 'NO-GO ✋', speak: noGoTxt };
    }

    const dPrim = document.getElementById('soDualPrimary')?.value || 'num_color';
    const dSec = document.getElementById('soDualSecondary')?.value || 'lr';
    let minD = parseInt(document.getElementById('soDualMin')?.value, 10);
    let maxD = parseInt(document.getElementById('soDualMax')?.value, 10);
    if (isNaN(minD)) minD = 1;
    if (isNaN(maxD) || maxD < minD) maxD = minD + 3;

    let secTxt = '';
    if (dSec === 'lr') secTxt = pick(['يمين ➡️', '⬅️ يسار']);
    else if (dSec === 'dirs4') secTxt = pick(['أمام ⬆️', 'خلف ⬇️', 'يمين ➡️', '⬅️ يسار']);
    else if (dSec === 'foot') secTxt = pick(['قدم يمنى 🦶', 'قدم يسرى 🦶']);
    else {
      const list = (document.getElementById('soDualCustomList')?.value || '').split(/[،,]+/).map(s => s.trim()).filter(Boolean);
      secTxt = list.length ? pick(list) : 'لمسة واحدة';
    }

    if (dPrim === 'color_only') {
      return { bg: col.hex, text: col.name, textColor: contrastColor(col.hex), sub: secTxt, speak: `${col.name} ${secTxt}` };
    }
    if (dPrim === 'shape_color') {
      const sh = pick([{ sym: '●', name: 'دائرة' }, { sym: '▲', name: 'مثلث' }, { sym: '■', name: 'مربع' }, { sym: '★', name: 'نجمة' }]);
      return { bg: '#020617', text: sh.sym, textColor: col.hex, sub: `${sh.name} ${col.name} + ${secTxt}`, speak: `${sh.name} ${col.name}` };
    }
    if (dPrim === 'math_op') {
      const a = Math.floor(Math.random() * (maxD - minD + 1)) + minD;
      const b = Math.floor(Math.random() * (maxD - minD + 1)) + minD;
      return { bg: col.hex, text: `${a} + ${b}`, textColor: contrastColor(col.hex), sub: `${col.name} + ${secTxt}`, speak: `${a} زائد ${b}` };
    }
    const num = Math.floor(Math.random() * (maxD - minD + 1)) + minD;
    return { bg: col.hex, text: String(num), textColor: contrastColor(col.hex), sub: `${col.name} + ${secTxt}`, speak: `${col.name} ${num}` };
  }

  window.generateStimulus = function () {
    const noRep = document.getElementById('soNoRepeat')?.checked !== false;
    let stim = buildRawStimulus();
    if (noRep && lastStimSignature) {
      for (let i = 0; i < 8; i++) {
        const sig = `${stim.bg}|${stim.text}|${stim.sub}`;
        if (sig !== lastStimSignature) break;
        stim = buildRawStimulus();
      }
    }
    lastStimSignature = `${stim.bg}|${stim.text}|${stim.sub}`;
    return stim;
  };

  window.soPreviewSample = function () {
    const box = document.getElementById('soMiniPreview');
    const main = document.getElementById('soMiniPreviewMain');
    const sub = document.getElementById('soMiniPreviewSub');
    if (!box || !main || !sub) return;
    const stim = generateStimulus();
    box.style.background = stim.bg || '#020617';
    main.style.color = stim.textColor || '#ffffff';
    main.textContent = stim.text || '—';
    if (stim.sub) {
      sub.style.display = 'inline-block';
      sub.textContent = stim.sub;
    } else {
      sub.style.display = 'none';
    }
  };

  function getNextAutoDelayMs() {
    const trig = document.getElementById('soTriggerType')?.value || 'auto_random';
    const minS = Math.max(0.3, parseFloat(document.getElementById('soMinSec')?.value) || 1.5);
    if (trig === 'auto_fixed') return minS * 1000;
    const maxS = Math.max(minS, parseFloat(document.getElementById('soMaxSec')?.value) || 3.0);
    return (minS + Math.random() * (maxS - minS)) * 1000;
  }

  window.nextSingleStimulus = function () {
    if (!soRunningSingle) return;
    if (soCurrentRep >= soTargetReps) {
      if (typeof playTone === 'function') playTone(1300, 380);
      document.getElementById('soFullscreen').style.background = '#0f172a';
      document.getElementById('soFsStimulus').style.fontSize = 'clamp(2.5rem, 8vw, 5rem)';
      document.getElementById('soFsStimulus').style.color = '#4ade80';
      document.getElementById('soFsStimulus').textContent = 'أحسنت! انتهت الجولة ✓';
      const avg = soReactionTimes.length ? Math.round(soReactionTimes.reduce((a, b) => a + b, 0) / soReactionTimes.length) : 0;
      document.getElementById('soFsSub').style.display = avg ? 'inline-block' : 'none';
      document.getElementById('soFsSub').textContent = avg ? `متوسط رد الفعل: ${avg} ms` : '';
      soRunningSingle = false;
      if (typeof updateSoStatsUI === 'function') updateSoStatsUI();
      return;
    }

    const darkGap = document.getElementById('soDarkGap')?.checked;
    const fire = () => {
      if (!soRunningSingle) return;
      soCurrentRep++;
      document.getElementById('soFsCounter').textContent = `${soCurrentRep} / ${soTargetReps}`;
      renderStimulusOnFullscreen(
        generateStimulus(),
        document.getElementById('soBeepEnabled')?.checked,
        document.getElementById('soVoiceEnabled')?.checked
      );
      soStimulusShownAt = performance.now();
      const trig = document.getElementById('soTriggerType')?.value || 'auto_random';
      if (trig !== 'tap') {
        soTimerId = setTimeout(nextSingleStimulus, getNextAutoDelayMs());
      }
    };

    if (darkGap && soCurrentRep > 0) {
      document.getElementById('soFullscreen').style.background = '#020617';
      document.getElementById('soFsStimulus').textContent = '';
      document.getElementById('soFsSub').style.display = 'none';
      soTimerId = setTimeout(fire, 260);
    } else {
      fire();
    }
  };

  window.sendNextMultiCommand = async function () {
    if (!masterRoomId) return;
    const stationIds = Object.keys(connectedStations);
    if (!stationIds.length) {
      if (multiSessionRunning && typeof toggleMultiPhoneSession === 'function') toggleMultiPhoneSession();
      return alert('لا توجد تليفونات متصلة بالغرفة بعد! امسح الـ QR أولاً.');
    }
    const targetReps = Math.max(3, parseInt(document.getElementById('soTotalReps')?.value, 10) || 20);
    if (multiSessionRunning && multiRepCounter >= targetReps) {
      if (typeof toggleMultiPhoneSession === 'function') toggleMultiPhoneSession();
      await db.collection('reaction_rooms').doc(masterRoomId).update({
        activeCommand: { cmdId: 'stop_' + Date.now(), action: 'STOP' }
      });
      if (typeof showToast === 'function') showToast('انتهت جولة التليفونات بنجاح ✓');
      return;
    }

    multiRepCounter++;
    const pattern = document.getElementById('qrSyncPattern')?.value || 'random_gate';
    const cmdId = 'cmd_' + Date.now() + '_' + multiRepCounter;
    multiLastCmdId = cmdId;
    let targetStation = 'ALL', decoyForOthers = false, stim = generateStimulus();

    if (pattern === 'random_gate') {
      targetStation = stationIds[Math.floor(Math.random() * stationIds.length)];
    } else if (pattern === 'split_decoy') {
      targetStation = stationIds[Math.floor(Math.random() * stationIds.length)];
      decoyForOthers = true;
      stim = { bg: '#16a34a', text: '✔ انطلق', textColor: '#ffffff', sub: 'البوابة الصحيحة', speak: 'انطلق' };
    }

    if (typeof renderConnectedStations === 'function') renderConnectedStations(targetStation);
    await db.collection('reaction_rooms').doc(masterRoomId).update({
      activeCommand: {
        cmdId,
        targetStation,
        decoyForOthers,
        stimulus: stim,
        repNum: multiRepCounter,
        beep: document.getElementById('soBeepEnabled')?.checked,
        voice: document.getElementById('soVoiceEnabled')?.checked
      }
    });

    const trig = document.getElementById('soTriggerType')?.value || 'auto_random';
    if (multiSessionRunning && trig !== 'tap') {
      multiTimerId = setTimeout(sendNextMultiCommand, Math.max(400, getNextAutoDelayMs()));
    }
  };

  const SAVED_VALUE_IDS = [
    'soColorDisplayStyle', 'soColorSubHint', 'soNumMin', 'soNumMax', 'soNumFilter',
    'soNumCustomList', 'soNumBgMode', 'soNumSubHint', 'soStroopRule', 'soStroopConflict',
    'soMathMin', 'soMathMax', 'soMathShowRule', 'soMathRuleText', 'soGoText', 'soNoGoText',
    'soGoRatio', 'soGoColor', 'soNoGoColor', 'soGoThirdText', 'soDualPrimary', 'soDualSecondary',
    'soDualMin', 'soDualMax', 'soDualCustomList', 'soTriggerType', 'soTotalReps', 'soMinSec', 'soMaxSec'
  ];
  const SAVED_CHECK_IDS = [
    'soNoRepeat', 'soArrowShowName', 'soArrowReverseMode', 'soShapeShowLabel',
    'soStroopShowHint', 'soGoThirdEnabled', 'soBeepEnabled', 'soVoiceEnabled', 'soDarkGap'
  ];

  window.soSaveSettings = function () {
    try {
      const vals = {}, checks = {};
      SAVED_VALUE_IDS.forEach(id => { const el = document.getElementById(id); if (el) vals[id] = el.value; });
      SAVED_CHECK_IDS.forEach(id => { const el = document.getElementById(id); if (el) checks[id] = el.checked; });
      const activeArrows = Array.from(document.querySelectorAll('#soArrowsChips .so-toggle-chip.active')).map(b => b.dataset.sym);
      const activeShapes = Array.from(document.querySelectorAll('#soShapesChips .so-toggle-chip.active')).map(b => b.dataset.sym);
      const activeOps = Array.from(document.querySelectorAll('#soMathOpsChips .so-toggle-chip.active')).map(b => b.dataset.op);

      localStorage.setItem(SO_STORAGE_KEY, JSON.stringify({
        mode: soActiveMode,
        colors: soColorsState,
        vals,
        checks,
        activeArrows,
        activeShapes,
        activeOps
      }));
    } catch (e) {}
  };

  function restoreSoSettings() {
    try {
      const raw = localStorage.getItem(SO_STORAGE_KEY);
      if (!raw) return;
      const cfg = JSON.parse(raw);
      if (Array.isArray(cfg.colors) && cfg.colors.length >= 2) soColorsState = cfg.colors;
      renderSoColorsRow();

      if (cfg.vals) {
        Object.entries(cfg.vals).forEach(([id, v]) => {
          const el = document.getElementById(id);
          if (el && v !== undefined) el.value = v;
        });
      }
      if (cfg.checks) {
        Object.entries(cfg.checks).forEach(([id, v]) => {
          const el = document.getElementById(id);
          if (el && typeof v === 'boolean') el.checked = v;
        });
      }
      if (Array.isArray(cfg.activeArrows) && cfg.activeArrows.length >= 2) {
        document.querySelectorAll('#soArrowsChips .so-toggle-chip').forEach(b => b.classList.toggle('active', cfg.activeArrows.includes(b.dataset.sym)));
      }
      if (Array.isArray(cfg.activeShapes) && cfg.activeShapes.length >= 2) {
        document.querySelectorAll('#soShapesChips .so-toggle-chip').forEach(b => b.classList.toggle('active', cfg.activeShapes.includes(b.dataset.sym)));
      }
      if (Array.isArray(cfg.activeOps) && cfg.activeOps.length >= 1) {
        document.querySelectorAll('#soMathOpsChips .so-toggle-chip').forEach(b => b.classList.toggle('active', cfg.activeOps.includes(b.dataset.op)));
      }
      if (cfg.mode && MODE_TITLES[cfg.mode]) soActiveMode = cfg.mode;
    } catch (e) {}
  }

  function mountPerfMentalUpgrade() {
    injectStyles();
    const firstCard = document.querySelector('#switchedonTab .so-layout .so-card');
    if (!firstCard) return;

    firstCard.innerHTML = buildUpgradedMentalCardHTML();
    renderSoColorsRow();
    restoreSoSettings();
    setSoMode(soActiveMode);
    soSyncTimingUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPerfMentalUpgrade);
  } else {
    mountPerfMentalUpgrade();
  }
})();