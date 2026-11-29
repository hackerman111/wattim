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
    "requireChallengePhrase": true,
    "challengePhrase": DEFAULT_SINGLE_CHALLENGE,
    "challengePhrases": DEFAULT_CHALLENGE_PHRASES,
    "canvasStyle": "PULSE",
    "themePalette": "gfw_crimson",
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

  const PALETTES = {
    gfw_crimson: { bg: '#09090b', card: '#18181b', border: '#27272a', accent: '#f43f5e', accent2: '#fb923c', glow: 'rgba(244,63,94,0.28)', ok: '#10b981' },
    nord: { bg: '#2e3440', card: '#3b4252', border: '#4c566a', accent: '#88c0d0', accent2: '#81a1c1', glow: 'rgba(136,192,208,0.25)', ok: '#a3be8c' },
    catppuccin: { bg: '#1e1e2e', card: '#313244', border: '#45475a', accent: '#cba6f7', accent2: '#b4befe', glow: 'rgba(203,166,247,0.25)', ok: '#a6e3a1' },
    dracula: { bg: '#282a36', card: '#44475a', border: '#6272a4', accent: '#bd93f9', accent2: '#ff79c6', glow: 'rgba(189,147,249,0.25)', ok: '#50fa7b' },
    gruvbox: { bg: '#282828', card: '#3c3836', border: '#504945', accent: '#fabd2f', accent2: '#fe8019', glow: 'rgba(250,189,47,0.25)', ok: '#b8bb26' },
    tokyo_night: { bg: '#1a1b26', card: '#24283b', border: '#414868', accent: '#7aa2f7', accent2: '#bb9af7', glow: 'rgba(122,162,247,0.25)', ok: '#9ece6a' },
    cyber_terminal: { bg: '#0a0e14', card: '#131924', border: '#238636', accent: '#00ff66', accent2: '#00cc55', glow: 'rgba(0,255,102,0.25)', ok: '#00ff66' }
  };

  let currentSettings = FALLBACK_SETTINGS;
  let hudInterval = null;
  let hudVisibilityHandler = null;
  let hiddenAtTimestamp = null;
  let activePassUntil = 0;
  let activeIntention = '';
  let activeDomainKey = '';
  let lastCheckedUrl = location.href;
  let evaluationVersion = 0;
  let lastLocalChallengeTemplate = '';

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
    const pal = PALETTES[s.themePalette] || PALETTES.gfw_crimson;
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
    const stylesheet = new hostEl.contentWindow.CSSStyleSheet();
    stylesheet.replaceSync(`
        *, *::before, *::after { box-sizing: border-box; }
        .overlay {
          position: fixed; inset: 0; width: 100vw; height: 100dvh;
          contain: strict;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
          -webkit-tap-highlight-color: transparent;
          background: ${pal.bg}; color: #fafafa;
          display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
          padding: calc(16px + env(safe-area-inset-top, 0px)) 20px calc(20px + env(safe-area-inset-bottom, 0px));
          text-align: center; user-select: none; overflow-y: auto; overscroll-behavior: contain;
        }
        .ambient {
          position: fixed; inset: 0; margin: auto;
          width: min(64vmin, 420px); height: min(64vmin, 420px);
          pointer-events: none; z-index: 0; contain: strict;
          border-radius: 50%; background: radial-gradient(circle, ${pal.glow}, transparent 70%);
          will-change: transform, opacity;
          animation: breathe 8s cubic-bezier(0.37, 0, 0.63, 1) infinite;
        }
        .ambient.fill {
          inset: auto 0 0; width: 100vw; height: 60vh; border-radius: 0;
          background: linear-gradient(transparent, ${pal.glow}); transform-origin: bottom;
        }
        .ambient.orbit { background: none; border: 3px dotted ${pal.accent}; opacity: 0.4; }
        .ambient.paused { animation: none; display: none; will-change: auto; }
        .ambient.hidden, .ambient.hold-paused { animation-play-state: paused; will-change: auto; }
        @keyframes breathe {
          0%, 100% { transform: translate3d(0, 0, 0) scale(0.72); opacity: 0.36; }
          50% { transform: translate3d(0, 0, 0) scale(1.08); opacity: 0.88; }
        }
        @keyframes ring-breathe {
          0%, 100% { transform: translate3d(0, 0, 0) scale(0.88); opacity: 0.68; }
          50% { transform: translate3d(0, 0, 0) scale(1.16); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ambient, .ring { animation: none; transition: none; will-change: auto; }
        }
        .card-wrap {
          position: relative; z-index: 2; width: 100%; max-width: 520px;
          flex-shrink: 0; margin-block: auto; overflow-wrap: anywhere;
          contain: layout style;
          background: ${pal.card};
          border: 1px solid ${pal.border}; border-radius: 24px;
          padding: 24px 22px; box-shadow: 0 12px 28px rgba(0,0,0,0.45);
          display: flex; flex-direction: column; align-items: center;
        }
        .badge {
          display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px;
          padding: 6px 14px; border-radius: 999px; contain: layout style paint;
          background: #09090b; border: 1px solid ${pal.border};
          font-size: 12px; font-family: monospace; color: #d4d4d8; margin-bottom: 14px;
        }
        .orb-wrap {
          position: relative; width: 112px; height: 112px; contain: layout style paint;
          display: flex; align-items: center; justify-content: center; margin-bottom: 8px;
          cursor: pointer; touch-action: none;
        }
        .ring {
          position: absolute; inset: 0; border-radius: 999px;
          border: 2.5px solid ${pal.accent};
          will-change: transform, opacity;
          animation: ring-breathe 8s cubic-bezier(0.37, 0, 0.63, 1) infinite;
          transition: border-color 0.25s ease;
        }
        .ring.hidden, .ring.hold-paused {
          animation-play-state: paused; will-change: auto;
        }
        .ring.idle {
          animation: none; transition: none; will-change: auto;
          transform: translate3d(0, 0, 0) scale(1); opacity: 1;
        }
        .timer-circle {
          width: 82px; height: 82px; border-radius: 999px;
          background: #09090b; border: 1px solid ${pal.border};
          display: flex; align-items: center; justify-content: center;
          font-size: 28px; font-weight: 900; font-family: monospace;
          font-variant-numeric: tabular-nums;
        }
        .breath-lbl {
          font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase;
          color: ${pal.accent}; font-weight: 800; margin-bottom: 12px;
        }
        h1 {
          font-size: clamp(19px, 4.2vw, 27px);
          font-weight: 900; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff;
        }
        p.sub {
          font-size: 13px; color: #a1a1aa; margin: 0 0 16px 0; line-height: 1.45;
        }
        .controls { width: 100%; display: none; flex-direction: column; gap: 10px; margin-top: 4px; }
        .branch { display: contents; }
        .gate-box {
          background: #09090b; border: 1px solid ${pal.border}; border-radius: 14px;
          padding: 11px 13px; text-align: left; contain: layout style paint;
        }
        .gate-hdr {
          display: flex; justify-content: space-between; align-items: center; gap: 8px;
          font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
          color: #a1a1aa; margin-bottom: 6px;
        }
        .gate-status {
          font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0;
        }
        .phrase-target {
          font-family: monospace; font-size: 13px; font-weight: 700; color: #fde68a;
          background: rgba(245, 158, 11, 0.1); border: 1px dashed rgba(245, 158, 11, 0.35);
          padding: 7px 10px; border-radius: 9px; margin-bottom: 8px; user-select: none;
        }
        .input {
          width: 100%; min-height: 48px; padding: 11px 12px; border-radius: 10px; user-select: text;
          background: #18181b; border: 1px solid #3f3f46; color: #fff; font-size: 16px; outline: none;
          font-family: inherit;
        }
        .input:focus { border-color: ${pal.accent}; }
        .dur-row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; font-size: 12px; color: #a1a1aa; margin: 4px 0; }
        .dur-btn {
          min-width: 48px; min-height: 48px; padding: 5px 13px; border-radius: 10px; border: 1px solid #3f3f46;
          background: #09090b; color: #e4e4e7; cursor: pointer; font-weight: 700; font-size: 12px; font-family: inherit;
        }
        .dur-btn.active { background: ${pal.accent}; border-color: ${pal.accent}; color: #09090b; }
        .btn-work {
          width: 100%; min-height: 48px; padding: 13px 18px; border-radius: 14px; border: none;
          background: ${pal.ok}; color: #052e16; font-weight: 800; font-size: 14px; font-family: inherit;
          cursor: pointer;
        }
        .btn-enter {
          width: 100%; min-height: 48px; padding: 11px 16px; border-radius: 14px; border: 1px solid #27272a;
          background: #09090b; color: #d4d4d8; font-weight: 600; font-size: 13px; font-family: inherit; cursor: pointer;
        }
        .btn-enter:disabled { opacity: 0.35; cursor: not-allowed; }
        .footer-stats {
          margin-top: 14px; font-size: 11px; color: #71717a; font-family: monospace;
          contain: layout style paint;
        }
    `);
    shadow.adoptedStyleSheets = [stylesheet];
    shadow.innerHTML = `
      <div class="overlay" id="ov-wrap">
        <div class="ambient" id="ambient"></div>
        <div class="card-wrap">
          <div class="badge">
            <strong id="badge-title"></strong>
            <span>•</span>
            <span id="domain-name"></span>
            <span>•</span>
            <span style="color:#fbbf24" id="attempt-label"></span>
          </div>

          <div class="branch" id="hard-content">
            <h1 id="hard-title"></h1>
            <p class="sub">Сейчас действует режим строгой блокировки (Hard Block). Вход отключён до окончания рабочего окна.</p>
            <button class="btn-work" id="btn-quit-hard"></button>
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
                    <span style="color:#fcd34d">⌨️ Шаг 1: Напечатай проверочную фразу (без Ctrl+V)</span>
                    <span class="gate-status" id="chal-status">Ожидание</span>
                  </div>
                  <div class="phrase-target"></div>
                  <input class="input" id="challenge-input" autocomplete="off" spellcheck="false" placeholder="Повтори фразу символ в символ..." />
                </div>
                <div class="gate-box" id="intention-gate">
                  <div class="gate-hdr">
                    <span id="int-label">🎯 Шаг 2: Конкретная причина входа (мин. 8 симв.)</span>
                    <span class="gate-status" id="int-status">0 / 8 симв.</span>
                  </div>
                  <input class="input" id="intention-input" autocomplete="off" placeholder="Зачем ты сюда идёшь? (не менее 8 символов)" />
                </div>

              <div class="dur-row">
                <span>Пустить на:</span>
                <button class="dur-btn" data-m="2">2 мин</button>
                <button class="dur-btn active" id="default-duration"></button>
                <button class="dur-btn" data-m="15">15 мин</button>
              </div>
              <button class="btn-work" id="btn-quit-2">💪 Закрыть вкладку и пойти работать</button>
              <button class="btn-enter" id="btn-proceed" disabled>
                Всё равно пустить на сайт (без перезагрузки) →
              </button>
            </div>

            <button class="btn-work" id="btn-quit-1">💪 Я передумал, закрыть вкладку</button>
          </div>

          <div class="footer-stats">
            🌿 Отбито импульсов: <strong id="saved-count"></strong> · Сбережено: <strong id="saved-minutes"></strong>
          </div>
        </div>
      </div>
    `;

    const setText = (id, value) => { shadow.getElementById(id).textContent = value; };
    const badgeTitleEl = shadow.getElementById('badge-title');
    badgeTitleEl.textContent = isHardBlock ? '🔒 HARD BLOCK' : isReintervention ? '⏰ ЛИМИТ ИСТЁК' : '🛑 СТОП-КРАН';
    badgeTitleEl.style.color = pal.accent;
    setText('domain-name', domainKey);
    setText('attempt-label', `Попытка #${attemptNumber} (${totalWaitSec}с)`);
    const stats = evalData.stats || {};
    setText('saved-count', stats.savedCount || 0);
    setText('saved-minutes', `${stats.savedMinutes || 0} мин`);

    const ambient = shadow.getElementById('ambient');
    const ringRef = shadow.getElementById('ring');
    if (s.canvasStyle === 'FILL') ambient.classList.add('fill');
    else if (s.canvasStyle === 'ZEN_ORBIT') ambient.classList.add('orbit');
    if (isHardBlock) ambient.classList.add('paused');

    const updateAnimationVisibility = () => {
      const hidden = document.hidden;
      ambient.classList.toggle('hidden', hidden);
      if (ringRef) ringRef.classList.toggle('hidden', hidden);
    };
    document.addEventListener('visibilitychange', updateAnimationVisibility);
    updateAnimationVisibility();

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
      ambient.classList.add('paused');
      document.removeEventListener('play', onMediaPlay, true);
      document.removeEventListener('visibilitychange', updateAnimationVisibility);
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
      setText('btn-quit-hard', `💪 Закрыть вкладку и работать (${stats.savedMinutes || 0} мин сбережено)`);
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
    breathEl.textContent = s.touchHoldMode ? '👆 Удерживай круг пальцем...' : 'Глубокий вдох...';
    setText('roast-text', roastText);
    setText('visit-description', isReintervention
      ? 'Твой лимит времени на сайте истёк! Закроем вкладку или тебя снова засосало в думскроллинг?'
      : 'Пока идёт таймер, спроси себя: ты открыл этот сайт по делу или на чистом рефлексе?');
    shadow.querySelector('.phrase-target').textContent = expectedChallenge;
    if (!s.requireChallengePhrase) shadow.getElementById('challenge-gate').remove();
    if (!s.requireIntention) shadow.getElementById('intention-gate').remove();
    else if (minIntLen !== 8) {
      setText('int-label', `🎯 Шаг 2: Конкретная причина входа (мин. ${minIntLen} симв.)`);
      setText('int-status', `0 / ${minIntLen} симв.`);
    }
    const defaultMinutes = s.reinterventionMinutes || 5;
    defaultDurationBtn.textContent = `${defaultMinutes} мин`;
    defaultDurationBtn.dataset.m = String(defaultMinutes);
    proceedBtn.disabled = Boolean(s.requireIntention || s.requireChallengePhrase);

    let chosenMinutes = defaultMinutes;
    let remaining = totalWaitSec;
    let elapsedBreathSec = 0;
    let isHolding = false;

    const syncHoldPause = (paused) => {
      ambient.classList.toggle('hold-paused', paused);
      ringEl.classList.toggle('hold-paused', paused);
    };

    if (s.touchHoldMode) {
      syncHoldPause(true);
    }

    const setHold = (val) => {
      if (isHolding === val) return;
      isHolding = val;
      if (s.touchHoldMode) {
        ringEl.style.borderColor = val ? pal.ok : pal.accent;
        syncHoldPause(!val);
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
        setBreathLabel('👆 Удерживай палец на круге...');
        return;
      }
      remaining--;
      elapsedBreathSec++;
      if (remaining <= 0) {
        clearInterval(cdInterval);
        cdInterval = null;
        ambient.classList.add('paused');
        ringEl.classList.add('idle');
        timerEl.textContent = '0';
        setBreathLabel('Осознанный выбор 🌿');
        vibrateDevice([40, 60, 40]);
        unlockBox.style.display = 'flex';
        btnQuit1.style.display = 'none';
        return;
      }
      timerEl.textContent = String(remaining);
      const isInhalePhase = (elapsedBreathSec % 8) < 4;
      setBreathLabel(isInhalePhase ? 'Глубокий вдох...' : 'Медленный выдох...');
      if (!document.hidden && elapsedBreathSec % 4 === 0) {
        vibrateDevice(20);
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
    const chalStatusEl = shadow.getElementById('chal-status');
    const intStatusEl = shadow.getElementById('int-status');

    let chalOk = !s.requireChallengePhrase || !challengeInput;
    let intOk = !s.requireIntention || !intentionInput;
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
        const nextText = chalOk ? '✓ Совпало' : `${val.length} / ${expectedChallengeLen}`;
        const nextColor = chalOk ? '#34d399' : '#fbbf24';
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
          ? `✓ ${val.length} симв.`
          : val.length >= minIntLen
            ? 'Нужны осмысленные слова'
            : `${val.length} / ${minIntLen} симв.`;
        const nextColor = intOk ? '#34d399' : '#fb7185';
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
      const intentionText = intentionInput ? intentionInput.value.trim() : 'Осознанный визит';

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
      hud.style.cssText = 'position:fixed;top:calc(12px + env(safe-area-inset-top, 0px));right:12px;z-index:2147483646;background:rgba(9,9,11,0.95);border:1px solid #3f3f46;color:#fafafa;padding:7px 13px;border-radius:999px;font-family:monospace;font-size:12px;font-variant-numeric:tabular-nums;box-shadow:0 6px 16px rgba(0,0,0,0.4);contain:layout style paint;touch-action:none;user-select:none;cursor:grab;transform:translate3d(0,0,0);';
      const time = document.createElement('strong');
      time.style.color = '#fb7185';
      const intention = document.createElement('span');
      intention.style.color = '#d4d4d8';
      hud.append(time, document.createTextNode(' • '), intention);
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
      const nextText = `⏱ ${m}:${s}`;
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

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAtTimestamp = Date.now();
    } else if (document.visibilityState === 'visible') {
      if (!hiddenAtTimestamp || !currentSettings.tabBlurResetSec) return;
      const awaySec = (Date.now() - hiddenAtTimestamp) / 1000;
      hiddenAtTimestamp = null;
      if (awaySec >= currentSettings.tabBlurResetSec) {
        checkCurrentPage(true);
      }
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== 'PAGE_URL_CHANGED') return;
    if (location.href !== lastCheckedUrl) {
      lastCheckedUrl = location.href;
      checkCurrentPage(false);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => checkCurrentPage(false), { once: true });
  } else {
    checkCurrentPage(false);
  }
})();
