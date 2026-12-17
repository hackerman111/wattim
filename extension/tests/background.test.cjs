const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function loadBackground() {
  const navigation = {};
  const messages = [];
  const context = {
    chrome: {
      runtime: { onInstalled: { addListener() {} }, onMessage: { addListener() {} } },
      webNavigation: Object.fromEntries(['onHistoryStateUpdated', 'onReferenceFragmentUpdated']
        .map(name => [name, { addListener(listener) { navigation[name] = listener; } }])),
      tabs: { sendMessage(...args) { messages.push(args); args.at(-1)(); } },
    },
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../background/background.js'), 'utf8'), context);
  return { navigation, messages };
}

test('SPA and fragment navigation notify only the top-level content script', () => {
  const { navigation, messages } = loadBackground();
  for (const name of ['onHistoryStateUpdated', 'onReferenceFragmentUpdated']) {
    assert.equal(typeof navigation[name], 'function');
    navigation[name]({ tabId: 7, frameId: 2, url: 'https://example.com/frame' });
    assert.equal(messages.length, name === 'onHistoryStateUpdated' ? 0 : 1);
    navigation[name]({ tabId: 7, frameId: 0, url: 'https://example.com/new' });
  }
  assert.deepEqual(JSON.parse(JSON.stringify(messages.map(args => args.slice(0, 3)))), [
    [7, { type: 'PAGE_URL_CHANGED' }, { frameId: 0 }],
    [7, { type: 'PAGE_URL_CHANGED' }, { frameId: 0 }],
  ]);
});

test('background caches storage in RAM, refreshes on storage.onChanged, and skips untracked SPA nav', () => {
  const navigation = {};
  const tabMessages = [];
  let messageListener = null;
  let storageChangeListener = null;
  let storageGetCalls = 0;
  const store = {
    settings: {
      baseDelay: 10,
      progressiveStep: 5,
      backoffMode: 'exponential',
      growthPercent: 25,
      windowMinutes: 60,
      reinterventionMinutes: 5,
      domains: ['youtube.com'],
      schedules: [],
    },
    stats: { dayKey: '2026-11-29', savedCount: 0, enteredCount: 0, savedMinutes: 0, history: [] },
    domainPasses: {},
    attemptHistory: [],
    globalPauseUntil: 0,
  };
  const context = {
    chrome: {
      runtime: {
        onInstalled: { addListener() {} },
        onMessage: { addListener(fn) { messageListener = fn; } },
      },
      storage: {
        local: {
          get(_keys, cb) {
            storageGetCalls++;
            cb({ ...store });
          },
          set(updates, cb) {
            Object.assign(store, updates);
            if (cb) cb();
          },
        },
        onChanged: {
          addListener(fn) { storageChangeListener = fn; },
        },
      },
      webNavigation: Object.fromEntries(['onHistoryStateUpdated', 'onReferenceFragmentUpdated']
        .map(name => [name, { addListener(listener) { navigation[name] = listener; } }])),
      tabs: { sendMessage(...args) { tabMessages.push(args); args.at(-1)(); } },
    },
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../background/background.js'), 'utf8'), context);

  // Repeated evaluations hit storage.local.get only once
  const replies = [];
  for (let i = 0; i < 10; i++) {
    messageListener(
      { type: 'EVALUATE_SITE', hostname: i % 2 === 0 ? 'docs.google.com' : 'm.youtube.com', url: 'https://m.youtube.com/' },
      {},
      (res) => replies.push(res)
    );
  }
  assert.equal(storageGetCalls, 1);
  assert.equal(replies[0].shouldIntervene, false);
  assert.equal(replies[1].shouldIntervene, true);
  assert.equal(replies[1].domainKey, 'youtube.com');

  // Once cache is warm, SPA navigation on untracked hosts does not wake content scripts
  navigation.onHistoryStateUpdated({ tabId: 3, frameId: 0, url: 'https://github.com/org/repo' });
  assert.equal(tabMessages.length, 0);
  navigation.onHistoryStateUpdated({ tabId: 4, frameId: 0, url: 'https://music.youtube.com/watch?v=1' });
  assert.equal(tabMessages.length, 1);

  // storage.onChanged refreshes domain set immediately without extra storage.get
  storageChangeListener(
    { settings: { newValue: { ...store.settings, domains: ['reddit.com'] } } },
    'local'
  );
  let updatedReply = null;
  messageListener({ type: 'EVALUATE_SITE', hostname: 'old.reddit.com', url: 'https://old.reddit.com/' }, {}, (res) => {
    updatedReply = res;
  });
  assert.equal(storageGetCalls, 1);
  assert.equal(updatedReply.shouldIntervene, true);
  assert.equal(updatedReply.domainKey, 'reddit.com');

  // Consecutive interventions pick a different challengeTemplate from the pool
  storageChangeListener(
    {
      settings: {
        newValue: {
          ...store.settings,
          domains: ['reddit.com'],
          challengePhrases: ['Фраза 1 {domain}', 'Фраза 2 {domain}', 'Фраза 3 {domain}'],
        },
      },
    },
    'local'
  );
  let prevTemplate = '';
  const templates = new Set();
  for (let i = 0; i < 15; i++) {
    let reply = null;
    messageListener({ type: 'EVALUATE_SITE', hostname: 'reddit.com', url: 'https://reddit.com/' }, {}, (res) => {
      reply = res;
    });
    assert.ok(reply.challengeTemplate);
    assert.notEqual(reply.challengeTemplate, prevTemplate);
    prevTemplate = reply.challengeTemplate;
    templates.add(reply.challengeTemplate);
  }
  assert.ok(templates.size >= 2);
});

test('background defaults to Nord theme and exposes hideYoutubeShorts on YouTube even when untracked', () => {
  const navigation = {};
  const tabMessages = [];
  let messageListener = null;
  const store = {
    settings: {
      baseDelay: 10,
      domains: ['reddit.com'],
      themePalette: 'gfw_crimson',
      hideYoutubeShorts: true,
      schedules: [],
    },
    stats: { dayKey: '2026-12-04', savedCount: 0, enteredCount: 0, savedMinutes: 0, history: [] },
    domainPasses: {},
    attemptHistory: [],
    globalPauseUntil: 0,
  };
  const context = {
    chrome: {
      runtime: {
        onInstalled: { addListener() {} },
        onMessage: { addListener(fn) { messageListener = fn; } },
      },
      storage: {
        local: {
          get(_keys, cb) { cb({ ...store }); },
          set(updates, cb) { Object.assign(store, updates); if (cb) cb(); },
        },
        onChanged: { addListener() {} },
      },
      webNavigation: Object.fromEntries(['onHistoryStateUpdated', 'onReferenceFragmentUpdated']
        .map(name => [name, { addListener(listener) { navigation[name] = listener; } }])),
      tabs: { sendMessage(...args) { tabMessages.push(args); args.at(-1)(); } },
    },
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../background/background.js'), 'utf8'), context);

  let ytReply = null;
  messageListener(
    { type: 'EVALUATE_SITE', hostname: 'www.youtube.com', url: 'https://www.youtube.com/' },
    {},
    (res) => { ytReply = res; }
  );
  assert.equal(ytReply.shouldIntervene, false);
  assert.equal(ytReply.hideYoutubeShorts, true);

  // YouTube SPA navigation still notifies content script for /shorts/ redirect even when untracked
  navigation.onHistoryStateUpdated({ tabId: 9, frameId: 0, url: 'https://www.youtube.com/shorts/abc123' });
  assert.equal(tabMessages.length, 1);

  // Legacy gfw_crimson palette is upgraded to nord
  let redditReply = null;
  messageListener(
    { type: 'EVALUATE_SITE', hostname: 'reddit.com', url: 'https://reddit.com/' },
    {},
    (res) => { redditReply = res; }
  );
  assert.equal(redditReply.settings.themePalette, 'nord');
  assert.equal(redditReply.settings.unlockMode, 'intention');
  assert.equal(redditReply.settings.typingMinCpm, 40);
  assert.ok(redditReply.typingText);
  const words = redditReply.typingText.trim().split(/\s+/).length;
  assert.ok(words >= 30 && words <= 40, `Expected 30-40 words, got ${words}`);

  // Consecutive evaluations rotate typingText without immediate repeat
  let prevTyping = redditReply.typingText;
  const seenTyping = new Set([prevTyping]);
  for (let i = 0; i < 8; i++) {
    let reply = null;
    messageListener(
      { type: 'EVALUATE_SITE', hostname: 'reddit.com', url: 'https://reddit.com/' },
      {},
      (res) => { reply = res; }
    );
    assert.notEqual(reply.typingText, prevTyping);
    const w = reply.typingText.trim().split(/\s+/).length;
    assert.ok(w >= 30 && w <= 40, `Expected 30-40 words, got ${w}`);
    prevTyping = reply.typingText;
    seenTyping.add(reply.typingText);
  }
  assert.ok(seenTyping.size >= 2);
});

test('background generates gibberish strings matching mode alphabet, length, and grouping', () => {
  let messageListener = null;
  let storageChangeListener = null;
  const store = {
    settings: {
      baseDelay: 10,
      domains: ['reddit.com'],
      unlockMode: 'gibberish_ru',
      gibberishLength: 80,
      gibberishGrouped: true,
      schedules: [],
    },
    stats: { dayKey: '2026-12-17', savedCount: 0, enteredCount: 0, savedMinutes: 0, history: [] },
    domainPasses: {},
    attemptHistory: [],
    globalPauseUntil: 0,
  };
  const context = {
    chrome: {
      runtime: {
        onInstalled: { addListener() {} },
        onMessage: { addListener(fn) { messageListener = fn; } },
      },
      storage: {
        local: {
          get(_keys, cb) { cb({ ...store }); },
          set(updates, cb) { Object.assign(store, updates); if (cb) cb(); },
        },
        onChanged: { addListener(fn) { storageChangeListener = fn; } },
      },
      webNavigation: {
        onHistoryStateUpdated: { addListener() {} },
        onReferenceFragmentUpdated: { addListener() {} },
      },
      tabs: { sendMessage() {} },
    },
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../background/background.js'), 'utf8'), context);

  const modes = [
    { mode: 'gibberish_ru', check: s => /^[а-я ]+$/.test(s) && /[а-я]/.test(s) && !/[a-z0-9]/.test(s) },
    { mode: 'gibberish_en', check: s => /^[a-z ]+$/.test(s) && /[a-z]/.test(s) && !/[а-я0-9]/.test(s) },
    { mode: 'gibberish_ru_en', check: s => /^[а-яa-z ]+$/.test(s) && /[а-я]/.test(s) && /[a-z]/.test(s) },
    { mode: 'gibberish_digits', check: s => /^[а-яa-z0-9 ]+$/.test(s) && /[а-я]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s) },
    { mode: 'gibberish_special', check: s => /[а-я]/.test(s) && /[a-z]/.test(s) && /[!@#$%^&*()\-_=+[\]{};:,.?/]/.test(s) && !/[0-9]/.test(s) },
    { mode: 'gibberish_all', check: s => /[а-я]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s) && /[!@#$%^&*()\-_=+[\]{};:,.?/]/.test(s) },
  ];

  for (const { mode, check } of modes) {
    storageChangeListener({
      settings: { newValue: { ...store.settings, unlockMode: mode, gibberishLength: 80, gibberishGrouped: true } },
    }, 'local');
    let reply = null;
    messageListener({ type: 'EVALUATE_SITE', hostname: 'reddit.com', url: 'https://reddit.com/' }, {}, res => { reply = res; });
    assert.equal(reply.settings.unlockMode, mode);
    assert.equal(reply.typingText.length, 80, `${mode} should respect gibberishLength`);
    assert.ok(reply.typingText.includes(' '), `${mode} grouped should contain spaces`);
    assert.ok(!/^\s|\s$|\s{2,}/.test(reply.typingText), `${mode} should have clean spacing`);
    assert.ok(check(reply.typingText), `${mode} failed character set check: ${reply.typingText}`);
  }

  // Ungrouped mode produces continuous string with no spaces
  storageChangeListener({
    settings: { newValue: { ...store.settings, unlockMode: 'gibberish_all', gibberishLength: 45, gibberishGrouped: false } },
  }, 'local');
  let ungroupedReply = null;
  messageListener({ type: 'EVALUATE_SITE', hostname: 'reddit.com', url: 'https://reddit.com/' }, {}, res => { ungroupedReply = res; });
  assert.equal(ungroupedReply.typingText.length, 45);
  assert.ok(!ungroupedReply.typingText.includes(' '));
});
