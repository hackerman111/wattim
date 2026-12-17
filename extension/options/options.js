// wattim × One Sec × GFW — Options Controller
const DEFAULT_SINGLE_CHALLENGE = 'Я захожу на {domain} строго по делу';
const DEFAULT_CHALLENGE_PHRASES = [
  'Я захожу на {domain} строго по делу',
  'Открываю {domain} осознанно, а не по привычке',
  'Я точно знаю, зачем мне сейчас нужен {domain}',
  'Захожу на {domain} ради конкретной задачи',
  'Я контролирую своё время и не залипну на {domain}',
  'Этот визит на {domain} действительно важен сейчас',
  'Я проверю нужное на {domain} и сразу закрою вкладку',
  'Мой фокус важнее бесконечной ленты на {domain}',
  'Я выбираю осознанный заход на {domain} по цели',
  'На {domain} я иду за конкретным результатом',
  'Обещаю себе не тратить лишнее время на {domain}',
  'Сейчас мне правда нужно открыть {domain} для дела'
];

const DEFAULT_TYPING_TEXTS = [
  'Каждый раз когда ты открываешь ленту без ясной цели, твое внимание дробится на десятки мелких фрагментов. Возврат к глубокой работе после короткого перерыва занимает много минут. Сделай спокойную паузу, оцени важность текущей задачи и выбери осознанное действие прямо сейчас.',
  'Постоянное переключение между вкладками создает иллюзию занятости, но незаметно забирает силы и время. Настоящий прогресс приходит тогда, когда ты удерживаешь фокус на одном деле до понятного результата. Закрой лишние окна, выдохни и верни себе контроль над собственным днем.',
  'Привычка проверять социальные сети работает автоматически и почти не приносит реальной пользы. Если задача действительно важная, ты легко сформулируешь ее простыми словами и быстро закончишь начатое. Не позволяй случайным рекомендациям решать, на что уйдет твой сегодняшний вечер.',
  'Хорошая концентрация строится из маленьких решений, которые ты принимаешь каждую минуту. Один закрытый сайт экономит не только десять минут времени, но и сохраняет ясность ума для сложных проектов. Дай себе шанс завершить важную работу без лишнего информационного шума.',
  'Бесконечная лента устроена так, чтобы удерживать взгляд как можно дольше, подменяя отдых быстрым потоком коротких впечатлений. После такого просмотра усталость только растет, а важные дела остаются на месте. Остановись на секунду и подумай, нужен ли тебе этот визит.',
  'Осознанный выбор всегда сильнее минутного импульса. Когда ты печатаешь этот текст в спокойном темпе, мозг успевает переключиться из режима автопилота в режим контроля. Закончи проверку, оцени реальную пользу открытой страницы и прими взвешенное решение без спешки.'
];

const DEFAULT_DOMAINS = [
  'youtube.com', 'reddit.com', 'x.com', 'twitter.com', 'vk.com',
  't.me', 'pikabu.ru', 'instagram.com', 'tiktok.com', 'twitch.tv'
];

const DEFAULT_PHRASES = [
  'Серьёзно? Опять сюда? Твои задачи сами себя не закроют, иди работай.',
  'Ты открыл эту вкладку на чистом рефлексе. Закрой её и займись делом.',
  'Go Fucking Work. Мемы деградируют и без твоего участия.',
  'У тебя что, все дедлайны закрыты и на счету миллион долларов? Нет? Тогда за работу.',
  'Ещё одна минута прокрастинации — и ты снова будешь сидеть ночью в мыле.',
  'Сделай глубокий вдох, осознай масштаб своей лени и закрой эту вкладку.'
];

const DOMAIN_PRESETS = {
  social: ['vk.com', 'x.com', 'twitter.com', 'instagram.com', 't.me'],
  video: ['youtube.com', 'tiktok.com', 'twitch.tv'],
  feeds: ['reddit.com', 'pikabu.ru', 'dzen.ru', 'habr.com']
};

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

