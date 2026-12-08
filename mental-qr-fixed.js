// Ziada Analysis - Permanent Per-Account Mental Readiness QR & Offline Collection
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

  async function initPermanentMentalQR(showNotice = false) {
    if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockQrRooms', 'غرفة فحص الجاهزية بالـ QR')) return;

    const fixedId = getPermanentRoomId();
    mRoomId = fixedId;

    const titleEl = document.getElementById('qrSessionTitle');
    const sessionTitle = (titleEl && titleEl.value.trim()) ? titleEl.value.trim() : 'فحص الجاهزية النفسية';
    const joinUrl = `${window.location.href.split('?')[0]}?mRoom=${fixedId}`;

    // رسم الـ QR الثابت فوراً
    const qrBox = document.getElementById('mentalQrBox');
    const qrWrap = document.getElementById('mentalQrWrap');
    const codeTxt = document.getElementById('mentalRoomCodeTxt');
    if (qrBox && typeof QRCode !== 'undefined') {
      qrBox.innerHTML = '';
      new QRCode(qrBox, { text: joinUrl, width: 165, height: 165, colorDark: '#020617', colorLight: '#ffffff' });
    }
    if (codeTxt) codeTxt.textContent = fixedId;
    if (qrWrap) qrWrap.style.display = 'flex';

    // حفظ/تحديث بيانات الغرفة بدون مسح الردود المسجلة سابقاً (merge: true)
    try {
      await db.collection('reaction_rooms').doc(fixedId).set({
        type: 'mental_checkin',
        permanent: true,
        title: sessionTitle,
        questions: checkinMetrics,
        updatedAt: Date.now()
      }, { merge: true });

      if (mRoomUnsub) mRoomUnsub();
      mRoomUnsub = db.collection('reaction_rooms').doc(fixedId).onSnapshot(snap => {
        if (!snap.exists) return;
        const data = snap.data() || {};
        qrResponsesList = Object.values(data.responses || {}).sort((a, b) => (b.ts || 0) - (a.ts || 0));
        renderQRResponses();
      });

      if (showNotice && typeof showToast === 'function') {
        showToast('تم تحديث ومزامنة الـ QR الثابت الخاص بحسابك ✓');
      }
    } catch (err) {
      if (showNotice) alert('تعذر الاتصال بالغرفة الثابتة: ' + err.message);
    }
  }

  // استبدال زر "إنشاء غرفة" ليقوم بمزامنة نفس الـ QR الثابت بدون تغييره
  window.createMentalQRRoom = function () {
    initPermanentMentalQR(true);
  };

  // استبدال زر "إنهاء الغرفة" بـ "تفريغ الردود ليوم جديد" مع بقاء نفس الـ QR شغال
  window.closeMentalQRRoom = async function () {
    if (!mRoomId) return;
    if (!confirm('هل تريد تفريغ ردود الجلسة الحالية لبدء يوم/مباراة جديدة؟\n(سيظل نفس الـ QR الثابت شغالاً بدون تغيير)')) return;
    try {
      await db.collection('reaction_rooms').doc(mRoomId).set({ responses: {} }, { merge: true });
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