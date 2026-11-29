package io.ronesec.android.platform.accessibility

import android.view.accessibility.AccessibilityWindowInfo

/**
 * Immutable screen-space bounds copied from an AccessibilityWindowInfo.
 */
data class WindowBounds(
    val left: Int,
    val top: Int,
    val right: Int,
    val bottom: Int
) {
    val width: Int get() = (right - left).coerceAtLeast(0)
    val height: Int get() = (bottom - top).coerceAtLeast(0)
    val area: Long get() = width.toLong() * height.toLong()

    fun intersectionArea(other: WindowBounds): Long {
        val ix = (minOf(right, other.right) - maxOf(left, other.left)).coerceAtLeast(0)
        val iy = (minOf(bottom, other.bottom) - maxOf(top, other.top)).coerceAtLeast(0)
        return ix.toLong() * iy.toLong()
    }
}

/**
 * Pure metadata snapshot of one Android interactive window.
 */
data class WindowSnapshot(
    val id: Int,
    val type: Int,
    val layer: Int,
    val bounds: WindowBounds,
    val isActive: Boolean,
    val isFocused: Boolean,
    val hasParent: Boolean,
    val isInPictureInPictureMode: Boolean = false
)

/**
 * Normalized window-hierarchy classification for an accessibility event.
 */
data class EventWindowClassification(
    val isImeWindow: Boolean = false,
    val isSystemWindow: Boolean = false,
    val isSubWindow: Boolean = false,
    val isFloatingWidgetWindow: Boolean = false,
    val isWindowMissingFromHierarchy: Boolean = false,
    val hasUnderlyingPrimaryAppWindow: Boolean = false
)

/**
 * Pure JVM classifier for distinguishing primary foreground application windows
 * from another app's floating widgets (PiP, non-focusable overlays, chat bubbles,
 * floating translators/calculators/recorders) without false positives on split-screen
 * or protected apps opened in freeform/pop-up mode.
 */
object WindowHierarchyClassifier {

    private const val FLOATING_OVERLAP_RATIO = 0.50
    private const val FLOATING_MAX_UNDERLYING_AREA_RATIO = 0.65
    private const val FLOATING_MAX_DISPLAY_AREA_RATIO = 0.60
    private const val TINY_WIDGET_MAX_DISPLAY_AREA_RATIO = 0.20
    private const val FULLSCREEN_APP_MIN_DISPLAY_AREA_RATIO = 0.65

    fun classifyEventWindow(
        eventWindowId: Int,
        eventClassName: String?,
        isProtectedTarget: Boolean,
        windows: List<WindowSnapshot>,
        displayWidth: Int,
        displayHeight: Int
    ): EventWindowClassification {
        if (windows.isEmpty()) {
            return EventWindowClassification()
        }

        val candidateApps = windows.filter(::isCandidatePrimaryAppWindow)
        val eventWindow = windows.firstOrNull { it.id == eventWindowId }
        val displayArea = displayWidth.coerceAtLeast(0).toLong() * displayHeight.coerceAtLeast(0).toLong()
        val nonFloatingPrimaryApps = candidateApps.filterNot {
            isFloatingOverUnderlyingApp(it, candidateApps, displayArea)
        }

        if (eventWindow == null) {
            val hasPrimary = nonFloatingPrimaryApps.any { it.isActive || it.isFocused } ||
                nonFloatingPrimaryApps.any { displayArea > 0L && it.bounds.area.toDouble() >= displayArea * 0.45 }
            return EventWindowClassification(
                isWindowMissingFromHierarchy = true,
                hasUnderlyingPrimaryAppWindow = hasPrimary
            )
        }

        if (eventWindow.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD) {
            return EventWindowClassification(isImeWindow = true)
        }
        if (eventWindow.type != AccessibilityWindowInfo.TYPE_APPLICATION) {
            return EventWindowClassification(isSystemWindow = true)
        }
        if (eventWindow.hasParent) {
            return EventWindowClassification(isSubWindow = true)
        }
        if (eventWindow.isInPictureInPictureMode) {
            return EventWindowClassification(
                isFloatingWidgetWindow = true,
                hasUnderlyingPrimaryAppWindow = nonFloatingPrimaryApps.isNotEmpty()
            )
        }

        val hasOtherActivePrimaryApp = nonFloatingPrimaryApps.any { other ->
            other.id != eventWindow.id && (other.isActive || other.isFocused)
        }
        // Non-active, non-focused window emitting events while another primary app window is active/focused
        // is an overlay/floating widget updating in place.
        if (!eventWindow.isActive && !eventWindow.isFocused && hasOtherActivePrimaryApp) {
            return EventWindowClassification(
                isFloatingWidgetWindow = true,
                hasUnderlyingPrimaryAppWindow = true
            )
        }

        val floatsOverPrimaryApp = isFloatingOverUnderlyingApp(
            candidate = eventWindow,
            primaryApps = candidateApps,
            displayArea = displayArea
        )

        if (floatsOverPrimaryApp) {
            val isExplicitActivity = !eventClassName.isNullOrBlank() && eventClassName.endsWith("Activity")
            // Do not allow opening a configured protected target in a freeform/pop-up Activity
            // to bypass protection. View-based overlays (non-Activity) and non-target floating
            // widgets/activities (translators, bubbles, calculators, recorders) are filtered.
            if (!isExplicitActivity || !isProtectedTarget) {
                return EventWindowClassification(
                    isFloatingWidgetWindow = true,
                    hasUnderlyingPrimaryAppWindow = true
                )
            }
        }

        return EventWindowClassification(
            hasUnderlyingPrimaryAppWindow = nonFloatingPrimaryApps.any { it.id != eventWindow.id }
        )
    }

