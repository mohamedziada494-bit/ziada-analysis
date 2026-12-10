// Ziada Analysis - Live Studio: Auto (Pre/Post Seconds) vs Manual (Start/Stop) Clip Mode
(function () {
  if (typeof IS_RECEIVER_MODE !== 'undefined' && IS_RECEIVER_MODE) return;

  let clipMode = 'auto'; // 'auto' | 'manual'
  let manualRec = null;  // { rec, chunks, clipId, tag, startTime, usesCanvas, usedMime, usedExt, btn, origHtml, timerInt }

  function injectManualStyles() {
    if (document.getElementById('liveManualClipStyle')) return;
    const st = document.createElement('style');
    st.id = 'liveManualClipStyle';
    st.textContent = `
      .clip-mode-toggle {
        display:inline-flex; background:#070b12; border:1px solid #334155;
        border-radius:8px; padding:3px; gap:3px; align-items:center;
      }
      .clip-mode-btn {
        background:transparent; color:#94a3b8; border:none; padding:5px 10px;
        border-radius:6px; font-size:12px; font-weight:800; cursor:pointer;
        display:inline-flex; align-items:center; gap:5px; transition:0.2s;
      }
      .clip-mode-btn.active-auto { background:#0284c7; color:#fff; }
      .clip-mode-btn.active-manual { background:#dc2626; color:#fff; }
      .btn-live-action.manual-rec-on {
        background:linear-gradient(135deg,#dc2626,#991b1b) !important;
        border-color:#ffffff !important; color:#ffffff !important;
        animation:pulseRed 1.1s infinite !important;
      }
    `;
    document.head.appendChild(st);
  }

  function injectModeSwitcherUI() {
    const durSel = document.getElementById('clipDurationSelect');
    if (!durSel || document.getElementById('clipModeToggleWrap')) return;

    const durBox = durSel.parentElement;
    const wrap = document.createElement('div');
    wrap.id = 'clipModeToggleWrap';
    wrap.className = 'clip-mode-toggle';
    wrap.innerHTML = `
      <button type="button" id="btnModeAuto" class="clip-mode-btn active-auto" onclick="LiveManualClip.setMode('auto')">
        <i class="fa-solid fa-clock-rotate-left"></i> ثواني (قبل/بعد)
      </button>
      <button type="button" id="btnModeManual" class="clip-mode-btn" onclick="LiveManualClip.setMode('manual')">
        <i class="fa-solid fa-hand-pointer"></i> يدوي (بدء/إيقاف)
      </button>
    `;
    durBox.parentElement.insertBefore(wrap, durBox);
  }

  function setClipMode(mode) {
    if (manualRec && mode !== 'manual') {
      return showToast('أوقف تسجيل اللقطة اليدوية الحالية أولاً قبل تغيير الوضع');
    }
    clipMode = mode === 'manual' ? 'manual' : 'auto';

    const btnAuto = document.getElementById('btnModeAuto');
    const btnMan = document.getElementById('btnModeManual');
    const durSel = document.getElementById('clipDurationSelect');
    const durBox = durSel ? durSel.parentElement : null;
    const hudLbl = document.getElementById('hudBufLbl');

    if (btnAuto) btnAuto.className = 'clip-mode-btn' + (clipMode === 'auto' ? ' active-auto' : '');
    if (btnMan) btnMan.className = 'clip-mode-btn' + (clipMode === 'manual' ? ' active-manual' : '');
    if (durBox) durBox.style.display = clipMode === 'auto' ? 'flex' : 'none';

    if (hudLbl) {
      if (clipMode === 'manual') hudLbl.textContent = 'يدوي 🔴';
      else if (typeof updateBufferLabels === 'function') updateBufferLabels();
    }

    showToast(clipMode === 'manual'
      ? 'الوضع اليدوي مفعل: اضغط على أي حالة للبدء واضغط عليها تاني للإيقاف والحفظ 🔴'
      : 'وضع الثواني مفعل: تقطيع تلقائي قبل وبعد الضغط ⏱️');
  }

  function findActionButton(categoryName) {
    const btns = document.querySelectorAll('.btn-live-action');
    for (const b of btns) {
      const oc = b.getAttribute('onclick') || '';
      if (oc.includes(`'${categoryName}'`) || oc.includes(`"${categoryName}"`)) return b;
    }
    return null;
  }

  function fmtSec(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function startManualClip(categoryName) {
    if (!currentStream) initializeStreamFromVideoElement();
    if (!currentStream && !liveVideo.videoWidth) {
      return alert('الرجاء فتح الكاميرا أو التقاط بث أو تشغيل فيديو أولاً للتسجيل اليدوي!');
    }
    if (window.ZiadaPlan && !ZiadaPlan.checkLimit('maxLiveClips', liveClips.length, 'لقطات لايف')) return;

    const acquired = acquireRecordingStream();
    if (!acquired || !acquired.stream) return alert('تعذر الوصول لتدفق الفيديو للتسجيل.');

    const cfg = getBestRecorderConfig();
    const rec = createSafeRecorder(acquired.stream, cfg);
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };

    const half = document.getElementById('matchHalfSelect').value;
    const currentMatchTime = isFullRecording
      ? timerText.innerText
      : new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const clipId = 'clip_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    const btn = findActionButton(categoryName);
    const origHtml = btn ? btn.innerHTML : '';

    if (rec._usedExt === 'mp4') rec.start();
    else rec.start(400);

    const startTime = Date.now();
    liveClips.push({
      id: clipId, time: currentMatchTime, half, tag: categoryName,
      durationSec: 0, status: 'recording', postWaitSec: 'يدوي'
    });
    renderClipsTable();

    let timerInt = null;
    if (btn) {
      btn.classList.add('manual-rec-on');
      const updateBtnTxt = () => {
        const sec = Math.floor((Date.now() - startTime) / 1000);
        btn.innerHTML = `<i class="fa-solid fa-stop"></i><span>إيقاف وحفظ (${fmtSec(sec)})</span>`;
      };
      updateBtnTxt();
      timerInt = setInterval(updateBtnTxt, 500);
    }

    manualRec = {
      rec, chunks, clipId, tag: categoryName, startTime,
      usesCanvas: acquired.usesCanvas, usedMime: rec._usedMime, usedExt: rec._usedExt,
      btn, origHtml, timerInt
    };
    showToast(`🔴 بدأ التسجيل اليدوي: ${categoryName} — اضغط نفس الزر للإيقاف`);
  }

  function stopManualClip() {
    if (!manualRec) return;
    const m = manualRec;
    manualRec = null;

    if (m.timerInt) clearInterval(m.timerInt);
    if (m.btn) {
      m.btn.classList.remove('manual-rec-on');
      m.btn.innerHTML = m.origHtml;
    }

    m.rec.onstop = async () => {
      releaseRecordingStream(m.usesCanvas);
      const realDurMs = Date.now() - m.startTime;
      const realDurSec = Math.max(1, Math.round(realDurMs / 1000));
      const rawBlob = new Blob(m.chunks, { type: m.usedMime });
      m.chunks = [];

      let finalBlob = rawBlob;
      if (m.usedExt === 'webm' && typeof ysFixWebmDuration === 'function') {
        finalBlob = await new Promise(res => ysFixWebmDuration(rawBlob, realDurMs, res));
      }

      const target = liveClips.find(c => c.id === m.clipId);
      if (target) {
        target.status = 'ready';
        target.durationSec = realDurSec;
        target.ext = m.usedExt;
        target.blob = finalBlob;
        target.url = URL.createObjectURL(finalBlob);
        renderClipsTable();
        scheduleAutoSave();
        showToast(`تم حفظ اللقطة اليدوية: ${m.tag} (${realDurSec}ث - ${m.usedExt.toUpperCase()}) ✓`);
        broadcastClipToPeers(target);
      }
    };

    try {
      if (m.rec.state !== 'inactive') m.rec.stop();
    } catch (e) {
      releaseRecordingStream(m.usesCanvas);
    }
  }

  // ربط دالة التقطيع الرئيسية لدعم الوضع اليدوي + وضع الثواني
  const origTrigger = window.triggerInstantExport;
  window.triggerInstantExport = function (categoryName) {
    if (clipMode === 'auto') {
      return origTrigger(categoryName);
    }
    if (manualRec) {
      if (manualRec.tag === categoryName) {
        stopManualClip();
      } else {
        showToast(`أوقف تسجيل (${manualRec.tag}) أولاً قبل بدء حالة جديدة`);
      }
      return;
    }
    startManualClip(categoryName);
  };

  // تحديث زرار وضع المصوّر (HUD) ليدور بين: 5ث -> 10ث -> 15ث -> 20ث -> يدوي 🔴
  const origCycleBuf = window.cycleBufferOption;
  window.cycleBufferOption = function () {
    const sel = document.getElementById('clipDurationSelect');
    if (clipMode === 'manual') {
      if (sel) sel.value = '5';
      setClipMode('auto');
      if (typeof onQualityOrBufferChanged === 'function') onQualityOrBufferChanged();
      return;
    }
    if (sel && sel.value === '20') {
      setClipMode('manual');
      return;
    }
    if (typeof origCycleBuf === 'function') origCycleBuf();
  };

  // إيقاف آمن لو تم إغلاق الكاميرا أثناء تسجيل يدوي
  const origStopStreams = window.stopAllStreams;
  window.stopAllStreams = function () {
    if (manualRec) stopManualClip();
    if (typeof origStopStreams === 'function') origStopStreams();
  };

  window.LiveManualClip = { setMode: setClipMode, stopManualClip };

  function boot() {
    injectManualStyles();
    injectModeSwitcherUI();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();