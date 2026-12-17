// wattim × One Sec × Go Fucking Work — Persistent Background Rule Engine (v2.1 Optimized)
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

const VALID_UNLOCK_MODES = new Set([
  'intention',
  'typing_speed',
  'typing_master',
  ...Object.keys(GIBBERISH_MODES)
]);

const DEFAULT_SETTINGS = {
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
  "challengePhrase": "Я захожу на {domain} строго по делу",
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

const STORAGE_KEYS = ['settings', 'stats', 'domainPasses', 'attemptHistory', 'globalPauseUntil', 'lastChallengeTemplate', 'lastTypingText'];

let stateCache = null;
let pendingStateCallbacks = null;
let normalizedDomainSet = new Set();

function resolveChallengePool(settings) {
  const customList = (settings && Array.isArray(settings.challengePhrases))
    ? settings.challengePhrases.map(p => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
    : [];
  const single = (settings && typeof settings.challengePhrase === 'string') ? settings.challengePhrase.trim() : '';

  if (customList.length > 0) {
    // Respect explicit single-phrase override when it is not part of the default pool.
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

function pickNextChallengeTemplate(settings, lastTemplate) {
  const pool = resolveChallengePool(settings);
  if (pool.length <= 1) return pool[0] || DEFAULT_SINGLE_CHALLENGE;
  const candidates = pool.filter(p => p !== lastTemplate);
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
}

function pickNextTypingText(settings, lastText) {
  const custom = (settings && Array.isArray(settings.typingTexts))
    ? settings.typingTexts.map(t => (typeof t === 'string' ? t.trim() : '')).filter(Boolean)
    : [];
  const pool = custom.length > 0 ? custom : DEFAULT_TYPING_TEXTS;
  if (pool.length <= 1) return pool[0] || DEFAULT_TYPING_TEXTS[0];
  const candidates = pool.filter(t => t !== lastText);
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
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

function normalizeHost(input) {
  if (!input || typeof input !== 'string') return '';
  return input.trim().toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^(www|m|mobile)\./, '')
    .split('/')[0]
    .split(':')[0];
}

function rebuildDomainSet(settings) {
  const next = new Set();
  const list = (settings && Array.isArray(settings.domains)) ? settings.domains : [];
  for (let i = 0; i < list.length; i++) {
    const clean = normalizeHost(list[i]);
    if (clean) next.add(clean);
  }
  normalizedDomainSet = next;
}

function matchTrackedDomain(cleanHost, domainSet) {
  if (!cleanHost || !domainSet || domainSet.size === 0) return null;
  if (domainSet.has(cleanHost)) return cleanHost;
  let dot = cleanHost.indexOf('.');
  while (dot !== -1) {
    const suffix = cleanHost.slice(dot + 1);
    if (domainSet.has(suffix)) return suffix;
    dot = cleanHost.indexOf('.', dot + 1);
  }
  return null;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function defaultStats() {
  return {
    dayKey: getTodayKey(),
    savedCount: 0,
    enteredCount: 0,
    savedMinutes: 0,
    history: []
  };
}

function timeToMinutes(t) {
  if (!t || typeof t !== 'string') return 0;
  const parts = t.split(':');
  return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
}

function isScheduleActive(sched, nowDate = new Date()) {
  if (!sched || !sched.enabled || !Array.isArray(sched.days)) return false;
  const day = nowDate.getDay();
  const curMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const startMin = timeToMinutes(sched.start);
  const endMin = timeToMinutes(sched.end);

  if (startMin <= endMin) {
    return sched.days.includes(day) && curMin >= startMin && curMin < endMin;
  }
  if (curMin >= startMin && sched.days.includes(day)) return true;
  if (curMin < endMin && sched.days.includes((day + 6) % 7)) return true;
  return false;
}

function calculateDelay(settings, attemptCount) {
  const base = Math.max(3, Number(settings.baseDelay) || 10);
  const step = Math.max(0, Number(settings.progressiveStep) || 0);
  if (attemptCount <= 0 || step <= 0) return base;
  if (settings.backoffMode === 'exponential') {
    const growth = Number(settings.growthPercent) || (step * 5) || 20;
    return Math.min(180, Math.round(base * Math.pow(1 + growth / 100, attemptCount)));
  }
  return Math.min(180, base + attemptCount * step);
}

function isYouTubeHost(cleanHost) {
  return cleanHost === 'youtube.com' || cleanHost.endsWith('.youtube.com');
}

function normalizeSettings(raw) {
  const merged = Object.assign({}, DEFAULT_SETTINGS, raw || {});
  if (!raw || !raw.themePalette || raw.themePalette === 'gfw_crimson') {
    merged.themePalette = 'nord';
  }
  if (!raw || raw.hideYoutubeShorts === undefined) {
    merged.hideYoutubeShorts = true;
  }
  merged.unlockMode = normalizeUnlockMode(merged.unlockMode);
  merged.gibberishLength = clampGibberishLength(merged.gibberishLength);
  merged.gibberishGrouped = merged.gibberishGrouped !== false;
  return merged;
}

function hydrateState(data) {
  const next = {
    settings: normalizeSettings(data.settings),
    stats: data.stats || defaultStats(),
    domainPasses: data.domainPasses || {},
    attemptHistory: Array.isArray(data.attemptHistory) ? data.attemptHistory : [],
    globalPauseUntil: Number(data.globalPauseUntil) || 0,
    lastChallengeTemplate: typeof data.lastChallengeTemplate === 'string' ? data.lastChallengeTemplate : '',
    lastTypingText: typeof data.lastTypingText === 'string' ? data.lastTypingText : ''
  };
  stateCache = next;
  rebuildDomainSet(next.settings);
  return next;
}

// Coalesce concurrent cold-start reads into one storage.local.get call;
// subsequent calls resolve synchronously from RAM.
function withState(callback) {
  if (stateCache) {
    callback(stateCache);
    return false;
  }
  if (pendingStateCallbacks) {
    pendingStateCallbacks.push(callback);
    return true;
  }
  pendingStateCallbacks = [callback];
  chrome.storage.local.get(STORAGE_KEYS, (res) => {
    const state = hydrateState(res || {});
    const queue = pendingStateCallbacks;
    pendingStateCallbacks = null;
    for (let i = 0; i < queue.length; i++) {
      queue[i](state);
    }
  });
  return true;
}

if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !stateCache) return;
    if (changes.settings) {
      stateCache.settings = normalizeSettings(changes.settings.newValue);
      rebuildDomainSet(stateCache.settings);
    }
    if (changes.stats) {
      stateCache.stats = changes.stats.newValue || defaultStats();
    }
    if (changes.domainPasses) {
      stateCache.domainPasses = changes.domainPasses.newValue || {};
    }
    if (changes.attemptHistory) {
      stateCache.attemptHistory = Array.isArray(changes.attemptHistory.newValue)
        ? changes.attemptHistory.newValue : [];
    }
    if (changes.globalPauseUntil) {
      stateCache.globalPauseUntil = Number(changes.globalPauseUntil.newValue) || 0;
    }
    if (changes.lastChallengeTemplate) {
      stateCache.lastChallengeTemplate = typeof changes.lastChallengeTemplate.newValue === 'string'
        ? changes.lastChallengeTemplate.newValue : '';
    }
    if (changes.lastTypingText) {
      stateCache.lastTypingText = typeof changes.lastTypingText.newValue === 'string'
        ? changes.lastTypingText.newValue : '';
    }
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(STORAGE_KEYS, (res) => {
    const data = res || {};
    const updates = {};
    if (!data.settings) {
      updates.settings = DEFAULT_SETTINGS;
    } else if (data.settings.themePalette === 'gfw_crimson' || data.settings.hideYoutubeShorts === undefined) {
      updates.settings = normalizeSettings(data.settings);
    }
    if (!data.stats) updates.stats = defaultStats();
    if (!data.domainPasses) updates.domainPasses = {};
    if (!data.attemptHistory) updates.attemptHistory = [];
    if (data.globalPauseUntil === undefined) updates.globalPauseUntil = 0;
    hydrateState({ ...data, ...updates });
    if (Object.keys(updates).length > 0) {
      chrome.storage.local.set(updates);
    }
  });
});

function notifyPageNavigation(details) {
  if (details.frameId !== 0) return;
  if (stateCache && details.url) {
    const cleanHost = normalizeHost(details.url);
    const shouldHideShorts = Boolean(stateCache.settings && stateCache.settings.hideYoutubeShorts && isYouTubeHost(cleanHost));
    if (!matchTrackedDomain(cleanHost, normalizedDomainSet) && !shouldHideShorts) return;
  }
  chrome.tabs.sendMessage(details.tabId, { type: 'PAGE_URL_CHANGED' }, { frameId: 0 }, () => {
    // Restricted pages and tabs without a content script have no receiver.
    void chrome.runtime.lastError;
  });
}

chrome.webNavigation.onHistoryStateUpdated.addListener(notifyPageNavigation);
chrome.webNavigation.onReferenceFragmentUpdated.addListener(notifyPageNavigation);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;
  const now = Date.now();

  if (msg.action === 'CLOSE_CURRENT_TAB' || msg.type === 'CLOSE_TAB') {
    withState((data) => {
      const settings = data.settings || DEFAULT_SETTINGS;
      const stats = data.stats || defaultStats();
      const today = getTodayKey();
      if (stats.dayKey !== today) {
        stats.dayKey = today;
        stats.enteredCount = 0;
      }
      const addMins = Number(msg.minutesSaved) || Number(settings.avgSessionMinutes) || 10;
      stats.savedCount = (stats.savedCount || 0) + 1;
      stats.savedMinutes = (stats.savedMinutes || 0) + addMins;
      stats.history = [{ timestamp: now, domain: msg.domain || '', savedMinutes: addMins }, ...(stats.history || [])].slice(0, 100);
      data.stats = stats;

      chrome.storage.local.set({ stats }, () => {
        if (sender.tab && sender.tab.id) {
          chrome.tabs.remove(sender.tab.id, () => sendResponse({ ok: true, stats }));
        } else {
          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs && tabs[0] && tabs[0].id) chrome.tabs.remove(tabs[0].id);
            sendResponse({ ok: true, stats });
          });
        }
      });
    });
    return true;
  }

  if (msg.type === 'EVALUATE_SITE') {
    return withState((data) => {
      const settings = data.settings || DEFAULT_SETTINGS;
      const hideYoutubeShorts = Boolean(settings.hideYoutubeShorts);
      const globalPauseUntil = Number(data.globalPauseUntil) || 0;
      if (globalPauseUntil > now) {
        sendResponse({
          shouldIntervene: false,
          isGloballyPaused: true,
          remainingPauseMs: globalPauseUntil - now,
          hideYoutubeShorts
        });
        return;
      }

      const cleanHost = normalizeHost(msg.hostname || msg.url);
      const domainKey = matchTrackedDomain(cleanHost, normalizedDomainSet);
      if (!domainKey) {
        sendResponse({ shouldIntervene: false, hideYoutubeShorts });
        return;
      }

      const passes = data.domainPasses || {};
      const activePass = passes[domainKey] || passes[cleanHost];

      if (activePass && activePass.until > now && !msg.forceReintervene) {
        sendResponse({
          shouldIntervene: false,
          hasActivePass: true,
          domainKey,
          passUntil: activePass.until,
          intention: activePass.intention || 'Осознанный визит',
          hideYoutubeShorts
        });
        return;
      }

      const schedules = settings.schedules || [];
      let activeHardBlock = null;
      const nowDate = schedules.length ? new Date(now) : null;
      for (let i = 0; i < schedules.length; i++) {
        const sched = schedules[i];
        if (sched && sched.enabled && sched.mode === 'hard_block' && isScheduleActive(sched, nowDate)) {
          activeHardBlock = sched;
          break;
        }
      }

      const windowMs = (settings.windowMinutes || 60) * 60 * 1000;
      const cutoff = now - windowMs;
      const history = data.attemptHistory || [];
      let domainAttempts = 0;
      for (let i = 0; i < history.length; i++) {
        const item = history[i];
        if (item.timestamp > cutoff && item.domain === domainKey) {
          domainAttempts++;
        }
      }

      const waitSec = calculateDelay(settings, domainAttempts);
      const stats = data.stats || defaultStats();
      const challengeTemplate = pickNextChallengeTemplate(settings, data.lastChallengeTemplate);
      const unlockMode = normalizeUnlockMode(settings.unlockMode);
      const isGibberish = isGibberishMode(unlockMode);
      const typingText = isGibberish
        ? generateGibberishText(unlockMode, settings)
        : pickNextTypingText(settings, data.lastTypingText);
      const rotationUpdates = {};
      if (challengeTemplate !== data.lastChallengeTemplate) {
        data.lastChallengeTemplate = challengeTemplate;
        rotationUpdates.lastChallengeTemplate = challengeTemplate;
      }
      if (!isGibberish && typingText !== data.lastTypingText) {
        data.lastTypingText = typingText;
        rotationUpdates.lastTypingText = typingText;
      }
      if (Object.keys(rotationUpdates).length > 0) {
        chrome.storage.local.set(rotationUpdates);
      }

      sendResponse({
        shouldIntervene: true,
        mode: activeHardBlock ? 'hard_block' : 'normal',
        scheduleName: activeHardBlock ? activeHardBlock.name : null,
        domainKey,
        cleanHost,
        attemptNumber: domainAttempts + 1,
        waitSec,
        challengeTemplate,
        typingText,
        hideYoutubeShorts,
        settings,
        stats
      });
    });
  }

  if (msg.type === 'GRANT_SITE_PASS') {
    withState((data) => {
      const settings = data.settings || DEFAULT_SETTINGS;
      const domainKey = normalizeHost(msg.domainKey || msg.hostname);
      const minutes = Math.max(1, Number(msg.minutes) || Number(settings.reinterventionMinutes) || 5);
      const until = now + minutes * 60 * 1000;

      const domainPasses = data.domainPasses || {};
      domainPasses[domainKey] = {
        until,
        intention: msg.intention || 'Осознанный визит'
      };

      const windowMs = (settings.windowMinutes || 60) * 60 * 1000;
      const cutoff = now - windowMs;
      const attemptHistory = (data.attemptHistory || []).filter(a => a.timestamp > cutoff);
      attemptHistory.push({ domain: domainKey, timestamp: now });

      const stats = data.stats || defaultStats();
      const today = getTodayKey();
      if (stats.dayKey !== today) {
        stats.dayKey = today;
        stats.enteredCount = 0;
      }
      stats.enteredCount = (stats.enteredCount || 0) + 1;

      data.domainPasses = domainPasses;
      data.attemptHistory = attemptHistory;
      data.stats = stats;

      chrome.storage.local.set({ domainPasses, attemptHistory, stats }, () => {
        sendResponse({ ok: true, until, stats });
      });
    });
    return true;
  }

  if (msg.type === 'SET_GLOBAL_PAUSE') {
    const mins = Number(msg.durationMinutes) || 0;
    const globalPauseUntil = mins > 0 ? (now + mins * 60 * 1000) : 0;
    if (stateCache) stateCache.globalPauseUntil = globalPauseUntil;
    chrome.storage.local.set({ globalPauseUntil }, () => {
      sendResponse({ ok: true, globalPauseUntil });
    });
    return true;
  }
});
