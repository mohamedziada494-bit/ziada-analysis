// Ziada Analysis - Forgot Password & Change Password Module (Firebase Auth)
(function () {
  function injectStyles() {
    if (document.getElementById('ziadaAuthPassStyles')) return;
    const st = document.createElement('style');
    st.id = 'ziadaAuthPassStyles';
    st.textContent = `
      .forgot-pass-row {
        display: flex; justify-content: flex-end; margin: -0.4rem 0 0.85rem;
      }
      .forgot-pass-link {
        background: none; border: none; color: #38bdf8; font-size: 0.8rem;
        font-weight: 700; cursor: pointer; text-decoration: underline; font-family: inherit;
      }
      .forgot-pass-link:hover { color: #fde047; }
      .change-pass-dash-btn {
        width: 100%; padding: 0.65rem; background: rgba(56, 189, 248, 0.1);
        border: 1px solid rgba(56, 189, 248, 0.45); color: #7dd3fc; border-radius: 0.6rem;
        cursor: pointer; margin-top: 0.85rem; font-weight: 800; font-size: 0.85rem;
        display: flex; align-items: center; justify-content: center; gap: 7px;
        transition: all 0.25s; font-family: inherit;
      }
      .change-pass-dash-btn:hover { background: rgba(56, 189, 248, 0.22); color: #fff; }
      .zp-overlay {
        display: none; position: fixed; inset: 0; background: rgba(2, 6, 23, 0.88);
        backdrop-filter: blur(5px); z-index: 10000; justify-content: center; align-items: center;
        padding: 16px; direction: rtl; font-family: 'Cairo', sans-serif;
      }
      .zp-card {
        background: #111827; border: 1.5px solid #38bdf8; border-radius: 16px;
        padding: 24px 20px; width: 100%; max-width: 410px; text-align: right;
        box-shadow: 0 20px 55px rgba(0, 0, 0, 0.85); color: #f8fafc;
      }
      .zp-card h3 { color: #38bdf8; font-size: 1.15rem; font-weight: 900; margin-bottom: 6px; text-align: center; }
      .zp-card p { color: #94a3b8; font-size: 0.82rem; line-height: 1.7; margin-bottom: 14px; text-align: center; }
      .zp-msg {
        display: none; padding: 9px 11px; border-radius: 8px; font-size: 0.8rem;
        font-weight: 700; margin-bottom: 12px; text-align: center; line-height: 1.6;
      }
      .zp-msg.err { background: rgba(239, 68, 68, 0.18); border: 1px solid #ef4444; color: #fca5a5; }
      .zp-msg.ok { background: rgba(34, 197, 94, 0.18); border: 1px solid #22c55e; color: #86efac; }
      .zp-btns { display: flex; gap: 8px; margin-top: 10px; }
      .zp-btn-primary {
        flex: 1; padding: 10px; border-radius: 8px; border: none; font-weight: 800;
        font-size: 0.88rem; cursor: pointer; background: linear-gradient(135deg, #0284c7, #2563eb);
        color: #fff; font-family: inherit;
      }
      .zp-btn-cancel {
        padding: 10px 14px; border-radius: 8px; border: 1px solid #334155;
        background: #1f2937; color: #cbd5e1; font-weight: 700; cursor: pointer; font-family: inherit;
      }
    `;
    document.head.appendChild(st);
  }

  function injectUI() {
    // 1. إضافة رابط "نسيت كلمة المرور؟" داخل فورم تسجيل الدخول
    const loginForm = document.getElementById('login-form');
    const loginSubmitBtn = document.getElementById('login-btn-text');
    if (loginForm && loginSubmitBtn && !document.getElementById('btnForgotPassOpen')) {
      const row = document.createElement('div');
      row.className = 'forgot-pass-row';
      row.innerHTML = `<button type="button" id="btnForgotPassOpen" class="forgot-pass-link">نسيت كلمة المرور؟</button>`;
      loginForm.insertBefore(row, loginSubmitBtn);
      document.getElementById('btnForgotPassOpen').onclick = openForgotModal;
    }

    // 2. إضافة زرار "تغيير كلمة المرور" داخل الداشبورد فوق زر تسجيل الخروج
    const dashPanel = document.getElementById('dashboard-panel');
    const logoutBtn = dashPanel ? dashPanel.querySelector('.logout-btn') : null;
    if (dashPanel && logoutBtn && !document.getElementById('btnChangePassOpen')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btnChangePassOpen';
      btn.className = 'change-pass-dash-btn';
      btn.innerHTML = '<i class="fa-solid fa-key"></i> تغيير كلمة المرور';
      btn.onclick = openChangeModal;
      dashPanel.insertBefore(btn, logoutBtn);
    }

    // 3. حقن نافذتي استعادة وتغيير كلمة المرور
    if (!document.getElementById('zpForgotOverlay')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <!-- نافذة نسيت كلمة المرور -->
        <div id="zpForgotOverlay" class="zp-overlay">
          <div class="zp-card" onclick="event.stopPropagation()">
            <h3><i class="fa-solid fa-unlock-keyhole"></i> استعادة كلمة المرور</h3>
            <p>اكتب بريدك الإلكتروني المسجل وسنرسل لك رابطاً فورياً لإعادة تعيين كلمة المرور.</p>
            <div id="zpForgotMsg" class="zp-msg"></div>
            <div class="form-group">
              <label>البريد الإلكتروني</label>
              <input type="email" id="zpForgotEmail" dir="ltr" placeholder="coach@ziada.com">
            </div>
            <div class="zp-btns">
              <button type="button" id="zpForgotSubmit" class="zp-btn-primary">إرسال رابط الاستعادة</button>
              <button type="button" id="zpForgotClose" class="zp-btn-cancel">إغلاق</button>
            </div>
          </div>
        </div>

        <!-- نافذة تغيير كلمة المرور -->
        <div id="zpChangeOverlay" class="zp-overlay">
          <div class="zp-card" onclick="event.stopPropagation()">
            <h3><i class="fa-solid fa-key"></i> تغيير كلمة المرور</h3>
            <p>أدخل كلمة المرور الحالية ثم كلمة المرور الجديدة (6 أحرف على الأقل).</p>
            <div id="zpChangeMsg" class="zp-msg"></div>
            <div class="form-group">
              <label>كلمة المرور الحالية</label>
              <input type="password" id="zpCurPass" dir="ltr" placeholder="••••••••">
            </div>
            <div class="form-group">
              <label>كلمة المرور الجديدة</label>
              <input type="password" id="zpNewPass" dir="ltr" placeholder="••••••••">
            </div>
            <div class="form-group">
              <label>تأكيد كلمة المرور الجديدة</label>
              <input type="password" id="zpConfirmPass" dir="ltr" placeholder="••••••••">
            </div>
            <div class="zp-btns">
              <button type="button" id="zpChangeSubmit" class="zp-btn-primary">حفظ كلمة المرور الجديدة</button>
              <button type="button" id="zpChangeClose" class="zp-btn-cancel">إلغاء</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(wrap);

      document.getElementById('zpForgotOverlay').onclick = closeModals;
      document.getElementById('zpForgotClose').onclick = closeModals;
      document.getElementById('zpForgotSubmit').onclick = handleForgotSubmit;

      document.getElementById('zpChangeOverlay').onclick = closeModals;
      document.getElementById('zpChangeClose').onclick = closeModals;
      document.getElementById('zpChangeSubmit').onclick = handleChangeSubmit;
    }
  }

  function showBoxMsg(elId, text, type) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = text;
    el.className = 'zp-msg ' + (type === 'ok' ? 'ok' : 'err');
    el.style.display = 'block';
  }

  function hideBoxMsg(elId) {
    const el = document.getElementById(elId);
    if (el) el.style.display = 'none';
  }

  function closeModals() {
    const f = document.getElementById('zpForgotOverlay');
    const c = document.getElementById('zpChangeOverlay');
    if (f) f.style.display = 'none';
    if (c) c.style.display = 'none';
  }

  function openForgotModal() {
    hideBoxMsg('zpForgotMsg');
    const loginEmail = (document.getElementById('login-email')?.value || '').trim();
    document.getElementById('zpForgotEmail').value = loginEmail;
    document.getElementById('zpForgotOverlay').style.display = 'flex';
  }

  function openChangeModal() {
    hideBoxMsg('zpChangeMsg');
    document.getElementById('zpCurPass').value = '';
    document.getElementById('zpNewPass').value = '';
    document.getElementById('zpConfirmPass').value = '';
    document.getElementById('zpChangeOverlay').style.display = 'flex';
  }

  async function handleForgotSubmit() {
    const email = (document.getElementById('zpForgotEmail').value || '').trim();
    if (!email || !email.includes('@')) {
      return showBoxMsg('zpForgotMsg', 'يرجى كتابة بريد إلكتروني صحيح.', 'err');
    }
    const btn = document.getElementById('zpForgotSubmit');
    btn.disabled = true;
    btn.textContent = 'جاري الإرسال...';
    try {
      const fbAuth = firebase.auth();
      fbAuth.languageCode = 'ar';
      await fbAuth.sendPasswordResetEmail(email);
      showBoxMsg('zpForgotMsg', 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني ✓ (راجع مجلد الرسائل غير المرغوب فيها Spam إن لم تجده في الوارد).', 'ok');
    } catch (err) {
      let msg = 'تعذر إرسال الرابط: ' + err.message;
      if (err.code === 'auth/user-not-found') msg = 'هذا البريد الإلكتروني غير مسجل في المنصة.';
      else if (err.code === 'auth/invalid-email') msg = 'صيغة البريد الإلكتروني غير صحيحة.';
      else if (err.code === 'auth/too-many-requests') msg = 'تم إرسال محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً.';
      showBoxMsg('zpForgotMsg', msg, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = 'إرسال رابط الاستعادة';
    }
  }

  async function handleChangeSubmit() {
    const curPass = document.getElementById('zpCurPass').value;
    const newPass = document.getElementById('zpNewPass').value;
    const confPass = document.getElementById('zpConfirmPass').value;

    if (!curPass) return showBoxMsg('zpChangeMsg', 'يرجى إدخال كلمة المرور الحالية.', 'err');
    if (newPass.length < 6) return showBoxMsg('zpChangeMsg', 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.', 'err');
    if (newPass !== confPass) return showBoxMsg('zpChangeMsg', 'كلمة المرور الجديدة وتأكيدها غير متطابقتين.', 'err');
    if (curPass === newPass) return showBoxMsg('zpChangeMsg', 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.', 'err');

    const user = firebase.auth().currentUser;
    if (!user || !user.email) {
      return showBoxMsg('zpChangeMsg', 'يرجى تسجيل الخروج والدخول مرة أخرى قبل تغيير كلمة المرور.', 'err');
    }

    const btn = document.getElementById('zpChangeSubmit');
    btn.disabled = true;
    btn.textContent = 'جاري التحديث...';
    try {
      const cred = firebase.auth.EmailAuthProvider.credential(user.email, curPass);
      await user.reauthenticateWithCredential(cred);
      await user.updatePassword(newPass);
      showBoxMsg('zpChangeMsg', 'تم تغيير كلمة المرور بنجاح ✓', 'ok');
      setTimeout(closeModals, 1400);
    } catch (err) {
      let msg = 'حدث خطأ: ' + err.message;
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-login-credentials') msg = 'كلمة المرور الحالية غير صحيحة.';
      else if (err.code === 'auth/weak-password') msg = 'كلمة المرور الجديدة ضعيفة جداً (6 أحرف على الأقل).';
      else if (err.code === 'auth/too-many-requests') msg = 'محاولات كثيرة خاطئة، حاول لاحقاً.';
      showBoxMsg('zpChangeMsg', msg, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = 'حفظ كلمة المرور الجديدة';
    }
  }

  function boot() {
    injectStyles();
    injectUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();