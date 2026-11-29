// ==UserScript==
// @name         wattim × One Sec × Go Fucking Work (Mobile & Desktop)
// @namespace    https://wattim-gfw.local
// @version      2.1.0
// @description  Дыхательный таймер + ввод конкретной проверочной фразы + 8 символов цели для мобильного Chrome, Safari и Firefox
// @match        *://*/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function() {
  'use strict';
  const SETTINGS = {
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
    "challengePhrase": "Я захожу на {domain} строго по делу",
    "challengePhrases": [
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
    ],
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
  const cleanHost = (location.hostname || '').toLowerCase().replace(/^(www|m|mobile)\./, '');
  const matched = SETTINGS.domains.find(d => cleanHost === d || cleanHost.endsWith('.' + d));
  if (!matched) return;

  const STORAGE_KEY = '__wattim_gfw_pass_' + matched;
  const passUntil = Number(sessionStorage.getItem(STORAGE_KEY) || 0);
  if (passUntil > Date.now()) return;

  const LETTER_RE = /\p{L}/u;
  const FOUR_IN_A_ROW_RE = /(.)\1{3,}/u;
  const REPEAT_CHUNK_RE = /^(.{1,4})\1+$/u;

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

  function launchMobileIntervention() {
    if (document.getElementById('onesec-userscript-root')) return;
    const phrase = SETTINGS.phrases[Math.floor(Math.random() * SETTINGS.phrases.length)];
    const pool = (Array.isArray(SETTINGS.challengePhrases) && SETTINGS.challengePhrases.length)
      ? SETTINGS.challengePhrases
      : [SETTINGS.challengePhrase || 'Я захожу на {domain} строго по делу'];
    const lastKey = '__wattim_gfw_last_chal';
    const lastTpl = sessionStorage.getItem(lastKey) || '';
    const candidates = pool.length > 1 ? pool.filter(p => p !== lastTpl) : pool;
    const chosenTpl = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    sessionStorage.setItem(lastKey, chosenTpl);
    const expectedChallenge = chosenTpl.replace(/\{domain\}/g, matched).trim();
    const expectedChallengeLower = expectedChallenge.toLowerCase();
    const expectedChallengeLen = expectedChallenge.length;

    const body = document.body;
    const savedScrollX = window.scrollX || 0;
    const savedScrollY = window.scrollY || 0;
    const prevCv = body ? body.style.getPropertyValue('content-visibility') : '';
    const prevCvPrio = body ? body.style.getPropertyPriority('content-visibility') : '';
    if (body) body.style.setProperty('content-visibility', 'hidden', 'important');

    const restoreBody = () => {
      if (body) {
        if (prevCv) body.style.setProperty('content-visibility', prevCv, prevCvPrio || '');
        else body.style.removeProperty('content-visibility');
      }
      if (savedScrollX || savedScrollY) window.scrollTo(savedScrollX, savedScrollY);
    };

    const root = document.createElement('div');
    root.id = 'onesec-userscript-root';
    root.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;z-index:2147483647;background:#09090b;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center;font-family:sans-serif;overflow-y:auto;contain:strict;';
    root.innerHTML = `
      <div style="font-size:40px;font-weight:900;color:#fb7185;margin-bottom:10px;font-family:monospace;font-variant-numeric:tabular-nums" id="us-timer"></div>
      <h1 style="font-size:21px;font-weight:900;max-width:460px;margin:0 0 14px"></h1>
      <div id="us-gates" style="display:none;width:100%;max-width:400px;text-align:left;margin-bottom:12px;contain:layout style paint">
        <div id="us-challenge-gate">
          <div id="us-target" style="font-size:11px;color:#fcd34d;margin-bottom:4px;font-weight:700"></div>
          <input id="us-chal" autocomplete="off" placeholder="Повтори фразу..." style="width:100%;padding:10px;border-radius:10px;background:#18181b;border:1px solid #3f3f46;color:#fff;font-size:16px;margin-bottom:8px"/>
        </div>
        <input id="us-int" autocomplete="off" placeholder="Зачем ты здесь? (мин. 8 симв.)" style="width:100%;padding:10px;border-radius:10px;background:#18181b;border:1px solid #3f3f46;color:#fff;font-size:16px;margin-bottom:8px"/>
      </div>
      <button id="us-quit" style="width:100%;max-width:400px;min-height:48px;padding:12px 24px;border-radius:12px;border:none;background:#10b981;color:#052e16;font-weight:800;font-size:15px;margin-bottom:10px">💪 Закрыть и пойти работать</button>
      <button id="us-enter" disabled style="display:none;width:100%;max-width:400px;min-height:44px;padding:10px 20px;border-radius:12px;border:1px solid #3f3f46;background:#18181b;color:#a1a1aa;opacity:0.4"></button>
    `;
    const timerEl = root.querySelector('#us-timer');
    const gatesEl = root.querySelector('#us-gates');
    const chalIn = root.querySelector('#us-chal');
    const intIn = root.querySelector('#us-int');
    const quitBtn = root.querySelector('#us-quit');
    const enterBtn = root.querySelector('#us-enter');

    timerEl.textContent = String(SETTINGS.baseDelay);
    root.querySelector('h1').textContent = phrase;
    root.querySelector('#us-target').textContent = `Напечатай без ошибок: ${expectedChallenge}`;
    enterBtn.textContent = `Пустить на ${SETTINGS.reinterventionMinutes} мин →`;
    if (!SETTINGS.requireChallengePhrase) root.querySelector('#us-challenge-gate').remove();
    if (!SETTINGS.requireIntention) intIn.remove();
    document.documentElement.appendChild(root);

    let lastDisabled = true;
    function checkGates() {
      const cOk = !SETTINGS.requireChallengePhrase || (chalIn && chalIn.value.trim().length === expectedChallengeLen && chalIn.value.trim().toLowerCase() === expectedChallengeLower);
      const iOk = !SETTINGS.requireIntention || (intIn && isMeaningfulIntention(intIn.value.trim(), SETTINGS.minIntentionLength || 8));
      const nextDisabled = !(cOk && iOk);
      if (nextDisabled !== lastDisabled) {
        lastDisabled = nextDisabled;
        enterBtn.disabled = nextDisabled;
        enterBtn.style.opacity = nextDisabled ? '0.4' : '1';
      }
    }
    if (SETTINGS.requireChallengePhrase && chalIn) {
      chalIn.onpaste = e => e.preventDefault();
      chalIn.oninput = checkGates;
    }
    if (SETTINGS.requireIntention && intIn) intIn.oninput = checkGates;
    checkGates();

    let left = SETTINGS.baseDelay;
    const t = setInterval(() => {
      left--;
      timerEl.textContent = String(Math.max(0, left));
      if (left <= 0) {
        clearInterval(t);
        gatesEl.style.display = 'block';
        enterBtn.style.display = 'inline-block';
      }
    }, 1000);

    quitBtn.onclick = () => {
      clearInterval(t);
      restoreBody();
      location.replace('about:blank');
    };
    enterBtn.onclick = () => {
      if (enterBtn.disabled) return;
      clearInterval(t);
      sessionStorage.setItem(STORAGE_KEY, String(Date.now() + SETTINGS.reinterventionMinutes * 60000));
      root.remove();
      restoreBody();
      setTimeout(launchMobileIntervention, SETTINGS.reinterventionMinutes * 60000);
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', launchMobileIntervention, { once: true });
  } else {
    launchMobileIntervention();
  }
})();
