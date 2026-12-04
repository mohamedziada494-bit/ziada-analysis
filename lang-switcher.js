(function () {
  if (window.__ziadaLangSwitcherLoaded) return;
  window.__ziadaLangSwitcherLoaded = true;

  const RTL_LANGS = new Set(['ar', 'fa', 'ur', 'he', 'iw', 'ps', 'sd', 'ku', 'ug', 'yi']);

  // قائمة لغات العالم المدعومة [الكود، الاسم الأصلي، الاسم بالعربي، الاسم بالإنجليزي]
  const WORLD_LANGUAGES = [
    ['ar', 'العربية (الأصلية)', 'العربية', 'Arabic'],
    ['en', 'English', 'الإنجليزية', 'English'],
    ['fr', 'Français', 'الفرنسية', 'French'],
    ['es', 'Español', 'الإسبانية', 'Spanish'],
    ['de', 'Deutsch', 'الألمانية', 'German'],
    ['it', 'Italiano', 'الإيطالية', 'Italian'],
    ['pt', 'Português', 'البرتغالية', 'Portuguese'],
    ['nl', 'Nederlands', 'الهولندية', 'Dutch'],
    ['tr', 'Türkçe', 'التركية', 'Turkish'],
    ['ru', 'Русский', 'الروسية', 'Russian'],
    ['zh-CN', '中文 (简体)', 'الصينية المبسطة', 'Chinese Simplified'],
    ['zh-TW', '中文 (繁體)', 'الصينية التقليدية', 'Chinese Traditional'],
    ['ja', '日本語', 'اليابانية', 'Japanese'],
    ['ko', '한국어', 'الكورية', 'Korean'],
    ['hi', 'हिन्दी', 'الهندية', 'Hindi'],
    ['ur', 'اردو', 'الأردية', 'Urdu'],
    ['fa', 'فارسی', 'الفارسية', 'Persian'],
    ['id', 'Bahasa Indonesia', 'الإندونيسية', 'Indonesian'],
    ['ms', 'Bahasa Melayu', 'الملايوية', 'Malay'],
    ['bn', 'বাংলা', 'البنغالية', 'Bengali'],
    ['th', 'ไทย', 'التايلاندية', 'Thai'],
    ['vi', 'Tiếng Việt', 'الفيتنامية', 'Vietnamese'],
    ['tl', 'Filipino', 'الفلبينية', 'Filipino Tagalog'],
    ['sw', 'Kiswahili', 'السواحيلية', 'Swahili'],
    ['pl', 'Polski', 'البولندية', 'Polish'],
    ['uk', 'Українська', 'الأوكرانية', 'Ukrainian'],
    ['ro', 'Română', 'الرومانية', 'Romanian'],
    ['el', 'Ελληνικά', 'اليونانية', 'Greek'],
    ['cs', 'Čeština', 'التشيكية', 'Czech'],
    ['sv', 'Svenska', 'السويدية', 'Swedish'],
    ['no', 'Norsk', 'النرويجية', 'Norwegian'],
    ['da', 'Dansk', 'الدنماركية', 'Danish'],
    ['fi', 'Suomi', 'الفنلندية', 'Finnish'],
    ['hu', 'Magyar', 'المجرية', 'Hungarian'],
    ['bg', 'Български', 'البلغارية', 'Bulgarian'],
    ['hr', 'Hrvatski', 'الكرواتية', 'Croatian'],
    ['sr', 'Српски', 'الصربية', 'Serbian'],
    ['sk', 'Slovenčina', 'السلوفاكية', 'Slovak'],
    ['sl', 'Slovenščina', 'السلوفينية', 'Slovenian'],
    ['sq', 'Shqip', 'الألبانية', 'Albanian'],
    ['bs', 'Bosanski', 'البوسنية', 'Bosnian'],
    ['mk', 'Македонски', 'المقدونية', 'Macedonian'],
    ['lt', 'Lietuvių', 'الليتوانية', 'Lithuanian'],
    ['lv', 'Latviešu', 'اللاتفية', 'Latvian'],
    ['et', 'Eesti', 'الإستونية', 'Estonian'],
    ['ka', 'ქართული', 'الجورجية', 'Georgian'],
    ['hy', 'Հայերեն', 'الأرمينية', 'Armenian'],
    ['az', 'Azərbaycan', 'الأذربيجانية', 'Azerbaijani'],
    ['kk', 'Қазақша', 'الكازاخية', 'Kazakh'],
    ['uz', 'Oʻzbekcha', 'الأوزبكية', 'Uzbek'],
    ['ky', 'Кыргызча', 'القيرغيزية', 'Kyrgyz'],
    ['tg', 'Тоҷикӣ', 'الطاجيكية', 'Tajik'],
    ['tk', 'Türkmençe', 'التركمانية', 'Turkmen'],
    ['ps', 'پښتو', 'البشتو', 'Pashto'],
    ['ku', 'Kurdî', 'الكردية', 'Kurdish'],
    ['am', 'አማርኛ', 'الأمهرية', 'Amharic'],
    ['so', 'Soomaali', 'الصومالية', 'Somali'],
    ['ha', 'Hausa', 'الهوسا', 'Hausa'],
    ['yo', 'Yorùbá', 'اليوروبا', 'Yoruba'],
    ['ig', 'Igbo', 'الإيغبو', 'Igbo'],
    ['zu', 'isiZulu', 'الزولو', 'Zulu'],
    ['af', 'Afrikaans', 'الأفريكانية', 'Afrikaans'],
    ['ta', 'தமிழ்', 'التاميلية', 'Tamil'],
    ['te', 'తెలుగు', 'التيلوغوية', 'Telugu'],
    ['mr', 'मराठी', 'الماراثية', 'Marathi'],
    ['gu', 'ગુજરાતી', 'الغوجاراتية', 'Gujarati'],
    ['pa', 'ਪੰਜਾਬੀ', 'البنجابية', 'Punjabi'],
    ['ml', 'മലയാളം', 'المالايالامية', 'Malayalam'],
    ['kn', 'ಕನ್ನಡ', 'الكانادا', 'Kannada'],
    ['si', 'සිංහල', 'السنهالية', 'Sinhala'],
    ['ne', 'नेपाली', 'النيبالية', 'Nepali'],
    ['my', 'မြန်မာ', 'البورمية', 'Burmese'],
    ['km', 'ខ្មែរ', 'الخميرية', 'Khmer'],
    ['lo', 'ລາວ', 'اللاوية', 'Lao'],
    ['mn', 'Монгол', 'المنغولية', 'Mongolian'],
    ['mt', 'Malti', 'المالطية', 'Maltese'],
    ['is', 'Íslenska', 'الأيسلندية', 'Icelandic'],
    ['ga', 'Gaeilge', 'الأيرلندية', 'Irish'],
    ['cy', 'Cymraeg', 'الويلزية', 'Welsh'],
    ['ca', 'Català', 'الكتالونية', 'Catalan'],
    ['eu', 'Euskara', 'الباسكية', 'Basque'],
    ['gl', 'Galego', 'الجاليكية', 'Galician'],
    ['be', 'Беларуская', 'البيلاروسية', 'Belarusian'],
    ['iw', 'עברית', 'العبرية', 'Hebrew'],
    ['sd', 'سنڌي', 'السندية', 'Sindhi'],
    ['ug', 'ئۇيغۇرچە', 'الأويغورية', 'Uyghur'],
    ['mg', 'Malagasy', 'الملغاشية', 'Malagasy'],
    ['sn', 'chiShona', 'الشونا', 'Shona'],
    ['xh', 'isiXhosa', 'الخوسا', 'Xhosa'],
    ['st', 'Sesotho', 'السوتو', 'Sesotho'],
    ['ny', 'Chichewa', 'الشيشيوا', 'Chichewa'],
    ['rw', 'Kinyarwanda', 'الكينيارواندا', 'Kinyarwanda'],
    ['ht', 'Kreyòl ayisyen', 'الكريولية الهايتية', 'Haitian Creole'],
    ['mi', 'Māori', 'الماورية', 'Maori'],
    ['sm', 'Gagana Samoa', 'الساموية', 'Samoan'],
    ['haw', 'ʻŌlelo Hawaiʻi', 'الهاوايية', 'Hawaiian'],
    ['la', 'Latina', 'اللاتينية', 'Latin'],
    ['eo', 'Esperanto', 'الإسبرانتو', 'Esperanto'],
    ['jw', 'Basa Jawa', 'الجاوية', 'Javanese'],
    ['su', 'Basa Sunda', 'السوندانية', 'Sundanese'],
    ['ceb', 'Cebuano', 'السيبيوانية', 'Cebuano'],
    ['fy', 'Frysk', 'الفريزية', 'Frisian'],
    ['lb', 'Lëtzebuergesch', 'اللوكسمبورغية', 'Luxembourgish'],
    ['gd', 'Gàidhlig', 'الغيلية الاسكتلندية', 'Scots Gaelic'],
    ['co', 'Corsu', 'الكورسيكية', 'Corsican']
  ];

  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function setGoogTransCookie(lang) {
    const host = location.hostname;
    const isRealDomain = host && host.includes('.') && !/^\d+\.\d+\.\d+\.\d+$/.test(host);
    if (!lang || lang === 'ar') {
      const exp = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      document.cookie = 'googtrans=;' + exp;
      if (isRealDomain) {
        document.cookie = `googtrans=; ${exp}; domain=${host}`;
        document.cookie = `googtrans=; ${exp}; domain=.${host}`;
      }
      return;
    }
    const val = `/ar/${lang}`;
    document.cookie = `googtrans=${val}; path=/; SameSite=Lax`;
    if (isRealDomain) {
      document.cookie = `googtrans=${val}; path=/; domain=${host}; SameSite=Lax`;
      document.cookie = `googtrans=${val}; path=/; domain=.${host}; SameSite=Lax`;
    }
  }

  function getSavedLang() {
    const ls = localStorage.getItem('ziada_platform_lang');
    if (ls) return ls;
    const ck = getCookie('googtrans');
    if (ck && ck.startsWith('/ar/')) return ck.slice(4) || 'ar';
    return 'ar';
  }

  function applyDirection(lang) {
    const isRtl = RTL_LANGS.has(lang);
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang || 'ar';
  }

  // ضمان تزامن الكوكي قبل تحميل محرك جوجل
  const initialLang = getSavedLang();
  if (initialLang && initialLang !== 'ar') {
    setGoogTransCookie(initialLang);
    applyDirection(initialLang);
  }

  function injectStyles() {
    if (document.getElementById('ziadaLangStyles')) return;
    const style = document.createElement('style');
    style.id = 'ziadaLangStyles';
    style.textContent = `
      /* إخفاء شريط وتأثيرات Google Translate الافتراضية */
      .goog-te-banner-frame.skiptranslate,
      iframe.goog-te-banner-frame,
      iframe.skiptranslate,
      .VIpgJd-ZVi9od-ORHb-OEVmcd,
      .VIpgJd-ZVi9od-aZ2wEe-wOHMyf,
      #goog-gt-tt,
      .goog-te-balloon-frame,
      .goog-tooltip,
      .goog-tooltip:hover { display: none !important; visibility: hidden !important; opacity: 0 !important; }
      body { top: 0 !important; position: static; }
      .goog-text-highlight { background: transparent !important; box-shadow: none !important; border: none !important; }
      #google_translate_element_hidden { position: fixed; left: -9999px; top: -9999px; width: 1px; height: 1px; overflow: hidden; }

      /* حاوية زر اللغة */
      .zlang-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
        z-index: 9800;
        font-family: 'Cairo', sans-serif !important;
      }
      .zlang-wrap.zlang-floating {
        position: fixed;
        top: 14px;
        left: 16px;
        z-index: 9800;
      }
      html[dir="ltr"] .zlang-wrap.zlang-floating {
        left: auto;
        right: 16px;
      }

      .zlang-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: linear-gradient(135deg, #0f172a, #1e293b);
        color: #f8fafc;
        border: 1.5px solid rgba(56, 189, 248, 0.55);
        padding: 6px 13px;
        border-radius: 999px;
        font-size: 12.5px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45), 0 0 12px rgba(56, 189, 248, 0.18);
        transition: all 0.2s ease;
        white-space: nowrap;
        font-family: 'Cairo', sans-serif !important;
      }
      .zlang-btn:hover {
        border-color: #38bdf8;
        background: linear-gradient(135deg, #1e293b, #0284c7);
        transform: translateY(-1px);
      }
      .zlang-btn .zlang-globe { color: #38bdf8; font-size: 14px; }
      .zlang-btn:hover .zlang-globe { color: #fff; }
      .zlang-btn .zlang-caret { font-size: 10px; opacity: 0.85; transition: transform 0.2s; }
      .zlang-wrap.open .zlang-caret { transform: rotate(180deg); }

      /* القائمة المنسدلة لكل لغات العالم */
      .zlang-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        width: 270px;
        max-width: calc(100vw - 24px);
        background: rgba(11, 17, 32, 0.98);
        border: 1.5px solid rgba(56, 189, 248, 0.45);
        border-radius: 14px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.85), 0 0 24px rgba(56, 189, 248, 0.15);
        backdrop-filter: blur(14px);
        display: none;
        flex-direction: column;
        overflow: hidden;
        direction: rtl;
        text-align: right;
      }
      html[dir="ltr"] .zlang-dropdown {
        left: auto;
        right: 0;
      }
      .zlang-wrap.open .zlang-dropdown {
        display: flex;
        animation: zlangPop 0.18s ease-out;
      }
      @keyframes zlangPop {
        from { opacity: 0; transform: translateY(-6px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      .zlang-search-box {
        padding: 10px;
        border-bottom: 1px solid #1f2937;
        background: #070b12;
      }
      .zlang-search-input {
        width: 100%;
        background: #111827;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 8px;
        padding: 7px 10px;
        font-size: 12.5px;
        outline: none;
        font-family: 'Cairo', sans-serif !important;
      }
      .zlang-search-input:focus { border-color: #38bdf8; }

      .zlang-list {
        max-height: 310px;
        overflow-y: auto;
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .zlang-list::-webkit-scrollbar { width: 6px; }
      .zlang-list::-webkit-scrollbar-thumb { background: #334155; border-radius: 99px; }

      .zlang-item {
        width: 100%;
        border: 1px solid transparent;
        background: transparent;
        color: #e2e8f0;
        padding: 7px 10px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12.5px;
        font-weight: 700;
        text-align: right;
        transition: background 0.15s, border-color 0.15s;
        font-family: 'Cairo', sans-serif !important;
      }
      .zlang-item:hover {
        background: rgba(56, 189, 248, 0.14);
        border-color: rgba(56, 189, 248, 0.35);
        color: #fff;
      }
      .zlang-item.active {
        background: linear-gradient(135deg, rgba(2, 132, 199, 0.35), rgba(37, 99, 235, 0.35));
        border-color: #38bdf8;
        color: #ffffff;
      }
      .zlang-sub {
        font-size: 11px;
        color: #94a3b8;
        font-weight: 600;
      }
      .zlang-empty {
        text-align: center;
        padding: 16px;
        font-size: 12px;
        color: #94a3b8;
      }
    `;
    document.head.appendChild(style);
  }

  function findLangObj(code) {
    return WORLD_LANGUAGES.find(l => l[0].toLowerCase() === String(code || 'ar').toLowerCase()) || WORLD_LANGUAGES[0];
  }

  function triggerGoogleTranslate(lang) {
    const combo = document.querySelector('select.goog-te-combo');
    if (combo) {
      combo.value = lang;
      combo.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    return false;
  }

  function selectLanguage(langCode) {
    const prev = getSavedLang();
    localStorage.setItem('ziada_platform_lang', langCode);
    setGoogTransCookie(langCode);
    applyDirection(langCode);
    updateButtonLabel(langCode);

    const wrap = document.getElementById('ziadaLangWrap');
    if (wrap) wrap.classList.remove('open');

    // عند العودة للعربية الأصلية نعيد تحميل الصفحة بسرعة لإرجاع النص الأصلي 100% بلا بقايا
    if (langCode === 'ar') {
      if (prev !== 'ar') window.location.reload();
      return;
    }

    // محاولة الترجمة الفورية بدون ريلود؛ وإن لم يكتمل تحميل المحرك نعيد التحميل بالكوكي الجديد
    if (!triggerGoogleTranslate(langCode)) {
      window.location.reload();
    }
  }

  function updateButtonLabel(langCode) {
    const obj = findLangObj(langCode);
    const lbl = document.getElementById('zlangCurrentLabel');
    if (lbl) lbl.textContent = obj[0] === 'ar' ? 'العربية' : obj[1];
  }

  function renderLangItems(filterText) {
    const listEl = document.getElementById('zlangList');
    if (!listEl) return;
    const q = (filterText || '').trim().toLowerCase();
    const cur = getSavedLang();

    const matches = WORLD_LANGUAGES.filter(([code, nativeName, arName, enName]) => {
      if (!q) return true;
      return nativeName.toLowerCase().includes(q) ||
             arName.toLowerCase().includes(q) ||
             enName.toLowerCase().includes(q) ||
             code.toLowerCase().includes(q);
    });

    if (!matches.length) {
      listEl.innerHTML = '<div class="zlang-empty">لا توجد لغة مطابقة للبحث</div>';
      return;
    }

    listEl.innerHTML = matches.map(([code, nativeName, arName]) => {
      const isAct = code.toLowerCase() === cur.toLowerCase();
      return `<button type="button" class="zlang-item ${isAct ? 'active' : ''}" data-lang="${code}">
        <span>${nativeName}</span>
        <span class="zlang-sub">${arName}</span>
      </button>`;
    }).join('');

    listEl.querySelectorAll('.zlang-item').forEach(btn => {
      btn.addEventListener('click', () => selectLanguage(btn.getAttribute('data-lang')));
    });
  }

  function protectBrandElements() {
    // منع ترجمة اسم البراند والأيقونات والأكواد البرمجية
    document.querySelectorAll('.logo-text, .hud-title, code, .time-txt').forEach(el => {
      el.classList.add('notranslate');
    });
  }

  function mountWidget() {
    injectStyles();
    protectBrandElements();

    // عنصر Google Translate المخفي
    if (!document.getElementById('google_translate_element_hidden')) {
      const hiddenDiv = document.createElement('div');
      hiddenDiv.id = 'google_translate_element_hidden';
      document.body.appendChild(hiddenDiv);
    }

    // إنشاء زر اللغة والقائمة المنسدلة (مع notranslate حتى لا تتشوه أسماء اللغات)
    const wrap = document.createElement('div');
    wrap.id = 'ziadaLangWrap';
    wrap.className = 'zlang-wrap notranslate';
    wrap.setAttribute('translate', 'no');

    const curObj = findLangObj(initialLang);
    const btnText = curObj[0] === 'ar' ? 'العربية' : curObj[1];

    wrap.innerHTML = `
      <button type="button" class="zlang-btn" id="zlangToggleBtn" title="تغيير لغة المنصة">
        <i class="fa-solid fa-globe zlang-globe"></i>
        <span id="zlangCurrentLabel">${btnText}</span>
        <i class="fa-solid fa-chevron-down zlang-caret"></i>
      </button>
      <div class="zlang-dropdown" id="zlangDropdown">
        <div class="zlang-search-box">
          <input type="text" id="zlangSearchInput" class="zlang-search-input" placeholder="🔍 ابحث عن أي لغة / Search language..." autocomplete="off">
        </div>
        <div class="zlang-list" id="zlangList"></div>
      </div>
    `;

    // دمجه داخل الشريط العلوي إن وُجد، وإلا تثبيته بشكل أنيق أعلى الصفحة (مثل index.html)
    const navTarget = document.querySelector('.top-nav .nav-actions, .top-nav .top-actions, header .nav-actions, header .top-actions');
    if (navTarget) {
      navTarget.insertBefore(wrap, navTarget.firstChild);
    } else {
      wrap.classList.add('zlang-floating');
      document.body.appendChild(wrap);
    }

    renderLangItems('');

    const toggleBtn = document.getElementById('zlangToggleBtn');
    const searchInput = document.getElementById('zlangSearchInput');

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const opened = wrap.classList.toggle('open');
      if (opened) {
        searchInput.value = '';
        renderLangItems('');
        setTimeout(() => searchInput.focus(), 40);
      }
    });

    searchInput.addEventListener('input', (e) => renderLangItems(e.target.value));
    searchInput.addEventListener('click', (e) => e.stopPropagation());

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) wrap.classList.remove('open');
    });

    // تحميل محرك Google Translate في الخلفية
    window.googleTranslateElementInit = function () {
      if (!window.google || !google.translate) return;
      new google.translate.TranslateElement({
        pageLanguage: 'ar',
        autoDisplay: false
      }, 'google_translate_element_hidden');

      const saved = getSavedLang();
      if (saved && saved !== 'ar') {
        let tries = 0;
        const t = setInterval(() => {
          tries++;
          if (triggerGoogleTranslate(saved) || tries > 20) clearInterval(t);
        }, 250);
      }
    };

    if (!document.getElementById('googleTranslateScriptTag')) {
      const s = document.createElement('script');
      s.id = 'googleTranslateScriptTag';
      s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      s.async = true;
      document.head.appendChild(s);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget);
  } else {
    mountWidget();
  }
})();