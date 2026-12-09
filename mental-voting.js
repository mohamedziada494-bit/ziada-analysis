// Ziada Analysis - Live Interactive Voting & Quiz System (Real-time across any internet connection)
(function () {
  if (typeof db === 'undefined') return;

  const isPlayerVoting = (typeof JOIN_M_ROOM !== 'undefined' && JOIN_M_ROOM && String(JOIN_M_ROOM).startsWith('VOT_'));

  // =========================================================================
  // 1. واجهة الموبايل (اللاعب / الحاضر) عند مسح QR التصويت
  // =========================================================================
  if (isPlayerVoting) {
    const chkUI = document.getElementById('playerCheckinUI');
    if (chkUI) chkUI.style.display = 'none';

    const voteUI = document.createElement('div');
    voteUI.id = 'playerVotingUI';
    voteUI.style.cssText = 'position:fixed; inset:0; z-index:9980; background:#070b12; overflow-y:auto; padding:16px; direction:rtl; font-family:Cairo,sans-serif;';
    document.body.appendChild(voteUI);

    let voterId = sessionStorage.getItem('ziada_voter_id');
    if (!voterId) {
      voterId = 'v_' + Date.now() + '_' + Math.floor(Math.random() * 9999);
      sessionStorage.setItem('ziada_voter_id', voterId);
    }
    let voterName = sessionStorage.getItem('ziada_voter_name') || '';
    let lastQuestionId = null;
    let currentRoomData = null;

    function renderPlayerVoteScreen() {
      if (!voterName) {
        voteUI.innerHTML = `
          <div style="max-width:440px; margin:30px auto; background:#111827; border:1.5px solid #a855f7; border-radius:16px; padding:22px; display:flex; flex-direction:column; gap:14px; text-align:center;">
            <div style="font-size:44px;">🗳️⚡</div>
            <h2 style="color:#c084fc; font-size:20px; font-weight:900;">التصويت والأسئلة المباشرة</h2>
            <p style="font-size:12.5px; color:#94a3b8;">اكتب اسمك مرة واحدة وستظهر لك جميع أسئلة الكابتن تلقائياً فور طرحها.</p>
            <input type="text" id="pvNameInput" class="input-ui" placeholder="مثال: سارة #7" style="text-align:center; font-size:15px; padding:10px;">
            <button type="button" id="pvJoinBtn" class="btn btn-green" style="width:100%; padding:12px; font-size:15px;">دخول لغرفة التصويت ✓</button>
          </div>
        `;
        document.getElementById('pvJoinBtn').onclick = () => {
          const val = document.getElementById('pvNameInput').value.trim();
          if (!val) return alert('اكتب اسمك أولاً');
          voterName = val;
          sessionStorage.setItem('ziada_voter_name', voterName);
          renderPlayerVoteScreen();
        };
        return;
      }

      const d = currentRoomData;
      if (!d || !d.questionText) {
        voteUI.innerHTML = `
          <div style="max-width:460px; margin:40px auto; background:#111827; border:1.5px solid #38bdf8; border-radius:16px; padding:26px; text-align:center;">
            <div style="font-size:42px; margin-bottom:10px;">⏳</div>
            <h3 style="color:#38bdf8; font-size:18px; margin-bottom:8px;">أهلاً بك يا ${esc(voterName)}</h3>
            <p style="color:#cbd5e1; font-size:13.5px;">أنت متصل الآن بغرفة الكابتن.. في انتظار طرح السؤال الأول، سيظهر هنا تلقائياً!</p>
          </div>
        `;
        return;
      }

      const opts = Array.isArray(d.options) ? d.options : [];
      const myVote = d.votes && d.votes[voterId] ? d.votes[voterId] : null;
      const revealed = !!d.revealAnswer;
      const correctIdx = (typeof d.correctIndex === 'number') ? d.correctIndex : -1;

      let statusBanner = '';
      if (revealed && correctIdx >= 0) {
        if (myVote && myVote.optionIndex === correctIdx) {
          statusBanner = `<div style="background:rgba(16,185,129,0.2); border:1.5px solid #10b981; color:#4ade80; padding:10px; border-radius:10px; font-weight:900; font-size:15px;">✅ إجابة صحيحة! أحسنت يا ${esc(voterName)}</div>`;
        } else if (myVote) {
          statusBanner = `<div style="background:rgba(239,68,68,0.2); border:1.5px solid #ef4444; color:#fca5a5; padding:10px; border-radius:10px; font-weight:900; font-size:14px;">❌ إجابة غير صحيحة — الإجابة الصحيحة محددة بالأخضر</div>`;
        } else {
          statusBanner = `<div style="background:rgba(245,158,11,0.2); border:1.5px solid #f59e0b; color:#fde68a; padding:10px; border-radius:10px; font-weight:800; font-size:13.5px;">تم كشف الإجابة الصحيحة</div>`;
        }
      } else if (myVote) {
        statusBanner = `<div style="background:rgba(56,189,248,0.16); border:1px solid #38bdf8; color:#7dd3fc; padding:9px; border-radius:10px; font-weight:800; font-size:13px;">✓ تم تسجيل إجابتك — انتظر السؤال التالي من الكابتن</div>`;
      }

      voteUI.innerHTML = `
        <div style="max-width:500px; margin:14px auto; background:#111827; border:1.5px solid #a855f7; border-radius:16px; padding:20px; display:flex; flex-direction:column; gap:13px;">
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; color:#94a3b8; border-bottom:1px solid #1f2937; padding-bottom:8px;">
            <span>👤 <b style="color:#fff;">${esc(voterName)}</b></span>
            <span style="color:#4ade80; font-weight:800;">● متصل مباشر</span>
          </div>

          <div style="background:#070b12; border:1px solid #334155; border-radius:12px; padding:16px; text-align:center;">
            <div style="font-size:11.5px; color:#facc15; font-weight:800; margin-bottom:6px;">السؤال الحالي</div>
            <h2 style="color:#fff; font-size:19px; line-height:1.6;">${esc(d.questionText)}</h2>
          </div>

          ${statusBanner}

          <div style="display:flex; flex-direction:column; gap:9px;">
            ${opts.map((optTxt, i) => {
              const isMine = myVote && myVote.optionIndex === i;
              const isCorrect = revealed && correctIdx === i;
              const isWrongMine = revealed && correctIdx >= 0 && isMine && correctIdx !== i;
              let bg = '#0b1220', brd = '#334155', clr = '#f8fafc';
              if (isCorrect) { bg = 'rgba(16,185,129,0.28)'; brd = '#10b981'; clr = '#86efac'; }
              else if (isWrongMine) { bg = 'rgba(239,68,68,0.25)'; brd = '#ef4444'; clr = '#fca5a5'; }
              else if (isMine) { bg = 'rgba(168,85,247,0.32)'; brd = '#c084fc'; clr = '#fff'; }

              return `
                <button type="button" data-opt="${i}" style="width:100%; text-align:right; padding:14px 15px; border-radius:11px; border:2px solid ${brd}; background:${bg}; color:${clr}; font-size:15px; font-weight:800; cursor:pointer; display:flex; justify-content:space-between; align-items:center; font-family:inherit;">
                  <span>${['أ', 'ب', 'ج', 'د'][i] || (i + 1)}) ${esc(optTxt)}</span>
                  <span>${isCorrect ? '✅' : (isWrongMine ? '❌' : (isMine ? '✓ اختيارك' : ''))}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

      voteUI.querySelectorAll('button[data-opt]').forEach(btn => {
        btn.onclick = async () => {
          if (revealed) return;
          const idx = parseInt(btn.dataset.opt, 10);
          try {
            await db.collection('reaction_rooms').doc(JOIN_M_ROOM).set({
              votes: {
                [voterId]: {
                  name: voterName,
                  optionIndex: idx,
                  ts: Date.now()
                }
              }
            }, { merge: true });
          } catch (err) {
            alert('تعذر تسجيل الصوت: ' + err.message);
          }
        };
      });
    }

    renderPlayerVoteScreen();
    db.collection('reaction_rooms').doc(JOIN_M_ROOM).onSnapshot(snap => {
      if (!snap.exists) return;
      const d = snap.data() || {};
      if (d.questionId && d.questionId !== lastQuestionId) {
        lastQuestionId = d.questionId;
        if (typeof playTone === 'function') playTone(880, 110, 0.12);
      }
      currentRoomData = d;
      renderPlayerVoteScreen();
    });
    return;
  }

  // =========================================================================
  // 2. واجهة الكابتن (اللاب توب) — حقن التابة تلقائياً داخل استوديو المعد النفسي
  // =========================================================================
  let voteRoomId = null;
  let voteRoomUnsub = null;
  let liveVoteData = null;

  function getPermanentVoteRoomId() {
    try {
      const u = JSON.parse(localStorage.getItem('ziada_active_user') || 'null');
      if (u && u.uid) return 'VOT_' + String(u.uid).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
    } catch (e) {}
    let fb = localStorage.getItem('ziada_fixed_vote_room');
    if (!fb) {
      fb = 'VOT_' + Math.random().toString(36).substring(2, 10).toUpperCase();
      localStorage.setItem('ziada_fixed_vote_room', fb);
    }
    return fb;
  }

  function injectVotingTab() {
    const tabsBar = document.querySelector('.tabs-container');
    const appUI = document.getElementById('appUI');
    if (!tabsBar || !appUI || document.getElementById('tabBtn-voting')) return;

    const tabBtn = document.createElement('button');
    tabBtn.className = 'tab-btn';
    tabBtn.id = 'tabBtn-voting';
    tabBtn.innerHTML = '<i class="fa-solid fa-square-poll-vertical"></i> التصويت المباشر (Voting)';
    tabBtn.onclick = function () {
      switchTab('voting', this);
      initVotingRoom(false);
    };
    tabsBar.appendChild(tabBtn);

    const pane = document.createElement('div');
    pane.id = 'votingTab';
    pane.className = 'tab-content';
    pane.innerHTML = `
      <div class="qr-grid">
        <!-- العمود الأيمن: كود QR + كتابة السؤال وتحديد الإجابة -->
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div class="card">
            <div class="card-title">
              <span><i class="fa-solid fa-qrcode" style="color:var(--cyan);"></i> ربط أجهزة اللاعبين (من أي شبكة)</span>
              <span class="badge b-pos" id="vtStatusBadge">جاهز</span>
            </div>
            <div class="qr-card-center" style="display:flex;">
              <div id="votingQrBox" style="background:#fff; padding:10px; border-radius:10px;"></div>
              <div style="font-family:monospace; font-size:15px; font-weight:900; color:var(--accent);" id="votingRoomCodeTxt">----</div>
              <div style="display:flex; gap:7px; flex-wrap:wrap; justify-content:center;">
                <button type="button" class="btn btn-sm btn-dark" onclick="MentalVoting.copyLink()"><i class="fa-solid fa-copy"></i> نسخ رابط التصويت</button>
                <button type="button" class="btn btn-sm btn-cyan" onclick="MentalVoting.syncRoom()"><i class="fa-solid fa-rotate"></i> تحديث</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-title"><span><i class="fa-solid fa-pen-to-square"></i> كتابة السؤال وتحديد الإجابة الصحيحة</span></div>
            <div class="field">
              <label>نص السؤال (يظهر فوراً على كل الأجهزة):</label>
              <textarea id="vtQuestionInp" class="input-ui" rows="2" placeholder="مثال: ما هو أول تصرف ذهني صحيح بعد استقبال هدف مبكر؟"></textarea>
            </div>

            <div style="display:flex; flex-direction:column; gap:7px;">
              <label style="font-size:11.5px; font-weight:800; color:var(--accent);">الاختيارات (حدّد الدائرة بجانب الإجابة الصحيحة إن وجدت):</label>
              ${[0, 1, 2, 3].map(i => `
                <div style="display:flex; align-items:center; gap:7px;">
                  <input type="radio" name="vtCorrectOpt" value="${i}" style="width:17px; height:17px; accent-color:#10b981; cursor:pointer;" title="تحديد كإجابة صحيحة">
                  <input type="text" id="vtOpt${i}" class="input-ui" placeholder="الاختيار ${['أ', 'ب', 'ج', 'د'][i]} ${i >= 2 ? '(اختياري)' : ''}">
                </div>
              `).join('')}
              <label style="font-size:12px; color:#cbd5e1; display:flex; align-items:center; gap:6px; cursor:pointer; margin-top:2px;">
                <input type="radio" name="vtCorrectOpt" value="-1" checked style="accent-color:#38bdf8;"> تصويت مفتوح (بدون إجابة صحيحة محددة)
              </label>
            </div>

            <div style="display:flex; gap:7px; flex-wrap:wrap; margin-top:4px;">
              <button type="button" class="btn btn-green" style="flex:1; padding:10px;" onclick="MentalVoting.pushQuestion()">
                <i class="fa-solid fa-paper-plane"></i> إرسال السؤال الآن لكل الأجهزة 🚀
              </button>
            </div>
            <div style="display:flex; gap:7px; flex-wrap:wrap;">
              <button type="button" class="btn btn-gold" style="flex:1;" id="vtRevealBtn" onclick="MentalVoting.toggleReveal()">
                <i class="fa-solid fa-eye"></i> كشف الإجابة الصحيحة عند الجميع
              </button>
              <button type="button" class="btn btn-red btn-sm" onclick="MentalVoting.clearVotes()">
                <i class="fa-solid fa-broom"></i> تصفير الأصوات
              </button>
            </div>
          </div>
        </div>

        <!-- العمود الأيسر: النتائج المباشرة -->
        <div class="card">
          <div class="card-title">
            <span><i class="fa-solid fa-chart-simple" style="color:var(--accent);"></i> النتائج المباشرة (<span id="vtTotalVotes">0</span> صوت)</span>
            <button type="button" class="btn btn-sm btn-gold" onclick="MentalVoting.exportPDF()"><i class="fa-solid fa-file-pdf"></i> طباعة النتائج PDF</button>
          </div>

          <div id="vtActiveQBox" style="background:#070b12; border:1px solid #334155; border-radius:10px; padding:12px; font-size:15px; font-weight:800; color:#fff;">
            لم يتم إرسال سؤال بعد — اكتب سؤالك واضغط «إرسال السؤال الآن لكل الأجهزة».
          </div>

          <div id="vtBarsArea" style="display:flex; flex-direction:column; gap:10px;"></div>

          <div class="card-title" style="margin-top:6px;"><span>قائمة إجابات اللاعبين</span></div>
          <div style="overflow-x:auto; max-height:260px; background:#070b12; border-radius:9px; border:1px solid var(--border);">
            <table class="data-table" style="min-width:420px;">
              <thead><tr><th>اللاعب</th><th>الاختيار</th><th>النتيجة</th></tr></thead>
              <tbody id="vtVotersBody"><tr><td colspan="3" style="text-align:center; color:var(--muted); padding:16px;">في انتظار إجابات الأجهزة المتصلة...</td></tr></tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    appUI.appendChild(pane);
  }

  function renderLiveResults() {
    const d = liveVoteData || {};
    const qBox = document.getElementById('vtActiveQBox');
    const barsArea = document.getElementById('vtBarsArea');
    const votersBody = document.getElementById('vtVotersBody');
    const totalEl = document.getElementById('vtTotalVotes');
    const revBtn = document.getElementById('vtRevealBtn');
    if (!qBox || !barsArea || !votersBody) return;

    const opts = Array.isArray(d.options) ? d.options : [];
    const votesList = Object.values(d.votes || {}).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const total = votesList.length;
    const correctIdx = (typeof d.correctIndex === 'number') ? d.correctIndex : -1;
    const revealed = !!d.revealAnswer;

    if (totalEl) totalEl.textContent = total;
    if (revBtn) {
      revBtn.innerHTML = revealed
        ? '<i class="fa-solid fa-eye-slash"></i> إخفاء الإجابة الصحيحة'
        : '<i class="fa-solid fa-eye"></i> كشف الإجابة الصحيحة عند الجميع';
    }

    if (!d.questionText) {
      qBox.textContent = 'لم يتم إرسال سؤال بعد — اكتب سؤالك واضغط «إرسال السؤال الآن لكل الأجهزة».';
      barsArea.innerHTML = '';
      votersBody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:var(--muted); padding:16px;">في انتظار إجابات الأجهزة المتصلة...</td></tr>';
      return;
    }

    qBox.innerHTML = `<span style="color:var(--accent); font-size:12px; display:block; margin-bottom:4px;">السؤال المعروض الآن على كل الأجهزة:</span>${esc(d.questionText)}`;

    const counts = opts.map((_, i) => votesList.filter(v => v.optionIndex === i).length);
    barsArea.innerHTML = opts.map((txt, i) => {
      const cnt = counts[i];
      const pct = total ? Math.round((cnt / total) * 100) : 0;
      const isCorr = correctIdx === i;
      const barCol = isCorr ? '#10b981' : '#38bdf8';
      return `
        <div style="background:#0b1220; border:1px solid ${isCorr ? '#10b981' : '#1e293b'}; border-radius:9px; padding:10px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:800; margin-bottom:5px;">
            <span>${['أ', 'ب', 'ج', 'د'][i]}) ${esc(txt)} ${isCorr ? '<span class="badge b-pos">الإجابة الصحيحة ✓</span>' : ''}</span>
            <span style="color:${barCol};">${cnt} صوت (${pct}%)</span>
          </div>
          <div class="bar-track" style="height:12px;"><div class="bar-fill" style="width:${pct}%; background:${barCol};"></div></div>
        </div>
      `;
    }).join('');

    votersBody.innerHTML = votesList.length ? votesList.map(v => {
      const optLabel = opts[v.optionIndex] ? `${['أ', 'ب', 'ج', 'د'][v.optionIndex]}) ${opts[v.optionIndex]}` : '-';
      let resBadge = '<span class="badge b-warn">تم التصويت</span>';
      if (correctIdx >= 0) {
        resBadge = (v.optionIndex === correctIdx)
          ? '<span class="badge b-pos">صحيحة ✅</span>'
          : '<span class="badge b-neg">خاطئة ❌</span>';
      }
      return `<tr><td><b>${esc(v.name)}</b></td><td>${esc(optLabel)}</td><td>${resBadge}</td></tr>`;
    }).join('') : '<tr><td colspan="3" style="text-align:center; color:var(--muted); padding:16px;">في انتظار إجابات الأجهزة المتصلة...</td></tr>';
  }

  async function initVotingRoom(showNotice = false) {
    if (window.ZiadaPlan && !ZiadaPlan.checkFeature('freeBlockQrRooms', 'نظام التصويت المباشر بالـ QR')) return;
    voteRoomId = getPermanentVoteRoomId();
    const joinUrl = `${window.location.href.split('?')[0]}?mRoom=${voteRoomId}`;

    const qrBox = document.getElementById('votingQrBox');
    const codeTxt = document.getElementById('votingRoomCodeTxt');
    if (qrBox && typeof QRCode !== 'undefined') {
      qrBox.innerHTML = '';
      new QRCode(qrBox, { text: joinUrl, width: 165, height: 165, colorDark: '#020617', colorLight: '#ffffff' });
    }
    if (codeTxt) codeTxt.textContent = voteRoomId;

    const ref = db.collection('reaction_rooms').doc(voteRoomId);
    if (voteRoomUnsub) voteRoomUnsub();
    voteRoomUnsub = ref.onSnapshot(snap => {
      if (!snap.exists) return;
      liveVoteData = snap.data() || {};
      renderLiveResults();
    }, err => {
      if (showNotice) showToast('خطأ في الاتصال: ' + err.message);
    });

    try {
      await ref.set({ type: 'mental_voting', permanent: true, updatedAt: Date.now() }, { merge: true });
      if (showNotice && typeof showToast === 'function') showToast('غرفة التصويت المباشر متصلة ✓');
    } catch (e) {}
  }

  window.MentalVoting = {
    syncRoom() { initVotingRoom(true); },

    copyLink() {
      if (!voteRoomId) voteRoomId = getPermanentVoteRoomId();
      const url = `${window.location.href.split('?')[0]}?mRoom=${voteRoomId}`;
      navigator.clipboard.writeText(url).then(() => showToast('تم نسخ رابط التصويت المباشر ✓'));
    },

    async pushQuestion() {
      if (!voteRoomId) await initVotingRoom(false);
      const qTxt = document.getElementById('vtQuestionInp').value.trim();
      const opts = [0, 1, 2, 3].map(i => document.getElementById('vtOpt' + i).value.trim()).filter(Boolean);
      if (!qTxt) return alert('اكتب نص السؤال أولاً!');
      if (opts.length < 2) return alert('اكتب اختيارين على الأقل!');

      const checkedRadio = document.querySelector('input[name="vtCorrectOpt"]:checked');
      let correctIndex = checkedRadio ? parseInt(checkedRadio.value, 10) : -1;
      if (correctIndex >= opts.length) correctIndex = -1;

      try {
        await db.collection('reaction_rooms').doc(voteRoomId).set({
          type: 'mental_voting',
          permanent: true,
          questionId: 'q_' + Date.now(),
          questionText: qTxt,
          options: opts,
          correctIndex,
          revealAnswer: false,
          votes: {},
          updatedAt: Date.now()
        });
        showToast('تم إرسال السؤال لكل الأجهزة المتصلة فوراً 🚀');
      } catch (err) {
        alert('تعذر إرسال السؤال: ' + err.message);
      }
    },

    async toggleReveal() {
      if (!voteRoomId || !liveVoteData?.questionText) return alert('أرسل سؤالاً أولاً!');
      const nextVal = !liveVoteData.revealAnswer;
      try {
        await db.collection('reaction_rooms').doc(voteRoomId).update({ revealAnswer: nextVal });
        showToast(nextVal ? 'تم كشف الإجابة الصحيحة على كل الأجهزة ✓' : 'تم إخفاء الإجابة الصحيحة');
      } catch (err) {
        alert('خطأ: ' + err.message);
      }
    },

    async clearVotes() {
      if (!voteRoomId) return;
      if (!confirm('تصفير أصوات السؤال الحالي؟')) return;
      try {
        await db.collection('reaction_rooms').doc(voteRoomId).update({ votes: {} });
        showToast('تم تصفير الأصوات ✓');
      } catch (err) {
        alert('خطأ: ' + err.message);
      }
    },

    exportPDF() {
      if (window.ZiadaPlan && !ZiadaPlan.checkExport('pdf', 'تقرير التصويت المباشر PDF')) return;
      if (!liveVoteData || !liveVoteData.questionText) return alert('لا يوجد سؤال لطباعته.');
      const opts = liveVoteData.options || [];
      const votes = Object.values(liveVoteData.votes || {});
      const rows = votes.map(v => `<tr><td><b>${esc(v.name)}</b></td><td>${esc(opts[v.optionIndex] || '-')}</td></tr>`).join('');
      printHtmlReport('تقرير التصويت المباشر — ' + liveVoteData.questionText, `
        <p><b>إجمالي الأصوات:</b> ${votes.length}</p>
        <table class="print-table"><thead><tr><th>اللاعب</th><th>الإجابة المختارة</th></tr></thead><tbody>${rows || '<tr><td colspan="2">لا توجد أصوات</td></tr>'}</tbody></table>
      `);
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectVotingTab);
  else injectVotingTab();
})();