function isGibberishMode(mode) {
  return typeof mode === 'string' && Object.prototype.hasOwnProperty.call(GIBBERISH_MODES, mode);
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

function generateGibberishPreview(mode, length, grouped) {
  const specs = GIBBERISH_MODES[mode] || GIBBERISH_MODES.gibberish_ru;
  const targetLen = clampGibberishLength(length);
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

function formatDurationMinutes(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  if (m < 60) return `${m} мин`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}ч ${rem}м` : `${h}ч`;
}

function calcDelayPreview(base, mode, growthPercent, step, attemptIndex) {
  if (attemptIndex <= 0) return base;
  if (mode === 'exponential') {
    const g = Math.max(1, growthPercent || 25);
    return Math.min(180, Math.round(base * Math.pow(1 + g / 100, attemptIndex)));
  }
  return Math.min(180, base + attemptIndex * Math.max(0, step || 0));
}

function timeToMinutes(t) {
  if (!t || typeof t !== 'string') return 0;
  const parts = t.split(':');
  return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
}

function isScheduleActiveNow(enabled, days, start, end) {
  if (!enabled || !days.length) return false;
  const now = new Date();
  const day = now.getDay();
  const curMin = now.getHours() * 60 + now.getMinutes();
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  if (startMin <= endMin) {
    return days.includes(day) && curMin >= startMin && curMin < endMin;
  }
  if (curMin >= startMin && days.includes(day)) return true;
  if (curMin < endMin && days.includes((day + 6) % 7)) return true;
  return false;
}

document.addEventListener('DOMContentLoaded', () => {
  let domainsState = [];
  let schedDaysState = new Set([1, 2, 3, 4, 5]);
  let loadedSettings = {};
  let toastTimer = null;

  const unlockModeEl = document.getElementById('unlockMode');
  const modeCards = Array.from(document.querySelectorAll('.mode-card'));
  const intentionConfigWrap = document.getElementById('intentionConfigWrap');
  const typingConfigWrap = document.getElementById('typingConfigWrap');
  const gibberishConfigWrap = document.getElementById('gibberishConfigWrap');
  const gibberishLengthEl = document.getElementById('gibberishLength');
  const gibberishGroupedEl = document.getElementById('gibberishGrouped');
  const gibberishPreviewEl = document.getElementById('gibberishPreview');
  const gibberishLenPresetBtns = Array.from(document.querySelectorAll('.gibberish-len-preset'));
  const challengePhrasesWrap = document.getElementById('challengePhrasesWrap');
  const requireChallengeEl = document.getElementById('requireChallengePhrase');
  const domainChipsEl = document.getElementById('domainChips');
  const domainCountPill = document.getElementById('domainCountPill');
  const newDomainInput = document.getElementById('newDomainInput');
  const backoffModeEl = document.getElementById('backoffMode');
  const growthPercentWrap = document.getElementById('growthPercentWrap');
  const progressiveStepWrap = document.getElementById('progressiveStepWrap');
  const backoffPreviewEl = document.getElementById('backoffPreview');
  const typingTextsEl = document.getElementById('typingTexts');
  const typingTextsMetaEl = document.getElementById('typingTextsMeta');
  const typingMinCpmEl = document.getElementById('typingMinCpm');
  const cpmPresetBtns = Array.from(document.querySelectorAll('.cpm-preset'));
  const dayButtons = Array.from(document.querySelectorAll('.day-btn'));
  const schedEnabledEl = document.getElementById('schedEnabled');
  const schedNameEl = document.getElementById('schedName');
  const schedStartEl = document.getElementById('schedStart');
  const schedEndEl = document.getElementById('schedEnd');
  const schedStatusPill = document.getElementById('schedStatusPill');
  const saveStatusEl = document.getElementById('saveStatus');

  function setStatus(text, kind) {
    saveStatusEl.textContent = text;
    saveStatusEl.className = 'save-status' + (kind ? ' ' + kind : '');
  }

  function markDirty() {
    setStatus('Есть несохранённые изменения', 'dirty');
  }

  function renderStats(stats) {
    const st = stats || { savedCount: 0, enteredCount: 0, savedMinutes: 0 };
    const saved = Number(st.savedCount) || 0;
    const entered = Number(st.enteredCount) || 0;
    const total = saved + entered;
    const resistance = total > 0 ? Math.round((saved / total) * 100) : 100;
    document.getElementById('statSavedCount').textContent = String(saved);
    document.getElementById('statSavedTime').textContent = formatDurationMinutes(st.savedMinutes || 0);
    document.getElementById('statEnteredToday').textContent = String(entered);
    document.getElementById('statResistance').textContent = `${resistance}%`;
  }

  function renderDomains() {
    domainChipsEl.textContent = '';
    const frag = document.createDocumentFragment();
    for (const domain of domainsState) {
      const chip = document.createElement('span');
      chip.className = 'domain-chip';
      const label = document.createElement('span');
      label.textContent = domain;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-remove';
      btn.setAttribute('aria-label', `Убрать ${domain}`);
      btn.textContent = '×';
      btn.addEventListener('click', () => {
        domainsState = domainsState.filter(d => d !== domain);
        renderDomains();
        markDirty();
      });
      chip.append(label, btn);
      frag.appendChild(chip);
    }
    domainChipsEl.appendChild(frag);
    domainCountPill.textContent = `${domainsState.length} сайтов`;
  }

  function addDomains(rawList) {
    let added = false;
    for (const raw of rawList) {
      const clean = normalizeHost(raw);
      if (clean && !domainsState.includes(clean)) {
        domainsState.unshift(clean);
        added = true;
      }
    }
    if (added) {
      renderDomains();
      markDirty();
    }
  }

  function renderGibberishPreview() {
    const mode = unlockModeEl.value;
    if (!isGibberishMode(mode)) return;
    const len = clampGibberishLength(gibberishLengthEl.value);
    const grouped = gibberishGroupedEl.checked;
    gibberishPreviewEl.textContent = `Пример (${len} симв.): ${generateGibberishPreview(mode, len, grouped)}`;
  }

  function syncGibberishPresets() {
    const current = parseInt(gibberishLengthEl.value, 10);
    for (const btn of gibberishLenPresetBtns) {
      btn.classList.toggle('active', parseInt(btn.getAttribute('data-len'), 10) === current);
    }
  }

  function syncModeUI() {
    const mode = unlockModeEl.value;
    const isTyping = mode === 'typing_speed' || mode === 'typing_master';
    const isGib = isGibberishMode(mode);
    intentionConfigWrap.style.display = (!isTyping && !isGib) ? 'block' : 'none';
    typingConfigWrap.style.display = isTyping ? 'block' : 'none';
    gibberishConfigWrap.style.display = isGib ? 'block' : 'none';
    for (const card of modeCards) {
      const active = card.getAttribute('data-mode') === mode;
      card.classList.toggle('active', active);
      card.setAttribute('aria-checked', String(active));
    }
    challengePhrasesWrap.style.display = requireChallengeEl.checked ? 'block' : 'none';
    if (isGib) renderGibberishPreview();
  }

  function syncCpmPresets() {
    const current = parseInt(typingMinCpmEl.value, 10);
    for (const btn of cpmPresetBtns) {
      btn.classList.toggle('active', parseInt(btn.getAttribute('data-cpm'), 10) === current);
    }
  }

  function syncTypingTextsMeta() {
    const lines = typingTextsEl.value.split('\n').map(t => t.trim()).filter(Boolean);
    if (!lines.length) {
      typingTextsMetaEl.textContent = 'Список пуст — будут использованы встроенные тексты (35–38 слов).';
      return;
    }
    const counts = lines.map(line => line.split(/\s+/).length);
    const minW = Math.min(...counts);
    const maxW = Math.max(...counts);
    typingTextsMetaEl.textContent = `Текстов: ${lines.length} · слов в тексте: ${minW === maxW ? minW : `${minW}–${maxW}`}`;
  }

  function syncBackoffUI() {
    const mode = backoffModeEl.value;
    growthPercentWrap.style.display = mode === 'exponential' ? 'block' : 'none';
    progressiveStepWrap.style.display = mode === 'linear' ? 'block' : 'none';

    const base = Math.max(3, parseInt(document.getElementById('baseDelay').value, 10) || 10);
    const growth = Math.max(5, parseInt(document.getElementById('growthPercent').value, 10) || 25);
    const step = Math.max(0, parseInt(document.getElementById('progressiveStep').value, 10) || 5);
    const seq = [0, 1, 2, 3, 4].map(i => `${calcDelayPreview(base, mode, growth, step, i)}с`);
    backoffPreviewEl.textContent = `Прогноз задержки (попытки 1–5): ${seq.join(' → ')}`;
  }

  function syncScheduleUI() {
    for (const btn of dayButtons) {
      const d = parseInt(btn.getAttribute('data-day'), 10);
      btn.classList.toggle('active', schedDaysState.has(d));
    }
    const enabled = schedEnabledEl.checked;
    const activeNow = isScheduleActiveNow(
      enabled,
      Array.from(schedDaysState),
      schedStartEl.value || '09:00',
      schedEndEl.value || '18:00'
    );
    if (!enabled) {
      schedStatusPill.textContent = 'Выключено';
      schedStatusPill.className = 'pill';
    } else if (activeNow) {
      schedStatusPill.textContent = 'Сейчас активно';
      schedStatusPill.className = 'pill pill-danger';
    } else {
      schedStatusPill.textContent = 'Ожидание окна';
      schedStatusPill.className = 'pill pill-ok';
    }
  }

  function populateForm(s) {
    loadedSettings = s || {};
    domainsState = Array.isArray(s.domains) && s.domains.length
      ? Array.from(new Set(s.domains.map(normalizeHost).filter(Boolean)))
      : [...DEFAULT_DOMAINS];
    renderDomains();

    document.getElementById('hideYoutubeShorts').checked = s.hideYoutubeShorts !== false;
    document.getElementById('pauseMedia').checked = s.pauseMedia !== false;
    document.getElementById('touchHoldMode').checked = Boolean(s.touchHoldMode);
    requireChallengeEl.checked = s.requireChallengePhrase !== false;

    const phrasesList = (Array.isArray(s.challengePhrases) && s.challengePhrases.length)
      ? s.challengePhrases
      : (s.challengePhrase && s.challengePhrase !== DEFAULT_SINGLE_CHALLENGE
        ? [s.challengePhrase]
        : DEFAULT_CHALLENGE_PHRASES);
    document.getElementById('challengePhrases').value = phrasesList.join('\n');

    unlockModeEl.value = VALID_UNLOCK_MODES.has(s.unlockMode)
      ? s.unlockMode
      : 'intention';
    document.getElementById('requireIntention').checked = s.requireIntention !== false;
    document.getElementById('minIntentionLength').value = Math.max(4, Math.min(80, Number(s.minIntentionLength) || 8));
    typingMinCpmEl.value = Math.max(10, Math.min(800, Number(s.typingMinCpm) || 40));
    const typingList = (Array.isArray(s.typingTexts) && s.typingTexts.length)
      ? s.typingTexts
      : DEFAULT_TYPING_TEXTS;
    typingTextsEl.value = typingList.join('\n');
    gibberishLengthEl.value = clampGibberishLength(s.gibberishLength);
    gibberishGroupedEl.checked = s.gibberishGrouped !== false;

    document.getElementById('baseDelay').value = s.baseDelay || 10;
    document.getElementById('reinterventionMinutes').value = s.reinterventionMinutes || 5;
    backoffModeEl.value = s.backoffMode || 'exponential';
    document.getElementById('growthPercent').value = s.growthPercent || 25;
    document.getElementById('progressiveStep').value = s.progressiveStep !== undefined ? s.progressiveStep : 5;
    document.getElementById('windowMinutes').value = s.windowMinutes || 60;
    document.getElementById('avgSessionMinutes').value = s.avgSessionMinutes || 10;

    const sched = (Array.isArray(s.schedules) && s.schedules[0]) || {
      id: 'work_focus',
      name: 'Рабочий фокус (Hard Block)',
      enabled: false,
      mode: 'hard_block',
      days: [1, 2, 3, 4, 5],
      start: '09:00',
      end: '18:00'
    };
    schedEnabledEl.checked = Boolean(sched.enabled);
    schedNameEl.value = sched.name || 'Рабочий фокус (Hard Block)';
    schedStartEl.value = sched.start || '09:00';
    schedEndEl.value = sched.end || '18:00';
    schedDaysState = new Set(Array.isArray(sched.days) ? sched.days : [1, 2, 3, 4, 5]);

    document.getElementById('phrases').value = (Array.isArray(s.phrases) && s.phrases.length
      ? s.phrases
      : DEFAULT_PHRASES).join('\n');

    syncModeUI();
    syncCpmPresets();
    syncGibberishPresets();
    syncTypingTextsMeta();
    syncBackoffUI();
    syncScheduleUI();
    setStatus('Все изменения сохранены', '');
  }

  function collectSettings() {
    const s = Object.assign({}, loadedSettings);
    s.themePalette = 'nord';
    s.canvasStyle = 'NONE';
    s.domains = [...domainsState];
    s.hideYoutubeShorts = document.getElementById('hideYoutubeShorts').checked;
    s.pauseMedia = document.getElementById('pauseMedia').checked;
    s.touchHoldMode = document.getElementById('touchHoldMode').checked;
    s.requireChallengePhrase = requireChallengeEl.checked;
    const parsedChallengePhrases = document.getElementById('challengePhrases').value
      .split('\n').map(p => p.trim()).filter(Boolean);
    s.challengePhrases = parsedChallengePhrases.length ? parsedChallengePhrases : DEFAULT_CHALLENGE_PHRASES;
    s.challengePhrase = s.challengePhrases[0];
    s.unlockMode = unlockModeEl.value;
    s.requireIntention = document.getElementById('requireIntention').checked;
    const minIntLen = parseInt(document.getElementById('minIntentionLength').value, 10);
    s.minIntentionLength = Number.isFinite(minIntLen) ? Math.max(4, Math.min(80, minIntLen)) : 8;
    const minCpm = parseInt(typingMinCpmEl.value, 10);
    s.typingMinCpm = Number.isFinite(minCpm) ? Math.max(10, Math.min(800, minCpm)) : 40;
    const parsedTypingTexts = typingTextsEl.value.split('\n').map(t => t.trim()).filter(Boolean);
    s.typingTexts = parsedTypingTexts.length ? parsedTypingTexts : DEFAULT_TYPING_TEXTS;
    s.gibberishLength = clampGibberishLength(gibberishLengthEl.value);
    s.gibberishGrouped = gibberishGroupedEl.checked;
    s.baseDelay = Math.max(3, Math.min(120, parseInt(document.getElementById('baseDelay').value, 10) || 10));
    s.reinterventionMinutes = Math.max(1, Math.min(120, parseInt(document.getElementById('reinterventionMinutes').value, 10) || 5));
    s.backoffMode = backoffModeEl.value;
    s.growthPercent = Math.max(5, Math.min(200, parseInt(document.getElementById('growthPercent').value, 10) || 25));
    const step = parseInt(document.getElementById('progressiveStep').value, 10);
    s.progressiveStep = Number.isFinite(step) ? Math.max(0, Math.min(60, step)) : 5;
    s.windowMinutes = Math.max(10, Math.min(720, parseInt(document.getElementById('windowMinutes').value, 10) || 60));
    s.avgSessionMinutes = Math.max(1, Math.min(120, parseInt(document.getElementById('avgSessionMinutes').value, 10) || 10));

    const existingSchedules = Array.isArray(loadedSettings.schedules) ? loadedSettings.schedules.slice(1) : [];
    s.schedules = [{
      id: 'work_focus',
      name: schedNameEl.value.trim() || 'Рабочий фокус (Hard Block)',
      enabled: schedEnabledEl.checked,
      mode: 'hard_block',
      days: Array.from(schedDaysState).sort((a, b) => a - b),
      start: schedStartEl.value || '09:00',
      end: schedEndEl.value || '18:00'
    }, ...existingSchedules];

    const parsedPhrases = document.getElementById('phrases').value.split('\n').map(p => p.trim()).filter(Boolean);
    s.phrases = parsedPhrases.length ? parsedPhrases : DEFAULT_PHRASES;
    return s;
  }

  function saveAll(customMessage) {
    const nextSettings = collectSettings();
    chrome.storage.local.set({ settings: nextSettings }, () => {
      loadedSettings = nextSettings;
      setStatus(customMessage || 'Настройки сохранены', 'saved');
      const t = document.getElementById('toast');
      t.textContent = customMessage || 'Настройки сохранены';
      t.style.display = 'inline';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { t.style.display = 'none'; }, 2400);
    });
  }

  document.getElementById('addDomainBtn').addEventListener('click', () => {
    const parts = newDomainInput.value.split(/[\s,]+/).filter(Boolean);
    addDomains(parts);
    newDomainInput.value = '';
    newDomainInput.focus();
  });
  newDomainInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('addDomainBtn').click();
    }
  });

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-preset');
      if (DOMAIN_PRESETS[key]) addDomains(DOMAIN_PRESETS[key]);
    });
  });

  for (const card of modeCards) {
    card.addEventListener('click', () => {
      unlockModeEl.value = card.getAttribute('data-mode');
      syncModeUI();
      markDirty();
    });
  }

  for (const btn of cpmPresetBtns) {
    btn.addEventListener('click', () => {
      typingMinCpmEl.value = btn.getAttribute('data-cpm');
      syncCpmPresets();
      markDirty();
    });
  }

  for (const btn of gibberishLenPresetBtns) {
    btn.addEventListener('click', () => {
      gibberishLengthEl.value = btn.getAttribute('data-len');
      syncGibberishPresets();
      renderGibberishPreview();
      markDirty();
    });
  }

  document.getElementById('gibberishRefreshBtn').addEventListener('click', () => {
    renderGibberishPreview();
  });

  for (const btn of dayButtons) {
    btn.addEventListener('click', () => {
      const d = parseInt(btn.getAttribute('data-day'), 10);
      if (schedDaysState.has(d)) schedDaysState.delete(d);
      else schedDaysState.add(d);
      syncScheduleUI();
      markDirty();
    });
  }

  requireChallengeEl.addEventListener('change', () => { syncModeUI(); markDirty(); });
  typingMinCpmEl.addEventListener('input', () => { syncCpmPresets(); markDirty(); });
  typingTextsEl.addEventListener('input', () => { syncTypingTextsMeta(); markDirty(); });
  gibberishLengthEl.addEventListener('input', () => { syncGibberishPresets(); renderGibberishPreview(); markDirty(); });
  gibberishGroupedEl.addEventListener('change', () => { renderGibberishPreview(); markDirty(); });
  backoffModeEl.addEventListener('change', () => { syncBackoffUI(); markDirty(); });
  ['baseDelay', 'growthPercent', 'progressiveStep'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => { syncBackoffUI(); markDirty(); });
  });
  [schedEnabledEl, schedStartEl, schedEndEl].forEach(el => {
    el.addEventListener('change', () => { syncScheduleUI(); markDirty(); });
  });

  document.querySelectorAll('input, select, textarea').forEach(el => {
    if (el === newDomainInput || el.id === 'importFileInput') return;
    el.addEventListener('change', markDirty);
  });

  document.getElementById('saveBtn').addEventListener('click', () => saveAll('Настройки сохранены'));

  document.getElementById('exportBtn').addEventListener('click', () => {
    const payload = JSON.stringify(collectSettings(), null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wattim-settings.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Файл wattim-settings.json выгружен', 'saved');
  });

  const importFileInput = document.getElementById('importFileInput');
  document.getElementById('importBtn').addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', () => {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        populateForm(parsed);
        saveAll('Настройки импортированы');
      } catch {
        setStatus('Ошибка импорта: некорректный JSON', 'dirty');
      }
      importFileInput.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('resetStatsBtn').addEventListener('click', () => {
    const freshStats = {
      dayKey: new Date().toISOString().slice(0, 10),
      savedCount: 0,
      enteredCount: 0,
      savedMinutes: 0,
      history: []
    };
    chrome.storage.local.set({ stats: freshStats }, () => {
      renderStats(freshStats);
      setStatus('Статистика сброшена', 'saved');
    });
  });

  document.getElementById('resetDefaultsBtn').addEventListener('click', () => {
    populateForm({
      domains: DEFAULT_DOMAINS,
      hideYoutubeShorts: true,
      pauseMedia: true,
      touchHoldMode: false,
      requireChallengePhrase: true,
      challengePhrases: DEFAULT_CHALLENGE_PHRASES,
      unlockMode: 'intention',
      requireIntention: true,
      minIntentionLength: 8,
      typingMinCpm: 40,
      typingTexts: DEFAULT_TYPING_TEXTS,
      gibberishLength: 100,
      gibberishGrouped: true,
      baseDelay: 10,
      reinterventionMinutes: 5,
      backoffMode: 'exponential',
      growthPercent: 25,
      progressiveStep: 5,
      windowMinutes: 60,
      avgSessionMinutes: 10,
      phrases: DEFAULT_PHRASES,
      schedules: [{
        id: 'work_focus',
        name: 'Рабочий фокус (Hard Block)',
        enabled: false,
        mode: 'hard_block',
        days: [1, 2, 3, 4, 5],
        start: '09:00',
        end: '18:00'
      }]
    });
    saveAll('Настройки сброшены по умолчанию');
  });

  chrome.storage.local.get(['settings', 'stats'], (data) => {
    populateForm(data.settings || {});
    renderStats(data.stats || {});
  });
});
