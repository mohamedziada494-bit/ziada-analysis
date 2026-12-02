// Ziada Analysis - Referee Live Studio + Fullscreen Wide Camera + Pre/Post Buffer + Zoom + Tab Capture + QR Sync
(function () {
  const URL_ROOM_ID = new URLSearchParams(window.location.search).get('room');
  const IS_RECEIVER = !!URL_ROOM_ID;
  const CUSTOM_CASES_KEY = 'ziada_ref_custom_cases_v1';
  const RL_DB_NAME = 'ZiadaRefLiveStudioDB';
  const RL_STORE_NAME = 'sessions';
  const RL_SESSION_KEY = 'ref_live_session_v1';
  const CHUNK_SIZE = 32 * 1024;
  const PEER_ICE_CONFIG = {
    config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] }
  };

  const MAIN_REF_BUTTONS = [
    { tag: 'ركلة جزاء (Penalty)', role: 'حكم الساحة', icon: 'fa-futbol', color: '#ef4444', cls: 'rl-act-crit' },
    { tag: 'فرصة محققة (DOGSO)', role: 'حكم الساحة', icon: 'fa-bolt', color: '#f87171', cls: 'rl-act-crit' },
    { tag: 'بطاقة حمراء / لعب عنيف', role: 'حكم الساحة', icon: 'fa-square', color: '#ef4444', cls: 'rl-act-crit' },
    { tag: 'لمس يد (Handball)', role: 'حكم الساحة', icon: 'fa-hand', color: '#fb7185', cls: 'rl-act-crit' },
    { tag: 'تسلل مؤثر (Offside)', role: 'حكم الساحة', icon: 'fa-flag', color: '#f43f5e', cls: 'rl-act-crit' },
    { tag: 'صحة هدف / خط المرمى', role: 'حكم الساحة', icon: 'fa-bullseye', color: '#fbbf24', cls: 'rl-act-crit' },
    { tag: 'تدخل متهور (إنذار)', role: 'حكم الساحة', icon: 'fa-square', color: '#facc15', cls: 'rl-act-warn' },
    { tag: 'منع هجمة واعدة (SPA)', role: 'حكم الساحة', icon: 'fa-shield', color: '#f59e0b', cls: 'rl-act-warn' },
    { tag: 'إتاحة الفرصة (Advantage)', role: 'حكم الساحة', icon: 'fa-forward', color: '#38bdf8', cls: 'rl-act-main' },
    { tag: 'تمثيل وخداع (Simulation)', role: 'حكم الساحة', icon: 'fa-masks-theater', color: '#c084fc', cls: 'rl-act-main' },
    { tag: 'تمركز وزاوية رؤية الحكم', role: 'حكم الساحة', icon: 'fa-eye', color: '#a78bfa', cls: 'rl-act-main' },
    { tag: 'إدارة المباراة / اعتراض', role: 'حكم الساحة', icon: 'fa-user-tie', color: '#60a5fa', cls: 'rl-act-main' }
  ];

  const AR_REF_BUTTONS = [
    { tag: 'AR: قرار تسلل (Offside)', role: 'المساعدين', icon: 'fa-flag', color: '#06b6d4', cls: 'rl-act-ar' },
    { tag: 'AR: تأخير الراية (Wait & See)', role: 'المساعدين', icon: 'fa-clock', color: '#22d3ee', cls: 'rl-act-ar' },
    { tag: 'AR: موازاة آخر مدافع', role: 'المساعدين', icon: 'fa-person-running', color: '#38bdf8', cls: 'rl-act-ar' },
    { tag: 'AR: كرة داخل / خارج الملعب', role: 'المساعدين', icon: 'fa-arrows-left-right', color: '#0ea5e9', cls: 'rl-act-ar' },
    { tag: 'AR: أخطاء منطقة المساعد', role: 'المساعدين', icon: 'fa-ban', color: '#f43f5e', cls: 'rl-act-ar' },
    { tag: 'AR: مراقبة الحارس بالجزاء', role: 'المساعدين', icon: 'fa-hands', color: '#fbbf24', cls: 'rl-act-ar' },
    { tag: 'AR: التعاون وإشارة الراية', role: 'المساعدين', icon: 'fa-headset', color: '#a78bfa', cls: 'rl-act-ar' },
    { tag: '4th: المنطقة الفنية والتبديلات', role: 'الحكم الرابع', icon: 'fa-clipboard-user', color: '#10b981', cls: 'rl-act-4th' }
  ];

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function toast(msg) {
    if (typeof window.showToast === 'function') { window.showToast(msg); return; }
    const t = document.getElementById('toastMsg');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._rlT);
    t._rlT = setTimeout(() => t.classList.remove('show'), 2500);
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  async function ensurePeerLibs() {
    if (!window.Peer) await loadScriptOnce('https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js').catch(() => {});
    if (!window.QRCode) await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js').catch(() => {});
  }

  async function ensureHlsLib() {
    if (!window.Hls) await loadScriptOnce('https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js').catch(() => {});
  }

  // =========================================================================
  // 1. حقن التنسيقات (CSS)
  // =========================================================================
  function injectStyles() {
    if (document.getElementById('rlInjectedStyles')) return;
    const style = document.createElement('style');
    style.id = 'rlInjectedStyles';
    style.textContent = `
      body.rl-receiver-mode #appUI,
      body.rl-receiver-mode #recoveryModal { display:none !important; }
      .main-tab-btn.live-tab-btn.active { background:linear-gradient(135deg,#dc2626,#ef4444); border-color:#fca5a5; box-shadow:0 4px 16px rgba(239,68,68,0.38); }

      .rl-scoreboard-bar { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:var(--card-bg); border:1px solid var(--border-color); border-radius:10px; padding:10px 16px; }
      .rl-team-box { display:flex; align-items:center; gap:8px; flex:1; min-width:170px; }
      .rl-score-counter { display:inline-flex; align-items:center; gap:6px; background:#070b12; padding:4px 8px; border-radius:7px; border:1px solid #334155; }
      .rl-score-counter button { background:#1e293b; color:#fff; border:none; width:24px; height:24px; border-radius:5px; cursor:pointer; font-weight:900; }
      .rl-score-counter button:hover { background:var(--primary); color:#070b12; }
      .rl-score-num { font-size:18px; font-weight:900; color:var(--accent); min-width:22px; text-align:center; }
      .rl-btn-qr { background:linear-gradient(135deg,#059669,#10b981); color:#fff; border:1px solid #34d399; padding:7px 14px; border-radius:8px; cursor:pointer; font-weight:800; display:inline-flex; align-items:center; gap:7px; font-size:12.5px; transition:0.2s; white-space:nowrap; }
      .rl-btn-qr:hover { filter:brightness(1.1); }
      .rl-peer-count { background:#070b12; color:#4ade80; padding:1px 7px; border-radius:999px; font-size:11px; font-weight:900; display:none; }

      .rl-source-bar { background:var(--card-bg); border:1px solid var(--border-color); border-radius:10px; padding:12px 16px; display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between; }
      .rl-source-group { display:flex; gap:7px; align-items:center; flex:1; min-width:240px; }
      .rl-btn-source { background:#1f2937; color:#fff; border:1px solid #334155; padding:8px 12px; border-radius:7px; font-weight:700; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; transition:0.2s; white-space:nowrap; }
      .rl-btn-source:hover { background:var(--primary); color:#070b12; border-color:var(--primary); }
      .rl-btn-camera { background:linear-gradient(135deg,#0284c7,#2563eb); border-color:var(--primary); }
      .rl-btn-camera.active { background:var(--danger); border-color:var(--danger); color:#fff; }
      .rl-btn-screen { background:linear-gradient(135deg,#7c3aed,#9333ea); border-color:#a855f7; }
      .rl-btn-screen.active { background:var(--danger); border-color:var(--danger); color:#fff; }
      .rl-btn-cameraman { background:#1e1b4b; border-color:#818cf8; color:#c7d2fe; }
      .rl-btn-cameraman.active { background:#6366f1; color:#fff; }

      .rl-viewport-box { background:var(--card-bg); border:1px solid var(--border-color); border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:12px; }
      .rl-video-container { position:relative; width:100%; height:54vh; min-height:240px; background:#000; border-radius:10px; overflow:hidden; display:flex; justify-content:center; align-items:center; border:1px solid #1e293b; touch-action:none; }
      #rlVideo { width:100%; height:100%; object-fit:contain; transition:transform 0.15s ease-out; }
      .rl-video-container.fill-screen #rlVideo { object-fit:cover; }
      .rl-rec-indicator { position:absolute; top:12px; right:12px; background:rgba(220,38,38,0.9); color:#fff; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:800; display:none; align-items:center; gap:6px; z-index:5; animation:pulseRed 1.4s infinite; }
      .rl-wakelock-pill { position:absolute; top:12px; left:12px; background:rgba(15,23,42,0.85); border:1px solid rgba(16,185,129,0.5); color:#4ade80; padding:3px 10px; border-radius:16px; font-size:11px; font-weight:700; display:none; align-items:center; gap:5px; z-index:5; }
      .rl-buffer-pill { position:absolute; bottom:10px; right:10px; background:rgba(2,6,23,0.84); border:1px solid rgba(56,189,248,0.5); color:#38bdf8; padding:3px 11px; border-radius:16px; font-size:11px; font-weight:800; display:none; align-items:center; gap:5px; z-index:5; pointer-events:none; }
      .rl-buffer-pill.ready { border-color:rgba(16,185,129,0.6); color:#4ade80; }

      .rl-zoom-bar { display:none; position:absolute; bottom:10px; left:10px; z-index:15; align-items:center; gap:5px; background:rgba(7,11,18,0.82); backdrop-filter:blur(6px); border:1px solid rgba(56,189,248,0.55); border-radius:999px; padding:4px 6px; direction:ltr; box-shadow:0 4px 16px rgba(0,0,0,0.6); }
      .rl-zoom-btn { width:34px; height:34px; border-radius:50%; border:1px solid rgba(255,255,255,0.22); background:#1e293b; color:#fff; font-size:14px; font-weight:900; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; }
      .rl-zoom-btn:hover { background:var(--primary); color:#070b12; border-color:var(--primary); }
      .rl-zoom-btn:disabled { opacity:0.35; cursor:not-allowed; }
      .rl-zoom-val { min-width:48px; height:30px; border-radius:999px; border:none; background:transparent; color:#e2e8f0; font-family:monospace; font-size:13px; font-weight:900; cursor:pointer; padding:0 6px; }
      .rl-zoom-val.zoomed { background:rgba(245,158,11,0.2); color:#fbbf24; }
      body.rl-cameraman-mode .rl-zoom-bar,
      body.rl-cam-active .rl-zoom-bar { display:flex; }

      .rl-hud-bar { display:none; position:absolute; top:8px; left:8px; right:8px; z-index:12; justify-content:space-between; align-items:center; gap:6px; pointer-events:none; }
      .rl-hud-group { display:flex; align-items:center; gap:6px; pointer-events:auto; flex-wrap:wrap; }
      .rl-hud-btn { background:rgba(7,11,18,0.78); backdrop-filter:blur(4px); color:#fff; border:1px solid rgba(255,255,255,0.28); padding:5px 10px; border-radius:20px; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; }
      .rl-hud-btn.rec { background:rgba(220,38,38,0.88); border-color:#fca5a5; }
      .rl-hud-btn.rec.recording { background:#991b1b; animation:pulseRed 1.3s infinite; }
      .rl-hud-timer { font-family:monospace; direction:ltr; background:rgba(7,11,18,0.82); color:#f87171; border:1px solid rgba(239,68,68,0.55); padding:4px 10px; border-radius:20px; font-size:13px; font-weight:900; }

      .rl-record-bar { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:#0f172a; padding:12px 18px; border-radius:10px; border:1px solid rgba(239,68,68,0.5); }
      .rl-timer { font-family:monospace; font-size:25px; font-weight:900; color:var(--danger); display:flex; align-items:center; gap:10px; direction:ltr; }
      .rl-rec-opts { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
      .rl-btn-record { background:var(--danger); color:#fff; border:none; padding:10px 20px; border-radius:8px; font-weight:800; font-size:13.5px; cursor:pointer; display:inline-flex; align-items:center; gap:8px; transition:0.25s; }
      .rl-btn-record.recording { background:#b91c1c; animation:pulseRed 1.5s infinite; }

      .rl-role-tabs { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; background:#0b1220; border:1px solid #1e293b; padding:8px 10px; border-radius:10px; }
      .rl-role-tab-group { display:flex; gap:6px; flex-wrap:wrap; }
      .rl-role-btn { background:#1e293b; color:#cbd5e1; border:1px solid #334155; padding:6px 13px; border-radius:8px; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:6px; transition:0.2s; }
      .rl-role-btn.active { background:linear-gradient(135deg,#6d28d9,#8b5cf6); color:#fff; border-color:#c4b5fd; }
      .rl-custom-inline { display:flex; gap:6px; align-items:center; flex:1; max-width:520px; min-width:230px; flex-wrap:wrap; }

      .rl-actions-grid { display:none; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:9px; }
      .rl-actions-grid.active { display:grid; }
      .rl-btn-action { background:linear-gradient(135deg,#1e293b,#0f172a); border:1.5px solid var(--border-color); color:#fff; padding:12px 9px; border-radius:10px; font-size:12.5px; font-weight:800; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:5px; transition:0.2s; box-shadow:0 4px 12px rgba(0,0,0,0.35); text-align:center; position:relative; }
      .rl-btn-action:hover { transform:translateY(-2px); border-color:var(--primary); filter:brightness(1.18); }
      .rl-btn-action:active { transform:scale(0.95); }
      .rl-btn-action i { font-size:17px; }
      .rl-act-crit { border-color:#ef4444; } .rl-act-warn { border-color:#f59e0b; } .rl-act-main { border-color:#8b5cf6; }
      .rl-act-ar { border-color:#06b6d4; } .rl-act-4th { border-color:#10b981; } .rl-act-custom { border-color:#d946ef; }
      .rl-del-custom-chip { position:absolute; top:5px; left:6px; background:rgba(153,27,27,0.88); color:#fecaca; border:none; width:21px; height:21px; border-radius:50%; font-size:12px; cursor:pointer; display:flex; align-items:center; justify-content:center; }

      .rl-status-banner { display:none; background:rgba(16,185,129,0.14); border:1px solid var(--success); color:#4ade80; padding:9px 15px; border-radius:8px; font-weight:800; font-size:13px; align-items:center; justify-content:center; gap:10px; }
      .rl-restore-bar { display:none; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.45); color:#bae6fd; padding:9px 14px; border-radius:9px; font-size:12.5px; font-weight:700; }

      .rl-btn-dl { background:var(--success); color:#fff; padding:5px 11px; border-radius:6px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:5px; border:none; cursor:pointer; }
      .rl-btn-prev { background:#0284c7; color:#fff; padding:5px 11px; border-radius:6px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:5px; border:none; cursor:pointer; }
      .rl-btn-del { background:#991b1b; color:#fff; padding:5px 9px; border-radius:6px; font-size:12px; border:none; cursor:pointer; }

      .rl-qr-wrap { background:#fff; padding:14px; border-radius:14px; display:inline-flex; justify-content:center; align-items:center; margin:12px auto; min-width:218px; min-height:218px; box-shadow:0 8px 28px rgba(0,0,0,0.5); }
      .rl-qr-pill { display:inline-flex; align-items:center; gap:7px; padding:5px 14px; border-radius:999px; font-size:12px; font-weight:800; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.45); color:#4ade80; margin-bottom:8px; }
      .rl-qr-link { display:flex; gap:6px; margin-top:10px; }
      .rl-qr-link input { flex:1; background:#070b12; color:#94a3b8; border:1px solid #334155; border-radius:7px; padding:7px 10px; font-size:11.5px; direction:ltr; outline:none; }

      /* واجهة المستقبِل عبر QR (غرفة تقييم الحكام) */
      #rlReceiverAppUI { display:none; max-width:1100px; width:100%; margin:auto; flex-direction:column; gap:12px; }
      .rlb-nav { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:var(--card-bg); padding:12px 16px; border-radius:12px; border:1px solid var(--border-color); }
      .rlb-status { display:inline-flex; align-items:center; gap:7px; padding:5px 12px; border-radius:999px; font-size:12px; font-weight:800; }
      .rlb-status.connecting { background:rgba(245,158,11,0.16); color:#fde68a; border:1px solid rgba(245,158,11,0.45); }
      .rlb-status.connected { background:rgba(16,185,129,0.16); color:#4ade80; border:1px solid rgba(16,185,129,0.45); }
      .rlb-status.disconnected { background:rgba(239,68,68,0.16); color:#fca5a5; border:1px solid rgba(239,68,68,0.45); }
      .rlb-mute { background:#1f2937; color:#38bdf8; border:1px solid rgba(56,189,248,0.5); padding:6px 13px; border-radius:8px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:6px; }
      .rlb-mute.muted { color:#fca5a5; border-color:rgba(239,68,68,0.5); }
      .rlb-score { display:flex; justify-content:center; align-items:center; gap:14px; flex-wrap:wrap; background:linear-gradient(135deg,#0f172a,#111827); border:1px solid rgba(139,92,246,0.35); border-radius:12px; padding:12px 16px; text-align:center; }
      .rlb-team { font-size:16px; font-weight:900; color:#f8fafc; }
      .rlb-score-pill { background:#070b12; border:1px solid var(--accent); color:var(--accent); padding:4px 16px; border-radius:10px; font-size:20px; font-weight:900; direction:ltr; }
      .rlb-tag { font-size:12px; font-weight:800; color:#c4b5fd; background:rgba(139,92,246,0.18); padding:3px 10px; border-radius:20px; }
      .rlb-transfer { display:none; flex-direction:column; gap:6px; background:rgba(16,185,129,0.12); border:1px solid var(--success); border-radius:10px; padding:10px 14px; }
      .rlb-track { width:100%; height:7px; background:#1f2937; border-radius:999px; overflow:hidden; }
      .rlb-fill { height:100%; width:0%; background:linear-gradient(90deg,#10b981,#38bdf8); transition:width 0.12s; }
      .rlb-cat-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:9px; }
      .rlb-cat-card { position:relative; background:linear-gradient(135deg,#1e293b,#0f172a); border:1.5px solid #334155; border-radius:12px; padding:12px 9px; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:5px; text-align:center; transition:0.2s; color:#fff; }
      .rlb-cat-card:hover { transform:translateY(-2px); border-color:var(--primary); }
      .rlb-cat-card.selected { border-color:var(--primary); background:linear-gradient(135deg,#0c4a6e,#0f172a); box-shadow:0 0 18px rgba(56,189,248,0.35); }
      .rlb-cat-card.has-new { border-color:#10b981; box-shadow:0 0 14px rgba(16,185,129,0.45); }
      .rlb-new-badge { position:absolute; top:6px; left:6px; background:#ef4444; color:#fff; font-size:10px; font-weight:900; padding:1px 6px; border-radius:999px; }
      .rlb-player { display:none; background:var(--card-bg); border:1.5px solid var(--primary); border-radius:12px; padding:12px; flex-direction:column; gap:10px; }
      .rlb-vid-wrap { position:relative; width:100%; height:54vh; min-height:240px; background:#000; border-radius:9px; overflow:hidden; display:flex; align-items:center; justify-content:center; }
      #rlBenchVideo { width:100%; height:100%; object-fit:contain; transition:transform 0.2s ease; }
      .rlb-list-box { background:var(--card-bg); border:1px solid var(--border-color); border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:10px; }
      .rlb-clips-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(265px,1fr)); gap:10px; }
      .rlb-clip-card { background:#0b1220; border:1px solid #1e293b; border-radius:10px; padding:11px; display:flex; flex-direction:column; gap:8px; }
      .rlb-clip-card.playing { border-color:var(--primary); box-shadow:0 0 14px rgba(56,189,248,0.28); }

      /* وضع المصوّر الكامل */
      body.rl-cameraman-mode { padding:4px; background:#000; }
      body.rl-cameraman-mode .top-nav,
      body.rl-cameraman-mode .match-meta-card,
      body.rl-cameraman-mode .main-tabs,
      body.rl-cameraman-mode .relink-banner,
      body.rl-cameraman-mode .rl-scoreboard-bar,
      body.rl-cameraman-mode .rl-source-bar,
      body.rl-cameraman-mode .rl-record-bar,
      body.rl-cameraman-mode .rl-log-wrap,
      body.rl-cameraman-mode .rl-restore-bar,
      body.rl-cameraman-mode .rl-custom-inline { display:none !important; }
      body.rl-cameraman-mode .main-wrapper { max-width:100%; gap:5px; }
      body.rl-cameraman-mode .rl-viewport-box { padding:4px; gap:5px; border:none; background:#000; border-radius:0; }
      body.rl-cameraman-mode .rl-video-container { height:calc(100dvh - 150px); min-height:170px; border-radius:8px; }
      body.rl-cameraman-mode .rl-hud-bar { display:flex; }
      body.rl-cameraman-mode .rl-rec-indicator,
      body.rl-cameraman-mode .rl-wakelock-pill { display:none !important; }
      body.rl-cameraman-mode .rl-role-tabs { padding:4px 6px; border-radius:8px; }
      body.rl-cameraman-mode .rl-role-btn { padding:4px 10px; font-size:11px; }
      body.rl-cameraman-mode .rl-actions-grid.active { grid-template-columns:repeat(4,1fr); gap:5px; }
      body.rl-cameraman-mode .rl-btn-action { flex-direction:row; padding:7px 5px; font-size:11px; border-radius:7px; min-height:36px; gap:4px; }
      body.rl-cameraman-mode .rl-btn-action i { font-size:13px; }

      @media (orientation:landscape) and (max-height:560px) {
        body.rl-cam-active:not(.rl-show-full-ui) { padding:4px; background:#000; }
        body.rl-cam-active:not(.rl-show-full-ui) .top-nav,
        body.rl-cam-active:not(.rl-show-full-ui) .match-meta-card,
        body.rl-cam-active:not(.rl-show-full-ui) .main-tabs,
        body.rl-cam-active:not(.rl-show-full-ui) .relink-banner,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-scoreboard-bar,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-source-bar,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-record-bar,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-log-wrap,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-restore-bar,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-custom-inline { display:none !important; }
        body.rl-cam-active:not(.rl-show-full-ui) .main-wrapper { max-width:100%; gap:5px; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-viewport-box { padding:4px; gap:5px; border:none; background:#000; border-radius:0; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-video-container { height:calc(100dvh - 142px); min-height:150px; border-radius:8px; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-hud-bar { display:flex; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-rec-indicator,
        body.rl-cam-active:not(.rl-show-full-ui) .rl-wakelock-pill { display:none !important; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-actions-grid.active { grid-template-columns:repeat(4,1fr); gap:4px; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-btn-action { flex-direction:row; padding:6px 4px; font-size:10.5px; border-radius:7px; min-height:34px; gap:4px; }
        body.rl-cam-active:not(.rl-show-full-ui) .rl-btn-action i { font-size:12px; }
      }
      @media (max-width:720px) {
        .rl-video-container { height:38vh; min-height:210px; }
        .rl-actions-grid.active { grid-template-columns:repeat(2,1fr); }
        .rl-timer { font-size:20px; }
        .rlb-cat-grid { grid-template-columns:repeat(2,1fr); }
        .rlb-clips-grid { grid-template-columns:1fr; }
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 2. وضع المستقبِل عبر QR Code (غرفة تقييم الحكام بدون تسجيل دخول)
  // =========================================================================
  let benchPeer = null, benchConn = null, benchMuted = false, benchAudioCtx = null;
  let benchClips = [], benchSelectedCat = 'ALL', benchUnseen = {}, benchIncoming = {}, benchPlayingId = null, benchRot = 0;

  function unlockBenchAudio() {
    try {
      if (!benchAudioCtx) benchAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (benchAudioCtx.state === 'suspended') benchAudioCtx.resume();
    } catch (e) {}
  }

  function playBenchBeep() {
    if (benchMuted) return;
    try {
      unlockBenchAudio();
      if (!benchAudioCtx) return;
      const now = benchAudioCtx.currentTime;
      const osc = benchAudioCtx.createOscillator(), gain = benchAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(1120, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain); gain.connect(benchAudioCtx.destination);
      osc.start(now); osc.stop(now + 0.3);
    } catch (e) {}
  }

  function applyBenchRotation() {
    const wrap = document.getElementById('rlBenchVidWrap'), vid = document.getElementById('rlBenchVideo');
    if (!wrap || !vid) return;
    if (benchRot === 90 || benchRot === 270) {
      vid.style.width = wrap.clientHeight + 'px';
      vid.style.height = wrap.clientWidth + 'px';
      vid.style.transform = `rotate(${benchRot}deg)`;
    } else {
      vid.style.width = '100%';
      vid.style.height = '100%';
      vid.style.transform = benchRot ? `rotate(${benchRot}deg)` : '';
    }
  }

  function setBenchStatus(state, text) {
    const el = document.getElementById('rlbConnStatus');
    if (!el) return;
    el.className = 'rlb-status ' + state;
    el.innerHTML = state === 'connected'
      ? `<i class="fa-solid fa-circle"></i> ${text}`
      : (state === 'connecting' ? `<i class="fa-solid fa-circle-notch fa-spin"></i> ${text}` : `<i class="fa-solid fa-triangle-exclamation"></i> ${text}`);
    const rc = document.getElementById('rlbReconnectBtn');
    if (rc) rc.style.display = state === 'disconnected' ? 'inline-flex' : 'none';
  }

  function renderBenchCategories() {
    const grid = document.getElementById('rlbCatGrid');
    if (!grid) return;
    const baseTags = MAIN_REF_BUTTONS.slice(0, 6).concat(AR_REF_BUTTONS.slice(0, 2));
    const map = new Map();
    baseTags.forEach(b => map.set(b.tag, { tag: b.tag, icon: b.icon, color: b.color }));
    benchClips.forEach(c => {
      if (!map.has(c.tag)) map.set(c.tag, { tag: c.tag, icon: 'fa-scale-balanced', color: '#d946ef' });
    });

    grid.innerHTML = '';
    map.forEach(cat => {
      const count = benchClips.filter(c => c.tag === cat.tag).length;
      const unseen = benchUnseen[cat.tag] || 0;
      const isSel = benchSelectedCat === cat.tag;
      const btn = document.createElement('button');
      btn.className = `rlb-cat-card ${isSel ? 'selected' : ''} ${unseen > 0 ? 'has-new' : ''}`;
      btn.style.borderColor = isSel ? '#38bdf8' : cat.color;
      btn.innerHTML = `
        ${unseen > 0 ? `<span class="rlb-new-badge">+${unseen} جديد</span>` : ''}
        <i class="fa-solid ${cat.icon}" style="color:${cat.color}; font-size:19px;"></i>
        <span style="font-size:12.5px; font-weight:800;">${esc(cat.tag)}</span>
        <span style="font-size:11px; font-weight:800; color:#cbd5e1; background:#070b12; padding:2px 9px; border-radius:999px; border:1px solid #334155;">${count} لقطة</span>
      `;
      btn.onclick = () => selectBenchCat(cat.tag);
      grid.appendChild(btn);
    });
  }

  function selectBenchCat(catKey) {
    unlockBenchAudio();
    benchSelectedCat = catKey;
    if (catKey === 'ALL') benchUnseen = {};
    else benchUnseen[catKey] = 0;
    renderBenchCategories();
    renderBenchClips();
  }

  function renderBenchClips() {
    const listEl = document.getElementById('rlbClipsList');
    if (!listEl) return;
    const filtered = benchSelectedCat === 'ALL' ? benchClips : benchClips.filter(c => c.tag === benchSelectedCat);
    const title = benchSelectedCat === 'ALL' ? 'جميع لقطات التحكيم المستلمة' : benchSelectedCat;
    document.getElementById('rlbSelTitle').innerHTML = `<i class="fa-solid fa-film"></i> ${esc(title)} (${filtered.length})`;

    if (!filtered.length) {
      listEl.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:var(--text-muted); padding:20px; font-size:13px;">${benchSelectedCat === 'ALL' ? 'بانتظار تقطيع أول حالة تحكيمية من جهاز المحلل...' : 'لا توجد لقطات في هذا القسم حتى الآن.'}</div>`;
      return;
    }

    listEl.innerHTML = '';
    filtered.slice().reverse().forEach(c => {
      const card = document.createElement('div');
      card.className = `rlb-clip-card ${benchPlayingId === c.id ? 'playing' : ''}`;
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span style="font-size:13px; font-weight:800; color:var(--primary);">${esc(c.tag)}</span>
          <span style="font-size:11.5px; color:var(--text-muted); font-weight:700; direction:ltr;">${esc(c.time)}</span>
        </div>
        <div style="font-size:11.5px; color:var(--text-muted); font-weight:700;">${esc(c.role || 'حكم الساحة')} • ${esc(c.half)} • ${c.durationSec}ث</div>
        <div style="display:flex; gap:7px;"></div>
      `;
      const actRow = card.lastElementChild;
      const playB = document.createElement('button');
      playB.className = 'rl-btn-prev'; playB.style.flex = '1'; playB.style.justifyContent = 'center';
      playB.innerHTML = '<i class="fa-solid fa-play"></i> تشغيل';
      playB.onclick = () => playBenchClip(c.id);
      const dlB = document.createElement('button');
      dlB.className = 'rl-btn-dl'; dlB.style.flex = '1'; dlB.style.justifyContent = 'center';
      dlB.innerHTML = '<i class="fa-solid fa-download"></i> تحميل';
      dlB.onclick = () => downloadBenchClip(c.id);
      actRow.appendChild(playB); actRow.appendChild(dlB);
      listEl.appendChild(card);
    });
  }

  function playBenchClip(id) {
    unlockBenchAudio();
    const c = benchClips.find(x => x.id === id);
    if (!c || !c.url) return;
    benchPlayingId = id;
    if (benchUnseen[c.tag]) benchUnseen[c.tag] = 0;
    const box = document.getElementById('rlbPlayerBox');
    const vid = document.getElementById('rlBenchVideo');
    document.getElementById('rlbPlayerTitle').innerHTML = `<i class="fa-solid fa-play-circle"></i> ${esc(c.tag)} — ${esc(c.time)} (${esc(c.role || 'حكم الساحة')})`;
    document.getElementById('rlbDlBtn').onclick = () => downloadBenchClip(id);
    box.style.display = 'flex';
    vid.src = c.url;
    setTimeout(applyBenchRotation, 60);
    vid.play().catch(() => {});
    renderBenchCategories();
    renderBenchClips();
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function downloadBenchClip(id) {
    const c = benchClips.find(x => x.id === id);
    if (!c || !c.url) return;
    const a = document.createElement('a');
    a.href = c.url;
    a.download = `Ziada_RefBench_${c.tag.replace(/[\s/\\:*?"<>|()]/g, '_')}_${c.time.replace(/:/g, '-')}.${c.ext || 'mp4'}`;
    a.click();
  }

  function handleBenchData(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'meta') {
      document.getElementById('rlbTeamA').textContent = msg.teamA || 'الفريق الأول';
      document.getElementById('rlbTeamB').textContent = msg.teamB || 'الفريق الثاني';
      document.getElementById('rlbScoreA').textContent = msg.scoreA ?? 0;
      document.getElementById('rlbScoreB').textContent = msg.scoreB ?? 0;
      document.getElementById('rlbHalf').textContent = msg.half || 'الشوط الأول';
      const refTag = document.getElementById('rlbRefName');
      if (msg.refName) { refTag.textContent = '⚖️ ' + msg.refName; refTag.style.display = 'inline-block'; }
      else refTag.style.display = 'none';
    } else if (msg.type === 'clip-start') {
      if (benchClips.some(c => c.id === msg.id)) return;
      benchIncoming[msg.id] = { meta: msg, chunks: new Array(msg.totalChunks), received: 0 };
      document.getElementById('rlbTransferBar').style.display = 'flex';
      document.getElementById('rlbTransferText').textContent = `جاري استلام: ${msg.tag} (${msg.time})`;
      document.getElementById('rlbTransferPct').textContent = '0%';
      document.getElementById('rlbTransferFill').style.width = '0%';
    } else if (msg.type === 'clip-chunk') {
      const inc = benchIncoming[msg.id];
      if (!inc) return;
      inc.chunks[msg.idx] = msg.data;
      inc.received++;
      const pct = Math.min(99, Math.round((inc.received / Math.max(1, inc.meta.totalChunks)) * 100));
      document.getElementById('rlbTransferPct').textContent = `${pct}%`;
      document.getElementById('rlbTransferFill').style.width = `${pct}%`;
    } else if (msg.type === 'clip-end') {
      const inc = benchIncoming[msg.id];
      if (!inc) return;
      const blob = new Blob(inc.chunks, { type: inc.meta.mime || 'video/mp4' });
      const clip = {
        id: inc.meta.id, tag: inc.meta.tag, role: inc.meta.role || 'حكم الساحة',
        time: inc.meta.time, half: inc.meta.half, durationSec: inc.meta.durationSec,
        ext: inc.meta.ext || 'mp4', blob, url: URL.createObjectURL(blob)
      };
      delete benchIncoming[msg.id];
      if (!benchClips.some(c => c.id === clip.id)) {
        benchClips.push(clip);
        if (benchSelectedCat !== clip.tag) benchUnseen[clip.tag] = (benchUnseen[clip.tag] || 0) + 1;
        playBenchBeep();
        toast(`⚡ وصلت لقطة تحكيمية: ${clip.tag} (${clip.time})`);
      }
      document.getElementById('rlbTransferFill').style.width = '100%';
      document.getElementById('rlbTransferPct').textContent = '100%';
      setTimeout(() => { if (!Object.keys(benchIncoming).length) document.getElementById('rlbTransferBar').style.display = 'none'; }, 700);
      renderBenchCategories();
      renderBenchClips();
    }
  }

  async function connectBenchRoom() {
    setBenchStatus('connecting', 'جاري الربط بمحلل الحكام...');
    await ensurePeerLibs();
    if (!window.Peer) return setBenchStatus('disconnected', 'تعذر تحميل مكتبة الربط');
    if (benchPeer) { try { benchPeer.destroy(); } catch (e) {} }
    benchPeer = new Peer(PEER_ICE_CONFIG);
    benchPeer.on('open', () => {
      benchConn = benchPeer.connect(URL_ROOM_ID, { reliable: true });
      benchConn.on('open', () => {
        setBenchStatus('connected', 'متصل بمحلل الحكام ✓');
        toast('تم الاتصال بنجاح — بانتظار لقطات التحكيم ✓');
      });
      benchConn.on('data', handleBenchData);
      benchConn.on('close', () => setBenchStatus('disconnected', 'انقطع الاتصال بالمحلل'));
      benchConn.on('error', () => setBenchStatus('disconnected', 'تعذر الاتصال بالغرفة'));
    });
    benchPeer.on('error', () => setBenchStatus('disconnected', 'انتهت الغرفة أو تعذر الاتصال'));
  }

  function mountReceiverUI() {
    document.body.classList.add('rl-receiver-mode');
    document.title = 'Ziada Ref Bench | استقبال لقطات التحكيم الفورية';
    const div = document.createElement('div');
    div.id = 'rlReceiverAppUI';
    div.style.display = 'flex';
    div.innerHTML = `
      <header class="rlb-nav">
        <div class="brand-title" style="color:#a78bfa;"><i class="fa-solid fa-scale-balanced"></i><span>Ziada Ref Bench | غرفة استقبال لقطات التحكيم</span></div>
        <div class="nav-actions">
          <span class="rlb-status connecting" id="rlbConnStatus"><i class="fa-solid fa-circle-notch fa-spin"></i> جاري الربط...</span>
          <button class="rlb-mute" id="rlbMuteBtn" onclick="RefLive.toggleBenchMute()"><i class="fa-solid fa-volume-high"></i> <span>الصوت مفعل</span></button>
          <button class="rl-btn-source" id="rlbReconnectBtn" style="display:none;" onclick="RefLive.connectBench()"><i class="fa-solid fa-rotate"></i> إعادة الربط</button>
        </div>
      </header>
      <div class="rlb-score">
        <span class="rlb-team" id="rlbTeamA">الفريق الأول</span>
        <span class="rlb-score-pill"><span id="rlbScoreA">0</span> - <span id="rlbScoreB">0</span></span>
        <span class="rlb-team" id="rlbTeamB">الفريق الثاني</span>
        <span class="rlb-tag" id="rlbHalf">الشوط الأول</span>
        <span class="rlb-tag" id="rlbRefName" style="display:none; color:#fde68a; background:rgba(245,158,11,0.16);"></span>
      </div>
      <div class="rlb-transfer" id="rlbTransferBar">
        <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:800; color:#4ade80;">
          <span id="rlbTransferText">جاري استلام لقطة...</span>
          <span id="rlbTransferPct">0%</span>
        </div>
        <div class="rlb-track"><div class="rlb-fill" id="rlbTransferFill"></div></div>
      </div>
      <div class="rlb-player" id="rlbPlayerBox">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="font-size:14px; font-weight:900; color:#38bdf8;" id="rlbPlayerTitle"></div>
          <div style="display:flex; gap:7px; flex-wrap:wrap;">
            <button class="rl-btn-prev" style="background:#b45309;" onclick="RefLive.rotateBench()"><i class="fa-solid fa-rotate-right"></i> تدوير</button>
            <button class="rl-btn-dl" id="rlbDlBtn"><i class="fa-solid fa-download"></i> تحميل</button>
            <button class="rl-btn-del" onclick="RefLive.closeBenchPlayer()">إغلاق ×</button>
          </div>
        </div>
        <div class="rlb-vid-wrap" id="rlBenchVidWrap"><video id="rlBenchVideo" controls playsinline></video></div>
      </div>
      <div style="font-size:13px; font-weight:800; color:#cbd5e1; padding:0 4px;"><i class="fa-solid fa-layer-group" style="color:var(--accent);"></i> اضغط على أي قسم لعرض لقطات التحكيم:</div>
      <div class="rlb-cat-grid" id="rlbCatGrid"></div>
      <section class="rlb-list-box">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid var(--border-color); padding-bottom:8px;">
          <h3 style="color:var(--primary); font-size:14.5px;" id="rlbSelTitle"><i class="fa-solid fa-film"></i> جميع لقطات التحكيم المستلمة (0)</h3>
          <button class="rl-btn-source" onclick="RefLive.selectBenchAll()"><i class="fa-solid fa-list"></i> عرض الكل</button>
        </div>
        <div class="rlb-clips-grid" id="rlbClipsList"></div>
      </section>
    `;
    document.body.appendChild(div);
    document.addEventListener('touchstart', unlockBenchAudio, { once: true });
    document.addEventListener('click', unlockBenchAudio, { once: true });
    window.addEventListener('resize', applyBenchRotation);
    renderBenchCategories();
    renderBenchClips();
    connectBenchRoom();
  }

  // =========================================================================
  // 3. وضع المحلل الرئيسي (تاب تحليل لايف للحكام داخل referee.html)
  // =========================================================================
  let rlStream = null, rlIsCamera = false, rlIsScreen = false, rlFacing = 'environment', rlWakeLock = null;
  let rlRotation = 0, rlZoom = 1, rlZoomMin = 1, rlZoomMax = 5, rlHwZoom = false, rlFillScreen = true;
  let rlHls = null, rlPendingUrl = '', rlIsRestartingCam = false;
  let rlMainRec = null, rlMainChunks = [], rlIsFullRec = false, rlMatchStart = 0, rlTimerInt = null;
  let rlScoreA = 0, rlScoreB = 0, rlClips = [], rlSaveTimer = null, rlPendingSaved = null;
  let rlCanvasCount = 0, rlCanvasRaf = null, rlCanvasStream = null;
  let rlPool = [], rlPoolInt = null, rlPoolStatusInt = null;
  let rlHostPeer = null, rlHostRoomId = '', rlPeers = [];

  function getEl(id) { return document.getElementById(id); }

  function rlGetBufferSec() {
    const v = parseInt(getEl('rlClipDurationSelect')?.value || '5', 10);
    return [5, 10, 15, 20].includes(v) ? v : 5;
  }

  function rlUpdateBufferLbls() {
    const n = rlGetBufferSec();
    const el = getEl('rlHudBufLbl');
    if (el) el.textContent = `${n}ث + ${n}ث`;
  }

  function rlUpdateZoomUI() {
    const zBtn = getEl('rlZoomValBtn'), zOut = getEl('rlBtnZoomOut'), zIn = getEl('rlBtnZoomIn');
    if (!zBtn) return;
    zBtn.textContent = rlZoom.toFixed(1) + 'x';
    zBtn.classList.toggle('zoomed', rlZoom > rlZoomMin + 0.05);
    zOut.disabled = rlZoom <= rlZoomMin + 0.01;
    zIn.disabled = rlZoom >= rlZoomMax - 0.01;
  }

  function rlDetectZoomCaps() {
    rlHwZoom = false; rlZoom = 1; rlZoomMin = 1; rlZoomMax = 5;
    if (rlStream && rlIsCamera) {
      const vt = rlStream.getVideoTracks()[0];
      if (vt && typeof vt.getCapabilities === 'function') {
        try {
          const caps = vt.getCapabilities();
          if (caps && caps.zoom && caps.zoom.max > caps.zoom.min) {
            rlHwZoom = true;
            rlZoomMin = Math.max(1, Math.round((caps.zoom.min || 1) * 10) / 10);
            rlZoomMax = Math.min(8, Math.round(caps.zoom.max * 10) / 10);
            rlZoom = rlZoomMin;
          }
        } catch (e) {}
      }
    }
    rlUpdateZoomUI();
  }

  function rlUpdateFillUI() {
    const box = getEl('rlVideoBox'), lbl = getEl('rlHudFillLbl');
    if (box) box.classList.toggle('fill-screen', rlFillScreen && rlIsCamera);
    if (lbl) lbl.textContent = rlFillScreen ? 'ملء' : 'إطار';
  }

  function rlApplyPreviewTransform() {
    const vid = getEl('rlVideo'), box = getEl('rlVideoBox');
    if (!vid || !box) return;
    rlUpdateFillUI();
    const digitalScale = (!rlHwZoom && rlZoom > 1.01) ? rlZoom : 1;
    const tr = [];
    if (rlRotation) tr.push(`rotate(${rlRotation}deg)`);
    if (digitalScale > 1) tr.push(`scale(${digitalScale})`);
    if (rlRotation === 90 || rlRotation === 270) {
      vid.style.width = box.clientHeight + 'px';
      vid.style.height = box.clientWidth + 'px';
    } else {
      vid.style.width = '100%';
      vid.style.height = '100%';
    }
    vid.style.transform = tr.join(' ');
    const rLbl = getEl('rlCamRotLbl'), hLbl = getEl('rlHudRotLbl');
    if (rLbl) rLbl.textContent = rlRotation + '°';
    if (hLbl) hLbl.textContent = rlRotation ? `${rlRotation}°` : 'تدوير';
  }

  async function rlApplyZoom(target, silent = false) {
    const clamped = Math.round(Math.max(rlZoomMin, Math.min(rlZoomMax, target)) * 10) / 10;
    const prevDig = (!rlHwZoom && rlZoom > 1.01);
    rlZoom = clamped;
    if (rlHwZoom && rlStream && rlIsCamera) {
      const vt = rlStream.getVideoTracks()[0];
      if (vt && typeof vt.applyConstraints === 'function') {
        try { await vt.applyConstraints({ advanced: [{ zoom: rlZoom }] }); }
        catch (e) { rlHwZoom = false; }
      }
    }
    rlApplyPreviewTransform();
    rlUpdateZoomUI();
    const nowDig = (!rlHwZoom && rlZoom > 1.01);
    if (!rlHwZoom && prevDig !== nowDig && rlStream && !rlIsFullRec && !rlClips.some(c => c.status === 'recording')) {
      rlStartRollingEngine();
    }
    if (!silent) toast(`الزوم: ${rlZoom.toFixed(1)}x`);
  }

  function rlGetRecorderCfg() {
    const q = parseInt(getEl('rlQualitySelect')?.value || '720', 10);
    const bitrate = q >= 1080 ? 7500000 : 4500000;
    const list = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
      { mime: 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', ext: 'mp4' },
      { mime: 'video/mp4;codecs=h264,aac', ext: 'mp4' },
      { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
      { mime: 'video/mp4;codecs=h264', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8', ext: 'webm' },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' }
    ];
    for (const c of list) if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) return { mimeType: c.mime, ext: c.ext, videoBitsPerSecond: bitrate };
    return { mimeType: '', ext: 'webm', videoBitsPerSecond: bitrate };
  }

  function rlCreateRecorder(stream, cfg) {
    let rec;
    try { rec = cfg.mimeType ? new MediaRecorder(stream, { mimeType: cfg.mimeType, videoBitsPerSecond: cfg.videoBitsPerSecond }) : new MediaRecorder(stream, { videoBitsPerSecond: cfg.videoBitsPerSecond }); }
    catch (e) { try { rec = cfg.mimeType ? new MediaRecorder(stream, { mimeType: cfg.mimeType }) : new MediaRecorder(stream); } catch (e2) { rec = new MediaRecorder(stream); } }
    const actual = rec.mimeType || cfg.mimeType || 'video/webm', isMp4 = actual.includes('mp4');
    rec._usedMime = isMp4 ? 'video/mp4' : 'video/webm';
    rec._usedExt = isMp4 ? 'mp4' : 'webm';
    return rec;
  }

  function rlAcquireRecStream() {
    const vid = getEl('rlVideo');
    const needsDigZoom = (!rlHwZoom && rlZoom > 1.01);
    if (rlRotation === 0 && !needsDigZoom && rlStream && rlStream.getVideoTracks().length > 0) {
      return { stream: rlStream, usesCanvas: false };
    }
    if (!vid || !vid.videoWidth || !vid.videoHeight) return { stream: rlStream, usesCanvas: false };
    if (rlCanvasCount === 0 || !rlCanvasStream) {
      const c = getEl('rlRecCanvas');
      const q = parseInt(getEl('rlQualitySelect')?.value || '720', 10);
      const maxDim = q >= 1080 ? 1920 : 1280;
      const vw = vid.videoWidth || 1280, vh = vid.videoHeight || 720;
      const swapped = (rlRotation === 90 || rlRotation === 270);
      let outW = swapped ? vh : vw, outH = swapped ? vw : vh;
      const sc = Math.min(1, maxDim / Math.max(outW, outH));
      outW = Math.round(outW * sc); outH = Math.round(outH * sc);
      if (outW % 2 !== 0) outW++; if (outH % 2 !== 0) outH++;
      c.width = outW; c.height = outH;
      const ctx = c.getContext('2d', { alpha: false });
      const draw = () => {
        const cvw = vid.videoWidth || vw, cvh = vid.videoHeight || vh;
        const z = (!rlHwZoom && rlZoom > 1.01) ? rlZoom : 1;
        const sw = cvw / z, sh = cvh / z, sx = (cvw - sw) / 2, sy = (cvh - sh) / 2;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, outW, outH);
        ctx.save(); ctx.translate(outW / 2, outH / 2);
        if (rlRotation) ctx.rotate(rlRotation * Math.PI / 180);
        if (swapped) ctx.drawImage(vid, sx, sy, sw, sh, -outH / 2, -outW / 2, outH, outW);
        else ctx.drawImage(vid, sx, sy, sw, sh, -outW / 2, -outH / 2, outW, outH);
        ctx.restore();
        rlCanvasRaf = requestAnimationFrame(draw);
      };
      draw();
      rlCanvasStream = c.captureStream(30);
      if (rlStream) rlStream.getAudioTracks().forEach(t => { try { rlCanvasStream.addTrack(t); } catch (e) {} });
    }
    rlCanvasCount++;
    return { stream: rlCanvasStream, usesCanvas: true };
  }

  function rlReleaseRecStream(usesCanvas) {
    if (!usesCanvas) return;
    rlCanvasCount = Math.max(0, rlCanvasCount - 1);
    if (rlCanvasCount === 0) {
      if (rlCanvasRaf) { cancelAnimationFrame(rlCanvasRaf); rlCanvasRaf = null; }
      if (rlCanvasStream) { rlCanvasStream.getVideoTracks().forEach(t => { try { t.stop(); } catch (e) {} }); rlCanvasStream = null; }
    }
  }

  // محرك الـ Pre-Buffer المزدوج (Ping-Pong)
  function rlDiscardSlot(slot) {
    if (!slot) return;
    slot.discarded = true;
    try {
      if (slot.rec && slot.rec.state !== 'inactive') {
        slot.rec.onstop = () => { slot.chunks = []; rlReleaseRecStream(slot.usesCanvas); };
        slot.rec.stop();
      } else { slot.chunks = []; rlReleaseRecStream(slot.usesCanvas); }
    } catch (e) { rlReleaseRecStream(slot.usesCanvas); }
  }

  function rlStopRollingEngine() {
    if (rlPoolInt) { clearInterval(rlPoolInt); rlPoolInt = null; }
    if (rlPoolStatusInt) { clearInterval(rlPoolStatusInt); rlPoolStatusInt = null; }
    rlPool.forEach(rlDiscardSlot);
    rlPool = [];
    const pill = getEl('rlBufferPill');
    if (pill) { pill.style.display = 'none'; pill.classList.remove('ready'); }
  }

  function rlSpawnSlot() {
    if (!rlStream) return null;
    const vt = rlStream.getVideoTracks();
    if (!vt.length || vt[0].readyState !== 'live') return null;
    const acq = rlAcquireRecStream();
    if (!acq.stream) return null;
    const rec = rlCreateRecorder(acq.stream, rlGetRecorderCfg());
    const slot = { rec, chunks: [], startTime: Date.now(), usedMime: rec._usedMime, usedExt: rec._usedExt, usesCanvas: acq.usesCanvas, discarded: false };
    rec.ondataavailable = e => { if (!slot.discarded && e.data?.size) slot.chunks.push(e.data); };
    rec.onerror = () => { rlPool = rlPool.filter(s => s !== slot); rlDiscardSlot(slot); };
    try { rec.start(); rlPool.push(slot); return slot; }
    catch (e) { rlReleaseRecStream(slot.usesCanvas); return null; }
  }

  function rlUpdateBufferPill() {
    const pill = getEl('rlBufferPill'), txt = getEl('rlBufferText');
    if (!pill) return;
    if (!rlStream || !rlPool.length) { pill.style.display = 'none'; return; }
    const n = rlGetBufferSec();
    const age = Math.floor((Date.now() - rlPool[0].startTime) / 1000);
    pill.style.display = 'inline-flex';
    if (age >= n) { pill.classList.add('ready'); txt.textContent = `ذاكرة التقطيع جاهزة (${n}ث قبل + ${n}ث بعد)`; }
    else { pill.classList.remove('ready'); txt.textContent = `تجهيز الذاكرة: ${age}/${n}ث قبل + ${n}ث بعد`; }
  }

  function rlStartRollingEngine() {
    rlStopRollingEngine();
    if (!rlStream) return;
    const n = rlGetBufferSec();
    rlSpawnSlot();
    rlUpdateBufferPill();
    rlPoolInt = setInterval(() => {
      if (!rlStream) { rlStopRollingEngine(); return; }
      const now = Date.now(), maxAge = (n * 2 * 1000) - 250;
      while (rlPool.length > 1 && (now - rlPool[0].startTime) >= maxAge) rlDiscardSlot(rlPool.shift());
      if (rlPool.length < 2) rlSpawnSlot();
    }, n * 1000);
    rlPoolStatusInt = setInterval(rlUpdateBufferPill, 1000);
  }

  function rlClaimBestSlot(preSec) {
    if (!rlPool.length) return null;
    const now = Date.now();
    let idx = -1;
    for (let i = rlPool.length - 1; i >= 0; i--) {
      if ((now - rlPool[i].startTime) >= preSec * 850) { idx = i; break; }
    }
    if (idx === -1) idx = 0;
    const claimed = rlPool.splice(idx, 1)[0];
    if (rlPool.length === 0) rlSpawnSlot();
    return claimed;
  }

  // WakeLock
  async function rlReqWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        rlWakeLock = await navigator.wakeLock.request('screen');
        const p = getEl('rlWakeLockPill'); if (p) p.style.display = 'inline-flex';
        rlWakeLock.addEventListener('release', () => { if (p) p.style.display = 'none'; });
      }
    } catch (e) {}
  }
  function rlRelWakeLock() {
    if (rlWakeLock) { rlWakeLock.release().catch(() => {}); rlWakeLock = null; }
    const p = getEl('rlWakeLockPill'); if (p) p.style.display = 'none';
  }

  // QR Sync (Host)
  function rlUpdatePeerCount() {
    const n = rlPeers.filter(c => c.open).length;
    const b1 = getEl('rlNavPeerCount'), b2 = getEl('rlHudPeerCount'), b3 = getEl('rlQrModalPeerCount');
    if (b1) { b1.textContent = n; b1.style.display = rlHostPeer ? 'inline-block' : 'none'; }
    if (b2) b2.textContent = n;
    if (b3) b3.textContent = n;
  }

  function rlGetMetaPayload() {
    return {
      type: 'meta',
      teamA: getEl('rlTeamAName')?.value || 'الفريق الأول',
      teamB: getEl('rlTeamBName')?.value || 'الفريق الثاني',
      scoreA: rlScoreA, scoreB: rlScoreB,
      half: getEl('rlHalfSelect')?.value || 'الشوط الأول',
      refName: getEl('refereeNameInput')?.value?.trim() || ''
    };
  }

  function rlBroadcastMeta() {
    const p = rlGetMetaPayload();
    rlPeers.forEach(c => { if (c.open) try { c.send(p); } catch (e) {} });
  }

  function rlEnqueueClip(conn, clip) {
    if (!conn || !conn.open || !clip || !clip.blob) return;
    if (!conn._rlQ) conn._rlQ = [];
    conn._rlQ.push(clip);
    rlProcessQueue(conn);
  }

  async function rlProcessQueue(conn) {
    if (conn._rlSending || !conn._rlQ || !conn._rlQ.length) return;
    conn._rlSending = true;
    try {
      while (conn._rlQ.length && conn.open) {
        const clip = conn._rlQ.shift();
        const buf = await clip.blob.arrayBuffer();
        const totalChunks = Math.max(1, Math.ceil(buf.byteLength / CHUNK_SIZE));
        conn.send({
          type: 'clip-start', id: clip.id, tag: clip.tag, role: clip.role, time: clip.time,
          half: clip.half, durationSec: clip.durationSec, ext: clip.ext || 'mp4',
          mime: clip.blob.type || 'video/mp4', totalChunks, size: buf.byteLength
        });
        for (let i = 0; i < totalChunks; i++) {
          if (!conn.open) break;
          while (conn.dataChannel && conn.dataChannel.bufferedAmount > 512 * 1024 && conn.open) {
            await new Promise(r => setTimeout(r, 25));
          }
          conn.send({ type: 'clip-chunk', id: clip.id, idx: i, data: buf.slice(i * CHUNK_SIZE, Math.min(buf.byteLength, (i + 1) * CHUNK_SIZE)) });
        }
        if (conn.open) conn.send({ type: 'clip-end', id: clip.id });
      }
    } catch (e) {}
    conn._rlSending = false;
  }

  function rlBroadcastClip(clip) {
    const active = rlPeers.filter(c => c.open);
    if (!active.length) return;
    active.forEach(c => rlEnqueueClip(c, clip));
    toast(`📡 تم إرسال (${clip.tag}) إلى ${active.length} جهاز تقييم ✓`);
  }

  async function rlOpenQrRoom() {
    if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockQrRooms', 'ربط غرفة تقييم الحكام عبر QR Code')) return;
    getEl('rlQrSyncModal').style.display = 'flex';
    if (rlHostPeer && !rlHostPeer.destroyed && rlHostRoomId) { rlUpdatePeerCount(); return; }
    getEl('rlQrRoomStatus').innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> جاري إنشاء غرفة الربط...';
    getEl('rlQrCodeBox').innerHTML = '';
    await ensurePeerLibs();
    if (!window.Peer) { getEl('rlQrRoomStatus').innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> تعذر تحميل مكتبة الربط'; return; }

    rlHostRoomId = 'ziada-ref-' + Math.random().toString(36).substring(2, 8);
    rlHostPeer = new Peer(rlHostRoomId, PEER_ICE_CONFIG);
    rlHostPeer.on('open', id => {
      const shareUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(id)}`;
      getEl('rlQrShareUrlInput').value = shareUrl;
      getEl('rlQrRoomStatus').innerHTML = '<i class="fa-solid fa-wifi"></i> الغرفة جاهزة — امسح الكود الآن';
      const box = getEl('rlQrCodeBox'); box.innerHTML = '';
      if (window.QRCode) new QRCode(box, { text: shareUrl, width: 196, height: 196, colorDark: '#070b12', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
      rlUpdatePeerCount();
    });
    rlHostPeer.on('connection', conn => {
      conn.on('open', () => {
        rlPeers.push(conn); rlUpdatePeerCount();
        toast('📱 تم ربط جهاز تقييم جديد بنجاح ✓');
        conn.send(rlGetMetaPayload());
        rlClips.filter(c => c.status === 'ready' && c.blob).forEach(c => rlEnqueueClip(conn, c));
      });
      conn.on('close', () => { rlPeers = rlPeers.filter(x => x !== conn); rlUpdatePeerCount(); });
      conn.on('error', () => { rlPeers = rlPeers.filter(x => x !== conn); rlUpdatePeerCount(); });
    });
    rlHostPeer.on('error', () => {
      getEl('rlQrRoomStatus').innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> تعذر الاتصال بسيرفر الربط، حاول مجدداً';
    });
  }

  // المصادر (كاميرا عريضة + إصلاح تلقائي للاتجاه عند لف الموبايل)
  function rlInitStreamFromVideo() {
    const vid = getEl('rlVideo');
    if (vid.srcObject) { rlStream = vid.srcObject; return; }
    try {
      if (typeof vid.captureStream === 'function') rlStream = vid.captureStream();
      else if (typeof vid.mozCaptureStream === 'function') rlStream = vid.mozCaptureStream();
    } catch (e) { rlStream = null; }
  }

  function rlStopAllStreams(keepCameraman = false) {
    if (rlIsFullRec) rlToggleFullRecord();
    rlStopRollingEngine();
    if (rlHls) { try { rlHls.destroy(); } catch (e) {} rlHls = null; }
    if (rlStream) { rlStream.getTracks().forEach(t => t.stop()); rlStream = null; }
    rlIsCamera = false; rlIsScreen = false; rlRotation = 0; rlZoom = 1; rlHwZoom = false;
    rlUpdateZoomUI(); rlApplyPreviewTransform();
    if (!keepCameraman) document.body.classList.remove('rl-cam-active', 'rl-show-full-ui');
    const vid = getEl('rlVideo');
    if (vid) { vid.srcObject = null; vid.src = ''; vid.muted = false; vid.controls = true; }
    const bCam = getEl('rlBtnToggleCam'), bScr = getEl('rlBtnCaptureScreen');
    if (bCam) { bCam.classList.remove('active'); bCam.innerHTML = '<i class="fa-solid fa-video"></i> <span>فتح الكاميرا</span>'; }
    if (bScr) { bScr.classList.remove('active'); bScr.innerHTML = '<i class="fa-solid fa-desktop"></i> <span>التقاط بث / شاشة</span>'; }
    if (getEl('rlBtnFlipCam')) getEl('rlBtnFlipCam').style.display = 'none';
    if (getEl('rlBtnRotateCam')) getEl('rlBtnRotateCam').style.display = 'none';
    rlRelWakeLock();
  }

  async function rlStartCamera(silent = false) {
    const q = parseInt(getEl('rlQualitySelect')?.value || '720', 10);
    const isLand = window.innerWidth >= window.innerHeight || document.body.classList.contains('rl-cameraman-mode');
    const targetW = isLand ? (q === 1080 ? 1920 : 1280) : (q === 1080 ? 1080 : 720);
    const targetH = isLand ? (q === 1080 ? 1080 : 720) : (q === 1080 ? 1920 : 1280);

    rlStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: rlFacing },
        width: { ideal: targetW },
        height: { ideal: targetH },
        aspectRatio: { ideal: isLand ? (16 / 9) : (9 / 16) },
        frameRate: { ideal: 30, min: 24 }
      },
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    const vid = getEl('rlVideo');
    rlIsCamera = true; vid.controls = false; vid.muted = true; vid.srcObject = rlStream;
    await vid.play();
    rlDetectZoomCaps();
    document.body.classList.add('rl-cam-active'); document.body.classList.remove('rl-show-full-ui');
    getEl('rlHudFlipBtn').style.display = 'inline-flex';
    getEl('rlHudCloseCamBtn').style.display = 'inline-flex';
    const bCam = getEl('rlBtnToggleCam');
    bCam.classList.add('active'); bCam.innerHTML = '<i class="fa-solid fa-video-slash"></i> <span>إغلاق الكاميرا</span>';
    getEl('rlBtnFlipCam').style.display = 'inline-flex';
    getEl('rlBtnRotateCam').style.display = 'inline-flex';
    rlApplyPreviewTransform(); rlReqWakeLock(); rlStartRollingEngine();
    if (!silent) toast(`تم تشغيل الكاميرا (${q}p) — الزوم وذاكرة قبل/بعد جاهزان ✓`);
  }

  // التأكد من تطابق اتجاه الكاميرا مع اتجاه الشاشة (يمنع ظهور الشريط الرأسي بالعرض)
  let orientTimer = null;
  function rlEnsureCameraMatchesScreen() {
    if (!rlIsCamera || rlIsRestartingCam || rlIsFullRec || rlClips.some(c => c.status === 'recording')) return;
    clearTimeout(orientTimer);
    orientTimer = setTimeout(async () => {
      const vid = getEl('rlVideo');
      if (!rlIsCamera || !rlStream || !vid || rlIsRestartingCam || rlIsFullRec) return;
      const screenIsLand = window.innerWidth > window.innerHeight;
      const vidIsLand = (vid.videoWidth || 0) > (vid.videoHeight || 0);
      if (vid.videoWidth > 0 && screenIsLand === vidIsLand) {
        rlApplyPreviewTransform();
        return;
      }

      const q = parseInt(getEl('rlQualitySelect')?.value || '720', 10);
      const targetW = screenIsLand ? (q === 1080 ? 1920 : 1280) : (q === 1080 ? 1080 : 720);
      const targetH = screenIsLand ? (q === 1080 ? 1080 : 720) : (q === 1080 ? 1920 : 1280);
      const vt = rlStream.getVideoTracks()[0];

      if (vt && vt.applyConstraints) {
        try {
          await vt.applyConstraints({
            width: { ideal: targetW },
            height: { ideal: targetH },
            aspectRatio: { ideal: screenIsLand ? (16 / 9) : (9 / 16) },
            frameRate: { ideal: 30, min: 24 }
          });
        } catch (e) {}
      }

      setTimeout(async () => {
        if (!rlIsCamera || rlIsFullRec || rlIsRestartingCam) return;
        const stillMismatch = vid.videoWidth > 0 && ((window.innerWidth > window.innerHeight) !== (vid.videoWidth > vid.videoHeight));
        if (stillMismatch) {
          rlIsRestartingCam = true;
          try {
            const wasCamMode = document.body.classList.contains('rl-cameraman-mode');
            rlStopAllStreams(true);
            await rlStartCamera(true);
            if (wasCamMode) document.body.classList.add('rl-cameraman-mode');
          } catch (e) {}
          rlIsRestartingCam = false;
        } else {
          rlApplyPreviewTransform();
          rlStartRollingEngine();
        }
      }, 280);
    }, 220);
  }

  async function rlToggleScreenCapture() {
    if (rlIsScreen) { rlStopAllStreams(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      return alert('ميزة التقاط تبويب البث تعمل على Chrome أو Edge على اللابتوب/الكمبيوتر.');
    }
    try {
      rlStopAllStreams();
      const q = parseInt(getEl('rlQualitySelect')?.value || '720', 10);
      rlStream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: q === 1080 ? 1920 : 1280 }, height: { ideal: q === 1080 ? 1080 : 720 }, frameRate: { ideal: 30, max: 30 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        selfBrowserSurface: 'exclude'
      });
      rlIsScreen = true; rlRotation = 0; rlZoom = 1; rlHwZoom = false;
      rlUpdateZoomUI(); rlApplyPreviewTransform();
      const vid = getEl('rlVideo');
      vid.controls = false; vid.muted = true; vid.srcObject = rlStream;
      await vid.play();
      const vt = rlStream.getVideoTracks()[0];
      if (vt) vt.onended = () => { if (rlIsScreen) rlStopAllStreams(); };
      const bScr = getEl('rlBtnCaptureScreen');
      bScr.classList.add('active'); bScr.innerHTML = '<i class="fa-solid fa-stop"></i> <span>إيقاف الالتقاط</span>';
      getEl('rlHudCloseCamBtn').style.display = 'inline-flex';
      rlReqWakeLock(); rlStartRollingEngine();
      toast('تم التقاط البث بنجاح — ذاكرة قبل/بعد شغالة الآن ✓');
    } catch (err) {
      if (err && err.name !== 'NotAllowedError') alert('تعذر بدء الالتقاط: ' + err.message);
    }
  }

  async function rlLoadSourceLink() {
    const url = (getEl('rlVideoLinkInput')?.value || '').trim();
    if (!url) return alert('يرجى لصق رابط فيديو أو بث مباشر أولاً!');
    if (!/\.(mp4|webm|m3u8|mov|ogg)(\?.*)?$/i.test(url)) {
      rlPendingUrl = url.startsWith('http') ? url : 'https://' + url;
      getEl('rlLinkHelpModal').style.display = 'flex';
      return;
    }
    rlStopAllStreams();
    const vid = getEl('rlVideo');
    vid.controls = true; vid.muted = false; vid.crossOrigin = 'anonymous';
    if (/\.m3u8(\?.*)?$/i.test(url)) {
      await ensureHlsLib();
      if (window.Hls && Hls.isSupported()) {
        rlHls = new Hls({ enableWorker: true, lowLatencyMode: true });
        rlHls.loadSource(url); rlHls.attachMedia(vid);
        rlHls.on(Hls.Events.MANIFEST_PARSED, () => { vid.play().catch(() => {}); toast('تم تشغيل رابط البث المباشر (HLS) ✓'); });
        rlHls.on(Hls.Events.ERROR, (ev, data) => { if (data.fatal) { rlPendingUrl = url; getEl('rlLinkHelpModal').style.display = 'flex'; } });
      } else if (vid.canPlayType('application/vnd.apple.mpegurl')) {
        vid.src = url; vid.load(); vid.play().catch(() => {});
      } else { rlPendingUrl = url; getEl('rlLinkHelpModal').style.display = 'flex'; }
    } else {
      vid.src = url; vid.load();
      vid.play().catch(() => { rlPendingUrl = url; getEl('rlLinkHelpModal').style.display = 'flex'; });
    }
  }

  function rlToggleFullRecord() {
    const vid = getEl('rlVideo');
    if (!rlStream) rlInitStreamFromVideo();
    if (!rlStream && !vid.videoWidth) return alert('الرجاء فتح الكاميرا أو التقاط بث أو تشغيل فيديو أولاً!');

    const bMain = getEl('rlBtnRecordMatch'), bHud = getEl('rlHudRecordBtn'), badge = getEl('rlRecBadge');
    if (rlIsFullRec) {
      clearInterval(rlTimerInt); rlIsFullRec = false; badge.style.display = 'none';
      bMain.classList.remove('recording'); bMain.innerHTML = '<i class="fa-solid fa-record-vinyl"></i> <span>بدء تسجيل المباراة كاملة (MP4)</span>';
      bHud.classList.remove('recording'); bHud.innerHTML = '<i class="fa-solid fa-record-vinyl"></i> <span>تسجيل</span>';
      if (!rlIsCamera && !rlIsScreen) rlRelWakeLock();

      const dur = Date.now() - rlMatchStart, usedMime = rlMainRec._usedMime || 'video/webm', usedExt = rlMainRec._usedExt || 'webm', usesC = !!rlMainRec._usesCanvas;
      rlMainRec.onstop = async () => {
        rlReleaseRecStream(usesC);
        const sb = getEl('rlStatusBanner'), st = getEl('rlStatusText');
        sb.style.display = 'flex'; st.textContent = `جاري حفظ المباراة الكاملة (${usedExt.toUpperCase()})...`;
        const raw = new Blob(rlMainChunks, { type: usedMime });
        let fin = raw;
        if (usedExt === 'webm' && typeof ysFixWebmDuration === 'function') fin = await new Promise(r => ysFixWebmDuration(raw, dur, r));
        const tA = (getEl('rlTeamAName').value || 'TeamA').replace(/\s+/g, '_');
        const tB = (getEl('rlTeamBName').value || 'TeamB').replace(/\s+/g, '_');
        const u = URL.createObjectURL(fin), a = document.createElement('a'); a.href = u;
        a.download = `Ziada_RefMatch_${tA}_vs_${tB}_${Date.now()}.${usedExt}`; a.click();
        setTimeout(() => URL.revokeObjectURL(u), 20000); rlMainChunks = [];
        st.textContent = `تم حفظ المباراة الكاملة (${usedExt.toUpperCase()}) ✓`;
        toast(`تم حفظ المباراة الكاملة (${usedExt.toUpperCase()}) ✓`);
        setTimeout(() => { sb.style.display = 'none'; }, 3500);
      };
      rlMainRec.stop();
    } else {
      if (window.ZiadaPlan && !ZiadaPlan.checkExport('video', 'تسجيل المباراة الكاملة لايف HD للحكام')) return;
      const acq = rlAcquireRecStream();
      rlMainRec = rlCreateRecorder(acq.stream, rlGetRecorderCfg());
      rlMainRec._usesCanvas = acq.usesCanvas; rlMainChunks = [];
      rlMainRec.ondataavailable = e => { if (e.data?.size) rlMainChunks.push(e.data); };
      if (rlMainRec._usedExt === 'mp4') rlMainRec.start(); else rlMainRec.start(500);
      rlIsFullRec = true; rlMatchStart = Date.now(); badge.style.display = 'inline-flex';
      bMain.classList.add('recording'); bMain.innerHTML = '<i class="fa-solid fa-stop"></i> <span>إيقاف وحفظ المباراة</span>';
      bHud.classList.add('recording'); bHud.innerHTML = '<i class="fa-solid fa-stop"></i> <span>إيقاف</span>';
      rlReqWakeLock();
      getEl('rlTimerText').textContent = '00:00:00'; getEl('rlHudTimerText').textContent = '00:00:00';
      rlTimerInt = setInterval(() => {
        const d = Math.floor((Date.now() - rlMatchStart) / 1000);
        const str = `${String(Math.floor(d / 3600)).padStart(2, '0')}:${String(Math.floor((d % 3600) / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
        getEl('rlTimerText').textContent = str; getEl('rlHudTimerText').textContent = str;
      }, 1000);
    }
  }

  // تقطيع فوري قبل + بعد
  function rlTriggerClip(tagName, roleName) {
    const vid = getEl('rlVideo');
    if (!rlStream) { rlInitStreamFromVideo(); if (rlStream && !rlPool.length) rlStartRollingEngine(); }
    if (!rlStream && !vid.videoWidth) return alert('الرجاء فتح الكاميرا أو التقاط بث أو تشغيل فيديو أولاً للتقطيع!');
    if (window.ZiadaPlan && !ZiadaPlan.checkLimit('maxRefCases', rlClips.length, 'لقطات لايف للحكام')) return;

    const halfSec = rlGetBufferSec();
    const half = getEl('rlHalfSelect').value;
    const matchTime = rlIsFullRec ? getEl('rlTimerText').textContent : new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const clipId = 'rclip_' + Date.now() + '_' + Math.floor(Math.random() * 999);

    let slot = rlClaimBestSlot(halfSec), fresh = false;
    if (!slot) {
      fresh = true;
      const acq = rlAcquireRecStream();
      const rec = rlCreateRecorder(acq.stream, rlGetRecorderCfg());
      slot = { rec, chunks: [], startTime: Date.now(), usedMime: rec._usedMime, usedExt: rec._usedExt, usesCanvas: acq.usesCanvas, discarded: false };
      rec.ondataavailable = e => { if (e.data?.size) slot.chunks.push(e.data); };
      rec.start();
    }

    const preSec = Math.max(0, Math.round((Date.now() - slot.startTime) / 1000));
    const postSec = fresh ? (halfSec * 2) : halfSec;
    rlClips.push({ id: clipId, time: matchTime, half, tag: tagName, role: roleName || 'حكم الساحة', durationSec: preSec + postSec, status: 'recording', postSec });
    rlRenderTable();
    toast(`🔴 ${tagName}: محفوظ ${preSec}ث قبل + جاري تسجيل ${postSec}ث بعد...`);

    setTimeout(() => { if (slot.rec && slot.rec.state !== 'inactive') slot.rec.stop(); }, postSec * 1000);
    slot.rec.onstop = async () => {
      rlReleaseRecStream(slot.usesCanvas);
      const realMs = Date.now() - slot.startTime, realSec = Math.max(1, Math.round(realMs / 1000));
      const raw = new Blob(slot.chunks, { type: slot.usedMime }); slot.chunks = [];
      let fin = raw;
      if (slot.usedExt === 'webm' && typeof ysFixWebmDuration === 'function') fin = await new Promise(r => ysFixWebmDuration(raw, realMs, r));
      const target = rlClips.find(c => c.id === clipId);
      if (target) {
        target.status = 'ready'; target.durationSec = realSec; target.ext = slot.usedExt;
        target.blob = fin; target.url = URL.createObjectURL(fin);
        rlRenderTable(); rlScheduleSave();
        toast(`تم حفظ لقطة: ${tagName} (${realSec}ث - ${slot.usedExt.toUpperCase()}) ✓`);
        rlBroadcastClip(target);
      }
    };
  }

  function rlRenderTable() {
    const tbody = getEl('rlLogBody'), cnt = getEl('rlClipsCount');
    if (cnt) cnt.textContent = rlClips.length;
    if (!tbody) return;
    if (!rlClips.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--text-muted); padding:18px;">لم يتم تقطيع لقطات تحكيمية لايف بعد. افتح الكاميرا أو التقط بث مباراة واضغط على أي حالة تحكيمية.</td></tr>';
      return;
    }
    tbody.innerHTML = '';
    rlClips.slice().reverse().forEach((c, idx) => {
      const ai = rlClips.length - 1 - idx;
      const roleCls = (c.role || '').includes('مساعد') ? 'badge-ar' : ((c.role || '').includes('رابع') ? 'badge-4th' : 'badge-main');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><b style="direction:ltr; display:inline-block;">${esc(c.time)}</b><div style="font-size:11px; color:var(--text-muted);">${esc(c.half)}</div></td>
        <td><span class="badge ${roleCls}">${esc(c.role || 'حكم الساحة')}</span><div style="color:var(--primary); font-weight:800; margin-top:2px;">${esc(c.tag)}</div></td>
        <td>${c.durationSec} ثانية</td>
        <td></td>
      `;
      const td = tr.lastElementChild;
      if (c.status === 'recording') {
        td.innerHTML = `<span style="color:var(--accent); font-weight:700; font-size:12px;"><i class="fa-solid fa-spinner fa-spin"></i> استكمال ما بعد اللقطة (${c.postSec}ث)...</span>`;
      } else {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap;';
        const pBtn = document.createElement('button'); pBtn.className = 'rl-btn-prev'; pBtn.innerHTML = '<i class="fa-solid fa-play"></i> معاينة';
        pBtn.onclick = () => {
          getEl('rlPreviewClipTitle').innerHTML = `<i class="fa-solid fa-play-circle"></i> ${esc(c.tag)} — ${esc(c.time)}`;
          const pv = getEl('rlPreviewClipVideo'); pv.src = c.url;
          getEl('rlClipPreviewModal').style.display = 'flex'; pv.play().catch(() => {});
        };
        const dBtn = document.createElement('button'); dBtn.className = 'rl-btn-dl'; dBtn.innerHTML = '<i class="fa-solid fa-download"></i> تحميل';
        dBtn.onclick = () => {
          if (window.ZiadaPlan && !ZiadaPlan.checkExport('video', 'تحميل لقطة تحكيم لايف')) return;
          const a = document.createElement('a'); a.href = c.url;
          a.download = `RefLive_${c.tag.replace(/[\s/\\:*?"<>|()]/g, '_')}_${Date.now()}.${c.ext || 'mp4'}`; a.click();
        };
        const delBtn = document.createElement('button'); delBtn.className = 'rl-btn-del'; delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.onclick = () => { if (!confirm('حذف هذه اللقطة؟')) return; rlClips.splice(ai, 1); rlRenderTable(); rlScheduleSave(); };
        wrap.appendChild(pBtn); wrap.appendChild(dBtn); wrap.appendChild(delBtn); td.appendChild(wrap);
      }
      tbody.appendChild(tr);
    });
  }

  // الأزرار المخصصة (متزامنة مع قسم المخصصة في الـ VAR)
  function rlReadCustomCases() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_CASES_KEY) || '[]'); } catch (e) { return []; }
  }

  function rlRenderCustomButtons() {
    const box = getEl('rlGroup-custom'), cnt = getEl('rlCustomCnt');
    if (!box) return;
    const list = rlReadCustomCases();
    if (cnt) cnt.textContent = list.length;
    box.innerHTML = '';
    if (!list.length) {
      box.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:var(--text-muted); padding:16px; font-size:12.5px;">لم تضف أزراراً مخصصة بعد. اكتب اسم الحالة في الخانة بالأعلى واضغط <b>«+ إضافة»</b> لتظهر هنا فوراً.</div>';
      return;
    }
    list.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'rl-btn-action rl-act-custom';
      btn.innerHTML = `<i class="fa-solid fa-star" style="color:#e879f9;"></i><span>${esc(c.name)}</span><small style="font-size:10.5px; color:#cbd5e1;">${esc(c.role || 'حكم الساحة')}</small>`;
      btn.onclick = () => rlTriggerClip(c.name, c.role || 'حكم الساحة');
      const del = document.createElement('button');
      del.className = 'rl-del-custom-chip'; del.title = 'حذف الزر'; del.textContent = '×';
      del.onclick = (e) => {
        e.stopPropagation();
        const next = rlReadCustomCases().filter(x => x.id !== c.id);
        localStorage.setItem(CUSTOM_CASES_KEY, JSON.stringify(next));
        rlRenderCustomButtons();
        if (typeof window.loadCustomCases === 'function') window.loadCustomCases();
      };
      btn.appendChild(del);
      box.appendChild(btn);
    });
  }

  function rlAddCustomButton() {
    const inp = getEl('rlNewCustomInput'), roleSel = getEl('rlNewCustomRole');
    const name = (inp?.value || '').trim(), role = roleSel?.value || 'حكم الساحة';
    if (!name) return alert('اكتب اسم الحالة / الجزء المخصص أولاً!');
    const list = rlReadCustomCases();
    list.push({ id: 'cc_' + Date.now(), name, role });
    localStorage.setItem(CUSTOM_CASES_KEY, JSON.stringify(list));
    inp.value = '';
    rlRenderCustomButtons();
    if (typeof window.loadCustomCases === 'function') window.loadCustomCases();
    rlSwitchGroup('custom', getEl('rlRoleBtn-custom'));
    toast(`تمت إضافة زر: ${name} ✓`);
  }

  function rlSwitchGroup(grp, btnEl) {
    ['main', 'ar', 'custom'].forEach(g => {
      const b = getEl('rlRoleBtn-' + g), p = getEl('rlGroup-' + g);
      if (b) b.classList.toggle('active', g === grp);
      if (p) p.classList.toggle('active', g === grp);
    });
    if (btnEl) btnEl.classList.add('active');
    if (grp === 'custom') rlRenderCustomButtons();
  }

  // IndexedDB لحفظ لقطات لايف الحكام
  function rlOpenDB() {
    return new Promise((res, rej) => {
      const req = indexedDB.open(RL_DB_NAME, 1);
      req.onupgradeneeded = e => { if (!e.target.result.objectStoreNames.contains(RL_STORE_NAME)) e.target.result.createObjectStore(RL_STORE_NAME); };
      req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error);
    });
  }
  async function rlSaveNow() {
    if (IS_RECEIVER) return;
    try {
      const db = await rlOpenDB();
      const ready = rlClips.filter(c => c.status === 'ready').map(c => ({ id: c.id, time: c.time, half: c.half, tag: c.tag, role: c.role, durationSec: c.durationSec, ext: c.ext || 'mp4', blob: c.blob }));
      await new Promise((res, rej) => {
        const tx = db.transaction(RL_STORE_NAME, 'readwrite');
        if (!ready.length && rlScoreA === 0 && rlScoreB === 0) tx.objectStore(RL_STORE_NAME).delete(RL_SESSION_KEY);
        else tx.objectStore(RL_STORE_NAME).put({
          savedAt: new Date().toISOString(),
          teamA: getEl('rlTeamAName')?.value || 'الفريق الأول',
          teamB: getEl('rlTeamBName')?.value || 'الفريق الثاني',
          scoreA: rlScoreA, scoreB: rlScoreB,
          half: getEl('rlHalfSelect')?.value || 'الشوط الأول',
          clipDuration: getEl('rlClipDurationSelect')?.value || '5',
          clips: ready
        }, RL_SESSION_KEY);
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    } catch (e) {}
  }
  function rlScheduleSave() { clearTimeout(rlSaveTimer); rlSaveTimer = setTimeout(rlSaveNow, 600); }

  async function rlCheckSavedClips() {
    try {
      const db = await rlOpenDB();
      const s = await new Promise((res, rej) => {
        const tx = db.transaction(RL_STORE_NAME, 'readonly');
        const r = tx.objectStore(RL_STORE_NAME).get(RL_SESSION_KEY);
        r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error);
      });
      if (!s || !s.clips?.length) return;
      rlPendingSaved = s;
      const bar = getEl('rlRestoreBar'), txt = getEl('rlRestoreBarText');
      if (bar && txt) {
        txt.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> يوجد <b>${s.clips.length} لقطة تحكيم لايف</b> محفوظة من جلسة سابقة (${esc(s.teamA)} × ${esc(s.teamB)}).`;
        bar.style.display = 'flex';
      }
    } catch (e) {}
  }

  // بناء واجهة تاب لايف الحكام وحقنها داخل referee.html
  function mountHostLiveTab() {
    const tabsBar = document.querySelector('.main-tabs');
    const varPane = getEl('tab-var');
    if (!tabsBar || !varPane) return;

    const tabBtn = document.createElement('button');
    tabBtn.className = 'main-tab-btn live-tab-btn';
    tabBtn.id = 'tabBtn-live';
    tabBtn.innerHTML = '<i class="fa-solid fa-satellite-dish"></i> تحليل لايف للحكام (تقطيع + QR)';
    tabBtn.onclick = () => window.switchMainTab('live', tabBtn);
    tabsBar.insertBefore(tabBtn, getEl('tabBtn-movement'));

    const pane = document.createElement('div');
    pane.id = 'tab-live';
    pane.className = 'tab-pane';
    pane.innerHTML = `
      <div class="rl-restore-bar" id="rlRestoreBar">
        <span id="rlRestoreBarText"></span>
        <div style="display:flex; gap:6px;">
          <button class="rl-btn-dl" onclick="RefLive.restoreSaved()"><i class="fa-solid fa-rotate-left"></i> استرجاع</button>
          <button class="rl-btn-del" onclick="RefLive.discardSaved()">تجاهل</button>
        </div>
      </div>

      <div class="rl-scoreboard-bar">
        <div class="rl-team-box">
          <input type="text" id="rlTeamAName" class="meta-input" value="الفريق الأول" placeholder="اسم الفريق الأول" oninput="RefLive.onMetaChanged()">
          <div class="rl-score-counter"><button onclick="RefLive.changeScore('A',1)">+</button><span class="rl-score-num" id="rlScoreA">0</span><button onclick="RefLive.changeScore('A',-1)">-</button></div>
        </div>
        <select id="rlHalfSelect" class="meta-input" style="width:auto; min-width:130px;" onchange="RefLive.onMetaChanged()">
          <option value="الشوط الأول">الشوط الأول</option>
          <option value="الشوط الثاني">الشوط الثاني</option>
          <option value="أشواط إضافية">أشواط إضافية</option>
        </select>
        <div class="rl-team-box">
          <div class="rl-score-counter"><button onclick="RefLive.changeScore('B',1)">+</button><span class="rl-score-num" id="rlScoreB">0</span><button onclick="RefLive.changeScore('B',-1)">-</button></div>
          <input type="text" id="rlTeamBName" class="meta-input" value="الفريق الثاني" placeholder="اسم الفريق الثاني" oninput="RefLive.onMetaChanged()">
        </div>
        <button class="rl-btn-qr" onclick="RefLive.openQrRoom()">
          <i class="fa-solid fa-qrcode"></i> <span>ربط غرفة التقييم (QR)</span>
          <span class="rl-peer-count" id="rlNavPeerCount">0</span>
        </button>
      </div>

      <div class="rl-source-bar">
        <div class="rl-source-group">
          <i class="fa-solid fa-link" style="color:var(--primary);"></i>
          <input type="text" id="rlVideoLinkInput" class="meta-input" placeholder="رابط بث مباشر (.m3u8 / .mp4) أو رابط منصة مثل SAFF+...">
          <button class="rl-btn-source" onclick="RefLive.loadLink()"><i class="fa-solid fa-play"></i> تشغيل</button>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <select id="rlQualitySelect" class="meta-input" style="width:auto;" onchange="RefLive.onQualityOrBuffer()">
            <option value="720" selected>720p HD (سلس وسريع)</option>
            <option value="1080">1080p Full HD (أعلى نقاء)</option>
          </select>
          <button class="rl-btn-source rl-btn-camera" id="rlBtnToggleCam" onclick="RefLive.toggleCam()"><i class="fa-solid fa-video"></i> <span>فتح الكاميرا</span></button>
          <button class="rl-btn-source rl-btn-screen" id="rlBtnCaptureScreen" onclick="RefLive.toggleScreen()" title="التقاط مباراة مفتوحة في تبويب مثل SAFF+ أو يوتيوب"><i class="fa-solid fa-desktop"></i> <span>التقاط بث / شاشة</span></button>
          <button class="rl-btn-source" id="rlBtnFlipCam" style="display:none;" onclick="RefLive.flipCam()"><i class="fa-solid fa-camera-rotate"></i> تبديل</button>
          <button class="rl-btn-source" id="rlBtnRotateCam" style="display:none; border-color:#f59e0b; color:#fde68a;" onclick="RefLive.rotateCam()"><i class="fa-solid fa-rotate-right"></i> تدوير <span id="rlCamRotLbl">0°</span></button>
          <button class="rl-btn-source rl-btn-cameraman" id="rlBtnCameraman" onclick="RefLive.toggleCameraman()"><i class="fa-solid fa-expand"></i> وضع المصوّر</button>
          <label class="rl-btn-source" style="cursor:pointer;"><i class="fa-solid fa-folder-open"></i> فيديو محلي<input type="file" id="rlLocalVideoFile" accept="video/*" style="display:none;" onchange="RefLive.loadLocal(event)"></label>
        </div>
      </div>

      <div class="rl-viewport-box">
        <div class="rl-status-banner" id="rlStatusBanner"><i class="fa-solid fa-circle-notch fa-spin"></i><span id="rlStatusText">جاري المعالجة...</span></div>

        <div class="rl-video-container" id="rlVideoBox">
          <video id="rlVideo" controls playsinline></video>
          <div class="rl-rec-indicator" id="rlRecBadge"><i class="fa-solid fa-circle"></i> REC مباشر</div>
          <div class="rl-wakelock-pill" id="rlWakeLockPill"><i class="fa-solid fa-sun"></i> الشاشة نشطة</div>
          <div class="rl-buffer-pill" id="rlBufferPill"><i class="fa-solid fa-clock-rotate-left"></i> <span id="rlBufferText">ذاكرة قبل/بعد: غير مفعلة</span></div>

          <div class="rl-zoom-bar" id="rlZoomBar">
            <button class="rl-zoom-btn" id="rlBtnZoomOut" onclick="RefLive.stepZoom(-0.5)" title="تقليل الزوم"><i class="fa-solid fa-minus"></i></button>
            <button class="rl-zoom-val" id="rlZoomValBtn" onclick="RefLive.resetZoom()" title="إعادة 1x">1.0x</button>
            <button class="rl-zoom-btn" id="rlBtnZoomIn" onclick="RefLive.stepZoom(0.5)" title="زيادة الزوم"><i class="fa-solid fa-plus"></i></button>
          </div>

          <div class="rl-hud-bar" id="rlHudBar">
            <div class="rl-hud-group">
              <button class="rl-hud-btn rec" id="rlHudRecordBtn" onclick="RefLive.toggleFullRec()"><i class="fa-solid fa-record-vinyl"></i> <span>تسجيل</span></button>
              <span class="rl-hud-timer" id="rlHudTimerText">00:00:00</span>
              <button class="rl-hud-btn" onclick="RefLive.cycleBuffer()" style="border-color:rgba(56,189,248,0.65); color:#7dd3fc;"><i class="fa-solid fa-scissors"></i> <span id="rlHudBufLbl">5ث + 5ث</span></button>
            </div>
            <div class="rl-hud-group">
              <button class="rl-hud-btn" onclick="RefLive.toggleFill()" style="border-color:rgba(56,189,248,0.65); color:#bae6fd;" title="ملء الشاشة أو الأبعاد الأصلية"><i class="fa-solid fa-up-right-and-down-left-from-center"></i> <span id="rlHudFillLbl">ملء</span></button>
              <button class="rl-hud-btn" onclick="RefLive.rotateCam()" style="border-color:rgba(245,158,11,0.75); color:#fde68a;"><i class="fa-solid fa-rotate-right"></i> <span id="rlHudRotLbl">تدوير</span></button>
              <button class="rl-hud-btn" onclick="RefLive.openQrRoom()" style="border-color:rgba(16,185,129,0.7); color:#6ee7b7;"><i class="fa-solid fa-qrcode"></i> QR (<span id="rlHudPeerCount">0</span>)</button>
              <button class="rl-hud-btn" id="rlHudFlipBtn" onclick="RefLive.flipCam()"><i class="fa-solid fa-camera-rotate"></i> تبديل</button>
              <button class="rl-hud-btn" onclick="RefLive.toggleMenus()"><i class="fa-solid fa-bars"></i> القوائم</button>
              <button class="rl-hud-btn" id="rlHudCloseCamBtn" onclick="RefLive.stopAll()" style="border-color:rgba(239,68,68,0.6); color:#fca5a5;"><i class="fa-solid fa-video-slash"></i> إغلاق</button>
            </div>
          </div>
        </div>

        <div class="rl-record-bar">
          <div class="rl-timer"><i class="fa-regular fa-clock"></i> <span id="rlTimerText">00:00:00</span></div>
          <div class="rl-rec-opts">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:12px; color:var(--text-muted); font-weight:700;">تقطيع قبل وبعد:</span>
              <select id="rlClipDurationSelect" class="meta-input" style="width:auto;" onchange="RefLive.onQualityOrBuffer()">
                <option value="5" selected>5ث قبل + 5ث بعد</option>
                <option value="10">10ث قبل + 10ث بعد</option>
                <option value="15">15ث قبل + 15ث بعد</option>
                <option value="20">20ث قبل + 20ث بعد</option>
              </select>
            </div>
            <button class="rl-btn-record" id="rlBtnRecordMatch" onclick="RefLive.toggleFullRec()"><i class="fa-solid fa-record-vinyl"></i> <span>بدء تسجيل المباراة كاملة (MP4)</span></button>
          </div>
        </div>

        <div class="rl-role-tabs">
          <div class="rl-role-tab-group">
            <button class="rl-role-btn active" id="rlRoleBtn-main" onclick="RefLive.switchGroup('main',this)"><i class="fa-solid fa-scale-balanced"></i> حكم الساحة</button>
            <button class="rl-role-btn" id="rlRoleBtn-ar" onclick="RefLive.switchGroup('ar',this)"><i class="fa-solid fa-flag"></i> المساعدين والحكم الرابع</button>
            <button class="rl-role-btn" id="rlRoleBtn-custom" onclick="RefLive.switchGroup('custom',this)"><i class="fa-solid fa-star"></i> أجزاء / حالات مخصصة (<span id="rlCustomCnt">0</span>)</button>
          </div>
          <div class="rl-custom-inline">
            <input type="text" id="rlNewCustomInput" class="meta-input" style="flex:1.4; min-width:140px; padding:6px 10px;" placeholder="أضف زر حالة/جزء جديد...">
            <select id="rlNewCustomRole" class="meta-input" style="width:auto; padding:6px 8px;">
              <option value="حكم الساحة">حكم الساحة</option>
              <option value="مساعد 1 (AR1)">المساعدين</option>
              <option value="الحكم الرابع">الحكم الرابع</option>
            </select>
            <button class="rl-btn-source" style="border-color:#d946ef; color:#f0abfc; padding:6px 11px;" onclick="RefLive.addCustom()"><i class="fa-solid fa-plus"></i> إضافة</button>
          </div>
        </div>

        <div class="rl-actions-grid active" id="rlGroup-main"></div>
        <div class="rl-actions-grid" id="rlGroup-ar"></div>
        <div class="rl-actions-grid" id="rlGroup-custom"></div>

        <div class="rl-log-wrap" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <h3 style="color:var(--primary); font-size:14.5px;"><i class="fa-solid fa-film"></i> لقطات التحكيم المقطوعة لايف (<span id="rlClipsCount">0</span>)</h3>
            <button class="rl-btn-source" style="border-color:rgba(239,68,68,0.45); color:#fca5a5;" onclick="RefLive.clearClips()"><i class="fa-solid fa-trash"></i> مسح سجل اللايف</button>
          </div>
          <div style="background:#0b1220; border:1px solid var(--border-color); border-radius:10px; max-height:280px; overflow:auto;">
            <table class="log-table" style="min-width:520px;">
              <thead><tr><th>التوقيت / الشوط</th><th>المسؤول والحالة</th><th>المدة</th><th>معاينة وتحميل</th></tr></thead>
              <tbody id="rlLogBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    varPane.parentNode.insertBefore(pane, getEl('tab-movement'));

    const fillBtns = (containerId, arr) => {
      const box = getEl(containerId);
      arr.forEach(item => {
        const b = document.createElement('button');
        b.className = `rl-btn-action ${item.cls}`;
        b.innerHTML = `<i class="fa-solid ${item.icon}" style="color:${item.color};"></i><span>${esc(item.tag)}</span>`;
        b.onclick = () => rlTriggerClip(item.tag, item.role);
        box.appendChild(b);
      });
    };
    fillBtns('rlGroup-main', MAIN_REF_BUTTONS);
    fillBtns('rlGroup-ar', AR_REF_BUTTONS);

    const extras = document.createElement('div');
    extras.innerHTML = `
      <canvas id="rlRecCanvas" style="display:none;"></canvas>

      <div class="recovery-overlay" id="rlClipPreviewModal" onclick="if(event.target===this) RefLive.closePreview()">
        <div class="recovery-card" style="max-width:780px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 id="rlPreviewClipTitle" style="margin:0;"><i class="fa-solid fa-play-circle"></i> معاينة لقطة التحكيم</h3>
            <button class="rl-btn-del" onclick="RefLive.closePreview()" style="padding:5px 12px;">إغلاق ×</button>
          </div>
          <video id="rlPreviewClipVideo" controls playsinline style="width:100%; max-height:65vh; background:#000; border-radius:8px;"></video>
        </div>
      </div>

      <div class="recovery-overlay" id="rlLinkHelpModal" onclick="if(event.target===this) RefLive.closeLinkHelp()">
        <div class="recovery-card">
          <h3><i class="fa-solid fa-desktop" style="color:#a855f7;"></i> رابط منصة بث محمية (مثل SAFF+)</h3>
          <p>هذا الرابط هو <b>صفحة موقع كاملة</b> وليست ملف فيديو مباشر (`.mp4` أو `.m3u8`).<br><b style="color:#4ade80;">الحل السريع:</b> افتح المباراة في تبويب ثم اضغط <b>«التقاط بث / شاشة»</b> واختر التبويب للتقطيع الفوري والإرسال بالـ QR.</p>
          <div class="modal-btns">
            <button class="btn-resume" style="background:linear-gradient(135deg,#0284c7,#2563eb);" onclick="RefLive.openPendingUrl()"><i class="fa-solid fa-arrow-up-right-from-square"></i> 1. فتح المباراة</button>
            <button class="btn-resume" style="background:linear-gradient(135deg,#7c3aed,#9333ea);" onclick="RefLive.closeLinkHelp(); RefLive.toggleScreen();"><i class="fa-solid fa-desktop"></i> 2. التقاط التبويب</button>
          </div>
          <button class="btn-fresh" style="width:100%; margin-top:10px; padding:8px; border-radius:8px; border:none; color:#cbd5e1; font-weight:700; cursor:pointer;" onclick="RefLive.closeLinkHelp()">إغلاق</button>
        </div>
      </div>

      <div class="recovery-overlay" id="rlQrSyncModal" onclick="if(event.target===this) RefLive.closeQr()">
        <div class="recovery-card">
          <h3><i class="fa-solid fa-qrcode"></i> ربط أجهزة تقييم الحكام الفوري (QR)</h3>
          <div class="rl-qr-pill" id="rlQrRoomStatus"><i class="fa-solid fa-circle-notch fa-spin"></i> جاري إنشاء غرفة الربط...</div>
          <p style="font-size:12.5px;">امسح الكود بكاميرا موبايل أو تابلت المقيم. ستصل إليه <b>لقطات التحكيم المقطوعة فقط</b> مصنفة حسب نوع الحالة فوراً.</p>
          <div class="rl-qr-wrap" id="rlQrCodeBox"></div>
          <div style="font-size:12.5px; font-weight:800; color:#38bdf8; margin-bottom:4px;">الأجهزة المتصلة الآن: <span id="rlQrModalPeerCount" style="color:#4ade80; font-size:16px;">0</span></div>
          <div class="rl-qr-link">
            <input type="text" id="rlQrShareUrlInput" readonly>
            <button class="rl-btn-prev" onclick="RefLive.copyQrLink()"><i class="fa-solid fa-copy"></i> نسخ</button>
          </div>
          <div class="modal-btns" style="margin-top:14px;">
            <button class="btn-resume" onclick="RefLive.closeQr()"><i class="fa-solid fa-check"></i> استمرار في الخلفية</button>
            <button class="btn-fresh" style="background:#991b1b;" onclick="RefLive.stopQr()"><i class="fa-solid fa-power-off"></i> إنهاء الربط</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(extras);

    const vBox = getEl('rlVideoBox'), vid = getEl('rlVideo');
    let pDist = 0, pZoom = 1, lastP = 0;
    vBox.addEventListener('touchstart', e => {
      if (e.touches.length === 2 && (rlIsCamera || document.body.classList.contains('rl-cameraman-mode'))) {
        pDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pZoom = rlZoom;
      }
    }, { passive: true });
    vBox.addEventListener('touchmove', e => {
      if (e.touches.length === 2 && pDist > 10 && (rlIsCamera || document.body.classList.contains('rl-cameraman-mode'))) {
        e.preventDefault();
        const now = Date.now(); if (now - lastP < 55) return; lastP = now;
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        rlApplyZoom(pZoom * (d / pDist), true);
      }
    }, { passive: false });
    vBox.addEventListener('touchend', e => { if (e.touches.length < 2) pDist = 0; });

    vid.onplay = () => {
      if (!rlIsCamera && !rlIsScreen && (!rlStream || rlStream.getVideoTracks().length === 0)) {
        rlInitStreamFromVideo();
        if (rlStream) rlStartRollingEngine();
      }
    };

    ['refereeNameInput', 'matchNameInput'].forEach(id => {
      const el = getEl(id);
      if (el) el.addEventListener('input', rlBroadcastMeta);
    });

    window.addEventListener('orientationchange', rlEnsureCameraMatchesScreen);
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', rlEnsureCameraMatchesScreen);
    }
    window.addEventListener('resize', () => {
      rlApplyPreviewTransform();
      rlEnsureCameraMatchesScreen();
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (rlIsCamera || rlIsScreen || rlIsFullRec)) rlReqWakeLock(); });
    window.addEventListener('beforeunload', rlSaveNow);

    const origSwitch = window.switchMainTab;
    if (typeof origSwitch === 'function') {
      window.switchMainTab = function (tabId, btnEl) {
        origSwitch(tabId, btnEl);
        if (tabId === 'live') { rlRenderCustomButtons(); setTimeout(rlApplyPreviewTransform, 60); }
      };
    }

    rlUpdateBufferLbls();
    rlUpdateZoomUI();
    rlUpdateFillUI();
    rlRenderCustomButtons();
    rlRenderTable();
    rlCheckSavedClips();
  }

  // API عام للأزرار
  window.RefLive = {
    changeScore(team, delta) {
      if (team === 'A') { rlScoreA = Math.max(0, rlScoreA + delta); getEl('rlScoreA').textContent = rlScoreA; }
      else { rlScoreB = Math.max(0, rlScoreB + delta); getEl('rlScoreB').textContent = rlScoreB; }
      rlBroadcastMeta(); rlScheduleSave();
    },
    onMetaChanged() { rlBroadcastMeta(); rlScheduleSave(); },
    onQualityOrBuffer() { rlUpdateBufferLbls(); rlScheduleSave(); if (rlStream) rlStartRollingEngine(); },
    cycleBuffer() {
      const sel = getEl('rlClipDurationSelect'), opts = ['5', '10', '15', '20'];
      sel.value = opts[(opts.indexOf(sel.value) + 1) % opts.length];
      this.onQualityOrBuffer();
      toast(`تم ضبط التقطيع: ${sel.value}ث قبل + ${sel.value}ث بعد ✓`);
    },
    toggleFill() {
      rlFillScreen = !rlFillScreen;
      rlUpdateFillUI();
      toast(rlFillScreen ? 'وضع ملء الشاشة بالكامل ✓' : 'وضع الأبعاد الأصلية 16:9 ✓');
    },
    async toggleCam() {
      if (rlIsCamera) rlStopAllStreams();
      else {
        if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockLiveCamera', 'فتح الكاميرا المباشرة في لايف الحكام')) return;
        try { rlStopAllStreams(); await rlStartCamera(); }
        catch (err) { alert('تعذر الوصول لكاميرا الجهاز، يرجى السماح بصلاحية الكاميرا والميكروفون.'); }
      }
    },
    async flipCam() {
      if (!rlIsCamera) return;
      if (rlIsFullRec || rlClips.some(c => c.status === 'recording')) return alert('انتظر انتهاء التسجيل أو اللقطة الحالية قبل تبديل الكاميرا.');
      rlFacing = rlFacing === 'environment' ? 'user' : 'environment';
      rlStopAllStreams(true);
      try { await rlStartCamera(); } catch (e) { rlFacing = 'environment'; alert('تعذر تبديل الكاميرا على هذا الجهاز.'); }
    },
    rotateCam() {
      if (rlIsFullRec || rlClips.some(c => c.status === 'recording')) return toast('انتظر انتهاء اللقطة الحالية قبل التدوير');
      rlRotation = (rlRotation + 90) % 360;
      rlApplyPreviewTransform();
      if (rlStream) rlStartRollingEngine();
      toast(`تم ضبط اتجاه الصورة والتسجيل: ${rlRotation}° ✓`);
    },
    stepZoom(d) { rlApplyZoom(rlZoom + d); },
    resetZoom() { if (Math.abs(rlZoom - rlZoomMin) >= 0.05) rlApplyZoom(rlZoomMin); },
    async toggleCameraman() {
      document.body.classList.remove('rl-show-full-ui');
      const on = document.body.classList.toggle('rl-cameraman-mode');
      getEl('rlBtnCameraman').classList.toggle('active', on);
      getEl('rlHudFlipBtn').style.display = rlIsCamera ? 'inline-flex' : 'none';
      getEl('rlHudCloseCamBtn').style.display = (rlIsCamera || rlIsScreen) ? 'inline-flex' : 'none';
      rlUpdateZoomUI();
      rlUpdateFillUI();
      if (on) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        try { if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); } catch (e) {}
        try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
        rlEnsureCameraMatchesScreen();
        setTimeout(rlApplyPreviewTransform, 250);
      } else {
        try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
        try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) {}
        rlEnsureCameraMatchesScreen();
        setTimeout(rlApplyPreviewTransform, 200);
      }
    },
    toggleMenus() {
      if (document.body.classList.contains('rl-cameraman-mode')) this.toggleCameraman();
      else document.body.classList.toggle('rl-show-full-ui');
    },
    toggleScreen: rlToggleScreenCapture,
    loadLink: rlLoadSourceLink,
    loadLocal(e) {
      const f = e.target.files[0]; if (!f) return;
      rlStopAllStreams();
      const vid = getEl('rlVideo');
      vid.controls = true; vid.muted = false; vid.src = URL.createObjectURL(f);
      vid.play().catch(() => {}); toast(`تم تحميل: ${f.name}`);
    },
    stopAll: () => rlStopAllStreams(false),
    toggleFullRec: rlToggleFullRecord,
    switchGroup: rlSwitchGroup,
    addCustom: rlAddCustomButton,
    clearClips() { if (!rlClips.length || !confirm('مسح جميع لقطات لايف الحكام؟')) return; rlClips = []; rlRenderTable(); rlScheduleSave(); },
    closePreview() { const pv = getEl('rlPreviewClipVideo'); if (pv) { pv.pause(); pv.src = ''; } getEl('rlClipPreviewModal').style.display = 'none'; },
    closeLinkHelp() { getEl('rlLinkHelpModal').style.display = 'none'; },
    openPendingUrl() { if (rlPendingUrl) window.open(rlPendingUrl, '_blank'); },
    openQrRoom: rlOpenQrRoom,
    closeQr() { getEl('rlQrSyncModal').style.display = 'none'; },
    copyQrLink() {
      const inp = getEl('rlQrShareUrlInput'); if (!inp?.value) return;
      navigator.clipboard ? navigator.clipboard.writeText(inp.value).then(() => toast('تم نسخ رابط غرفة التقييم ✓')) : (inp.select(), document.execCommand('copy'), toast('تم نسخ الرابط ✓'));
    },
    stopQr() {
      rlPeers.forEach(c => { try { c.close(); } catch (e) {} }); rlPeers = [];
      if (rlHostPeer) { try { rlHostPeer.destroy(); } catch (e) {} rlHostPeer = null; }
      rlHostRoomId = ''; rlUpdatePeerCount(); this.closeQr(); toast('تم إنهاء ربط الأجهزة');
    },
    restoreSaved() {
      if (window.ZiadaPlan && !ZiadaPlan.canAutoSave()) { ZiadaPlan.requireGold('استرجاع لقطات لايف الحكام المحفوظة'); return; }
      if (!rlPendingSaved) return;
      const s = rlPendingSaved;
      getEl('rlTeamAName').value = s.teamA || 'الفريق الأول'; getEl('rlTeamBName').value = s.teamB || 'الفريق الثاني';
      rlScoreA = s.scoreA || 0; rlScoreB = s.scoreB || 0;
      getEl('rlScoreA').textContent = rlScoreA; getEl('rlScoreB').textContent = rlScoreB;
      if (s.half) getEl('rlHalfSelect').value = s.half;
      if (s.clipDuration && ['5', '10', '15', '20'].includes(String(s.clipDuration))) getEl('rlClipDurationSelect').value = String(s.clipDuration);
      rlUpdateBufferLbls();
      rlClips = (s.clips || []).map(c => ({ ...c, status: 'ready', url: c.blob ? URL.createObjectURL(c.blob) : '' }));
      rlRenderTable(); getEl('rlRestoreBar').style.display = 'none'; rlPendingSaved = null;
      toast('تم استرجاع لقطات لايف الحكام ✓');
    },
    async discardSaved() {
      try {
        const db = await rlOpenDB();
        await new Promise(res => { const tx = db.transaction(RL_STORE_NAME, 'readwrite'); tx.objectStore(RL_STORE_NAME).delete(RL_SESSION_KEY); tx.oncomplete = res; tx.onerror = res; });
      } catch (e) {}
      rlPendingSaved = null; getEl('rlRestoreBar').style.display = 'none';
    },
    // Receiver helpers
    connectBench: connectBenchRoom,
    toggleBenchMute() {
      unlockBenchAudio(); benchMuted = !benchMuted;
      const b = getEl('rlbMuteBtn');
      b.classList.toggle('muted', benchMuted);
      b.innerHTML = benchMuted ? '<i class="fa-solid fa-volume-xmark"></i> <span>الصوت مكتوم</span>' : '<i class="fa-solid fa-volume-high"></i> <span>الصوت مفعل</span>';
    },
    rotateBench() { benchRot = (benchRot + 90) % 360; applyBenchRotation(); toast(`زاوية العرض: ${benchRot}°`); },
    closeBenchPlayer() { const v = getEl('rlBenchVideo'); if (v) { v.pause(); v.src = ''; } benchPlayingId = null; getEl('rlbPlayerBox').style.display = 'none'; renderBenchClips(); },
    selectBenchAll() { selectBenchCat('ALL'); }
  };

  function init() {
    injectStyles();
    if (IS_RECEIVER) mountReceiverUI();
    else mountHostLiveTab();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();