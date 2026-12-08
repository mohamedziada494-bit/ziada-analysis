// Ziada Analysis - Permanent Per-Account Mental Readiness QR & Offline Collection (v2)
(function () {
  if (typeof JOIN_M_ROOM !== 'undefined' && JOIN_M_ROOM) return;

  function getPermanentRoomId() {
    try {
      const u = JSON.parse(localStorage.getItem('ziada_active_user') || 'null');
      if (u && u.uid) {
        const cleanUid = String(u.uid).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
        return 'MNT_' + cleanUid;
      }
    } catch (e) {}
    let fallback = localStorage.getItem('ziada_fixed_mental_room');
    if (!fallback) {
      fallback = 'MNT_' + Math.random().toString(36).substring(2, 10).toUpperCase();
      localStorage.setItem('ziada_fixed_mental_room', fallback);
    }
    return fallback;
  }

  function applyResponsesFromData(data) {
    const rawResp = (data && data.responses && typeof data.responses === 'object') ? data.responses : {};
    qrResponsesList = Object.values(rawResp).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    renderQRResponses();
  }

  async function initPermanentMentalQR(showNotice = false) {
    if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockQrRooms', 'غرفة فحص الجاهزية بالـ QR')) return;

    const fixedId = getPermanentRoomId();
    mRoomId = fixedId;

    const titleEl = document.getElementById('qrSessionTitle');
    const sessionTitle = (titleEl && titleEl.value.trim()) ? titleEl.value.trim() : 'فحص الجاهزية النفسية';
    const joinUrl = `${window.location.href.split('?')[0]}?mRoom=${fixedId}`;

    // 1. رسم الـ QR الثابت فوراً
    const qrBox = document.getElementById('mentalQrBox');
    const qrWrap = document.getElementById('mentalQrWrap');
    const codeTxt = document.getElementById('mentalRoomCodeTxt');
    if (qrBox && typeof QRCode !== 'undefined') {
      qrBox.innerHTML = '';
      new QRCode(qrBox, { text: joinUrl, width: 165, height: 165, colorDark: '#020617', colorLight: '#ffffff' });
    }
    if (codeTxt) codeTxt.textContent = fixedId;
    if (qrWrap) qrWrap.style.display = 'flex';

    const roomRef = db.collection('reaction_rooms').doc(fixedId);

    // 2. تشغيل الاستماع اللحظي فوراً (بدون انتظار set)
    if (mRoomUnsub) mRoomUnsub();
    mRoomUnsub = roomRef.onSnapshot(
      snap => {
        if (!snap.exists) return;
        applyResponsesFromData(snap.data());
      },
      err => {
        console.error('QR Snapshot Error:', err);
        if (typeof showToast === 'function') showToast('خطأ في الاتصال بالغرفة: ' + err.message);
      }
    );

    // 3. حفظ/تحديث عنوان وأسئلة الغرفة بدون مسح الردود
    try {
      await roomRef.set({
        type: 'mental_checkin',
        permanent: true,
        title: sessionTitle,
        questions: checkinMetrics,
        updatedAt: Date.now()
      }, { merge: true });

      // جلب فوري للتأكيد
      const snap = await roomRef.get();
      if (snap.exists) applyResponsesFromData(snap.data());

      if (showNotice && typeof showToast === 'function') {
        showToast(`تم التحديث بنجاح — عدد الردود: ${qrResponsesList.length} ✓`);
      }
    } catch (err) {
      console.error('QR Init Error:', err);
      if (showNotice) alert('تعذر الاتصال بالغرفة الثابتة: ' + err.message);
    }
  }

  window.createMentalQRRoom = function () {
    initPermanentMentalQR(true);
  };

  window.closeMentalQRRoom = async function () {
    if (!mRoomId) return;
    if (!confirm('هل تريد تفريغ ردود الجلسة الحالية لبدء يوم/مباراة جديدة؟\n(سيظل نفس الـ QR الثابت شغالاً بدون تغيير)')) return;
    try {
      await db.collection('reaction_rooms').doc(mRoomId).update({ responses: {} });
      qrResponsesList = [];
      renderQRResponses();
      if (typeof showToast === 'function') showToast('تم تفريغ الردود لبدء جلسة جديدة بنفس الـ QR ✓');
    } catch (err) {
      alert('تعذر تفريغ الردود: ' + err.message);
    }
  };

  function updatePermanentQrLabels() {
    const createBtn = document.querySelector('#qrTab button[onclick="createMentalQRRoom()"]');
    if (createBtn) {
      createBtn.innerHTML = '<i class="fa-solid fa-rotate"></i> تحديث ومزامنة الـ QR الثابت لحسابك';
    }
    const closeBtn = document.querySelector('#mentalQrWrap button[onclick="closeMentalQRRoom()"]');
    if (closeBtn) {
      closeBtn.innerHTML = '<i class="fa-solid fa-broom"></i> تفريغ الردود ليوم جديد';
    }
  }

  function bootPermanentQR() {
    updatePermanentQrLabels();
    initPermanentMentalQR(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootPermanentQR);
  } else {
    bootPermanentQR();
  }
})();