    /**
     * Returns true when the given window ID in [windows] is not a primary foreground app window
     * (i.e. IME, system overlay, sub-window, PiP, or floating widget sitting over a larger app).
     */
    fun isNonPrimaryWindow(
        windowId: Int,
        windows: List<WindowSnapshot>,
        displayWidth: Int,
        displayHeight: Int
    ): Boolean {
        val window = windows.firstOrNull { it.id == windowId } ?: return false
        if (window.type != AccessibilityWindowInfo.TYPE_APPLICATION) return true
        if (window.hasParent || window.isInPictureInPictureMode) return true

        val candidateApps = windows.filter(::isCandidatePrimaryAppWindow)
        val displayArea = displayWidth.coerceAtLeast(0).toLong() * displayHeight.coerceAtLeast(0).toLong()
        if (isFloatingOverUnderlyingApp(window, candidateApps, displayArea)) {
            return true
        }
        val nonFloatingPrimaryApps = candidateApps.filterNot {
            isFloatingOverUnderlyingApp(it, candidateApps, displayArea)
        }
        return !window.isActive && !window.isFocused &&
            nonFloatingPrimaryApps.any { it.id != window.id && (it.isActive || it.isFocused) }
    }

    /**
     * Resolves the primary foreground application window for metadata resync when a floating
     * widget or PiP window may be on top of the screen.
     */
    fun resolvePrimaryApplicationWindow(
        windows: List<WindowSnapshot>,
        displayWidth: Int,
        displayHeight: Int
    ): WindowSnapshot? {
        val primaryApps = windows.filter(::isCandidatePrimaryAppWindow)
        if (primaryApps.isEmpty()) return null

        val displayArea = displayWidth.coerceAtLeast(0).toLong() * displayHeight.coerceAtLeast(0).toLong()
        val nonFloating = primaryApps.filterNot { candidate ->
            isFloatingOverUnderlyingApp(candidate, primaryApps, displayArea)
        }
        val pool = nonFloating.ifEmpty { primaryApps }

        return pool.maxWithOrNull(
            compareBy<WindowSnapshot>(
                { it.isActive || it.isFocused },
                { it.bounds.area },
                { it.layer }
            )
        )
    }

    private fun isCandidatePrimaryAppWindow(window: WindowSnapshot): Boolean =
        window.type == AccessibilityWindowInfo.TYPE_APPLICATION &&
            !window.hasParent &&
            !window.isInPictureInPictureMode &&
            window.bounds.area > 0L

    private fun isFloatingOverUnderlyingApp(
        candidate: WindowSnapshot,
        primaryApps: List<WindowSnapshot>,
        displayArea: Long
    ): Boolean {
        val candidateArea = candidate.bounds.area
        if (candidateArea <= 0L) return false
        if (displayArea > 0L && candidateArea.toDouble() >= displayArea * FLOATING_MAX_DISPLAY_AREA_RATIO) {
            return false
        }

        return primaryApps.any { under ->
            if (under.id == candidate.id || under.layer >= candidate.layer) {
                return@any false
            }
            val underArea = under.bounds.area
            if (underArea <= 0L) return@any false
            if (candidateArea.toDouble() >= underArea * FLOATING_MAX_UNDERLYING_AREA_RATIO) {
                return@any false
            }
            val overlap = candidate.bounds.intersectionArea(under.bounds)
            if (overlap.toDouble() >= candidateArea * FLOATING_OVERLAP_RATIO) {
                return@any true
            }
            // Tiny floating pills/handles docked over system-bar insets or partially off-screen
            // still sit above a fullscreen app window even when inset overlap is small.
            displayArea > 0L &&
                candidateArea.toDouble() < displayArea * TINY_WIDGET_MAX_DISPLAY_AREA_RATIO &&
                underArea.toDouble() >= displayArea * FULLSCREEN_APP_MIN_DISPLAY_AREA_RATIO
        }
    }
}
