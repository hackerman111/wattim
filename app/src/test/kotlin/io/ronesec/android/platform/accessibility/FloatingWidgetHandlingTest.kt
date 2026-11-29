package io.ronesec.android.platform.accessibility

import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityWindowInfo
import io.ronesec.domain.protection.ProtectionEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Verifies handling of another app's floating widgets (PiP, non-focusable overlays,
 * focused bubbles/translators/recorders, detached overlays) without breaking split-screen,
 * fullscreen app transitions under persistent widgets, or freeform anti-bypass for protected targets.
 */
class FloatingWidgetHandlingTest {

    private val displayWidth = 1080
    private val displayHeight = 2400

    private val fullscreenApp = WindowSnapshot(
        id = 10,
        type = AccessibilityWindowInfo.TYPE_APPLICATION,
        layer = 1,
        bounds = WindowBounds(0, 80, 1080, 2280),
        isActive = true,
        isFocused = true,
        hasParent = false
    )

    @Test
    fun pictureInPictureWindow_isClassifiedAsFloatingWidgetAndFiltered() {
        val pipWindow = WindowSnapshot(
            id = 20,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 3,
            bounds = WindowBounds(560, 1500, 1040, 1800),
            isActive = true,
            isFocused = true,
            hasParent = false,
            isInPictureInPictureMode = true
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = pipWindow.id,
            eventClassName = "com.google.android.apps.youtube.app.watchwhile.WatchWhileActivity",
            isProtectedTarget = true,
            windows = listOf(fullscreenApp, pipWindow),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue(classification.isFloatingWidgetWindow)

        val tracker = ForegroundTracker(ownPackageName = "io.ronesec.android")
        val result = tracker.normalizeEvent(
            RawAccessibilityPayload(
                eventType = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
                packageName = "com.google.android.youtube",
                className = "com.google.android.apps.youtube.app.watchwhile.WatchWhileActivity",
                uptimeMs = 1000L,
                isFloatingWidgetWindow = classification.isFloatingWidgetWindow
            )
        )
        assertNull("PiP window must not hijack foreground state", result)
    }

    @Test
    fun nonActiveFloatingOverlayUpdatingInPlace_isFiltered() {
        val floatingClock = WindowSnapshot(
            id = 21,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 4,
            bounds = WindowBounds(700, 200, 1040, 340),
            isActive = false,
            isFocused = false,
            hasParent = false
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = floatingClock.id,
            eventClassName = "android.widget.FrameLayout",
            isProtectedTarget = false,
            windows = listOf(fullscreenApp, floatingClock),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue(classification.isFloatingWidgetWindow)
    }

    @Test
    fun focusedFloatingWidgetOfAnotherApp_overlappingFullscreenApp_isFiltered() {
        val unfocusedUnderlying = fullscreenApp.copy(isActive = false, isFocused = false)
        val focusedTranslator = WindowSnapshot(
            id = 22,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 5,
            bounds = WindowBounds(120, 500, 960, 1050),
            isActive = true,
            isFocused = true,
            hasParent = false
        )

        val viewClassification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = focusedTranslator.id,
            eventClassName = "android.widget.LinearLayout",
            isProtectedTarget = false,
            windows = listOf(unfocusedUnderlying, focusedTranslator),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue("Focused floating view overlay must be filtered", viewClassification.isFloatingWidgetWindow)

        val activityClassification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = focusedTranslator.id,
            eventClassName = "com.example.translator.BubbleActivity",
            isProtectedTarget = false,
            windows = listOf(unfocusedUnderlying, focusedTranslator),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue("Focused non-target floating Activity must be filtered", activityClassification.isFloatingWidgetWindow)
    }

    @Test
    fun protectedTargetInFreeformPopUpActivity_isNotFiltered_preventingBypass() {
        val unfocusedUnderlying = fullscreenApp.copy(isActive = false, isFocused = false)
        val protectedFreeform = WindowSnapshot(
            id = 23,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 4,
            bounds = WindowBounds(140, 400, 940, 1500),
            isActive = true,
            isFocused = true,
            hasParent = false
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = protectedFreeform.id,
            eventClassName = "com.instagram.mainactivity.InstagramMainActivity",
            isProtectedTarget = true,
            windows = listOf(unfocusedUnderlying, protectedFreeform),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertFalse(
            "Protected target opened as a freeform Activity must still trigger protection",
            classification.isFloatingWidgetWindow
        )
    }

    @Test
    fun protectedTargetNonActivityOverlayBubble_isFiltered() {
        val unfocusedUnderlying = fullscreenApp.copy(isActive = false, isFocused = false)
        val telegramCallBubble = WindowSnapshot(
            id = 24,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 4,
            bounds = WindowBounds(840, 600, 1040, 800),
            isActive = true,
            isFocused = true,
            hasParent = false
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = telegramCallBubble.id,
            eventClassName = "android.widget.FrameLayout",
            isProtectedTarget = true,
            windows = listOf(unfocusedUnderlying, telegramCallBubble),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue(
            "Non-Activity floating bubble from a protected package must be filtered",
            classification.isFloatingWidgetWindow
        )
    }

    @Test
    fun splitScreenApps_areNotMisclassifiedAsFloatingWidgets() {
        val topApp = WindowSnapshot(
            id = 30,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 1,
            bounds = WindowBounds(0, 80, 1080, 1180),
            isActive = false,
            isFocused = false,
            hasParent = false
        )
        val bottomApp = WindowSnapshot(
            id = 31,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 2,
            bounds = WindowBounds(0, 1200, 1080, 2280),
            isActive = true,
            isFocused = true,
            hasParent = false
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = bottomApp.id,
            eventClassName = "com.example.browser.MainActivity",
            isProtectedTarget = false,
            windows = listOf(topApp, bottomApp),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertFalse("Split-screen window must not be classified as floating", classification.isFloatingWidgetWindow)
    }

    @Test
    fun tinyFloatingPillDockedNearStatusBar_isClassifiedAsFloating() {
        val unfocusedUnderlying = fullscreenApp.copy(isActive = false, isFocused = false)
        val statusBarRecorderPill = WindowSnapshot(
            id = 25,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 6,
            bounds = WindowBounds(380, 10, 700, 76),
            isActive = true,
            isFocused = true,
            hasParent = false
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = statusBarRecorderPill.id,
            eventClassName = "android.widget.LinearLayout",
            isProtectedTarget = false,
            windows = listOf(unfocusedUnderlying, statusBarRecorderPill),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue(classification.isFloatingWidgetWindow)
    }

    @Test
    fun detachedOverlayMissingFromWindowList_withGenericContainerClass_isFiltered() {
        val tracker = ForegroundTracker(
            ownPackageName = "io.ronesec.android",
            protectedTargetProvider = { it == "com.instagram.android" }
        )

        // Establish active protected foreground app first
        val first = tracker.normalizeEvent(
            RawAccessibilityPayload(
                eventType = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
                packageName = "com.instagram.android",
                className = "com.instagram.mainactivity.InstagramMainActivity",
                uptimeMs = 1000L
            )
        )
        assertNotNull(first)

        // Detached overlay from another app is absent from service.windows
        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = -1,
            eventClassName = "android.widget.FrameLayout",
            isProtectedTarget = false,
            windows = listOf(fullscreenApp),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertTrue(classification.isWindowMissingFromHierarchy)
        assertTrue(classification.hasUnderlyingPrimaryAppWindow)

        val detachedOverlay = tracker.normalizeEvent(
            RawAccessibilityPayload(
                eventType = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
                packageName = "com.floating.widget",
                className = "android.widget.FrameLayout",
                uptimeMs = 1100L,
                isWindowMissingFromHierarchy = classification.isWindowMissingFromHierarchy,
                hasUnderlyingPrimaryAppWindow = classification.hasUnderlyingPrimaryAppWindow
            )
        )
        assertNull("Detached non-interactive floating widget must not replace foreground", detachedOverlay)
        assertEquals("com.instagram.android", tracker.lastPackage)
    }

    @Test
    fun realFullscreenSwitchUnderPersistentFloatingWidget_isStillDetected() {
        val persistentWidget = WindowSnapshot(
            id = 40,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 5,
            bounds = WindowBounds(880, 700, 1060, 880),
            isActive = false,
            isFocused = false,
            hasParent = false
        )
        val newFullscreenApp = WindowSnapshot(
            id = 41,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 2,
            bounds = WindowBounds(0, 80, 1080, 2280),
            isActive = true,
            isFocused = true,
            hasParent = false
        )

        val classification = WindowHierarchyClassifier.classifyEventWindow(
            eventWindowId = newFullscreenApp.id,
            eventClassName = "com.android.chrome.Main",
            isProtectedTarget = false,
            windows = listOf(newFullscreenApp, persistentWidget),
            displayWidth = displayWidth,
            displayHeight = displayHeight
        )
        assertFalse(classification.isFloatingWidgetWindow)

        val tracker = ForegroundTracker(ownPackageName = "io.ronesec.android")
        val candidate = tracker.normalizeEvent(
            RawAccessibilityPayload(
                eventType = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
                packageName = "com.android.chrome",
                className = "com.android.chrome.Main",
                uptimeMs = 2000L,
                isFloatingWidgetWindow = classification.isFloatingWidgetWindow
            )
        ) as? ProtectionEvent.ForegroundCandidate
        assertNotNull(candidate)
        assertEquals("com.android.chrome", candidate!!.packageName)
    }

    @Test
    fun resyncHelpers_ignoreFocusedFloatingWidgetAndResolveUnderlyingFullscreenApp() {
        val underlyingFullscreen = fullscreenApp.copy(isActive = false, isFocused = false)
        val focusedBubble = WindowSnapshot(
            id = 50,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 5,
            bounds = WindowBounds(860, 600, 1060, 800),
            isActive = true,
            isFocused = true,
            hasParent = false
        )
        val pip = WindowSnapshot(
            id = 51,
            type = AccessibilityWindowInfo.TYPE_APPLICATION,
            layer = 4,
            bounds = WindowBounds(560, 1500, 1040, 1800),
            isActive = false,
            isFocused = false,
            hasParent = false,
            isInPictureInPictureMode = true
        )
        val windows = listOf(underlyingFullscreen, pip, focusedBubble)

        assertTrue(
            "Focused floating bubble must be detected as non-primary",
            WindowHierarchyClassifier.isNonPrimaryWindow(focusedBubble.id, windows, displayWidth, displayHeight)
        )
        assertTrue(
            "PiP must be detected as non-primary",
            WindowHierarchyClassifier.isNonPrimaryWindow(pip.id, windows, displayWidth, displayHeight)
        )
        assertFalse(
            "Underlying fullscreen app must remain primary",
            WindowHierarchyClassifier.isNonPrimaryWindow(underlyingFullscreen.id, windows, displayWidth, displayHeight)
        )

        val resolved = WindowHierarchyClassifier.resolvePrimaryApplicationWindow(windows, displayWidth, displayHeight)
        assertNotNull(resolved)
        assertEquals(underlyingFullscreen.id, resolved!!.id)
    }

    @Test
    fun foregroundTracker_filtersFloatingWidgetViewClasses_butAllowsActivities() {
        val tracker = ForegroundTracker(ownPackageName = "io.ronesec.android")

        val floatingClasses = listOf(
            "com.example.app.FloatBallView",
            "com.example.app.FloatingTranslatorView",
            "com.example.chat.ChatHeadContainer",
            "com.example.video.PipWindowOverlay",
            "com.example.recorder.ScreenRecorderControl"
        )
        for ((index, cls) in floatingClasses.withIndex()) {
            val res = tracker.normalizeEvent(
                RawAccessibilityPayload(
                    eventType = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
                    packageName = "com.other.widget",
                    className = cls,
                    uptimeMs = 3000L + index
                )
            )
            assertNull("Floating class $cls must be filtered", res)
        }

        val realActivity = tracker.normalizeEvent(
            RawAccessibilityPayload(
                eventType = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
                packageName = "com.example.notes",
                className = "com.example.notes.FloatingNotesActivity",
                uptimeMs = 3100L
            )
        )
        assertNotNull("Explicit Activity class must not be filtered by class heuristics alone", realActivity)
    }
}
