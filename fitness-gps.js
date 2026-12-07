// Ziada Analysis - Fitness Coach: High-Accuracy Camera GPS & AI Auto-Tracker (Homography + Color/Velocity Tracking)
(function () {
  if (!window.FitnessApp || (typeof FIT_JOIN_ROOM !== 'undefined' && FIT_JOIN_ROOM)) return;
  const { state, escapeHtml, showToast, onUpdate, printReport } = window.FitnessApp;

  let tfLoaded = false;
  let cocoModel = null;
  let videoUrl = null;
  let calibPts = []; // 4 normalized points [{x,y}] on video: TL, TR, BR, BL
  let fieldW = 20;   // meters (horizontal in video)
  let fieldL = 20;   // meters (depth in video)
  let H = null;      // 3x3 Homography matrix
  let isTracking = false;
  let stopTrackingReq = false;
  let tracks = [];   // [{ id, name, colorRgb, points:[{x,y,t,spd}], distM, hsrM, sprintM, maxSpd, lastX, lastY, vx, vy, lastT }]
  let selectedTrackId = 'ALL';

  // ==========================================
  // 1. محرك Homography (تحويل بكسل الفيديو لأمتار حقيقية)
  // ==========================================
  function solveLinear8(A, b) {
    const n = 8;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let i = 0; i < n; i++) {
      let maxR = i;
      for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[maxR][i])) maxR = k;
      [M[i], M[maxR]] = [M[maxR], M[i]];
      if (Math.abs(M[i][i]) < 1e-12) return null;
      for (let k = i + 1; k < n; k++) {
        const f = M[k][i] / M[i][i];
        for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = M[i][n];
      for (let j = i + 1; j < n; j++) sum -= M[i][j] * x[j];
      x[i] = sum / M[i][i];
    }
    return x;
  }

  function computeHomography(srcPts, W, L) {
    if (srcPts.length !== 4) return null;
    const dst = [{ u: 0, v: 0 }, { u: W, v: 0 }, { u: W, v: L }, { u: 0, v: L }];
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const x = srcPts[i].x, y = srcPts[i].y, u = dst[i].u, v = dst[i].v;
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const h = solveLinear8(A, b);
    if (!h) return null;
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }

  function projectToMeters(nx, ny) {
    if (!H) return null;
    const w = H[6] * nx + H[7] * ny + H[8];
    if (Math.abs(w) < 1e-9) return null;
    return {
      x: (H[0] * nx + H[1] * ny + H[2]) / w,
      y: (H[3] * nx + H[4] * ny + H[5]) / w
    };
  }

  // ==========================================
  // 2. تحميل الذكاء الاصطناعي (TensorFlow.js + COCO-SSD)
  // ==========================================
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[src="${src}"]`)) return res();
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('تعذر تحميل: ' + src));
      document.head.appendChild(s);
    });
  }

  async function ensureAiModel(baseModel = 'mobilenet_v2') {
    const statusEl = document.getElementById('gpsStatusText');
    if (!tfLoaded) {
      if (statusEl) statusEl.textContent = 'جاري تحميل محرك الذكاء الاصطناعي (لأول مرة فقط)...';
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.17.0/dist/tf.min.js');
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      tfLoaded = true;
    }
    if (!cocoModel || cocoModel._baseName !== baseModel) {
      if (statusEl) statusEl.textContent = 'جاري تهيئة نموذج كشف اللاعبين عالي الدقة...';
      cocoModel = await window.cocoSsd.load({ base: baseModel });
      cocoModel._baseName = baseModel;
    }
    return cocoModel;
  }

  // استخراج متوسط لون تيشيرت اللاعب من منتصف الصندوق لزيادة دقة التتبع
  function sampleTorsoColor(ctx, bbox, cw, ch) {
    try {
      const [bx, by, bw, bh] = bbox;
      const sx = Math.max(0, Math.floor(bx + bw * 0.28));
      const sy = Math.max(0, Math.floor(by + bh * 0.22));
      const sw = Math.max(2, Math.min(cw - sx, Math.floor(bw * 0.44)));
      const sh = Math.max(2, Math.min(ch - sy, Math.floor(bh * 0.32)));
      const data = ctx.getImageData(sx, sy, sw, sh).data;
      let r = 0, g = 0, b = 0, cnt = 0;
      for (let i = 0; i < data.length; i += 16) {
        r += data[i]; g += data[i + 1]; b += data[i + 2]; cnt++;
      }
      return cnt ? [Math.round(r / cnt), Math.round(g / cnt), Math.round(b / cnt)] : [200, 200, 200];
    } catch (e) {
      return [200, 200, 200];
    }
  }

  function colorDistance(c1, c2) {
    return Math.hypot(c1[0] - c2[0], c1[1] - c2[1], c1[2] - c2[2]) / 441; // 0..1
  }

  // ==========================================
  // 3. بناء واجهة تابة الـ GPS بالكاميرا
  // ==========================================
  function renderGpsTab() {
    const tab = document.getElementById('gpsTab');
    if (!tab) return;
    if (tab.dataset.mounted === '1') {
      renderTracksTable();
      drawHeatmap();
      return;
    }
    tab.dataset.mounted = '1';

    tab.innerHTML = `
      <div class="fit-grid-2">
        <!-- العمود الأيمن: الفيديو والمعايرة والتشغيل -->
        <div class="fit-card">
          <div class="fit-card-title">
            <span><i class="fa-solid fa-satellite-dish" style="color:var(--cyan);"></i> 1. رفع الفيديو ومعايرة الملعب (4 زوايا)</span>
            <label class="btn-action" style="padding:6px 12px; font-size:12px; cursor:pointer;">
              <i class="fa-solid fa-upload"></i> رفع فيديو من كاميرا ثابتة
              <input type="file" id="gpsVideoInput" accept="video/*" style="display:none;" onchange="FitGps.loadVideo(event)">
            </label>
          </div>

          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <span style="font-size:11.5px; font-weight:800; color:var(--accent);">أبعاد جاهزة:</span>
            <button type="button" class="btn-chip" onclick="FitGps.setDims(20, 20)">مربع 20×20م</button>
            <button type="button" class="btn-chip" onclick="FitGps.setDims(40.3, 16.5)">منطقة الـ 18 (40.3×16.5م)</button>
            <button type="button" class="btn-chip" onclick="FitGps.setDims(68, 52.5)">نصف ملعب (68×52.5م)</button>
            <button type="button" class="btn-chip" style="color:#fca5a5;" onclick="FitGps.resetCalibration()"><i class="fa-solid fa-rotate-left"></i> إعادة النقط</button>
          </div>

          <div class="form-row-4">
            <div class="field-box"><label>العرض الحقيقي (متر):</label><input type="number" step="0.5" id="gpsFieldW" class="input-ui" value="${fieldW}" oninput="FitGps.updateDimsFromInputs()"></div>
            <div class="field-box"><label>الطول/العمق (متر):</label><input type="number" step="0.5" id="gpsFieldL" class="input-ui" value="${fieldL}" oninput="FitGps.updateDimsFromInputs()"></div>
            <div class="field-box">
              <label>معدل المسح (FPS):</label>
              <select id="gpsSampleFps" class="input-ui">
                <option value="3">3 فريم/ث (سريع)</option>
                <option value="4" selected>4 فريم/ث (متوازن ودقيق)</option>
                <option value="5">5 فريم/ث (دقة قصوى)</option>
              </select>
            </div>
            <div class="field-box">
              <label>دقة الذكاء الاصطناعي:</label>
              <select id="gpsModelSelect" class="input-ui">
                <option value="mobilenet_v2" selected>عالية جداً (أدق)</option>
                <option value="lite_mobilenet_v2">متوسطة (أسرع)</option>
              </select>
            </div>
          </div>

          <div style="position:relative; width:100%; background:#000; border-radius:10px; overflow:hidden; border:1.5px solid #334155; min-height:280px; display:flex; align-items:center; justify-content:center;">
            <video id="gpsVideo" playsinline muted style="width:100%; max-height:46vh; display:block;"></video>
            <canvas id="gpsOverlayCanvas" style="position:absolute; inset:0; width:100%; height:100%; cursor:crosshair;"></canvas>
            <div id="gpsEmptyHint" style="position:absolute; color:#94a3b8; font-size:13px; font-weight:700; text-align:center; padding:16px; pointer-events:none;">
              ارفع فيديو مصوّر من زاوية عالية وكاميرا ثابتة، ثم اضغط 4 زوايا على أرض الملعب:<br>
              <b style="color:var(--accent);">1) أعلى يسار ← 2) أعلى يمين ← 3) أسفل يمين ← 4) أسفل يسار</b>
            </div>
          </div>

          <div style="background:#0b1220; border:1px solid #1e293b; border-radius:9px; padding:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <span id="gpsStatusText" style="font-size:12px; font-weight:800; color:var(--cyan);">في انتظار رفع الفيديو وتحديد الـ 4 نقط...</span>
              <b id="gpsPctText" style="font-size:12.5px; color:#4ade80;">0%</b>
            </div>
            <div style="width:100%; height:8px; background:#1f2937; border-radius:999px; overflow:hidden;">
              <div id="gpsProgressBar" style="width:0%; height:100%; background:linear-gradient(90deg,#10b981,#38bdf8); transition:width 0.15s;"></div>
            </div>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="gpsStartBtn" class="btn-action" style="flex:1;" onclick="FitGps.startAutoTracking()">
              <i class="fa-solid fa-robot"></i> بدء التتبع التلقائي الدقيق (AI)
            </button>
            <button type="button" id="gpsStopBtn" class="btn-chip" style="display:none; border-color:var(--danger); color:#fca5a5;" onclick="FitGps.stopTracking()">
              <i class="fa-solid fa-stop"></i> إيقاف
            </button>
          </div>
        </div>

        <!-- العمود الأيسر: الخريطة الحرارية والنتائج -->
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-fire" style="color:var(--accent);"></i> 2. الخريطة الحرارية ومسار التحرك (Heat Map)</span>
              <select id="gpsHeatmapSelect" class="input-ui" style="width:165px;" onchange="FitGps.selectHeatmapTrack(this.value)">
                <option value="ALL">الفريق بالكامل</option>
              </select>
            </div>
            <canvas id="gpsHeatmapCanvas" width="600" height="380" style="width:100%; height:auto; border-radius:10px; border:2px solid #15803d; background:#15803d;"></canvas>
          </div>

          <div class="fit-card">
            <div class="fit-card-title">
              <span><i class="fa-solid fa-table"></i> 3. أرقام المسافات والسرعات المستخرجة</span>
              <button type="button" class="btn-chip" style="border-color:var(--accent); color:var(--accent);" onclick="FitGps.exportGpsPDF()">
                <i class="fa-solid fa-file-pdf"></i> تقرير GPS PDF
              </button>
            </div>

            <!-- أداة دمج مسارين في حالة تقاطع لاعبين -->
            <div id="gpsMergeBar" style="display:none; gap:6px; flex-wrap:wrap; align-items:center; background:#0b1220; padding:8px 10px; border-radius:8px; border:1px dashed #475569;">
              <span style="font-size:11.5px; font-weight:800; color:var(--cyan);">دمج مسارين لنفس اللاعب:</span>
              <select id="gpsMergeA" class="input-ui" style="width:115px;"></select>
              <span style="font-size:12px;">+</span>
              <select id="gpsMergeB" class="input-ui" style="width:115px;"></select>
              <button type="button" class="btn-chip" style="border-color:var(--primary); color:var(--primary);" onclick="FitGps.mergeSelectedTracks()">دمج ✓</button>
            </div>

            <div class="data-table-wrap">
              <table class="data-table" style="min-width:540px;">
                <thead>
                  <tr><th>اللون</th><th>اللاعب</th><th>المسافة (م)</th><th>أقصى سرعة</th><th>جري سريع HSR</th><th>سبرنت</th><th>حذف</th></tr>
                </thead>
                <tbody id="gpsTracksBody">
                  <tr><td colspan="7" style="color:var(--text-muted); padding:16px;">ستظهر نتائج اللاعبين هنا تلقائياً بعد تشغيل التتبع.</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    const overlay = document.getElementById('gpsOverlayCanvas');
    overlay.addEventListener('click', handleOverlayClick);
    drawHeatmap();
  }

  function syncOverlaySize() {
    const v = document.getElementById('gpsVideo');
    const c = document.getElementById('gpsOverlayCanvas');
    if (!v || !c) return;
    const r = v.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      c.width = Math.round(r.width);
      c.height = Math.round(r.height);
      drawCalibrationOverlay();
    }
  }

  function handleOverlayClick(e) {
    if (isTracking) return;
    const v = document.getElementById('gpsVideo');
    if (!v || !v.src) return showToast('ارفع الفيديو أولاً قبل تحديد النقط');
    if (calibPts.length >= 4) return showToast('تم تحديد الـ 4 نقط بالفعل — اضغط «إعادة النقط» للتعديل');

    const c = document.getElementById('gpsOverlayCanvas');
    const r = c.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    calibPts.push({ x: nx, y: ny });

    if (calibPts.length === 4) {
      H = computeHomography(calibPts, fieldW, fieldL);
      document.getElementById('gpsStatusText').textContent = H
        ? `✓ تم معايرة الملعب (${fieldW}م × ${fieldL}م) بنجاح — اضغط «بدء التتبع التلقائي»`
        : 'النقط غير صالحة، أعد تحديد الـ 4 زوايا بترتيب دائري.';
    } else {
      document.getElementById('gpsStatusText').textContent = `تم تحديد ${calibPts.length} من 4 زوايا...`;
    }
    drawCalibrationOverlay();
  }

  function drawCalibrationOverlay(detections = []) {
    const c = document.getElementById('gpsOverlayCanvas');
    if (!c || !c.width || !c.height) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    if (calibPts.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      calibPts.forEach((p, i) => {
        const px = p.x * c.width, py = p.y * c.height;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      if (calibPts.length === 4) {
        ctx.closePath();
        ctx.fillStyle = 'rgba(250,204,21,0.12)';
        ctx.fill();
      }
      ctx.stroke();

      calibPts.forEach((p, i) => {
        const px = p.x * c.width, py = p.y * c.height;
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#070b12'; ctx.font = '900 11px Cairo, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), px, py);
      });
      ctx.restore();
    }

    // رسم مربعات اللاعبين المكتشفين أثناء التتبع
    detections.forEach(d => {
      const [bx, by, bw, bh] = d.normBox;
      ctx.save();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx * c.width, by * c.height, bw * c.width, bh * c.height);
      ctx.fillStyle = 'rgba(7,11,18,0.82)';
      ctx.fillRect(bx * c.width, Math.max(0, by * c.height - 18), 54, 18);
      ctx.fillStyle = '#4ade80';
      ctx.font = '800 11px Cairo, Arial';
      ctx.fillText(`#${d.trackId}`, bx * c.width + 6, Math.max(12, by * c.height - 5));
      ctx.restore();
    });
  }

  function renderTracksTable() {
    const tbody = document.getElementById('gpsTracksBody');
    const sel = document.getElementById('gpsHeatmapSelect');
    const mBar = document.getElementById('gpsMergeBar');
    const mA = document.getElementById('gpsMergeA');
    const mB = document.getElementById('gpsMergeB');
    if (!tbody || !sel) return;

    const validTracks = tracks.filter(t => t.points.length >= 3);
    sel.innerHTML = `<option value="ALL">الفريق بالكامل (${validTracks.length})</option>` +
      validTracks.map(t => `<option value="${t.id}" ${selectedTrackId === String(t.id) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('');

    if (validTracks.length >= 2 && mBar && mA && mB) {
      mBar.style.display = 'flex';
      const opts = validTracks.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
      mA.innerHTML = opts; mB.innerHTML = opts;
      if (validTracks.length >= 2) mB.selectedIndex = 1;
    } else if (mBar) {
      mBar.style.display = 'none';
    }

    if (!validTracks.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:var(--text-muted); padding:16px;">لا توجد مسارات مكتشفة بعد.</td></tr>';
      return;
    }

    tbody.innerHTML = validTracks.map(t => {
      const rgb = `rgb(${t.colorRgb[0]},${t.colorRgb[1]},${t.colorRgb[2]})`;
      return `
        <tr>
          <td><span style="display:inline-block; width:16px; height:16px; border-radius:50%; background:${rgb}; border:2px solid #fff;"></span></td>
          <td><input type="text" class="input-ui" style="min-width:95px;" value="${escapeHtml(t.name)}" oninput="FitGps.renameTrack(${t.id}, this.value)"></td>
          <td style="font-weight:900; color:#4ade80; font-size:13.5px;">${Math.round(t.distM)} م</td>
          <td style="font-weight:800; color:var(--cyan); direction:ltr;">${t.maxSpd.toFixed(1)} km/h</td>
          <td style="color:var(--accent); font-weight:800;">${Math.round(t.hsrM)} م</td>
          <td style="color:#f87171; font-weight:800;">${Math.round(t.sprintM)} م</td>
          <td><button type="button" class="btn-chip" style="color:#fca5a5; padding:3px 7px;" onclick="FitGps.deleteTrack(${t.id})"><i class="fa-solid fa-trash"></i></button></td>
        </tr>
      `;
    }).join('');
  }

  function drawHeatmap() {
    const c = document.getElementById('gpsHeatmapCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, Hc = c.height, pad = 22;

    // رسم أرضية الملعب
    ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, W, Hc);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, i * (Hc / 10), W, Hc / 10);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, W - pad * 2, Hc - pad * 2);
    ctx.beginPath(); ctx.moveTo(W / 2, pad); ctx.lineTo(W / 2, Hc - pad); ctx.stroke();

    const list = selectedTrackId === 'ALL'
      ? tracks.filter(t => t.points.length >= 3)
      : tracks.filter(t => String(t.id) === String(selectedTrackId));

    list.forEach(t => {
      // رسم المسار الخطي الخفيف إذا كان لاعب واحد محدد
      if (selectedTrackId !== 'ALL' && t.points.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        t.points.forEach((pt, idx) => {
          const px = pad + Math.max(0, Math.min(1, pt.x / fieldW)) * (W - pad * 2);
          const py = pad + Math.max(0, Math.min(1, pt.y / fieldL)) * (Hc - pad * 2);
          if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.restore();
      }

      // رسم نقاط الحرارة
      t.points.forEach(pt => {
        const px = pad + Math.max(0, Math.min(1, pt.x / fieldW)) * (W - pad * 2);
        const py = pad + Math.max(0, Math.min(1, pt.y / fieldL)) * (Hc - pad * 2);
        const r = 20;
        const g = ctx.createRadialGradient(px, py, 2, px, py, r);
        g.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
        g.addColorStop(0.5, 'rgba(245, 158, 11, 0.16)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      });
    });

    ctx.fillStyle = 'rgba(7,11,18,0.75)';
    ctx.fillRect(pad + 6, Hc - pad - 24, 150, 20);
    ctx.fillStyle = '#facc15'; ctx.font = '800 11px Cairo, Arial'; ctx.textAlign = 'left';
    ctx.fillText(`الأبعاد: ${fieldW}م × ${fieldL}م`, pad + 14, Hc - pad - 10);
  }

  // ==========================================
  // 4. تشغيل التتبع التلقائي الدقيق فريم بفريم
  // ==========================================
  async function startAutoTracking() {
    const v = document.getElementById('gpsVideo');
    if (!v || !v.src || !v.duration) return alert('ارفع الفيديو أولاً!');
    if (!H || calibPts.length !== 4) return alert('حدّد الـ 4 زوايا على أرض الملعب أولاً للمعايرة الدقيقة!');
    if (isTracking) return;

    const baseModel = document.getElementById('gpsModelSelect')?.value || 'mobilenet_v2';
    const sampleFps = parseInt(document.getElementById('gpsSampleFps')?.value, 10) || 4;
    const stepSec = 1 / sampleFps;

    isTracking = true;
    stopTrackingReq = false;
    tracks = [];
    selectedTrackId = 'ALL';
    let nextTrackId = 1;

    document.getElementById('gpsStartBtn').style.display = 'none';
    document.getElementById('gpsStopBtn').style.display = 'inline-flex';
    const statusEl = document.getElementById('gpsStatusText');
    const pctEl = document.getElementById('gpsPctText');
    const barEl = document.getElementById('gpsProgressBar');

    try {
      const model = await ensureAiModel(baseModel);

      // لوحة مساعدة بحجم الفيديو الفعلي لاستخراج لون التيشيرت بدقة
      const workC = document.createElement('canvas');
      workC.width = Math.min(960, v.videoWidth || 640);
      workC.height = Math.round(workC.width * ((v.videoHeight || 360) / (v.videoWidth || 640)));
      const workCtx = workC.getContext('2d', { willReadFrequently: true });

      const seekTo = (t) => new Promise(res => {
        const onSeeked = () => { v.removeEventListener('seeked', onSeeked); res(); };
        v.addEventListener('seeked', onSeeked);
        v.currentTime = Math.min(v.duration, t);
      });

      const totalSteps = Math.floor(v.duration / stepSec);
      statusEl.textContent = 'جاري تتبع اللاعبين وحساب المسافات والسرعات...';

      for (let s = 0; s <= totalSteps; s++) {
        if (stopTrackingReq) break;
        const curT = s * stepSec;
        await seekTo(curT);

        workCtx.drawImage(v, 0, 0, workC.width, workC.height);
        const preds = await model.detect(workC, 25, 0.32);

        const dets = [];
        for (const p of preds) {
          if (p.class !== 'person') continue;
          const [bx, by, bw, bh] = p.bbox;
          const footNx = (bx + bw / 2) / workC.width;
          const footNy = (by + bh) / workC.height;
          const m = projectToMeters(footNx, footNy);
          if (!m) continue;
          // استبعاد أي شخص خارج حدود الملعب المعاير (بهامش 2 متر)
          if (m.x < -2 || m.x > fieldW + 2 || m.y < -2 || m.y > fieldL + 2) continue;

          dets.push({
            mx: m.x,
            my: m.y,
            color: sampleTorsoColor(workCtx, p.bbox, workC.width, workC.height),
            normBox: [bx / workC.width, by / workC.height, bw / workC.width, bh / workC.height]
          });
        }

        // مطابقة ذكية بين الاكتشافات والمسارات النشطة (المسافة المتوقعة + لون التيشيرت)
        const usedTrackIds = new Set();
        const drawnDets = [];

        for (const d of dets) {
          let bestTrack = null;
          let bestCost = Infinity;

          for (const tr of tracks) {
            if (usedTrackIds.has(tr.id)) continue;
            const dt = curT - tr.lastT;
            if (dt <= 0 || dt > 3.0) continue; // لو اختفى أكتر من 3 ثوانٍ

            const predX = tr.lastX + tr.vx * Math.min(dt, 0.5);
            const predY = tr.lastY + tr.vy * Math.min(dt, 0.5);
            const distM = Math.hypot(d.mx - predX, d.my - predY);
            const maxAllowed = 11.0 * dt + 1.4; // أقصى إزاحة ممكنة للاعب
            if (distM > maxAllowed) continue;

            const cDiff = colorDistance(d.color, tr.colorRgb);
            const cost = distM + cDiff * 2.2;
            if (cost < bestCost) {
              bestCost = cost;
              bestTrack = tr;
            }
          }

          if (bestTrack) {
            usedTrackIds.add(bestTrack.id);
            const dt = Math.max(0.05, curT - bestTrack.lastT);
            // تنعيم EMA لتقليل اهتزاز الصندوق
            const smoothX = bestTrack.lastX * 0.35 + d.mx * 0.65;
            const smoothY = bestTrack.lastY * 0.35 + d.my * 0.65;
            const stepDist = Math.hypot(smoothX - bestTrack.lastX, smoothY - bestTrack.lastY);
            const instSpdMs = stepDist / dt;
            const instSpdKmh = instSpdMs * 3.6;

            // فلتر منع الاهتزاز (Deadzone) + سقف سرعة منطقي (37 كم/س)
            if (stepDist >= 0.22 && instSpdKmh <= 37) {
              bestTrack.distM += stepDist;
              if (instSpdKmh >= 18) bestTrack.hsrM += stepDist;
              if (instSpdKmh >= 24) bestTrack.sprintM += stepDist;
              if (instSpdKmh > bestTrack.maxSpd) bestTrack.maxSpd = instSpdKmh;
              bestTrack.vx = (smoothX - bestTrack.lastX) / dt;
              bestTrack.vy = (smoothY - bestTrack.lastY) / dt;
            } else {
              bestTrack.vx *= 0.5;
              bestTrack.vy *= 0.5;
            }

            bestTrack.lastX = smoothX;
            bestTrack.lastY = smoothY;
            bestTrack.lastT = curT;
            bestTrack.colorRgb = [
              Math.round(bestTrack.colorRgb[0] * 0.8 + d.color[0] * 0.2),
              Math.round(bestTrack.colorRgb[1] * 0.8 + d.color[1] * 0.2),
              Math.round(bestTrack.colorRgb[2] * 0.8 + d.color[2] * 0.2)
            ];
            bestTrack.points.push({ x: smoothX, y: smoothY, t: curT, spd: instSpdKmh });
            drawnDets.push({ trackId: bestTrack.id, normBox: d.normBox });
          } else {
            const tr = {
              id: nextTrackId++,
              name: `لاعب #${nextTrackId - 1}`,
              colorRgb: d.color,
              lastX: d.mx,
              lastY: d.my,
              vx: 0,
              vy: 0,
              lastT: curT,
              distM: 0,
              hsrM: 0,
              sprintM: 0,
              maxSpd: 0,
              points: [{ x: d.mx, y: d.my, t: curT, spd: 0 }]
            };
            tracks.push(tr);
            usedTrackIds.add(tr.id);
            drawnDets.push({ trackId: tr.id, normBox: d.normBox });
          }
        }

        drawCalibrationOverlay(drawnDets);
        const pct = Math.min(100, Math.round((s / Math.max(1, totalSteps)) * 100));
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (barEl) barEl.style.width = `${pct}%`;

        if (s % 6 === 0) {
          renderTracksTable();
          drawHeatmap();
        }
      }

      renderTracksTable();
      drawHeatmap();
      statusEl.textContent = stopTrackingReq
        ? 'تم إيقاف التتبع وعرض النتائج حتى لحظة الإيقاف.'
        : `✓ اكتمل التتبع الدقيق! تم رصد ${tracks.filter(t => t.points.length >= 3).length} لاعبين.`;
      showToast('اكتمل تحليل الـ GPS بالكاميرا ✓');
    } catch (err) {
      statusEl.textContent = 'حدث خطأ: ' + err.message;
      alert('حدث خطأ أثناء التتبع: ' + err.message);
    } finally {
      isTracking = false;
      document.getElementById('gpsStartBtn').style.display = 'inline-flex';
      document.getElementById('gpsStopBtn').style.display = 'none';
    }
  }

  window.FitGps = {
    loadVideo(e) {
      const f = e.target.files[0];
      if (!f) return;
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      videoUrl = URL.createObjectURL(f);
      const v = document.getElementById('gpsVideo');
      v.src = videoUrl;
      v.load();
      document.getElementById('gpsEmptyHint').style.display = 'none';
      calibPts = []; H = null; tracks = [];
      v.onloadeddata = () => {
        v.currentTime = 0.2;
        setTimeout(syncOverlaySize, 150);
        document.getElementById('gpsStatusText').textContent = 'اضغط 4 زوايا على أرض الملعب بالترتيب (أعلى يسار ← أعلى يمين ← أسفل يمين ← أسفل يسار)';
      };
    },

    setDims(w, l) {
      fieldW = w; fieldL = l;
      document.getElementById('gpsFieldW').value = w;
      document.getElementById('gpsFieldL').value = l;
      if (calibPts.length === 4) H = computeHomography(calibPts, fieldW, fieldL);
      drawHeatmap();
    },

    updateDimsFromInputs() {
      fieldW = Math.max(2, parseFloat(document.getElementById('gpsFieldW')?.value) || 20);
      fieldL = Math.max(2, parseFloat(document.getElementById('gpsFieldL')?.value) || 20);
      if (calibPts.length === 4) H = computeHomography(calibPts, fieldW, fieldL);
      drawHeatmap();
    },

    resetCalibration() {
      calibPts = []; H = null;
      drawCalibrationOverlay();
      document.getElementById('gpsStatusText').textContent = 'حدّد الـ 4 زوايا على أرض الملعب من جديد...';
    },

    startAutoTracking,
    stopTracking() { stopTrackingReq = true; },

    selectHeatmapTrack(val) {
      selectedTrackId = val;
      drawHeatmap();
    },

    renameTrack(id, val) {
      const t = tracks.find(x => x.id === id);
      if (t) t.name = val;
    },

    deleteTrack(id) {
      tracks = tracks.filter(x => x.id !== id);
      if (String(selectedTrackId) === String(id)) selectedTrackId = 'ALL';
      renderTracksTable();
      drawHeatmap();
    },

    mergeSelectedTracks() {
      const idA = parseInt(document.getElementById('gpsMergeA')?.value, 10);
      const idB = parseInt(document.getElementById('gpsMergeB')?.value, 10);
      if (!idA || !idB || idA === idB) return alert('اختر مسارين مختلفين للدمج!');
      const tA = tracks.find(x => x.id === idA);
      const tB = tracks.find(x => x.id === idB);
      if (!tA || !tB) return;

      tA.distM += tB.distM;
      tA.hsrM += tB.hsrM;
      tA.sprintM += tB.sprintM;
      tA.maxSpd = Math.max(tA.maxSpd, tB.maxSpd);
      tA.points = tA.points.concat(tB.points).sort((a, b) => a.t - b.t);
      tracks = tracks.filter(x => x.id !== idB);
      selectedTrackId = String(tA.id);
      renderTracksTable();
      drawHeatmap();
      showToast(`تم دمج المسارين في ${tA.name} ✓`);
    },

    exportGpsPDF() {
      const valid = tracks.filter(t => t.points.length >= 3);
      if (!valid.length) return alert('لا توجد نتائج لتصديرها بعد.');
      const hmUrl = document.getElementById('gpsHeatmapCanvas').toDataURL('image/png');
      const rows = valid.map(t => `
        <tr>
          <td><b>${escapeHtml(t.name)}</b></td>
          <td><b>${Math.round(t.distM)} م</b></td>
          <td>${t.maxSpd.toFixed(1)} كم/س</td>
          <td>${Math.round(t.hsrM)} م</td>
          <td>${Math.round(t.sprintM)} م</td>
        </tr>
      `).join('');
      const html = `
        <img src="${hmUrl}" style="width:100%; max-height:300px; object-fit:contain; border:2px solid #000; margin-bottom:12px;">
        <table class="print-table">
          <thead><tr><th>اللاعب</th><th>إجمالي المسافة</th><th>أقصى سرعة</th><th>جري سريع (HSR)</th><th>سبرنتات</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      printReport('تقرير المسافات والسرعات والخريطة الحرارية (Camera GPS)', html, 'تقرير الـ GPS بالكاميرا PDF');
    }
  };

  window.addEventListener('resize', () => { if (state.currentTab === 'gps') syncOverlaySize(); });
  onUpdate(() => {
    if (state.currentTab === 'gps') {
      renderGpsTab();
      setTimeout(syncOverlaySize, 80);
    }
  });
})();