"""Browser regressions: python -m unittest discover -s extension/tests -v.

Requires Python Playwright and Chromium (or WATTIM_BROWSER pointing to Chrome).
Only the extension runtime transport is faked; DOM, typing and media events are real.
"""
import os
import json
import re
from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright


EXTENSION = Path(__file__).resolve().parents[1]
CHALLENGE = "I visit example.com on purpose"


class OverlayHarness:
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        executable = os.environ.get("WATTIM_BROWSER")
        if not executable and Path("/opt/google/chrome/chrome").exists():
            executable = "/opt/google/chrome/chrome"
        cls.browser = cls.playwright.chromium.launch(
            headless=True, executable_path=executable, args=["--no-sandbox"]
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.page = self.browser.new_page(**getattr(self, "browser_options", {
            "viewport": {"width": 1440, "height": 900}
        }))
        self.page.route("https://example.com/**", lambda route: route.fulfill(
            content_type="text/html", body='<html><head><meta name="viewport" '
            'content="width=device-width,initial-scale=1"></head><body><video></video></body></html>'
        ))
        self.page.goto("https://example.com/")
        self.overlay = self.page.frame_locator("#onesec-gfw-root")
        self.page.evaluate("""() => {
          window.metrics = { scans: 0, draws: 0, intervals: 0, messages: [] };
          const query = document.querySelectorAll.bind(document);
          document.querySelectorAll = selector => {
            if (selector === 'video, audio') metrics.scans++;
            return query(selector);
          };
          const clear = CanvasRenderingContext2D.prototype.clearRect;
          CanvasRenderingContext2D.prototype.clearRect = function(...args) {
            metrics.draws++;
            return clear.apply(this, args);
          };
          const interval = window.setInterval;
          window.setInterval = (...args) => { metrics.intervals++; return interval(...args); };
          window.chrome = { runtime: {
            onMessage: { addListener(listener) { window.onExtensionMessage = listener; } },
            sendMessage(message, callback) {
              metrics.messages.push(message);
              if (message.type === 'EVALUATE_SITE') callback(window.evaluation);
              if (message.type === 'GRANT_SITE_PASS') {
                callback(window.grantResponse || { ok: true, until: Date.now() + 60000 });
              }
            }
          }};
        }""")

    def tearDown(self):
        self.page.close()

    def load(self, **overrides):
        evaluation = {
            "shouldIntervene": True, "domainKey": "example.com", "waitSec": 1,
            "settings": {
                "requireChallengePhrase": True, "requireIntention": True,
                "challengePhrase": "I visit {domain} on purpose", "pauseMedia": True,
                "hapticFeedback": False, "tabBlurResetSec": 30,
            },
        }
        evaluation.update(overrides)
        self.page.evaluate("value => window.evaluation = value", evaluation)
        self.page.add_script_tag(path=str(EXTENSION / "overlay/overlay.js"))

    def unlock_inputs(self):
        self.overlay.locator("#challenge-input").wait_for(state="visible")


class OverlayTests(OverlayHarness, unittest.TestCase):
    def test_disabled_gates_allow_entry_without_inputs(self):
        self.load(settings={'requireChallengePhrase': False, 'requireIntention': False})
        proceed = self.overlay.locator('#btn-proceed')
        proceed.wait_for(state='visible')
        self.assertEqual(self.overlay.locator('input').count(), 0)
        self.assertTrue(proceed.is_enabled())
        proceed.click()
        self.assertEqual(self.page.locator('#onesec-gfw-root').count(), 0)

    def test_intention_only_gate_works_without_challenge(self):
        self.load(settings={'requireChallengePhrase': False, 'requireIntention': True})
        self.overlay.locator('#intention-input').wait_for(state='visible')
        self.assertEqual(self.overlay.locator('#challenge-input').count(), 0)
        self.assertTrue(self.overlay.locator('#btn-proceed').is_disabled())
        self.overlay.locator('#intention-input').fill('Research for work')
        self.assertTrue(self.overlay.locator('#btn-proceed').is_enabled())

    def test_settings_markup_is_displayed_as_literal_text(self):
        payload = '<img src=x onerror="alert(1)"> & <b>work</b>'
        self.load(settings={
            'phrases': [payload], 'challengePhrase': payload,
            'requireChallengePhrase': True, 'pauseMedia': False,
        })
        self.assertEqual(self.overlay.locator('h1').text_content(), payload)
        self.assertEqual(self.overlay.locator('.phrase-target').text_content(), payload)
        self.assertEqual(self.overlay.locator('img, b').count(), 0)

    def test_schedule_name_is_displayed_as_literal_text(self):
        payload = '<img src=x> & <b>Focus</b>'
        self.load(mode='hard_block', scheduleName=payload)
        self.assertIn(payload, self.overlay.locator('h1').text_content())
        self.assertEqual(self.overlay.locator('img, b').count(), 0)

    def test_hud_treats_intention_as_text_and_keeps_its_nodes(self):
        payload = '<img src=x onerror="alert(1)"> & <b>work</b>'
        self.page.clock.install()
        self.load(shouldIntervene=False, hasActivePass=True,
                  passUntil=self.page.evaluate('Date.now() + 60000'), intention=payload)
        hud = self.page.locator('#onesec-gfw-hud')
        self.assertEqual(hud.locator('span').text_content(), payload)
        self.assertEqual(hud.locator('img, b').count(), 0)
        hud.locator('strong').evaluate('el => window.originalTimeNode = el')
        before = hud.locator('strong').text_content()
        self.page.clock.fast_forward(1000)
        self.assertTrue(hud.locator('strong').evaluate('el => el === window.originalTimeNode'))
        self.assertNotEqual(hud.locator('strong').text_content(), before)

    def test_userscript_phrase_is_displayed_as_literal_text(self):
        payload = '<img src=x onerror="alert(1)"> & <b>work</b>'
        source = (EXTENSION / 'onesec-gfw.user.js').read_text()
        source = source.replace('"domains": [', '"domains": ["example.com",', 1)
        source = re.sub(r'"phrases": \[.*?\]',
                        lambda _: '"phrases": ' + json.dumps([payload]), source, count=1, flags=re.S)
        self.page.add_script_tag(content=source)
        root = self.page.locator('#onesec-userscript-root')
        self.assertEqual(root.locator('h1').text_content(), payload)
        self.assertEqual(root.locator('img, b').count(), 0)

    def test_site_shortcuts_cannot_truncate_phrase_or_intention(self):
        # A page sees the shadow host as event.target, so its input exemption fails.
        self.page.evaluate("""() => document.addEventListener('keydown', event => {
          if (event.target.tagName !== 'INPUT' && event.key.length === 1) {
            event.preventDefault();
          }
        })""")
        self.load()
        self.unlock_inputs()
        self.overlay.locator("#challenge-input").press_sequentially(CHALLENGE)
        self.overlay.locator("#intention-input").press_sequentially("Research for work")
        self.assertEqual(self.overlay.locator("#challenge-input").input_value(), CHALLENGE)
        self.assertEqual(self.overlay.locator("#intention-input").input_value(), "Research for work")
        self.assertTrue(self.overlay.locator("#btn-proceed").is_enabled())

    def test_capture_handlers_cannot_steal_input_after_two_characters(self):
        self.page.evaluate("""() => {
          window.pageKeys = 0;
          window.addEventListener('keydown', event => {
            if (event.key.length === 1 && ++pageKeys > 2) event.preventDefault();
          }, true);
        }""")
        self.load()
        self.unlock_inputs()
        self.overlay.locator("#challenge-input").press_sequentially(CHALLENGE)
        self.assertEqual(self.overlay.locator("#challenge-input").input_value(), CHALLENGE)
        self.assertEqual(self.page.evaluate("pageKeys"), 0)

    def test_media_pause_is_event_driven_and_stops_after_unlock(self):
        self.load()
        self.unlock_inputs()
        self.page.wait_for_timeout(1200)
        self.assertEqual(self.page.evaluate("metrics.scans"), 1)
        self.page.evaluate("""() => {
          window.pauses = 0;
          const media = document.querySelector('video');
          Object.defineProperty(media, 'paused', { get: () => false });
          media.pause = () => window.pauses++;
          media.dispatchEvent(new Event('play'));
        }""")
        self.assertEqual(self.page.evaluate("window.pauses"), 1)
        self.overlay.locator("#challenge-input").fill(CHALLENGE)
        self.overlay.locator("#intention-input").fill("Research for work")
        self.overlay.locator("#btn-proceed").click()
        self.page.evaluate("document.querySelector('video').dispatchEvent(new Event('play'))")
        self.assertEqual(self.page.evaluate("window.pauses"), 1)

    def test_waiting_for_input_does_not_keep_rendering_canvas(self):
        self.load()
        self.unlock_inputs()
        self.assertEqual(self.overlay.locator('#ambient').evaluate("el => el.getAnimations().length"), 0)
        before = self.page.evaluate("metrics.draws")
        self.page.wait_for_timeout(500)
        self.assertEqual(self.page.evaluate("metrics.draws"), before)

    def test_unprotected_page_has_no_periodic_polling(self):
        self.load(shouldIntervene=False)
        self.assertEqual(self.page.evaluate("metrics.intervals"), 0)

    def test_same_document_navigation_is_checked_once_per_new_url(self):
        self.load(shouldIntervene=False)
        self.page.evaluate("""() => {
          history.pushState({}, '', '/new-page');
          window.onExtensionMessage?.({ type: 'PAGE_URL_CHANGED' });
          window.onExtensionMessage?.({ type: 'PAGE_URL_CHANGED' });
        }""")
        self.assertEqual(self.page.evaluate("metrics.messages.length"), 2)

    def test_outdated_evaluation_cannot_replace_newer_page_decision(self):
        self.page.evaluate("""() => {
          window.replies = [];
          chrome.runtime.sendMessage = (message, callback) => replies.push(callback);
        }""")
        self.load()
        self.page.evaluate("""() => {
          history.pushState({}, '', '/new-page');
          window.onExtensionMessage?.({ type: 'PAGE_URL_CHANGED' });
          replies.at(-1)({ shouldIntervene: false });
          replies[0](evaluation);
        }""")
        self.assertEqual(self.page.locator("#onesec-gfw-root").count(), 0)

    def test_hard_block_has_no_animation_or_polling(self):
        self.load(mode="hard_block")
        self.page.wait_for_timeout(300)
        self.assertEqual(self.page.evaluate("metrics.draws"), 0)
        self.assertEqual(self.page.evaluate("metrics.intervals"), 0)
        self.assertEqual(self.overlay.locator('#ambient').evaluate("el => el.getAnimations().length"), 0)

    def test_overlay_has_zero_animations_and_uses_nord_theme(self):
        self.load(waitSec=20)
        state = self.overlay.locator('#ov-wrap').evaluate("""wrap => {
          const allAnims = Array.from(wrap.querySelectorAll('*'))
            .reduce((sum, el) => sum + el.getAnimations().length, wrap.getAnimations().length);
          return {
            bg: getComputedStyle(wrap).backgroundColor,
            cardBg: getComputedStyle(wrap.querySelector('.card-wrap')).backgroundColor,
            allAnims,
          };
        }""")
        self.assertEqual(state['bg'], 'rgb(46, 52, 64)')
        self.assertEqual(state['cardBg'], 'rgb(59, 66, 82)')
        self.assertEqual(state['allAnims'], 0)

    def test_paste_is_still_blocked(self):
        self.load()
        self.unlock_inputs()
        prevented = self.overlay.locator("#challenge-input").evaluate("""input => {
          const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
          input.dispatchEvent(event);
          return event.defaultPrevented;
        }""")
        self.assertTrue(prevented)

    def test_overlay_suspends_underlying_page_and_restores_scroll_on_unlock(self):
        self.page.evaluate("""() => {
          const tall = document.createElement('div');
          tall.style.height = '3000px';
          document.body.appendChild(tall);
          window.scrollTo(0, 640);
        }""")
        self.load(settings={'requireChallengePhrase': False, 'requireIntention': False, 'pauseMedia': False})
        self.assertEqual(self.page.evaluate("getComputedStyle(document.body).contentVisibility"), "hidden")
        self.assertEqual(self.page.evaluate("getComputedStyle(document.documentElement).overflow"), "hidden")
        self.overlay.locator('#btn-proceed').wait_for(state='visible')
        self.overlay.locator('#btn-proceed').click()
        self.assertEqual(self.page.locator('#onesec-gfw-root').count(), 0)
        self.assertEqual(self.page.evaluate("getComputedStyle(document.body).contentVisibility"), "visible")
        self.assertAlmostEqual(self.page.evaluate("window.scrollY"), 640, delta=2)

    def test_ring_animation_stops_when_inputs_unlock(self):
        self.load(waitSec=1)
        self.unlock_inputs()
        self.assertEqual(self.overlay.locator('#ambient').evaluate("el => el.getAnimations().length"), 0)
        self.assertEqual(self.overlay.locator('#ring').evaluate("el => el.getAnimations().length"), 0)
        self.assertTrue(self.overlay.locator('#ring').evaluate("el => el.classList.contains('idle')"))

    def test_hud_avoids_backdrop_filter_and_pauses_interval_when_hidden(self):
        self.page.clock.install()
        self.load(shouldIntervene=False, hasActivePass=True,
                  passUntil=self.page.evaluate('Date.now() + 60000'), intention='Work')
        hud = self.page.locator('#onesec-gfw-hud')
        self.assertEqual(hud.evaluate("el => getComputedStyle(el).backdropFilter"), "none")
        self.page.evaluate("""() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        before_hidden = hud.locator('strong').text_content()
        self.page.clock.fast_forward(5000)
        self.assertEqual(hud.locator('strong').text_content(), before_hidden)
        self.page.evaluate("""() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: false });
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        self.assertNotEqual(hud.locator('strong').text_content(), before_hidden)

    def test_intention_rejects_digits_repeated_chars_and_two_char_spam(self):
        self.load(settings={'requireChallengePhrase': False, 'requireIntention': True, 'pauseMedia': False})
        intention = self.overlay.locator('#intention-input')
        proceed = self.overlay.locator('#btn-proceed')
        status = self.overlay.locator('#int-status')
        intention.wait_for(state='visible')

        spam_samples = [
            '11111111',
            '12345678',
            '12121212',
            'аб аб аб',
            'aaaaaaaa',
            'ааааааабв',
            '111111аб',
            'абвгабвг',
        ]
        for sample in spam_samples:
            with self.subTest(sample=sample):
                intention.fill(sample)
                self.assertTrue(proceed.is_disabled(), f'Spam intention {sample!r} must be rejected')
                self.assertEqual(status.text_content(), 'Нужны осмысленные слова')

        for valid in ('Посмотреть доклад', 'Research for work'):
            with self.subTest(valid=valid):
                intention.fill(valid)
                self.assertTrue(proceed.is_enabled(), f'Real intention {valid!r} must be accepted')

    def test_youtube_shorts_are_hidden_via_css_without_polling(self):
        self.page.route("https://www.youtube.com/**", lambda route: route.fulfill(
            content_type="text/html",
            body=(
                '<html><body>'
                '<ytd-reel-shelf-renderer id="shorts-shelf">Shorts</ytd-reel-shelf-renderer>'
                '<ytd-rich-shelf-renderer is-shorts id="rich-shorts">Rich Shorts</ytd-rich-shelf-renderer>'
                '<ytd-guide-entry-renderer id="shorts-nav"><a title="Shorts" href="/shorts/">Shorts</a></ytd-guide-entry-renderer>'
                '<ytd-video-renderer id="normal-video"><a href="/watch?v=123">Regular Video</a></ytd-video-renderer>'
                '</body></html>'
            )
        ))
        self.page.goto("https://www.youtube.com/")
        self.page.evaluate("""() => {
          window.metrics = { intervals: 0 };
          const interval = window.setInterval;
          window.setInterval = (...args) => { metrics.intervals++; return interval(...args); };
          window.storageListeners = [];
          window.chrome = {
            runtime: {
              onMessage: { addListener() {} },
              sendMessage(msg, cb) {
                if (msg.type === 'EVALUATE_SITE') {
                  cb({ shouldIntervene: false, hideYoutubeShorts: true });
                }
              }
            },
            storage: {
              onChanged: { addListener(fn) { window.storageListeners.push(fn); } }
            }
          };
        }""")
        self.page.add_script_tag(path=str(EXTENSION / "overlay/overlay.js"))
        visibility = self.page.evaluate("""() => ({
          shelf: getComputedStyle(document.getElementById('shorts-shelf')).display,
          rich: getComputedStyle(document.getElementById('rich-shorts')).display,
          nav: getComputedStyle(document.getElementById('shorts-nav')).display,
          normal: getComputedStyle(document.getElementById('normal-video')).display,
          intervals: window.metrics.intervals,
        })""")
        self.assertEqual(visibility['shelf'], 'none')
        self.assertEqual(visibility['rich'], 'none')
        self.assertEqual(visibility['nav'], 'none')
        self.assertNotEqual(visibility['normal'], 'none')
        self.assertEqual(visibility['intervals'], 0)

        # Live toggle off restores Shorts without page reload
        self.page.evaluate("""() => {
          for (const fn of window.storageListeners) {
            fn({ settings: { newValue: { hideYoutubeShorts: false } } }, 'local');
          }
        }""")
        self.assertNotEqual(
            self.page.evaluate("getComputedStyle(document.getElementById('shorts-shelf')).display"),
            'none'
        )

    def test_youtube_shorts_url_redirects_to_standard_watch_player(self):
        self.page.route("https://www.youtube.com/**", lambda route: route.fulfill(
            content_type="text/html",
            body='<html><body>YouTube</body></html>'
        ))
        self.page.goto("https://www.youtube.com/shorts/dQw4w9WgXcQ")
        self.page.evaluate("""() => {
          window.chrome = {
            runtime: {
              onMessage: { addListener() {} },
              sendMessage(msg, cb) {
                if (msg.type === 'EVALUATE_SITE') {
                  cb({ shouldIntervene: false, hideYoutubeShorts: true });
                }
              }
            }
          };
        }""")
        self.page.add_script_tag(path=str(EXTENSION / "overlay/overlay.js"))
        self.page.wait_for_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        self.assertEqual(self.page.url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ")

    def test_switching_tabs_before_pass_expires_does_not_trigger_new_check(self):
        self.page.clock.install()
        self.load(
            shouldIntervene=False,
            hasActivePass=True,
            domainKey="example.com",
            passUntil=self.page.evaluate("Date.now() + 60000"),
            intention="Work",
        )
        # Simulate switching away for 45s (longer than legacy tabBlurResetSec=30,
        # but pass still has 15s remaining) and switching back.
        self.page.evaluate("""() => {
          window.evaluation = {
            shouldIntervene: true,
            domainKey: 'example.com',
            waitSec: 10,
            settings: { requireChallengePhrase: false, requireIntention: false, pauseMedia: false }
          };
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        self.page.clock.fast_forward(45000)
        self.page.evaluate("""() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: false });
          Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        self.assertEqual(self.page.locator("#onesec-gfw-root").count(), 0)
        self.assertEqual(self.page.locator("#onesec-gfw-hud").count(), 1)
        forced = self.page.evaluate("metrics.messages.filter(m => m.forceReintervene).length")
        self.assertEqual(forced, 0)

        # Once the remaining 15s actually expire, re-intervention must trigger.
        self.page.clock.fast_forward(16000)
        self.assertEqual(self.page.locator("#onesec-gfw-root").count(), 1)

    def test_desktop_popup_keeps_full_width_under_narrow_initial_viewport(self):
        self.page.route('**/*.js', lambda route: route.fulfill(
            content_type='application/javascript', body=''))
        self.page.set_viewport_size({"width": 100, "height": 600})
        self.page.set_content((EXTENSION / "popup/popup.html").read_text())
        width = self.page.evaluate("document.body.getBoundingClientRect().width")
        self.assertGreaterEqual(width, 350)

    def test_typing_speed_mode_starts_timer_on_first_char_and_enforces_cpm(self):
        self.page.clock.install()
        sample = "Спокойный фокус важнее бесконечной ленты прямо сейчас."
        self.load(
            waitSec=1,
            typingText=sample,
            settings={
                "requireChallengePhrase": False,
                "requireIntention": True,
                "unlockMode": "typing_speed",
                "typingMinCpm": 60,
                "pauseMedia": False,
                "hapticFeedback": False,
            },
        )
        self.page.clock.fast_forward(1000)
        typing_input = self.overlay.locator("#typing-input")
        proceed = self.overlay.locator("#btn-proceed")
        retry = self.overlay.locator("#typing-retry-btn")
        typing_input.wait_for(state="visible")
        self.assertEqual(self.overlay.locator("#intention-gate").count(), 0)
        self.assertTrue(proceed.is_disabled())

        # Paste must be blocked
        prevented = typing_input.evaluate("""input => {
          const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
          input.dispatchEvent(event);
          return event.defaultPrevented;
        }""")
        self.assertTrue(prevented)

        # Waiting 30s BEFORE the first character must not penalize speed
        self.page.clock.fast_forward(30000)
        typing_input.fill(sample[0])
        # Finish too slowly: 54 chars in 90s => 36 cpm < 60 cpm
        self.page.clock.fast_forward(90000)
        typing_input.fill(sample)
        self.assertTrue(proceed.is_disabled())
        self.assertTrue(retry.is_visible())

        # Retry and finish fast: 54 chars in 10s => 324 cpm >= 60 cpm
        retry.click()
        self.assertEqual(typing_input.input_value(), "")
        typing_input.fill(sample[0])
        self.page.clock.fast_forward(10000)
        typing_input.fill(sample)
        self.assertTrue(proceed.is_enabled())

    def test_typing_master_mode_fails_immediately_on_first_error_and_allows_clean_retry(self):
        self.page.clock.install()
        sample = "Осознанный выбор сильнее импульса всегда."
        self.load(
            waitSec=1,
            typingText=sample,
            settings={
                "requireChallengePhrase": False,
                "requireIntention": True,
                "unlockMode": "typing_master",
                "typingMinCpm": 40,
                "pauseMedia": False,
                "hapticFeedback": False,
            },
        )
        self.page.clock.fast_forward(1000)
        typing_input = self.overlay.locator("#typing-input")
        proceed = self.overlay.locator("#btn-proceed")
        retry = self.overlay.locator("#typing-retry-btn")
        typing_input.wait_for(state="visible")
        self.assertEqual(self.overlay.locator("#typing-master-tag").count(), 1)

        # One mistyped character immediately fails Master mode
        typing_input.fill("Оса")
        self.assertTrue(typing_input.is_disabled())
        self.assertTrue(retry.is_visible())
        self.assertTrue(proceed.is_disabled())

        # Retry cleanly with zero errors at fast speed -> unlocks
        retry.click()
        self.assertTrue(typing_input.is_enabled())
        typing_input.fill(sample[0])
        self.page.clock.fast_forward(10000)
        typing_input.fill(sample)
        self.assertTrue(proceed.is_enabled())

    def test_options_page_manages_domains_typing_mode_backoff_and_schedule(self):
        self.page.route("https://options.local/options.html", lambda route: route.fulfill(
            content_type="text/html",
            body=(EXTENSION / "options/options.html").read_text(),
        ))
        self.page.route("https://options.local/options.js", lambda route: route.fulfill(
            content_type="application/javascript",
            body=(
                "(() => { window.savedPayload = null;"
                "const chrome = { storage: { local: {"
                "  get(_k, cb) { cb({ settings: { domains: ['youtube.com'], baseDelay: 10, backoffMode: 'exponential', growthPercent: 25 }, stats: { savedCount: 4, enteredCount: 1, savedMinutes: 40 } }); },"
                "  set(u, cb) { window.savedPayload = u; if (cb) cb(); }"
                "} } };\n"
                + (EXTENSION / "options/options.js").read_text()
                + "\n})();"
            ),
        ))
        self.page.goto("https://options.local/options.html")
        self.assertEqual(self.page.locator("#statResistance").text_content(), "80%")

        # Add custom domain and preset
        self.page.locator("#newDomainInput").fill("https://www.Example.org/feed")
        self.page.locator("#addDomainBtn").click()
        self.assertIn("example.org", self.page.locator("#domainChips").text_content())

        # Select Master mode and 120 CPM preset
        self.page.locator('.mode-card[data-mode="typing_master"]').click()
        self.page.locator('.cpm-preset[data-cpm="120"]').click()

        # Enable Hard Block schedule and toggle Saturday
        self.page.locator('label[for="schedEnabled"]').click()
        self.page.locator('.day-btn[data-day="6"]').click()

        # Verify live backoff preview updates
        self.page.locator("#baseDelay").fill("20")
        self.assertIn("20с →", self.page.locator("#backoffPreview").text_content())

        self.page.locator("#saveBtn").click()
        saved = self.page.evaluate("window.savedPayload.settings")
        self.assertIn("example.org", saved["domains"])
        self.assertEqual(saved["unlockMode"], "typing_master")
        self.assertEqual(saved["typingMinCpm"], 120)
        self.assertTrue(saved["schedules"][0]["enabled"])
        self.assertIn(6, saved["schedules"][0]["days"])

    def test_challenge_phrase_rotates_without_consecutive_repeat(self):
        pool = ['Фраза раз для {domain}', 'Фраза два для {domain}', 'Фраза три для {domain}']
        self.load(settings={
            'requireChallengePhrase': True,
            'requireIntention': False,
            'challengePhrases': pool,
            'pauseMedia': False,
        })
        seen = []
        for idx in range(6):
            phrase = self.overlay.locator('.phrase-target').text_content()
            if seen:
                self.assertNotEqual(phrase, seen[-1], 'Consecutive interventions must use a different challenge phrase')
            seen.append(phrase)
            self.page.evaluate(f"""() => {{
              document.getElementById('onesec-gfw-root')?.remove();
              history.pushState({{}}, '', '/step-{idx}');
              window.onExtensionMessage?.({{ type: 'PAGE_URL_CHANGED' }});
            }}""")
            self.overlay.locator('.phrase-target').wait_for(state='visible')
        self.assertGreaterEqual(len(set(seen)), 2)

    def test_gibberish_mode_allows_slow_typing_and_backspace_recovery(self):
        self.page.clock.install()
        self.load(
            waitSec=1,
            settings={
                "requireChallengePhrase": False,
                "requireIntention": True,
                "unlockMode": "gibberish_all",
                "gibberishLength": 36,
                "gibberishGrouped": True,
                "pauseMedia": False,
                "hapticFeedback": False,
            },
        )
        self.page.clock.fast_forward(1000)
        typing_input = self.overlay.locator("#typing-input")
        proceed = self.overlay.locator("#btn-proceed")
        status = self.overlay.locator("#typing-status")
        display = self.overlay.locator("#typing-display")
        typing_input.wait_for(state="visible")

        self.assertEqual(self.overlay.locator("#typing-master-tag").count(), 0)
        self.assertIn("Без лимита скорости", self.overlay.locator("#typing-target").text_content())
        expected = display.text_content()
        self.assertEqual(len(expected), 36)
        self.assertRegex(expected, r"[а-я]")
        self.assertRegex(expected, r"[a-z]")
        self.assertRegex(expected, r"[0-9]")
        self.assertRegex(expected, r"[!@#$%^&*()\-_=+\[\]{};:,.?/]")

        # Paste must be blocked
        prevented = typing_input.evaluate("""input => {
          const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
          input.dispatchEvent(event);
          return event.defaultPrevented;
        }""")
        self.assertTrue(prevented)

        # Typing a mismatch flags error but keeps input enabled for Backspace recovery
        wrong_char = "я" if expected[0] != "я" else "a"
        typing_input.fill(wrong_char)
        self.assertTrue(typing_input.is_enabled())
        self.assertEqual(status.text_content(), "Ошибки: 1")
        self.assertFalse(self.overlay.locator("#typing-retry-btn").is_visible())
        self.assertTrue(proceed.is_disabled())

        # Even after 2 minutes (no CPM penalty), fixing and typing exact string unlocks
        self.page.clock.fast_forward(120000)
        typing_input.fill(expected)
        self.assertEqual(status.text_content(), "Готово · 0 ошибок")
        self.assertTrue(proceed.is_enabled())
        proceed.click()
        self.assertEqual(self.page.locator("#onesec-gfw-hud span").text_content(), "Полный хаос")

    def test_options_page_configures_and_saves_gibberish_mode(self):
        self.page.route("https://options.local/options.html", lambda route: route.fulfill(
            content_type="text/html",
            body=(EXTENSION / "options/options.html").read_text(),
        ))
        self.page.route("https://options.local/options.js", lambda route: route.fulfill(
            content_type="application/javascript",
            body=(
                "(() => { window.savedPayload = null;"
                "const chrome = { storage: { local: {"
                "  get(_k, cb) { cb({ settings: { domains: ['youtube.com'] }, stats: {} }); },"
                "  set(u, cb) { window.savedPayload = u; if (cb) cb(); }"
                "} } };\n"
                + (EXTENSION / "options/options.js").read_text()
                + "\n})();"
            ),
        ))
        self.page.goto("https://options.local/options.html")

        for mode in (
            "gibberish_ru",
            "gibberish_en",
            "gibberish_ru_en",
            "gibberish_digits",
            "gibberish_special",
            "gibberish_all",
        ):
            self.page.locator(f'.mode-card[data-mode="{mode}"]').click()
            self.assertTrue(self.page.locator("#gibberishConfigWrap").is_visible())
            self.assertFalse(self.page.locator("#typingConfigWrap").is_visible())
            self.assertFalse(self.page.locator("#intentionConfigWrap").is_visible())

        self.page.locator('.mode-card[data-mode="gibberish_digits"]').click()
        self.page.locator('.gibberish-len-preset[data-len="60"]').click()
        self.page.locator('label[for="gibberishGrouped"]').click()
        preview_text = self.page.locator("#gibberishPreview").text_content()
        self.assertIn("Пример (60 симв.):", preview_text)

        self.page.locator("#saveBtn").click()
        saved = self.page.evaluate("window.savedPayload.settings")
        self.assertEqual(saved["unlockMode"], "gibberish_digits")
        self.assertEqual(saved["gibberishLength"], 60)
        self.assertFalse(saved["gibberishGrouped"])


if __name__ == "__main__":
    unittest.main()
