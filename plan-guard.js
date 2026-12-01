// Ziada Analysis - Free vs Gold Plan Guard + Activity & Reports Tracker
(function () {
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCvhDAm6YtDvmj6D7q-SyJakij9gDSe3o4",
    authDomain: "ziada-analysis-82e34.firebaseapp.com",
    projectId: "ziada-analysis-82e34",
    storageBucket: "ziada-analysis-82e34.firebasestorage.app",
    messagingSenderId: "763163562341",
    appId: "1:763163562341:web:a4ca77775d3ea05a0b518c"
  };

  const DEFAULT_CONFIG = {
    autoApproveFree: true,
    skipEmailVerifyForFree: true,
    freeUnlockAllTools: true,
    freeBlockVideoExport: true,
    freeBlockPdfExport: true,
    freeBlockImageExport: false,
    freeBlockAutoSave: false,
    freeBlockMentalTraining: true,
    freeBlockNeuroTrack: true,
    freeBlockQrRooms: true,
    freeBlockLiveCamera: true,
    maxTacticalClips: 3,
    maxIndividualEvents: 3,
    maxAnimFrames: 2,
    maxRefCases: 2,
    maxLiveClips: 2,
    whatsappNumber: '201027482686',
    goldOfferText: 'افتح التصدير بجودة Full HD، وتقارير PDF و Excel، والتدريب الذهني والـ QR والكاميرا المباشرة بلا حدود.'
  };

  // باقة محلل الأداء (التكتيكي + الفردي + اللايف)
  const ANALYST_BUNDLE_PROMO = {
    toolName: 'باقة محلل الأداء (التكتيكي + الفردي + اللايف)',
    discountLabel: 'خصم 50%',
    oldPriceShort: '2000 ج',
    newPriceShort: '1000 ج',
    oldPriceFull: '2000 جنيه',
    newPriceFull: '1000 جنيه'
  };

  // العروض والأسعار الخاصة بكل أداة
  const PAGE_PROMOS = {
    head_coach: {
      toolName: 'استوديو المدير الفني',
      discountLabel: 'خصم 50%',
      oldPriceShort: '500 ج',
      newPriceShort: '250 ج',
      oldPriceFull: '500 جنيه',
      newPriceFull: '250 جنيه'
    },
    performance_dev: {
      toolName: 'أداة مطور الأداء',
      discountLabel: 'خصم 50%',
      oldPriceShort: '1500 ج',
      newPriceShort: '750 ج',
      oldPriceFull: '1500 جنيه',
      newPriceFull: '750 جنيه'
    },
    mental_coach: {
      toolName: 'استوديو المعد النفسي',
      discountLabel: 'خصم 50%',
      oldPriceShort: '500 ج',
      newPriceShort: '250 ج',
      oldPriceFull: '500 جنيه',
      newPriceFull: '250 جنيه'
    },
    tactical: ANALYST_BUNDLE_PROMO,
    individual: ANALYST_BUNDLE_PROMO,
    live: ANALYST_BUNDLE_PROMO,
    referee: {
      toolName: 'استوديو التحكيم والـ VAR',
      discountLabel: 'خصم 50%',
      oldPriceShort: '1500 ج',
      newPriceShort: '750 ج',
      oldPriceFull: '1500 جنيه',
      newPriceFull: '750 جنيه'
    },
    goalkeeper: {
      toolName: 'استوديو حراس المرمى',
      discountLabel: 'خصم 50%',
      oldPriceShort: '500 ج',
      newPriceShort: '250 ج',
      oldPriceFull: '500 جنيه',
      newPriceFull: '250 جنيه'
    }
  };

  function getCurrentPageLabel() {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.includes('head_coach')) return 'استوديو المدير الفني';
    if (path.includes('performance_dev')) return 'مطور الأداء';
    if (path.includes('mental_coach')) return 'المعد النفسي';
    if (path.includes('tactical')) return 'التحليل التكتيكي';
    if (path.includes('individual')) return 'التحليل الفردي';
    if (path.includes('live')) return 'التحليل المباشر (لايف)';
    if (path.includes('referee')) return 'التحكيم والـ VAR';
    if (path.includes('goalkeeper')) return 'حراس المرمى';
    if (path.includes('admin')) return 'لوحة الإدارة';
    return 'الصفحة الرئيسية';
  }

  function getPagePromo() {
    if (window.ZIADA_PAGE_PROMO) return window.ZIADA_PAGE_PROMO;
    const path = (window.location.pathname || '').toLowerCase();
    const keys = ['head_coach', 'performance_dev', 'mental_coach', 'tactical', 'individual', 'live', 'referee', 'goalkeeper'];
    for (const key of keys) {
      if (path.includes(key)) return PAGE_PROMOS[key];
    }
    const title = document.title || '';
    if (title.includes('المدير الفني')) return PAGE_PROMOS.head_coach;
    if (title.includes('مطور الأداء')) return PAGE_PROMOS.performance_dev;
    if (title.includes('المعد النفسي')) return PAGE_PROMOS.mental_coach;
    if (title.includes('التكتيكي') || title.includes('الفردي') || title.includes('اللايف') || title.includes('المباشر')) return ANALYST_BUNDLE_PROMO;
    if (title.includes('التحكيم') || title.includes('VAR')) return PAGE_PROMOS.referee;
    if (title.includes('حراس المرمى')) return PAGE_PROMOS.goalkeeper;
    return null;
  }

  function getActiveUser() {
    try {
      return JSON.parse(localStorage.getItem('ziada_active_user') || 'null') || {};
    } catch (e) {
      return {};
    }
  }

  function getConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem('ziada_plan_config') || 'null');
      return Object.assign({}, DEFAULT_CONFIG, saved || {});
    } catch (e) {
      return Object.assign({}, DEFAULT_CONFIG);
    }
  }

  function isGold() {
    const u = getActiveUser();
    if (!u || !u.uid) return false;
    if (u.role === 'admin') return true;
    if (u.effectivePlan === 'gold') return true;
    if (u.effectivePlan === 'free') return false;
    if (u.plan === 'free') return false;
    if (u.subscriptionEnd && u.subscriptionEnd !== 'unlimited') {
      const today = new Date().toISOString().split('T')[0];
      if (today > u.subscriptionEnd) return false;
    }
    return u.plan === 'gold' || u.status === 'approved';
  }

  // =========================================================================
  // محرك تتبع فتح/إغلاق الحساب وعدد التقارير والتحميلات (Firestore)
  // =========================================================================
  let trackerDb = null;
  let trackerReadyPromise = null;
  let cachedIdToken = '';
  let cachedActivityLog = null;
  let lastCloseRecordedAt = 0;
  let lastHiddenAt = 0;
  let heartbeatInterval = null;

  function isAdminPage() {
    return (window.location.pathname || '').toLowerCase().includes('admin');
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  function ensureTrackerFirebase() {
    if (trackerDb) return Promise.resolve(trackerDb);
    if (trackerReadyPromise) return trackerReadyPromise;

    trackerReadyPromise = (async () => {
      try {
        if (!window.firebase) {
          await loadScriptOnce('https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js');
        }
        if (!window.firebase.auth) {
          await loadScriptOnce('https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js');
        }
        if (!window.firebase.firestore) {
          await loadScriptOnce('https://www.gstatic.com/firebasejs/8.10.1/firebase-firestore.js');
        }
        if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
        trackerDb = firebase.firestore();

        const auth = firebase.auth();
        auth.onAuthStateChanged(async (fbUser) => {
          if (fbUser) {
            try { cachedIdToken = await fbUser.getIdToken(); } catch (e) {}
          } else {
            cachedIdToken = '';
          }
        });
        if (auth.currentUser) {
          try { cachedIdToken = await auth.currentUser.getIdToken(); } catch (e) {}
        }
        return trackerDb;
      } catch (e) {
        return null;
      }
    })();

    return trackerReadyPromise;
  }

  function getLogCacheKey(uid) {
    return 'ziada_actlog_' + uid;
  }

  async function getUserActivityLog(uid, db) {
    if (Array.isArray(cachedActivityLog)) return cachedActivityLog;
    try {
      const snap = await db.collection('users').doc(uid).get();
      if (snap.exists && Array.isArray(snap.data().activityLog)) {
        cachedActivityLog = snap.data().activityLog.slice(0, 15);
        localStorage.setItem(getLogCacheKey(uid), JSON.stringify(cachedActivityLog));
        return cachedActivityLog;
      }
    } catch (e) {}
    try {
      cachedActivityLog = JSON.parse(localStorage.getItem(getLogCacheKey(uid)) || '[]');
    } catch (e) {
      cachedActivityLog = [];
    }
    return cachedActivityLog;
  }

  function pushLogEntry(logArr, entry, uid) {
    const next = [entry].concat(Array.isArray(logArr) ? logArr : []).slice(0, 15);
    cachedActivityLog = next;
    try { localStorage.setItem(getLogCacheKey(uid), JSON.stringify(next)); } catch (e) {}
    return next;
  }

  async function recordSessionOpen() {
    if (isAdminPage()) return;
    const u = getActiveUser();
    if (!u || !u.uid) return;
    const db = await ensureTrackerFirebase();
    if (!db) return;

    const nowIso = new Date().toISOString();
    const pageLabel = getCurrentPageLabel();
    const prevLog = await getUserActivityLog(u.uid, db);
    const updatedLog = pushLogEntry(prevLog, {
      action: 'open',
      label: 'فتح المنصة',
      page: pageLabel,
      at: nowIso
    }, u.uid);

    try {
      await db.collection('users').doc(u.uid).update({
        isOnline: true,
        lastOpenedAt: nowIso,
        lastSeenAt: nowIso,
        lastPage: pageLabel,
        totalSessions: firebase.firestore.FieldValue.increment(1),
        activityLog: updatedLog
      });
    } catch (e) {}

    if (heartbeatInterval) clearInterval(heartbeatInterval);
    heartbeatInterval = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const curU = getActiveUser();
      if (!curU || !curU.uid || !trackerDb) return;
      try {
        await trackerDb.collection('users').doc(curU.uid).update({
          isOnline: true,
          lastSeenAt: new Date().toISOString(),
          lastPage: getCurrentPageLabel()
        });
      } catch (e) {}
    }, 45000);
  }

  function recordSessionClose(reasonLabel) {
    if (isAdminPage()) return;
    const u = getActiveUser();
    if (!u || !u.uid) return;

    const nowMs = Date.now();
    if (nowMs - lastCloseRecordedAt < 4000 && reasonLabel !== 'logout') return;
    lastCloseRecordedAt = nowMs;

    const nowIso = new Date().toISOString();
    const pageLabel = getCurrentPageLabel();
    const labelText = reasonLabel === 'logout' ? 'تسجيل خروج' : 'إغلاق المنصة';
    const nextLog = pushLogEntry(cachedActivityLog || [], {
      action: 'close',
      label: labelText,
      page: pageLabel,
      at: nowIso
    }, u.uid);

    // 1. إرسال عبر Fetch + keepalive لضمان وصول وقت الإغلاق حتى لو أُغلق التبويب فوراً
    try {
      const restUrl =
        `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${encodeURIComponent(u.uid)}` +
        `?updateMask.fieldPaths=isOnline&updateMask.fieldPaths=lastClosedAt&updateMask.fieldPaths=lastSeenAt&updateMask.fieldPaths=lastPage`;
      const headers = { 'Content-Type': 'application/json' };
      if (cachedIdToken) headers['Authorization'] = 'Bearer ' + cachedIdToken;
      fetch(restUrl, {
        method: 'PATCH',
        headers,
        keepalive: true,
        body: JSON.stringify({
          fields: {
            isOnline: { booleanValue: false },
            lastClosedAt: { stringValue: nowIso },
            lastSeenAt: { stringValue: nowIso },
            lastPage: { stringValue: pageLabel }
          }
        })
      }).catch(() => {});
    } catch (e) {}

    // 2. تحديث سجل النشاط عبر Firestore SDK
    if (trackerDb) {
      try {
        trackerDb.collection('users').doc(u.uid).update({
          isOnline: false,
          lastClosedAt: nowIso,
          lastSeenAt: nowIso,
          lastPage: pageLabel,
          activityLog: nextLog
        }).catch(() => {});
      } catch (e) {}
    }
  }

  async function recordExportEvent(type, featureLabel) {
    const u = getActiveUser();
    if (!u || !u.uid) return;
    const db = await ensureTrackerFirebase();
    if (!db) return;

    const nowIso = new Date().toISOString();
    const pageLabel = getCurrentPageLabel();
    const cleanType = (type === 'pdf' || type === 'video' || type === 'image') ? type : 'pdf';
    const typeAr = cleanType === 'video' ? 'فيديو' : (cleanType === 'image' ? 'صورة HD' : 'تقرير PDF/Excel');
    const finalLabel = featureLabel || typeAr;

    const prevLog = await getUserActivityLog(u.uid, db);
    const updatedLog = pushLogEntry(prevLog, {
      action: 'export',
      exportType: cleanType,
      label: finalLabel,
      page: pageLabel,
      at: nowIso
    }, u.uid);

    const payload = {
      isOnline: true,
      lastSeenAt: nowIso,
      lastPage: pageLabel,
      lastExportAt: nowIso,
      lastExportLabel: finalLabel,
      lastExportType: cleanType,
      totalExports: firebase.firestore.FieldValue.increment(1),
      activityLog: updatedLog
    };
    if (cleanType === 'pdf') payload.pdfExports = firebase.firestore.FieldValue.increment(1);
    else if (cleanType === 'video') payload.videoExports = firebase.firestore.FieldValue.increment(1);
    else if (cleanType === 'image') payload.imageExports = firebase.firestore.FieldValue.increment(1);

    try {
      await db.collection('users').doc(u.uid).update(payload);
    } catch (e) {}
  }

  function initActivityTracking() {
    if (isAdminPage()) return;
    const u = getActiveUser();
    if (!u || !u.uid) return;

    recordSessionOpen();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        lastHiddenAt = Date.now();
        recordSessionClose('hidden');
      } else if (document.visibilityState === 'visible') {
        // لو رجع للتبويب بعد أكتر من دقيقة نسجّل فتح جديد، وإلا نحدّث الحالة أونلاين فقط
        if (lastHiddenAt && (Date.now() - lastHiddenAt) > 60000) {
          recordSessionOpen();
        } else if (trackerDb) {
          const curU = getActiveUser();
          if (curU && curU.uid) {
            trackerDb.collection('users').doc(curU.uid).update({
              isOnline: true,
              lastSeenAt: new Date().toISOString(),
              lastPage: getCurrentPageLabel()
            }).catch(() => {});
          }
        }
      }
    });

    window.addEventListener('pagehide', () => recordSessionClose('pagehide'));
    window.addEventListener('beforeunload', () => recordSessionClose('beforeunload'));
  }

  // =========================================================================
  // واجهة الترقية وصلاحيات باقة Gold
  // =========================================================================
  function buildWhatsappLink(reasonText) {
    const cfg = getConfig();
    const u = getActiveUser();
    const promo = getPagePromo();
    const phone = String(cfg.whatsappNumber || '201027482686').replace(/[^\d]/g, '');
    const promoLine = promo
      ? `العرض المطلوب: ${promo.toolName} (${promo.discountLabel}: ${promo.newPriceFull} بدلاً من ${promo.oldPriceFull})\n`
      : '';
    const msg =
      `مرحباً إدارة Ziada Analysis ⚽\n` +
      `أرغب في الترقية إلى باقة Gold ⭐\n` +
      promoLine +
      `الاسم: ${u.name || 'غير محدد'}\n` +
      `البريد الإلكتروني: ${u.email || 'غير محدد'}\n` +
      (reasonText ? `الميزة المطلوبة: ${reasonText}` : '');
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  function ensureModalInjected() {
    if (document.getElementById('ziadaGoldUpgradeModal')) return;

    const style = document.createElement('style');
    style.textContent = `
      .zg-overlay {
        display: none; position: fixed; inset: 0; background: rgba(2, 6, 23, 0.88);
        backdrop-filter: blur(6px); z-index: 99999; justify-content: center; align-items: center; padding: 16px;
        font-family: 'Cairo', sans-serif; direction: rtl;
      }
      .zg-card {
        background: linear-gradient(160deg, #111827, #0b1220); border: 2px solid #f59e0b;
        border-radius: 18px; padding: 24px 22px; width: 100%; max-width: 440px; text-align: center;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.9), 0 0 30px rgba(245, 158, 11, 0.25); color: #f8fafc;
      }
      .zg-crown { font-size: 42px; margin-bottom: 6px; }
      .zg-title { color: #fbbf24; font-size: 20px; font-weight: 900; margin-bottom: 8px; }
      .zg-price-box {
        display: none;
        background: linear-gradient(135deg, rgba(220, 38, 38, 0.22), rgba(245, 158, 11, 0.16));
        border: 1.5px dashed #f59e0b; border-radius: 12px; padding: 10px 14px; margin-bottom: 12px;
      }
      .zg-discount-tag {
        display: inline-block; background: #dc2626; color: #fff; font-size: 11.5px; font-weight: 900;
        padding: 2px 10px; border-radius: 20px; margin-bottom: 5px;
      }
      .zg-prices { font-size: 15px; font-weight: 800; color: #e2e8f0; }
      .zg-prices b { color: #4ade80; font-size: 22px; font-weight: 900; margin-left: 6px; }
      .zg-prices s { color: #fca5a5; font-size: 14px; opacity: 0.9; }
      .zg-reason {
        background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.4);
        color: #fde68a; padding: 9px 12px; border-radius: 10px; font-size: 13px; font-weight: 700; margin-bottom: 12px;
      }
      .zg-offer { color: #cbd5e1; font-size: 13px; line-height: 1.75; margin-bottom: 16px; }
      .zg-btn-wa {
        display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%;
        padding: 11px; border-radius: 10px; text-decoration: none; font-weight: 800; font-size: 14px;
        background: linear-gradient(135deg, #d97706, #f59e0b); color: #070b12;
        box-shadow: 0 6px 20px rgba(245, 158, 11, 0.35); margin-bottom: 10px; transition: 0.2s;
      }
      .zg-btn-wa:hover { filter: brightness(1.1); transform: translateY(-1px); }
      .zg-btn-close {
        width: 100%; padding: 9px; border-radius: 8px; background: #1f2937; color: #cbd5e1;
        border: 1px solid #334155; font-weight: 700; font-size: 13px; cursor: pointer; font-family: inherit;
      }
      .zg-promo-wrap {
        display: inline-flex; align-items: center; gap: 7px; flex-wrap: wrap;
      }
      .zg-nav-pill {
        display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 20px;
        font-size: 12px; font-weight: 800; cursor: pointer; text-decoration: none; border: none; font-family: inherit;
      }
      .zg-pill-gold {
        background: rgba(245, 158, 11, 0.16); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.5); cursor: default;
      }
      .zg-pill-free {
        background: linear-gradient(135deg, #b45309, #f59e0b); color: #070b12;
        box-shadow: 0 0 12px rgba(245, 158, 11, 0.35);
      }
      .zg-offer-pill {
        display: inline-flex; align-items: center; gap: 5px; padding: 4px 11px; border-radius: 20px;
        font-size: 11.5px; font-weight: 800; cursor: pointer; border: 1px solid #ef4444;
        background: linear-gradient(135deg, rgba(220, 38, 38, 0.24), rgba(245, 158, 11, 0.18));
        color: #fef08a; font-family: inherit; animation: zgOfferPulse 2s infinite;
      }
      .zg-offer-pill b { color: #4ade80; font-size: 12.5px; }
      .zg-offer-pill s { color: #fca5a5; opacity: 0.85; font-size: 11px; }
      @keyframes zgOfferPulse {
        0%, 100% { box-shadow: 0 0 8px rgba(239, 68, 68, 0.28); }
        50% { box-shadow: 0 0 16px rgba(245, 158, 11, 0.55); }
      }
    `;
    document.head.appendChild(style);

    const modal = document.createElement('div');
    modal.id = 'ziadaGoldUpgradeModal';
    modal.className = 'zg-overlay';
    modal.innerHTML = `
      <div class="zg-card" onclick="event.stopPropagation()">
        <div class="zg-crown">👑</div>
        <div class="zg-title">ميزة حصرية لباقة Gold</div>
        <div class="zg-price-box" id="zgPriceBox">
          <div class="zg-discount-tag" id="zgDiscountTag"></div>
          <div class="zg-prices" id="zgPricesLine"></div>
        </div>
        <div class="zg-reason" id="zgReasonText"></div>
        <div class="zg-offer" id="zgOfferText"></div>
        <a id="zgWhatsappBtn" href="#" target="_blank" class="zg-btn-wa">
          <i class="fa-brands fa-whatsapp" style="font-size:18px;"></i> <span id="zgWaBtnText">ترقية حسابك لـ Gold الآن</span>
        </a>
        <button class="zg-btn-close" onclick="ZiadaPlan.closeUpgradeModal()">متابعة بالباقة المجانية</button>
      </div>
    `;
    modal.addEventListener('click', () => ZiadaPlan.closeUpgradeModal());
    document.body.appendChild(modal);
  }

  function openUpgradeModal(reasonText) {
    ensureModalInjected();
    const cfg = getConfig();
    const promo = getPagePromo();
    const priceBox = document.getElementById('zgPriceBox');
    const waText = document.getElementById('zgWaBtnText');

    if (promo) {
      priceBox.style.display = 'block';
      document.getElementById('zgDiscountTag').textContent = `🔥 عرض خاص (${promo.toolName}) — ${promo.discountLabel}`;
      document.getElementById('zgPricesLine').innerHTML = `<b>${promo.newPriceFull}</b> بدلاً من <s>${promo.oldPriceFull}</s>`;
      waText.textContent = `اشترك الآن بـ ${promo.newPriceFull} بدلاً من ${promo.oldPriceFull}`;
    } else {
      priceBox.style.display = 'none';
      waText.textContent = 'ترقية حسابك لـ Gold الآن';
    }

    document.getElementById('zgReasonText').textContent = reasonText || 'هذه الميزة متاحة لمشتركي باقة Gold فقط.';
    document.getElementById('zgOfferText').textContent = cfg.goldOfferText || DEFAULT_CONFIG.goldOfferText;
    document.getElementById('zgWhatsappBtn').href = buildWhatsappLink(reasonText);
    document.getElementById('ziadaGoldUpgradeModal').style.display = 'flex';
  }

  function closeUpgradeModal() {
    const m = document.getElementById('ziadaGoldUpgradeModal');
    if (m) m.style.display = 'none';
  }

  function requireGold(featureLabel) {
    if (isGold()) return true;
    openUpgradeModal(`ميزة (${featureLabel}) حصرية لمشتركي باقة Gold.`);
    return false;
  }

  function checkFeature(configKey, featureLabel) {
    if (isGold()) return true;
    const cfg = getConfig();
    if (cfg[configKey]) {
      openUpgradeModal(`ميزة (${featureLabel}) متاحة لمشتركي باقة Gold فقط.`);
      return false;
    }
    return true;
  }

  function checkExport(type, featureLabel) {
    if (isGold()) {
      recordExportEvent(type, featureLabel);
      return true;
    }
    const cfg = getConfig();
    if (type === 'video' && cfg.freeBlockVideoExport) {
      openUpgradeModal(`تصدير الفيديو (${featureLabel || 'HD'}) متاح لباقة Gold فقط.`);
      return false;
    }
    if (type === 'pdf' && cfg.freeBlockPdfExport) {
      openUpgradeModal(`تصدير التقارير (${featureLabel || 'PDF / Excel'}) متاح لباقة Gold فقط.`);
      return false;
    }
    if (type === 'image' && cfg.freeBlockImageExport) {
      openUpgradeModal(`حفظ الصور بجودة HD متاح لباقة Gold فقط.`);
      return false;
    }
    recordExportEvent(type, featureLabel);
    return true;
  }

  function checkLimit(limitKey, currentCount, itemLabel) {
    if (isGold()) return true;
    const cfg = getConfig();
    const maxAllowed = parseInt(cfg[limitKey], 10);
    if (!isNaN(maxAllowed) && maxAllowed > 0 && currentCount >= maxAllowed) {
      openUpgradeModal(`وصلت للحد الأقصى في الباقة العادية (${maxAllowed} ${itemLabel}). قم بالترقية لباقة Gold لعدد غير محدود!`);
      return false;
    }
    return true;
  }

  function canAutoSave() {
    if (isGold()) return true;
    return !getConfig().freeBlockAutoSave;
  }

  function injectNavPlanBadge() {
    ensureModalInjected();
    const navRight = document.querySelector('.nav-actions, .top-actions');
    if (!navRight || document.getElementById('zgNavPlanPill')) return;

    const u = getActiveUser();
    const pill = document.createElement('button');
    pill.id = 'zgNavPlanPill';
    pill.type = 'button';

    if (u.role === 'admin') {
      pill.className = 'zg-nav-pill zg-pill-gold';
      pill.innerHTML = '👑 إدارة المنصة';
      navRight.prepend(pill);
    } else if (isGold()) {
      pill.className = 'zg-nav-pill zg-pill-gold';
      pill.innerHTML = '⭐ باقة Gold';
      navRight.prepend(pill);
    } else {
      const promo = getPagePromo();
      pill.className = 'zg-nav-pill zg-pill-free';
      pill.innerHTML = '⭐ ترقية للـ Gold';

      if (promo) {
        const wrap = document.createElement('div');
        wrap.className = 'zg-promo-wrap';

        const offerBtn = document.createElement('button');
        offerBtn.type = 'button';
        offerBtn.className = 'zg-offer-pill';
        offerBtn.innerHTML = `🔥 ${promo.discountLabel} | <b>${promo.newPriceShort}</b> بدلاً من <s>${promo.oldPriceShort}</s>`;
        offerBtn.onclick = () => openUpgradeModal(`اغتنم عرض ${promo.discountLabel} على ${promo.toolName} — ${promo.newPriceFull} بدلاً من ${promo.oldPriceFull}!`);

        pill.onclick = () => openUpgradeModal(`قم بترقية حسابك لـ ${promo.toolName} الآن بـ ${promo.newPriceFull} بدلاً من ${promo.oldPriceFull}.`);

        wrap.appendChild(offerBtn);
        wrap.appendChild(pill);
        navRight.prepend(wrap);
      } else {
        pill.onclick = () => openUpgradeModal('قم بترقية حسابك من الباقة العادية إلى باقة Gold لفتح جميع المميزات بلا حدود.');
        navRight.prepend(pill);
      }
    }
  }

  window.ZiadaPlan = {
    DEFAULT_CONFIG,
    PAGE_PROMOS,
    getPagePromo,
    getConfig,
    isGold,
    requireGold,
    checkFeature,
    checkExport,
    checkLimit,
    canAutoSave,
    openUpgradeModal,
    closeUpgradeModal,
    buildWhatsappLink,
    trackExport: recordExportEvent,
    trackClose: recordSessionClose,
    trackOpen: recordSessionOpen
  };

  function boot() {
    injectNavPlanBadge();
    initActivityTracking();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();