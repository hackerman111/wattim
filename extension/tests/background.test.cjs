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
});
