// wattim × One Sec × Go Fucking Work — Content Script (v2.1 Performance Optimized)
(function() {
  if (window.__wattimGfwInjected) return;
  window.__wattimGfwInjected = true;

  const DEFAULT_SINGLE_CHALLENGE = "Я захожу на {domain} строго по делу";
  const DEFAULT_CHALLENGE_PHRASES = [
    "Я захожу на {domain} строго по делу",
    "Открываю {domain} осознанно, а не по привычке",
    "Я точно знаю, зачем мне сейчас нужен {domain}",
    "Захожу на {domain} ради конкретной задачи",
    "Я контролирую своё время и не залипну на {domain}",
    "Этот визит на {domain} действительно важен сейчас",
    "Я проверю нужное на {domain} и сразу закрою вкладку",
    "Мой фокус важнее бесконечной ленты на {domain}",
    "Я выбираю осознанный заход на {domain} по цели",
    "На {domain} я иду за конкретным результатом",
    "Обещаю себе не тратить лишнее время на {domain}",
    "Сейчас мне правда нужно открыть {domain} для дела"
  ];

  const DEFAULT_TYPING_TEXTS = [
    "Каждый раз когда ты открываешь ленту без ясной цели, твое внимание дробится на десятки мелких фрагментов. Возврат к глубокой работе после короткого перерыва занимает много минут. Сделай спокойную паузу, оцени важность текущей задачи и выбери осознанное действие прямо сейчас.",
    "Постоянное переключение между вкладками создает иллюзию занятости, но незаметно забирает силы и время. Настоящий прогресс приходит тогда, когда ты удерживаешь фокус на одном деле до понятного результата. Закрой лишние окна, выдохни и верни себе контроль над собственным днем.",
    "Привычка проверять социальные сети работает автоматически и почти не приносит реальной пользы. Если задача действительно важная, ты легко сформулируешь ее простыми словами и быстро закончишь начатое. Не позволяй случайным рекомендациям решать, на что уйдет твой сегодняшний вечер.",
    "Хорошая концентрация строится из маленьких решений, которые ты принимаешь каждую минуту. Один закрытый сайт экономит не только десять минут времени, но и сохраняет ясность ума для сложных проектов. Дай себе шанс завершить важную работу без лишнего информационного шума.",
    "Бесконечная лента устроена так, чтобы удерживать взгляд как можно дольше, подменяя отдых быстрым потоком коротких впечатлений. После такого просмотра усталость только растет, а важные дела остаются на месте. Остановись на секунду и подумай, нужен ли тебе этот визит.",
    "Осознанный выбор всегда сильнее минутного импульса. Когда ты печатаешь этот текст в спокойном темпе, мозг успевает переключиться из режима автопилота в режим контроля. Закончи проверку, оцени реальную пользу открытой страницы и прими взвешенное решение без спешки."
  ];

  const GIBBERISH_ALPHABETS = {
    ru: 'абвгдежзийклмнопрстуфхцчшщъыьэюя',
    en: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    special: '!@#$%^&*()-_=+[]{};:,.?/'
  };

  const GIBBERISH_MODES = {
    gibberish_ru: [['ru', 1]],
    gibberish_en: [['en', 1]],
    gibberish_ru_en: [['ru', 0.5], ['en', 0.5]],
    gibberish_digits: [['ru', 0.35], ['en', 0.35], ['digits', 0.3]],
    gibberish_special: [['ru', 0.35], ['en', 0.35], ['special', 0.3]],
    gibberish_all: [['ru', 0.28], ['en', 0.28], ['digits', 0.22], ['special', 0.22]]
  };

  const GIBBERISH_LABELS = {
    gibberish_ru: 'Белиберда RU',
    gibberish_en: 'Белиберда EN',
    gibberish_ru_en: 'Белиберда RU+EN',
    gibberish_digits: 'Белиберда + цифры',
    gibberish_special: 'Белиберда + спецсимволы',
    gibberish_all: 'Полный хаос'
  };

  const VALID_UNLOCK_MODES = new Set([
    'intention',
    'typing_speed',
    'typing_master',
    ...Object.keys(GIBBERISH_MODES)
  ]);

  const FALLBACK_SETTINGS = {
    "baseDelay": 10,
    "progressiveStep": 5,
    "backoffMode": "exponential",
    "growthPercent": 25,
    "windowMinutes": 60,
    "reinterventionMinutes": 5,
    "tabBlurResetSec": 30,
    "requireIntention": true,
    "minIntentionLength": 8,
    "unlockMode": "intention",
    "typingMinCpm": 40,
    "typingTexts": DEFAULT_TYPING_TEXTS,
    "gibberishLength": 100,
    "gibberishGrouped": true,
    "requireChallengePhrase": true,
    "challengePhrase": DEFAULT_SINGLE_CHALLENGE,
    "challengePhrases": DEFAULT_CHALLENGE_PHRASES,
    "canvasStyle": "NONE",
    "themePalette": "nord",
    "hideYoutubeShorts": true,
    "pauseMedia": true,
    "hapticFeedback": true,
    "touchHoldMode": false,
    "avgSessionMinutes": 10,
    "domains": [
      "youtube.com",
      "reddit.com",
      "x.com",
      "twitter.com",
      "vk.com",
      "t.me",
      "pikabu.ru",
      "instagram.com",
      "tiktok.com",
      "twitch.tv"
    ],
    "phrases": [
      "Серьёзно? Опять сюда? Твои задачи сами себя не закроют, иди работай.",
      "Ты открыл эту вкладку на чистом рефлексе. Закрой её и займись делом.",
      "Go Fucking Work. Мемы деградируют и без твоего участия.",
      "У тебя что, все дедлайны закрыты и на счету миллион долларов? Нет? Тогда за работу.",
      "Ещё одна минута прокрастинации — и ты снова будешь сидеть ночью в мыле.",
      "Сделай глубокий вдох, осознай масштаб своей лени и закрой эту вкладку."
    ],
    "schedules": [
      {
        "id": "work_focus",
        "name": "Рабочий фокус (Hard Block)",
        "enabled": false,
        "mode": "hard_block",
        "days": [1, 2, 3, 4, 5],
        "start": "09:00",
        "end": "18:00"
      }
    ]
  };

  const NORD_PALETTE = {
    bg: '#2e3440',
    card: '#3b4252',
    surfaceAlt: '#434c5e',
    inputBg: '#2e3440',
    border: '#4c566a',
    borderStrong: '#616e88',
    text: '#eceff4',
    textSub: '#d8dee9',
    textMuted: '#a3b1c6',
    accent: '#88c0d0',
    accent2: '#81a1c1',
    accentText: '#2e3440',
    warn: '#ebcb8b',
    warnBg: 'rgba(235, 203, 139, 0.12)',
    warnBorder: 'rgba(235, 203, 139, 0.35)',
    danger: '#bf616a',
    dangerText: '#e89aa2',
    ok: '#a3be8c',
    okText: '#2e3440'
  };

  const PALETTES = {
    nord: NORD_PALETTE,
    catppuccin: { ...NORD_PALETTE, bg: '#1e1e2e', card: '#313244', surfaceAlt: '#3b3d52', inputBg: '#1e1e2e', border: '#45475a', accent: '#cba6f7', accent2: '#b4befe', ok: '#a6e3a1' },
    dracula: { ...NORD_PALETTE, bg: '#282a36', card: '#44475a', surfaceAlt: '#4d5066', inputBg: '#282a36', border: '#6272a4', accent: '#bd93f9', accent2: '#ff79c6', ok: '#50fa7b' },
    gruvbox: { ...NORD_PALETTE, bg: '#282828', card: '#3c3836', surfaceAlt: '#484340', inputBg: '#282828', border: '#504945', accent: '#fabd2f', accent2: '#fe8019', ok: '#b8bb26' },
    tokyo_night: { ...NORD_PALETTE, bg: '#1a1b26', card: '#24283b', surfaceAlt: '#2f3549', inputBg: '#1a1b26', border: '#414868', accent: '#7aa2f7', accent2: '#bb9af7', ok: '#9ece6a' },
    cyber_terminal: { ...NORD_PALETTE, bg: '#0a0e14', card: '#131924', surfaceAlt: '#1b2333', inputBg: '#0a0e14', border: '#238636', accent: '#00ff66', accent2: '#00cc55', ok: '#00ff66' }
  };

  const IS_YOUTUBE = /(^|\.)youtube\.com$/i.test(window.location.hostname);
  const YOUTUBE_SHORTS_CSS = `
    ytd-reel-shelf-renderer,
    ytd-rich-shelf-renderer[is-shorts],
    ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts]),
    ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2),
    grid-shelf-view-model:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, a[href^="/shorts/"]),
    ytd-rich-item-renderer:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, a[href^="/shorts/"]),
    ytd-video-renderer:has(a[href^="/shorts/"]),
    ytd-compact-video-renderer:has(a[href^="/shorts/"]),
    ytd-grid-video-renderer:has(a[href^="/shorts/"]),
    ytd-reel-item-renderer,
    ytm-shorts-lockup-view-model,
    ytm-shorts-lockup-view-model-v2,
    ytd-guide-entry-renderer:has(a[title="Shorts"]),
    ytd-guide-entry-renderer:has(a[href="/shorts/"]),
    ytd-mini-guide-entry-renderer:has(a[title="Shorts"]),
    ytd-mini-guide-entry-renderer:has(a[href="/shorts/"]),
    yt-tab-shape[tab-title="Shorts"],
    tp-yt-paper-tab:has(a[href*="/shorts"]),
    ytm-reel-shelf-renderer,
    ytm-pivot-bar-item-renderer:has(.pivot-shorts),
    ytm-rich-section-renderer:has(ytm-reel-shelf-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2),
    ytm-video-with-context-renderer:has(a[href^="/shorts/"]),
    ytm-compact-video-renderer:has(a[href^="/shorts/"]) {
      display: none !important;
    }
  `;

  let shortsStyleSheet = null;
  let shortsStyleFallbackEl = null;
  let shortsBlockingEnabled = false;

  function redirectIfShortsUrl() {
    if (!IS_YOUTUBE || !shortsBlockingEnabled) return false;
    const path = window.location.pathname || '';
    if (path === '/shorts' || path.startsWith('/shorts/')) {
      const match = path.match(/^\/shorts\/([^/?#]+)/);
      if (match && match[1]) {
        const params = new URLSearchParams(window.location.search || '');
        params.set('v', match[1]);
        window.location.replace('/watch?' + params.toString());
      } else {
        window.location.replace('/');
      }
      return true;
    }
    return false;
  }

  // Zero-CPU YouTube Shorts filter: mounts one constructable stylesheet (O(1), no MutationObserver).
  function syncYoutubeShortsHiding(enabled) {
    if (!IS_YOUTUBE) return;
    const next = Boolean(enabled);
    shortsBlockingEnabled = next;
    if (next) {
      if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
        if (!shortsStyleSheet) {
          try {
            shortsStyleSheet = new CSSStyleSheet();
            shortsStyleSheet.replaceSync(YOUTUBE_SHORTS_CSS);
          } catch (e) {
            shortsStyleSheet = null;
          }
        }
        if (shortsStyleSheet && !document.adoptedStyleSheets.includes(shortsStyleSheet)) {
          try {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, shortsStyleSheet];
          } catch (e) {}
        }
      } else if (!shortsStyleFallbackEl) {
        const styleEl = document.createElement('style');
        styleEl.id = 'wattim-hide-yt-shorts';
        styleEl.textContent = YOUTUBE_SHORTS_CSS;
        (document.head || document.documentElement).appendChild(styleEl);
        shortsStyleFallbackEl = styleEl;
      }
      redirectIfShortsUrl();
    } else {
      if (shortsStyleSheet && 'adoptedStyleSheets' in document) {
        try {
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== shortsStyleSheet);
        } catch (e) {}
      }
      if (shortsStyleFallbackEl) {
        shortsStyleFallbackEl.remove();
        shortsStyleFallbackEl = null;
      }
    }
  }

  let currentSettings = FALLBACK_SETTINGS;
  let hudInterval = null;
  let hudVisibilityHandler = null;
  let activePassUntil = 0;
  let activeIntention = '';
  let activeDomainKey = '';
  let lastCheckedUrl = location.href;
  let evaluationVersion = 0;
  let lastLocalChallengeTemplate = '';
  let lastLocalTypingText = '';

  const LETTER_RE = /\p{L}/u;
  const FOUR_IN_A_ROW_RE = /(.)\1{3,}/u;
  const REPEAT_CHUNK_RE = /^(.{1,4})\1+$/u;

  function normalizeHost(hostname) {
    return (hostname || '').toLowerCase().replace(/^(www|m|mobile)\./, '');
  }

  function resolveChallengePool(settings) {
    const customList = (settings && Array.isArray(settings.challengePhrases))
      ? settings.challengePhrases.map(p => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
      : [];
    const single = (settings && typeof settings.challengePhrase === 'string') ? settings.challengePhrase.trim() : '';

    if (customList.length > 0) {
      if (single && single !== DEFAULT_SINGLE_CHALLENGE && !customList.includes(single)) {
        return [single];
      }
      return customList;
    }
    if (single && single !== DEFAULT_SINGLE_CHALLENGE) {
      return [single];
    }
    return DEFAULT_CHALLENGE_PHRASES;
  }

  function pickChallengeTemplate(settings, providedTemplate) {
    if (typeof providedTemplate === 'string' && providedTemplate.trim()) {
      lastLocalChallengeTemplate = providedTemplate.trim();
      return lastLocalChallengeTemplate;
    }
    const pool = resolveChallengePool(settings);
    if (pool.length <= 1) {
      lastLocalChallengeTemplate = pool[0] || DEFAULT_SINGLE_CHALLENGE;
      return lastLocalChallengeTemplate;
    }
    const candidates = pool.filter(p => p !== lastLocalChallengeTemplate);
    const source = candidates.length > 0 ? candidates : pool;
    lastLocalChallengeTemplate = source[Math.floor(Math.random() * source.length)];
    return lastLocalChallengeTemplate;
  }

  function pickTypingText(settings, providedText) {
    if (typeof providedText === 'string' && providedText.trim()) {
      lastLocalTypingText = providedText.trim();
      return lastLocalTypingText;
    }
    const custom = (settings && Array.isArray(settings.typingTexts))
      ? settings.typingTexts.map(t => (typeof t === 'string' ? t.trim() : '')).filter(Boolean)
      : [];
    const pool = custom.length > 0 ? custom : DEFAULT_TYPING_TEXTS;
    if (pool.length <= 1) {
      lastLocalTypingText = pool[0] || DEFAULT_TYPING_TEXTS[0];
      return lastLocalTypingText;
    }
    const candidates = pool.filter(t => t !== lastLocalTypingText);
    const source = candidates.length > 0 ? candidates : pool;
    lastLocalTypingText = source[Math.floor(Math.random() * source.length)];
    return lastLocalTypingText;
  }

  function normalizeTypingChar(ch) {
    if (ch === 'ё') return 'е';
    if (ch === 'Ё') return 'Е';
    return ch;
  }

  function isGibberishMode(mode) {
    return typeof mode === 'string' && Object.prototype.hasOwnProperty.call(GIBBERISH_MODES, mode);
  }

  function normalizeUnlockMode(mode) {
    return VALID_UNLOCK_MODES.has(mode) ? mode : 'intention';
  }

  function clampGibberishLength(value) {
    const num = parseInt(value, 10);
    if (!Number.isFinite(num)) return 100;
    return Math.max(20, Math.min(300, num));
  }

  function pickWeightedCategory(specs) {
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < specs.length; i++) {
      acc += specs[i][1];
      if (r < acc || i === specs.length - 1) return specs[i][0];
    }
    return specs[0][0];
  }

  function generateGibberishText(mode, settings) {
    const specs = GIBBERISH_MODES[mode] || GIBBERISH_MODES.gibberish_ru;
    const targetLen = clampGibberishLength(settings && settings.gibberishLength);
    const grouped = !settings || settings.gibberishGrouped !== false;

    const spacePositions = new Set();
    if (grouped) {
      let pos = 0;
      while (pos < targetLen) {
        const groupLen = 4 + Math.floor(Math.random() * 3);
        const nextSpace = pos + groupLen;
        if (nextSpace >= targetLen - 2) break;
        spacePositions.add(nextSpace);
        pos = nextSpace + 1;
      }
    }

    const charCount = targetLen - spacePositions.size;
    const chars = new Array(charCount);
    let idx = 0;
    for (let i = 0; i < specs.length && idx < charCount; i++) {
      const pool = GIBBERISH_ALPHABETS[specs[i][0]];
      chars[idx++] = pool[Math.floor(Math.random() * pool.length)];
    }
    while (idx < charCount) {
      const cat = pickWeightedCategory(specs);
      const pool = GIBBERISH_ALPHABETS[cat];
      chars[idx++] = pool[Math.floor(Math.random() * pool.length)];
    }
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }

    let out = '';
    let charIdx = 0;
    for (let i = 0; i < targetLen; i++) {
      out += spacePositions.has(i) ? ' ' : chars[charIdx++];
    }
    return out;
  }

  // Reject spam/placeholder reasons: all digits, 1-2 repeated symbols, single-char flooding,
  // or short repeating patterns (e.g. "11111111", "12121212", "аб аб аб", "ааааааабв").
  function isMeaningfulIntention(trimmed, minLen) {
    if (trimmed.length < minLen) return false;
    const lower = trimmed.toLowerCase();
    if (FOUR_IN_A_ROW_RE.test(lower)) return false;

    const charCounts = Object.create(null);
    const uniqueLetters = Object.create(null);
    let uniqueLetterCount = 0;
    let letterCount = 0;
    let nonSpaceCount = 0;
    let maxCharCount = 0;
    let compact = '';

    for (const ch of lower) {
      if (ch.trim() === '') continue;
      nonSpaceCount++;
      compact += ch;
      const count = (charCounts[ch] || 0) + 1;
      charCounts[ch] = count;
      if (count > maxCharCount) maxCharCount = count;
      if (LETTER_RE.test(ch)) {
        letterCount++;
        if (!uniqueLetters[ch]) {
          uniqueLetters[ch] = true;
          uniqueLetterCount++;
        }
      }
    }

    const minLetters = Math.max(4, Math.ceil(minLen * 0.6));
    if (nonSpaceCount < minLen || letterCount < minLetters || uniqueLetterCount < 4) return false;
    if (maxCharCount / nonSpaceCount > 0.45) return false;
    if (REPEAT_CHUNK_RE.test(compact)) return false;
    return true;
  }

  function vibrateDevice(pattern) {
    if (!currentSettings.hapticFeedback) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  function pauseAllPageMedia() {
    if (!currentSettings.pauseMedia) return;
    const mediaEls = document.querySelectorAll('video, audio');
    for (let i = 0; i < mediaEls.length; i++) {
      try {
        if (!mediaEls[i].paused) mediaEls[i].pause();
      } catch (e) {}
    }
  }

  function restoreInlineProp(styleObj, prop, value, priority) {
    if (value) styleObj.setProperty(prop, value, priority || '');
    else styleObj.removeProperty(prop);
  }

  // Suspend layout/style/paint/compositing of the underlying heavy page (YouTube, Reddit, X, VK)
  // while the opaque intervention iframe covers the viewport, restoring cleanly on unlock.
  function suspendUnderlyingPage() {
    const html = document.documentElement;
    const body = document.body;
    const savedScrollX = window.scrollX || 0;
    const savedScrollY = window.scrollY || 0;
    const htmlOverflowVal = html ? html.style.getPropertyValue('overflow') : '';
    const htmlOverflowPrio = html ? html.style.getPropertyPriority('overflow') : '';
    const bodyCvVal = body ? body.style.getPropertyValue('content-visibility') : '';
    const bodyCvPrio = body ? body.style.getPropertyPriority('content-visibility') : '';
    const bodyPeVal = body ? body.style.getPropertyValue('pointer-events') : '';
    const bodyPePrio = body ? body.style.getPropertyPriority('pointer-events') : '';

    if (html) html.style.setProperty('overflow', 'hidden', 'important');
    if (body) {
      body.style.setProperty('content-visibility', 'hidden', 'important');
      body.style.setProperty('pointer-events', 'none', 'important');
    }

    // Pause host-document CSS animations via one constructable stylesheet (CSP-safe, O(1) mount)
    // so animated feeds/spinners do not tick the style scheduler behind the opaque overlay.
    let pauseSheet = null;
    if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
      try {
        pauseSheet = new CSSStyleSheet();
        pauseSheet.replaceSync('body, body *, body *::before, body *::after { animation-play-state: paused !important; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, pauseSheet];
      } catch (e) {
        pauseSheet = null;
      }
    }

    let restored = false;
    return () => {
      if (restored) return;
      restored = true;
      if (pauseSheet) {
        try {
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== pauseSheet);
        } catch (e) {}
        pauseSheet = null;
      }
      if (html) restoreInlineProp(html.style, 'overflow', htmlOverflowVal, htmlOverflowPrio);
      if (body) {
        restoreInlineProp(body.style, 'content-visibility', bodyCvVal, bodyCvPrio);
        restoreInlineProp(body.style, 'pointer-events', bodyPeVal, bodyPePrio);
      }
      if (savedScrollX || savedScrollY) {
        window.scrollTo(savedScrollX, savedScrollY);
      }
    };
  }

  function clearActiveHud() {
    if (hudInterval) {
      clearInterval(hudInterval);
      hudInterval = null;
    }
    if (hudVisibilityHandler) {
      document.removeEventListener('visibilitychange', hudVisibilityHandler);
      hudVisibilityHandler = null;
    }
    const existingHud = document.getElementById('onesec-gfw-hud');
    if (existingHud) existingHud.remove();
  }

  function checkCurrentPage(forceReintervene = false) {
    if (!chrome || !chrome.runtime || !chrome.runtime.sendMessage) return;
    const version = ++evaluationVersion;
    const url = location.href;
    chrome.runtime.sendMessage({
      type: 'EVALUATE_SITE',
      hostname: window.location.hostname,
      url,
      forceReintervene
    }, (res) => {
      if (chrome.runtime.lastError || !res || version !== evaluationVersion || url !== location.href) return;
      if (res.settings) currentSettings = res.settings;
      if (IS_YOUTUBE) {
        const shouldHideShorts = res.hideYoutubeShorts !== undefined
          ? Boolean(res.hideYoutubeShorts)
          : Boolean(res.settings && res.settings.hideYoutubeShorts);
        syncYoutubeShortsHiding(shouldHideShorts);
      }

      if (res.shouldIntervene) {
        showInterventionOverlay(res, forceReintervene);
      } else if (res.hasActivePass) {
        activeDomainKey = res.domainKey;
        activePassUntil = res.passUntil;
        activeIntention = res.intention || 'Осознанный визит';
        startActiveHudAndReintervention(res.domainKey);
      }
    });
  }

  function showInterventionOverlay(evalData, isReintervention) {
    if (document.getElementById('onesec-gfw-root')) return;
    clearActiveHud();

    const s = evalData.settings || currentSettings;
    const pal = PALETTES[s.themePalette] || PALETTES.nord;
    const domainKey = evalData.domainKey || normalizeHost(window.location.hostname);
    const totalWaitSec = evalData.waitSec || s.baseDelay || 10;
    const attemptNumber = evalData.attemptNumber || 1;
    const isHardBlock = evalData.mode === 'hard_block';
    const minIntLen = Math.max(1, Number(s.minIntentionLength) || 8);

    const phrases = (s.phrases && s.phrases.length) ? s.phrases : FALLBACK_SETTINGS.phrases;
    const roastText = phrases[Math.floor(Math.random() * phrases.length)];
    const challengeTemplate = pickChallengeTemplate(s, evalData.challengeTemplate);
    const expectedChallenge = challengeTemplate.replace(/\{domain\}/g, domainKey).trim();
    const expectedChallengeLower = expectedChallenge.toLowerCase();
    const expectedChallengeLen = expectedChallenge.length;

    pauseAllPageMedia();
    vibrateDevice([60, 40, 60]);
    const onMediaPlay = (event) => {
      if (s.pauseMedia && event.target instanceof HTMLMediaElement) event.target.pause();
    };
    document.addEventListener('play', onMediaPlay, true);

    const restorePage = suspendUnderlyingPage();

    // A separate document isolates input from capture listeners on the host page.
    const hostEl = document.createElement('iframe');
    hostEl.id = 'onesec-gfw-root';
    hostEl.title = 'wattim — Осознанная пауза';
    hostEl.style.cssText = 'position:fixed !important;inset:0 !important;z-index:2147483647 !important;width:100vw !important;height:100dvh !important;border:0 !important;display:block !important;touch-action:manipulation !important;background:' + pal.bg + ' !important;contain:strict !important;';
    document.documentElement.appendChild(hostEl);

    // Leading-edge rAF coalescing avoids layout thrashing during mobile keyboard animations
    // while keeping single resize events immediate.
    const viewport = window.visualViewport;
    let lastVpHeight = -1;
    let lastVpTop = -1;
    let vpRafId = 0;
    let vpDirty = false;
    const applyViewport = () => {
      const h = Math.round(viewport.height);
      const t = Math.round(viewport.offsetTop);
      if (h !== lastVpHeight) {
        lastVpHeight = h;
        hostEl.style.setProperty('height', `${h}px`, 'important');
      }
      if (t !== lastVpTop) {
        lastVpTop = t;
        hostEl.style.setProperty('top', `${t}px`, 'important');
      }
    };
    const scheduleViewportUpdate = () => {
      if (!vpRafId) {
        applyViewport();
        vpRafId = requestAnimationFrame(() => {
          vpRafId = 0;
          if (vpDirty) {
            vpDirty = false;
            applyViewport();
          }
        });
      } else {
        vpDirty = true;
      }
    };
    if (viewport) {
      viewport.addEventListener('resize', scheduleViewportUpdate, { passive: true });
      viewport.addEventListener('scroll', scheduleViewportUpdate, { passive: true });
      applyViewport();
    }

    const frameDoc = hostEl.contentDocument;
    frameDoc.documentElement.style.cssText = 'margin:0;padding:0;overflow:hidden;background:' + pal.bg + ';';
    frameDoc.body.style.cssText = 'margin:0;padding:0;overflow:hidden;background:' + pal.bg + ';';
    const shadow = frameDoc.body.attachShadow({ mode: 'open' });

    // Construct in the frame's document so site CSP cannot block an inline style tag.
    // Zero animations / transitions / will-change for minimal CPU & compositor overhead.
    const stylesheet = new hostEl.contentWindow.CSSStyleSheet();
    stylesheet.replaceSync(`
        *, *::before, *::after { box-sizing: border-box; }
        .overlay {
          position: fixed; inset: 0; width: 100vw; height: 100dvh;
          contain: strict;
          font-family: 'Plus Jakarta Sans', 'Segoe UI', -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
          -webkit-tap-highlight-color: transparent;
          background: ${pal.bg}; color: ${pal.text};
          display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
          padding: calc(20px + env(safe-area-inset-top, 0px)) 20px calc(24px + env(safe-area-inset-bottom, 0px));
          text-align: center; user-select: none; overflow-y: auto; overscroll-behavior: contain;
        }
        .ambient {
          display: none;
        }
        .card-wrap {
          position: relative; z-index: 2; width: 100%; max-width: 500px;
          flex-shrink: 0; margin-block: auto; overflow-wrap: anywhere;
          contain: layout style;
          background: ${pal.card};
          border: 1px solid ${pal.border};
          border-top: 3px solid ${isHardBlock ? pal.danger : pal.accent};
          border-radius: 18px;
          padding: 26px 24px 22px;
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
          display: flex; flex-direction: column; align-items: center;
        }
        .badge {
          display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px;
          padding: 6px 14px; border-radius: 999px; contain: layout style paint;
          background: ${pal.bg}; border: 1px solid ${pal.border};
          font-size: 12px; font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          color: ${pal.textSub}; margin-bottom: 18px;
        }
        .badge-dot { color: ${pal.borderStrong}; }
        .badge-title-wrap { display: inline-flex; align-items: center; gap: 6px; }
        .attempt-label { color: ${pal.warn}; }
        .gate-hdr-warn { color: ${pal.warn}; }
        .footer-shield-icon { color: ${pal.ok}; }
        .icon { width: 16px; height: 16px; flex-shrink: 0; stroke: currentColor; fill: none; stroke-width: 1.85; stroke-linecap: round; stroke-linejoin: round; }
        .icon-sm { width: 14px; height: 14px; }
        .orb-wrap {
          position: relative; width: 104px; height: 104px; contain: layout style paint;
          display: flex; align-items: center; justify-content: center; margin-bottom: 10px;
          cursor: pointer; touch-action: none;
        }
        .ring {
          position: absolute; inset: 0; border-radius: 999px;
          border: 2px solid ${pal.accent};
        }
        .ring.idle {
          border-color: ${pal.ok};
        }
        .timer-circle {
          width: 82px; height: 82px; border-radius: 999px;
          background: ${pal.bg}; border: 1px solid ${pal.border};
          display: flex; align-items: center; justify-content: center;
          font-size: 28px; font-weight: 800; color: ${pal.text};
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-variant-numeric: tabular-nums;
        }
        .breath-lbl {
          font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase;
          color: ${pal.accent}; font-weight: 700; margin-bottom: 14px;
        }
        h1 {
          font-size: clamp(19px, 4vw, 24px);
          font-weight: 700; letter-spacing: -0.02em; line-height: 1.3;
          margin: 0 0 8px 0; color: ${pal.text};
        }
        p.sub {
          font-size: 14px; color: ${pal.textMuted}; margin: 0 0 18px 0; line-height: 1.5;
          max-width: 42ch;
        }
        .controls { width: 100%; display: none; flex-direction: column; gap: 12px; margin-top: 2px; }
        .branch { display: contents; }
        .gate-box {
          background: ${pal.bg}; border: 1px solid ${pal.border}; border-radius: 12px;
          padding: 12px 14px; text-align: left; contain: layout style paint;
        }
        .gate-hdr {
          display: flex; justify-content: space-between; align-items: center; gap: 8px;
          font-size: 11px; font-weight: 700; letter-spacing: 0.03em;
          color: ${pal.textSub}; margin-bottom: 8px;
        }
        .gate-hdr-title { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
        .gate-status {
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0;
          color: ${pal.textMuted};
        }
        .phrase-target {
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 13px; font-weight: 600; color: ${pal.warn};
          background: ${pal.warnBg}; border: 1px dashed ${pal.warnBorder};
          padding: 8px 11px; border-radius: 8px; margin-bottom: 10px; user-select: none;
          line-height: 1.45;
        }
        .input {
          width: 100%; min-height: 48px; padding: 11px 13px; border-radius: 10px; user-select: text;
          background: ${pal.card}; border: 1px solid ${pal.border}; color: ${pal.text};
          font-size: 16px; outline: none; font-family: inherit;
        }
        .input::placeholder { color: ${pal.textMuted}; opacity: 0.85; }
        .input:focus { border-color: ${pal.accent}; box-shadow: 0 0 0 2px rgba(136, 192, 208, 0.28); }
        .input:disabled { opacity: 0.55; cursor: not-allowed; }
        .typing-display {
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 13.5px; line-height: 1.65; letter-spacing: 0.01em;
          background: ${pal.card}; border: 1px solid ${pal.border}; border-radius: 10px;
          padding: 11px 13px; margin-bottom: 10px; user-select: none; cursor: text;
          max-height: 175px; overflow-y: auto; text-align: left; word-break: break-word;
        }
        .tc { color: #7b88a1; }
        .tc.ok { color: ${pal.ok}; }
        .tc.err { color: ${pal.text}; background: rgba(191, 97, 106, 0.48); border-radius: 2px; }
        .tc.cur { color: ${pal.text}; border-bottom: 2px solid ${pal.accent}; }
        .typing-meta {
          display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;
          margin-top: 8px; font-size: 11px; color: ${pal.textMuted};
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-variant-numeric: tabular-nums;
        }
        .typing-master-tag {
          padding: 2px 7px; border-radius: 6px;
          background: rgba(191, 97, 106, 0.16); border: 1px solid rgba(191, 97, 106, 0.42);
          color: ${pal.dangerText}; font-weight: 700; font-size: 10px; letter-spacing: 0.04em;
        }
        .typing-feedback {
          margin-top: 6px; font-size: 12px; font-weight: 600; color: ${pal.textMuted}; min-height: 16px;
        }
        .typing-retry {
          display: none; width: 100%; min-height: 48px; margin-top: 8px; padding: 10px 14px;
          border-radius: 10px; border: 1px solid ${pal.accent}; background: ${pal.card};
          color: ${pal.accent}; font-weight: 700; font-size: 13px; font-family: inherit; cursor: pointer;
        }
        .typing-retry:hover { background: ${pal.surfaceAlt}; }
        .typing-retry:focus-visible { outline: 2px solid ${pal.accent}; outline-offset: 2px; }
        .dur-row {
          display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center;
          font-size: 12px; color: ${pal.textMuted}; margin: 2px 0;
        }
        .dur-btn {
          min-width: 56px; min-height: 48px; padding: 6px 14px; border-radius: 10px;
          border: 1px solid ${pal.border}; background: ${pal.bg}; color: ${pal.textSub};
          cursor: pointer; font-weight: 700; font-size: 12px; font-family: inherit;
        }
        .dur-btn:hover { border-color: ${pal.accent}; color: ${pal.text}; }
        .dur-btn:focus-visible { outline: 2px solid ${pal.accent}; outline-offset: 2px; }
        .dur-btn.active { background: ${pal.accent}; border-color: ${pal.accent}; color: ${pal.accentText}; }
        .btn-work {
          width: 100%; min-height: 48px; padding: 12px 18px; border-radius: 12px; border: none;
          background: ${pal.ok}; color: ${pal.okText}; font-weight: 700; font-size: 14px; font-family: inherit;
          cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        }
        .btn-work:hover { filter: brightness(1.06); }
        .btn-work:focus-visible { outline: 2px solid ${pal.text}; outline-offset: 2px; }
        .btn-enter {
          width: 100%; min-height: 48px; padding: 11px 16px; border-radius: 12px;
          border: 1px solid ${pal.border}; background: ${pal.bg}; color: ${pal.textSub};
          font-weight: 600; font-size: 13px; font-family: inherit; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        }
        .btn-enter:hover:not(:disabled) { border-color: ${pal.accent2}; color: ${pal.text}; }
        .btn-enter:focus-visible { outline: 2px solid ${pal.accent}; outline-offset: 2px; }
        .btn-enter:disabled { opacity: 0.42; cursor: not-allowed; }
        .footer-stats {
          margin-top: 16px; padding-top: 12px; width: 100%; border-top: 1px solid ${pal.border};
          font-size: 12px; color: ${pal.textMuted};
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-variant-numeric: tabular-nums;
          display: flex; align-items: center; justify-content: center; gap: 6px; flex-wrap: wrap;
          contain: layout style paint;
        }
        .footer-stats strong { color: ${pal.text}; font-weight: 700; }
    `);
    shadow.adoptedStyleSheets = [stylesheet];
    shadow.innerHTML = `
      <div class="overlay" id="ov-wrap">
        <div class="ambient" id="ambient" aria-hidden="true"></div>
        <div class="card-wrap">
          <div class="badge">
            <span class="badge-title-wrap">
              <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <strong id="badge-title"></strong>
            </span>
            <span class="badge-dot" aria-hidden="true">/</span>
            <span id="domain-name"></span>
            <span class="badge-dot" aria-hidden="true">/</span>
            <span class="attempt-label" id="attempt-label"></span>
          </div>

          <div class="branch" id="hard-content">
            <h1 id="hard-title"></h1>
            <p class="sub">Сейчас действует режим строгой блокировки (Hard Block). Вход отключён до окончания рабочего окна.</p>
            <button class="btn-work" id="btn-quit-hard" type="button"></button>
          </div>
          <div class="branch" id="normal-content">
            <div class="orb-wrap" id="orb-touch">
              <div class="ring" id="ring"></div>
              <div class="timer-circle" id="timer"></div>
            </div>
            <div class="breath-lbl" id="breath"></div>
            <h1 id="roast-text"></h1>
            <p class="sub" id="visit-description"></p>

            <div class="controls" id="unlock-box">
                <div class="gate-box" id="challenge-gate">
                  <div class="gate-hdr">
                    <span class="gate-hdr-title gate-hdr-warn">
                      <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>
                      <span>Шаг 1: Проверочная фраза (без Ctrl+V)</span>
                    </span>
                    <span class="gate-status" id="chal-status">Ожидание</span>
                  </div>
                  <div class="phrase-target"></div>
                  <input class="input" id="challenge-input" autocomplete="off" spellcheck="false" placeholder="Повтори фразу символ в символ..." />
                </div>
                <div class="gate-box" id="intention-gate">
                  <div class="gate-hdr">
                    <span class="gate-hdr-title">
                      <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>
                      <span id="int-label">Шаг 2: Конкретная причина входа (мин. 8 симв.)</span>
                    </span>
                    <span class="gate-status" id="int-status">0 / 8 симв.</span>
                  </div>
                  <input class="input" id="intention-input" autocomplete="off" placeholder="Зачем ты сюда идёшь? (не менее 8 символов)" />
                </div>
                <div class="gate-box" id="typing-gate">
                  <div class="gate-hdr">
                    <span class="gate-hdr-title">
                      <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                      <span id="typing-label">Тест скорости печати</span>
                      <span class="typing-master-tag" id="typing-master-tag">MASTER · 0 ОШИБОК</span>
                    </span>
                    <span class="gate-status" id="typing-status">0 / 40 зн/мин</span>
                  </div>
                  <div class="typing-display" id="typing-display"></div>
                  <input class="input" id="typing-input" autocomplete="off" spellcheck="false" placeholder="Начни печатать текст выше (таймер с 1-го символа)..." />
                  <div class="typing-meta">
                    <span id="typing-progress">0 / 0 симв.</span>
                    <span id="typing-target">Цель: 40 зн/мин</span>
                  </div>
                  <div class="typing-feedback" id="typing-feedback"></div>
                  <button class="typing-retry" id="typing-retry-btn" type="button">Начать заново</button>
                </div>

              <div class="dur-row">
                <span>Пустить на:</span>
                <button class="dur-btn" type="button" data-m="2">2 мин</button>
                <button class="dur-btn active" type="button" id="default-duration"></button>
                <button class="dur-btn" type="button" data-m="15">15 мин</button>
              </div>
              <button class="btn-work" id="btn-quit-2" type="button">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                <span>Закрыть вкладку и пойти работать</span>
              </button>
              <button class="btn-enter" id="btn-proceed" type="button" disabled>
                <span>Всё равно пустить на сайт</span>
                <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              </button>
            </div>

            <button class="btn-work" id="btn-quit-1" type="button">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
              <span>Я передумал, закрыть вкладку</span>
            </button>
          </div>

          <div class="footer-stats">
            <svg class="icon icon-sm footer-shield-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            <span>Отбито: <strong id="saved-count"></strong></span>
            <span aria-hidden="true">·</span>
            <span>Сбережено: <strong id="saved-minutes"></strong></span>
          </div>
        </div>
      </div>
    `;

    const setText = (id, value) => { shadow.getElementById(id).textContent = value; };
    const badgeTitleEl = shadow.getElementById('badge-title');
    badgeTitleEl.textContent = isHardBlock ? 'HARD BLOCK' : isReintervention ? 'ЛИМИТ ИСТЁК' : 'СТОП-КРАН';
    badgeTitleEl.style.color = isHardBlock ? pal.dangerText : pal.accent;
    setText('domain-name', domainKey);
    setText('attempt-label', `Попытка #${attemptNumber} (${totalWaitSec}с)`);
    const stats = evalData.stats || {};
    setText('saved-count', stats.savedCount || 0);
    setText('saved-minutes', `${stats.savedMinutes || 0} мин`);

    let cdInterval = null;
    const stopOverlayWork = () => {
      if (cdInterval) {
        clearInterval(cdInterval);
        cdInterval = null;
      }
      if (vpRafId) {
        cancelAnimationFrame(vpRafId);
        vpRafId = 0;
      }
      document.removeEventListener('play', onMediaPlay, true);
      if (viewport) {
        viewport.removeEventListener('resize', scheduleViewportUpdate);
        viewport.removeEventListener('scroll', scheduleViewportUpdate);
      }
      restorePage();
    };

    const quitHandler = () => {
      stopOverlayWork();
      chrome.runtime.sendMessage({
        action: 'CLOSE_CURRENT_TAB',
        domain: domainKey,
        minutesSaved: s.avgSessionMinutes || 10
      }, () => {
        if (window.history.length > 1) window.history.back();
        else window.location.replace('about:blank');
      });
    };

    if (isHardBlock) {
      shadow.getElementById('normal-content').remove();
      setText('hard-title', `Сайт заблокирован расписанием «${evalData.scheduleName || 'Фокус'}»`);
      setText('btn-quit-hard', `Закрыть вкладку и работать (${stats.savedMinutes || 0} мин сбережено)`);
      shadow.getElementById('btn-quit-hard').addEventListener('click', quitHandler);
      return;
    }

    shadow.getElementById('hard-content').remove();
    const timerEl = shadow.getElementById('timer');
    const ringEl = shadow.getElementById('ring');
    const breathEl = shadow.getElementById('breath');
    const orbTouch = shadow.getElementById('orb-touch');
    const unlockBox = shadow.getElementById('unlock-box');
    const btnQuit1 = shadow.getElementById('btn-quit-1');
    const defaultDurationBtn = shadow.getElementById('default-duration');
    const proceedBtn = shadow.getElementById('btn-proceed');

    timerEl.textContent = String(totalWaitSec);
    breathEl.textContent = s.touchHoldMode ? 'Удерживай круг пальцем' : 'Спокойная пауза';
    setText('roast-text', roastText);
    setText('visit-description', isReintervention
      ? 'Твой лимит времени на сайте истёк. Закроем вкладку или тебя снова затягивает в ленту?'
      : 'Пока идёт таймер, спроси себя: ты открыл этот сайт по делу или на рефлексе?');
    const unlockMode = normalizeUnlockMode(s.unlockMode);
    const isGibberish = isGibberishMode(unlockMode);
    const isMasterMode = unlockMode === 'typing_master';
    const isTypingMode = unlockMode === 'typing_speed' || isMasterMode || isGibberish;
    const typingMinCpm = Math.max(10, Math.min(800, Number(s.typingMinCpm) || 40));
    const expectedTyping = isGibberish
      ? ((typeof evalData.typingText === 'string' && evalData.typingText.length > 0)
        ? evalData.typingText
        : generateGibberishText(unlockMode, s))
      : (isTypingMode ? pickTypingText(s, evalData.typingText) : '');

    shadow.querySelector('.phrase-target').textContent = expectedChallenge;
    if (!s.requireChallengePhrase) shadow.getElementById('challenge-gate').remove();
    if (isTypingMode) {
      shadow.getElementById('intention-gate').remove();
      setText('typing-label', isGibberish
        ? GIBBERISH_LABELS[unlockMode]
        : (isMasterMode ? 'Master-тест печати' : 'Тест скорости печати'));
      if (!isMasterMode) shadow.getElementById('typing-master-tag').remove();
      setText('typing-status', isGibberish ? 'Ошибки: 0' : `0 / ${typingMinCpm} зн/мин`);
      setText('typing-progress', `0 / ${expectedTyping.length} симв.`);
      setText('typing-target', isGibberish
        ? 'Без лимита скорости · 0 ошибок для входа'
        : (isMasterMode ? `Цель: ${typingMinCpm} зн/мин · 0 ошибок` : `Цель: ${typingMinCpm} зн/мин`));
      if (isGibberish) {
        shadow.getElementById('typing-input').placeholder = 'Набери случайные символы выше (без Ctrl+V)...';
      }
    } else {
      shadow.getElementById('typing-gate').remove();
      if (!s.requireIntention) shadow.getElementById('intention-gate').remove();
      else if (minIntLen !== 8) {
        setText('int-label', `Шаг 2: Конкретная причина входа (мин. ${minIntLen} симв.)`);
        setText('int-status', `0 / ${minIntLen} симв.`);
      }
    }
    const defaultMinutes = s.reinterventionMinutes || 5;
    defaultDurationBtn.textContent = `${defaultMinutes} мин`;
    defaultDurationBtn.dataset.m = String(defaultMinutes);
    proceedBtn.disabled = Boolean(
      s.requireChallengePhrase || (isTypingMode ? true : s.requireIntention)
    );

    let chosenMinutes = defaultMinutes;
    let remaining = totalWaitSec;
    let elapsedBreathSec = 0;
    let isHolding = false;

    const setHold = (val) => {
      if (isHolding === val) return;
      isHolding = val;
      if (s.touchHoldMode) {
        ringEl.style.borderColor = val ? pal.ok : pal.accent;
      }
    };
    orbTouch.addEventListener('touchstart', (e) => { e.preventDefault(); setHold(true); }, { passive: false });
    orbTouch.addEventListener('touchend', () => setHold(false), { passive: true });
    orbTouch.addEventListener('mousedown', () => setHold(true));
    orbTouch.addEventListener('mouseup', () => setHold(false));

    let lastBreathText = breathEl.textContent;
    const setBreathLabel = (label) => {
      if (lastBreathText !== label) {
        lastBreathText = label;
        breathEl.textContent = label;
      }
    };

    cdInterval = setInterval(() => {
      if (s.touchHoldMode && !isHolding) {
        if (!document.hidden) setBreathLabel('Удерживай палец на круге');
        return;
      }
      remaining--;
      elapsedBreathSec++;
      if (remaining <= 0) {
        clearInterval(cdInterval);
        cdInterval = null;
        ringEl.classList.add('idle');
        timerEl.textContent = '0';
        setBreathLabel('Осознанный выбор');
        vibrateDevice([40, 60, 40]);
        unlockBox.style.display = 'flex';
        btnQuit1.style.display = 'none';
        return;
      }
      if (!document.hidden) {
        timerEl.textContent = String(remaining);
        const isInhalePhase = (elapsedBreathSec % 8) < 4;
        setBreathLabel(isInhalePhase ? 'Глубокий вдох' : 'Медленный выдох');
        if (elapsedBreathSec % 4 === 0) {
          vibrateDevice(20);
        }
      }
    }, 1000);

    const durButtons = shadow.querySelectorAll('.dur-btn');
    let activeDurBtn = defaultDurationBtn;
    durButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        if (activeDurBtn === btn) return;
        if (activeDurBtn) activeDurBtn.classList.remove('active');
        btn.classList.add('active');
        activeDurBtn = btn;
        chosenMinutes = parseInt(btn.getAttribute('data-m'), 10);
      });
    });

    const challengeInput = shadow.getElementById('challenge-input');
    const intentionInput = shadow.getElementById('intention-input');
    const typingInput = shadow.getElementById('typing-input');
    const typingDisplay = shadow.getElementById('typing-display');
    const typingStatusEl = shadow.getElementById('typing-status');
    const typingProgressEl = shadow.getElementById('typing-progress');
    const typingFeedbackEl = shadow.getElementById('typing-feedback');
    const typingRetryBtn = shadow.getElementById('typing-retry-btn');
    const chalStatusEl = shadow.getElementById('chal-status');
    const intStatusEl = shadow.getElementById('int-status');

    let chalOk = !s.requireChallengePhrase || !challengeInput;
    let intOk = isTypingMode ? false : (!s.requireIntention || !intentionInput);
    let achievedTypingCpm = 0;
    let lastChalText = chalStatusEl ? chalStatusEl.textContent : '';
    let lastChalColor = '';
    let lastIntText = intStatusEl ? intStatusEl.textContent : '';
    let lastIntColor = '';
    let lastProceedDisabled = proceedBtn.disabled;

    function syncProceedButton() {
      const nextDisabled = !(chalOk && intOk);
      if (nextDisabled !== lastProceedDisabled) {
        lastProceedDisabled = nextDisabled;
        proceedBtn.disabled = nextDisabled;
      }
    }

    function validateChallengeInput() {
      const val = challengeInput.value.trim();
      chalOk = val.length === expectedChallengeLen && val.toLowerCase() === expectedChallengeLower;
      if (chalStatusEl) {
        const nextText = chalOk ? 'Совпало' : `${val.length} / ${expectedChallengeLen}`;
        const nextColor = chalOk ? pal.ok : pal.warn;
        if (nextText !== lastChalText) {
          lastChalText = nextText;
          chalStatusEl.textContent = nextText;
        }
        if (nextColor !== lastChalColor) {
          lastChalColor = nextColor;
          chalStatusEl.style.color = nextColor;
        }
      }
      syncProceedButton();
    }

    function validateIntentionInput() {
      const val = intentionInput.value.trim();
      intOk = isMeaningfulIntention(val, minIntLen);
      if (intStatusEl) {
        const nextText = intOk
          ? `${val.length} симв.`
          : val.length >= minIntLen
            ? 'Нужны осмысленные слова'
            : `${val.length} / ${minIntLen} симв.`;
        const nextColor = intOk ? pal.ok : pal.dangerText;
        if (nextText !== lastIntText) {
          lastIntText = nextText;
          intStatusEl.textContent = nextText;
        }
        if (nextColor !== lastIntColor) {
          lastIntColor = nextColor;
          intStatusEl.style.color = nextColor;
        }
      }
      syncProceedButton();
    }

    if (isTypingMode && typingInput && typingDisplay) {
      const expectedLen = expectedTyping.length;
      const expectedNorm = Array.from(expectedTyping, normalizeTypingChar);
      const charSpans = new Array(expectedLen);
      const charStates = new Uint8Array(expectedLen); // 0=untyped, 1=ok, 2=err, 3=cur
      const frag = frameDoc.createDocumentFragment();
      for (let i = 0; i < expectedLen; i++) {
        const span = frameDoc.createElement('span');
        span.className = i === 0 ? 'tc cur' : 'tc';
        span.textContent = expectedTyping[i];
        charSpans[i] = span;
        charStates[i] = i === 0 ? 3 : 0;
        frag.appendChild(span);
      }
      typingDisplay.appendChild(frag);

      const STATE_CLASSES = ['tc', 'tc ok', 'tc err', 'tc cur'];
      let typingStartedAt = null;
      let typingFailed = false;
      let typingDone = false;

      const setCharState = (idx, nextState) => {
        if (charStates[idx] !== nextState) {
          charStates[idx] = nextState;
          charSpans[idx].className = STATE_CLASSES[nextState];
        }
      };

      const resetTypingAttempt = () => {
        typingStartedAt = null;
        typingFailed = false;
        typingDone = false;
        intOk = false;
        achievedTypingCpm = 0;
        typingInput.disabled = false;
        typingInput.value = '';
        for (let i = 0; i < expectedLen; i++) {
          setCharState(i, i === 0 ? 3 : 0);
        }
        typingStatusEl.textContent = isGibberish ? 'Ошибки: 0' : `0 / ${typingMinCpm} зн/мин`;
        typingStatusEl.style.color = pal.textMuted;
        typingProgressEl.textContent = `0 / ${expectedLen} симв.`;
        typingFeedbackEl.textContent = '';
        typingFeedbackEl.style.color = pal.textMuted;
        typingRetryBtn.style.display = 'none';
        syncProceedButton();
        typingInput.focus();
      };

      const validateTypingInput = () => {
        if (typingFailed) return;
        const raw = typingInput.value;
        const typedLen = raw.length;

        if (typedLen === 0) {
          typingStartedAt = null;
          typingDone = false;
          intOk = false;
          for (let i = 0; i < expectedLen; i++) {
            setCharState(i, i === 0 ? 3 : 0);
          }
          typingStatusEl.textContent = isGibberish ? 'Ошибки: 0' : `0 / ${typingMinCpm} зн/мин`;
          typingStatusEl.style.color = pal.textMuted;
          typingProgressEl.textContent = `0 / ${expectedLen} симв.`;
          typingFeedbackEl.textContent = '';
          typingRetryBtn.style.display = 'none';
          syncProceedButton();
          return;
        }

        if (typingStartedAt === null) {
          typingStartedAt = Date.now();
        }

        let correctCount = 0;
        let errorCount = 0;
        const checkLen = Math.min(typedLen, expectedLen);
        for (let i = 0; i < expectedLen; i++) {
          if (i < checkLen) {
            if (normalizeTypingChar(raw[i]) === expectedNorm[i]) {
              correctCount++;
              setCharState(i, 1);
            } else {
              errorCount++;
              setCharState(i, 2);
            }
          } else if (i === typedLen) {
            setCharState(i, 3);
          } else {
            setCharState(i, 0);
          }
        }
        if (typedLen > expectedLen) {
          errorCount += (typedLen - expectedLen);
        }
        const hasMismatch = errorCount > 0;

        typingProgressEl.textContent = `${Math.min(typedLen, expectedLen)} / ${expectedLen} симв.`;

        if (isGibberish) {
          typingRetryBtn.style.display = 'none';
          if (typedLen === expectedLen && !hasMismatch) {
            typingDone = true;
            intOk = true;
            typingStatusEl.textContent = 'Готово · 0 ошибок';
            typingStatusEl.style.color = pal.ok;
            typingFeedbackEl.textContent = 'Строка набрана точно.';
            typingFeedbackEl.style.color = pal.ok;
          } else {
            typingDone = false;
            intOk = false;
            typingStatusEl.textContent = `Ошибки: ${errorCount}`;
            typingStatusEl.style.color = hasMismatch ? pal.dangerText : pal.ok;
            typingFeedbackEl.textContent = typedLen > expectedLen
              ? 'Удали лишние символы (Backspace).'
              : (hasMismatch ? 'Исправь ошибки (Backspace) для продолжения.' : '');
            typingFeedbackEl.style.color = pal.dangerText;
          }
          syncProceedButton();
          return;
        }

        if (isMasterMode && hasMismatch) {
          typingFailed = true;
          typingDone = false;
          intOk = false;
          typingInput.disabled = true;
          typingStatusEl.textContent = 'Ошибка · сброс';
          typingStatusEl.style.color = pal.dangerText;
          typingFeedbackEl.textContent = 'Master-режим: допущена ошибка. Начни попытку заново (Esc или кнопка ниже).';
          typingFeedbackEl.style.color = pal.dangerText;
          typingRetryBtn.style.display = 'block';
          syncProceedButton();
          return;
        }

        const elapsedMs = Math.max(1, Date.now() - typingStartedAt);
        if (typedLen === expectedLen && !hasMismatch) {
          const finalCpm = Math.round((expectedLen / elapsedMs) * 60000);
          if (finalCpm >= typingMinCpm) {
            typingDone = true;
            intOk = true;
            achievedTypingCpm = finalCpm;
            typingStatusEl.textContent = `${finalCpm} зн/мин`;
            typingStatusEl.style.color = pal.ok;
            typingFeedbackEl.textContent = isMasterMode
              ? `Master пройден: ${finalCpm} зн/мин, 0 ошибок.`
              : `Готово! Скорость: ${finalCpm} зн/мин.`;
            typingFeedbackEl.style.color = pal.ok;
            typingRetryBtn.style.display = 'none';
          } else {
            typingDone = false;
            intOk = false;
            typingStatusEl.textContent = `${finalCpm} / ${typingMinCpm} зн/мин`;
            typingStatusEl.style.color = pal.dangerText;
            typingFeedbackEl.textContent = `Слишком медленно: ${finalCpm} из ${typingMinCpm} зн/мин. Попробуй быстрее.`;
            typingFeedbackEl.style.color = pal.dangerText;
            typingRetryBtn.style.display = 'block';
          }
        } else {
          typingDone = false;
          intOk = false;
          const liveCpm = Math.round((correctCount / Math.max(500, elapsedMs)) * 60000);
          typingStatusEl.textContent = `${liveCpm} / ${typingMinCpm} зн/мин`;
          typingStatusEl.style.color = hasMismatch ? pal.dangerText : (liveCpm >= typingMinCpm ? pal.ok : pal.warn);
          typingFeedbackEl.textContent = hasMismatch ? 'Исправь ошибку для продолжения.' : '';
          typingFeedbackEl.style.color = pal.dangerText;
          typingRetryBtn.style.display = 'none';
        }
        syncProceedButton();
      };

      typingInput.addEventListener('paste', (e) => e.preventDefault());
      typingInput.addEventListener('drop', (e) => e.preventDefault());
      typingInput.addEventListener('input', validateTypingInput);
      typingDisplay.addEventListener('click', () => {
        if (!typingInput.disabled) typingInput.focus();
      });
      typingRetryBtn.addEventListener('click', resetTypingAttempt);
      shadow.getElementById('typing-gate').addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && (typingFailed || typingRetryBtn.style.display === 'block')) {
          e.preventDefault();
          resetTypingAttempt();
        }
      });
    }

    if (challengeInput) {
      challengeInput.addEventListener('paste', (e) => e.preventDefault());
      challengeInput.addEventListener('drop', (e) => e.preventDefault());
      challengeInput.addEventListener('input', validateChallengeInput);
    }
    if (intentionInput) {
      intentionInput.addEventListener('input', validateIntentionInput);
    }

    btnQuit1.addEventListener('click', quitHandler);
    shadow.getElementById('btn-quit-2').addEventListener('click', quitHandler);

    proceedBtn.addEventListener('click', () => {
      stopOverlayWork();
      const intentionText = isGibberish
        ? GIBBERISH_LABELS[unlockMode]
        : isTypingMode
          ? (isMasterMode ? `Master ${achievedTypingCpm} зн/мин` : `Печать ${achievedTypingCpm} зн/мин`)
          : (intentionInput ? intentionInput.value.trim() : 'Осознанный визит');

      chrome.runtime.sendMessage({
        type: 'GRANT_SITE_PASS',
        domainKey,
        minutes: chosenMinutes,
        intention: intentionText
      }, (res) => {
        hostEl.remove();
        activeDomainKey = domainKey;
        activePassUntil = (res && res.until) ? res.until : (Date.now() + chosenMinutes * 60000);
        activeIntention = intentionText;
        startActiveHudAndReintervention(domainKey);
      });
    });
  }

  function startActiveHudAndReintervention(domainKey) {
    if (hudInterval) {
      clearInterval(hudInterval);
      hudInterval = null;
    }
    if (hudVisibilityHandler) {
      document.removeEventListener('visibilitychange', hudVisibilityHandler);
      hudVisibilityHandler = null;
    }

    let hud = document.getElementById('onesec-gfw-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'onesec-gfw-hud';
      // Avoid backdrop-filter on a fixed overlay over playing videos/scrolling feeds (high GPU cost).
      hud.style.cssText = 'position:fixed;top:calc(12px + env(safe-area-inset-top, 0px));right:12px;z-index:2147483646;background:rgba(46,52,64,0.96);border:1px solid #4c566a;color:#eceff4;padding:7px 14px;border-radius:999px;font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-variant-numeric:tabular-nums;box-shadow:0 6px 18px rgba(0,0,0,0.32);contain:layout style paint;touch-action:none;user-select:none;cursor:grab;transform:translate3d(0,0,0);';
      const time = document.createElement('strong');
      time.style.color = '#88c0d0';
      const intention = document.createElement('span');
      intention.style.color = '#d8dee9';
      hud.append(time, document.createTextNode(' · '), intention);
      document.documentElement.appendChild(hud);

      let startTouchY = 0;
      let baseOffsetY = 0;
      let currentOffsetY = 0;
      let dragRafId = 0;
      let pendingY = 0;
      let initialTop = 12;

      hud.addEventListener('touchstart', (e) => {
        const rect = hud.getBoundingClientRect();
        initialTop = rect.top - currentOffsetY;
        startTouchY = e.touches[0].clientY;
        baseOffsetY = currentOffsetY;
      }, { passive: true });
      hud.addEventListener('touchmove', (e) => {
        const rawTop = initialTop + baseOffsetY + (e.touches[0].clientY - startTouchY);
        const clampedTop = Math.max(8, Math.min(window.innerHeight - 48, rawTop));
        pendingY = Math.round(clampedTop - initialTop);
        if (!dragRafId) {
          currentOffsetY = pendingY;
          hud.style.transform = `translate3d(0,${currentOffsetY}px,0)`;
          dragRafId = requestAnimationFrame(() => {
            dragRafId = 0;
            if (currentOffsetY !== pendingY) {
              currentOffsetY = pendingY;
              hud.style.transform = `translate3d(0,${currentOffsetY}px,0)`;
            }
          });
        }
      }, { passive: true });
    }

    const time = hud.querySelector('strong');
    const intentionEl = hud.querySelector('span');
    if (intentionEl.textContent !== activeIntention) {
      intentionEl.textContent = activeIntention;
    }

    let lastTimeText = '';
    const updateHud = () => {
      const leftMs = activePassUntil - Date.now();
      if (leftMs <= 0) {
        if (hudInterval) {
          clearInterval(hudInterval);
          hudInterval = null;
        }
        checkCurrentPage(true);
        return;
      }
      const totalSec = Math.ceil(leftMs / 1000);
      const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const s = String(totalSec % 60).padStart(2, '0');
      const nextText = `${m}:${s}`;
      if (nextText !== lastTimeText) {
        lastTimeText = nextText;
        time.textContent = nextText;
      }
    };

    const syncHudTimer = () => {
      if (document.hidden) {
        if (hudInterval) {
          clearInterval(hudInterval);
          hudInterval = null;
        }
        return;
      }
      updateHud();
      if (!hudInterval && activePassUntil > Date.now()) {
        hudInterval = setInterval(updateHud, 1000);
      }
    };

    hudVisibilityHandler = syncHudTimer;
    document.addEventListener('visibilitychange', hudVisibilityHandler);
    syncHudTimer();
  }

  if (IS_YOUTUBE && chrome && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || !changes.settings || !changes.settings.newValue) return;
      syncYoutubeShortsHiding(Boolean(changes.settings.newValue.hideYoutubeShorts));
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== 'PAGE_URL_CHANGED') return;
    if (location.href !== lastCheckedUrl) {
      lastCheckedUrl = location.href;
      if (redirectIfShortsUrl()) return;
      checkCurrentPage(false);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => checkCurrentPage(false), { once: true });
  } else {
    checkCurrentPage(false);
  }
})();
