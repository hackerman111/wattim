package io.ronesec.android.platform.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Rect
import android.os.SystemClock
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityWindowInfo
import android.view.inputmethod.InputMethodManager
import io.ronesec.android.WattimApplication
import io.ronesec.android.platform.audio.AndroidAudioDeviceAdapter
import io.ronesec.android.platform.audio.AndroidMediaSessionPauseController
import io.ronesec.android.platform.audio.AudioGuard
import io.ronesec.android.platform.audio.BoundedPauseFallbackStrategy
import io.ronesec.android.platform.overlay.AndroidWindowManagerAdapter
import io.ronesec.android.platform.overlay.OverlayActionDispatcher
import io.ronesec.android.platform.overlay.OverlayHost
import io.ronesec.android.platform.overlay.OverlayHostListener
import io.ronesec.android.platform.overlay.OverlayPresenter
import io.ronesec.android.platform.time.TemporalBoundaryScheduler
import io.ronesec.android.protection.AndroidHomePort
import io.ronesec.android.protection.EffectExecutor
import io.ronesec.android.protection.ForegroundResyncPort
import io.ronesec.android.protection.InterventionCoordinator
import io.ronesec.android.protection.ProtectionEventJournal
import io.ronesec.android.ui.intervention.OverlayRootContent
import io.ronesec.domain.model.SessionId
import io.ronesec.domain.protection.ProtectionEvent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * Android Accessibility service callback adapter.
 * Lifetime of OS Accessibility connection; owns one coordinator and adapter set.
 * Emits Connected/Interrupted/Disconnected, copied foreground, and screen events.
 * Satisfies I1, I4, F24, F25, F29, F30, Section 6.
 */
class AppMonitorService : AccessibilityService(), ForegroundResyncPort {

    companion object {
        private val _isConnected = MutableStateFlow(false)
        val isConnected: StateFlow<Boolean> = _isConnected.asStateFlow()

        private var connectionGenerationCounter = 0L
    }

    private var serviceScope: CoroutineScope? = null
    var coordinator: InterventionCoordinator? = null
        private set

    var overlayHost: OverlayHost? = null
        internal set
    var audioGuard: AudioGuard? = null
        internal set

    private var cachedImePackages: Set<String> = emptySet()
    private var lastImeQueryUptimeMs: Long = 0L

    internal fun queryEnabledImePackages(): Set<String> {
        val now = SystemClock.uptimeMillis()
        if (now - lastImeQueryUptimeMs < 30_000L && cachedImePackages.isNotEmpty()) {
            return cachedImePackages
        }
        return try {
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            val packages = imm?.enabledInputMethodList?.mapNotNull { it.packageName }?.toSet() ?: emptySet()
            if (packages.isNotEmpty()) {
                cachedImePackages = packages
                lastImeQueryUptimeMs = now
            }
            packages
        } catch (_: Exception) {
            cachedImePackages
        }
    }

    private val systemPackageCache = java.util.concurrent.ConcurrentHashMap<String, Boolean>()

    internal fun isPureSystemPackage(packageName: String): Boolean {
        val app = application as? WattimApplication
        val enabled = app?.policyStore?.presentationSettings?.value?.dynamicSystemAppFiltering ?: true
        if (!enabled) return false

        return systemPackageCache.computeIfAbsent(packageName) { pkg ->
            try {
                if (foregroundTracker.isLauncher(pkg)) return@computeIfAbsent false
                val snapshot = app?.policyStore?.currentSnapshot
                if (snapshot != null && snapshot.targets.containsKey(pkg)) {
                    return@computeIfAbsent false
                }

                val appInfo = packageManager.getApplicationInfo(pkg, 0)
                val isSystem = (appInfo.flags and android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0 ||
                        (appInfo.flags and android.content.pm.ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0

                if (!isSystem) return@computeIfAbsent false

                val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
                launchIntent == null
            } catch (_: Exception) {
                false
            }
        }
    }

    internal fun isProtectedTarget(packageName: String?): Boolean {
        if (packageName.isNullOrBlank()) return false
        val app = application as? WattimApplication ?: return false
        return app.policyStore.currentSnapshot.targets[packageName]?.enabled == true
    }

    private val foregroundTracker = ForegroundTracker(
        imePackageProvider = { queryEnabledImePackages() },
        systemPackageProvider = { isPureSystemPackage(it) },
        protectedTargetProvider = { isProtectedTarget(it) }
    )
    private val subscriptionController = SubscriptionController(object : AccessibilityServiceConfigAdapter {
        override fun getServiceInfo(): AccessibilityServiceInfo? = this@AppMonitorService.serviceInfo
        override fun setServiceInfo(info: AccessibilityServiceInfo) {
            this@AppMonitorService.serviceInfo = info
        }
    })

    private var screenReceiver: BroadcastReceiver? = null
    private var currentGeneration = 0L

    public override fun onServiceConnected() {
        super.onServiceConnected()
        // The framework can reconnect this instance without first destroying it.
        tearDownConnection()
        val app = application as? WattimApplication ?: return
        packageManager.homePackages().forEach(foregroundTracker::addKnownLauncher)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
        serviceScope = scope

        currentGeneration = ++connectionGenerationCounter

        val ingress = EventIngress()
        ingress.setGeneration(currentGeneration)

        val scheduler = TemporalBoundaryScheduler(
            scope = scope,
            dispatcher = Dispatchers.Default,
            onBoundaryReached = { token ->
                ingress.sendControlEvent(ProtectionEvent.TemporalBoundaryReached(token))
            }
        )

        val audioAdapter = AndroidAudioDeviceAdapter(this)
        val audio = AudioGuard(
            deviceAdapter = audioAdapter,
            mediaSessionController = AndroidMediaSessionPauseController(this),
            diagnostics = app.audioDiagnostics,
            strategy = BoundedPauseFallbackStrategy,
            scope = scope,
            dispatcher = Dispatchers.Main.immediate
        )
        audioGuard = audio

        val overlayActionDispatcher = object : OverlayActionDispatcher {
            override fun onCodeEvent(event: ProtectionEvent) {
                ingress.sendControlEvent(event)
            }
            override fun onContinue(sessionId: SessionId, cycle: Int) {
                ingress.sendControlEvent(ProtectionEvent.ActionContinue(sessionId, cycle))
            }

            override fun onExit(sessionId: SessionId?) {
                ingress.sendControlEvent(ProtectionEvent.ActionExit(sessionId))
            }

            override fun onCancel(sessionId: SessionId?) {
                ingress.sendControlEvent(ProtectionEvent.ActionCancel(sessionId))
            }

            override fun onBreathingDeadlineReached(sessionId: SessionId, cycle: Int) {
                ingress.sendControlEvent(ProtectionEvent.BreathingDeadlineReached(sessionId, cycle))
            }

            override fun onEmergencyOnce(sessionId: SessionId, cycle: Int) {
                ingress.sendControlEvent(ProtectionEvent.ActionEmergencyOnce(sessionId, cycle))
            }

            override fun onEmergencyTimed(sessionId: SessionId, cycle: Int, durationMs: Long) {
                ingress.sendControlEvent(ProtectionEvent.ActionEmergencyTimed(sessionId, cycle, durationMs))
            }

            override fun onEmergencyForever(sessionId: SessionId, cycle: Int) {
                ingress.sendControlEvent(ProtectionEvent.ActionEmergencyForever(sessionId, cycle))
            }
        }

        val presenter = OverlayPresenter(
            actionDispatcher = overlayActionDispatcher,
            policyStore = app.policyStore,
            statisticsStore = app.statisticsStore,
            scope = scope
        )
        app.setPresenter(presenter)

        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val overlayListener = object : OverlayHostListener {
            override fun onOverlayAttached(sessionId: SessionId, cycle: Int) {
                ingress.sendControlEvent(ProtectionEvent.OverlayAttached(sessionId, cycle))
            }

            override fun onOverlayDetached(sessionId: SessionId) {
                ingress.sendControlEvent(ProtectionEvent.OverlayDetached(sessionId))
            }

            override fun onOverlayAttachFailed(sessionId: SessionId, cycle: Int, error: Throwable) {
                ingress.sendControlEvent(
                    ProtectionEvent.OverlayAttachFailed(
                        sessionId = sessionId,
                        cycle = cycle,
                        errorType = error.javaClass.simpleName.ifBlank { "UnknownError" }
                    )
                )
            }
        }

        val host = OverlayHost(
            context = this,
            windowManagerAdapter = AndroidWindowManagerAdapter(wm),
            presenter = presenter,
            listener = overlayListener,
            contentRenderer = { composeView ->
                composeView.setContent {
                    OverlayRootContent(presenter)
                }
            },
            useActivity = true
        )
        overlayHost = host

        val executor = EffectExecutor(
            overlayPort = host,
            audioPort = audio,
            homePort = AndroidHomePort(this),
            resyncPort = this,
            protectionStatusPort = { operational ->
                app.permissionMonitor.setProtectionOperational(operational)
            },
            storeWriter = app.protectionStoreWriter,
            scheduler = scheduler,
            subscriptionController = subscriptionController,
            codesNavigationPort = io.ronesec.android.protection.AndroidCodesNavigationPort(this) { sessionId, cycle, requestRevision ->
                ingress.sendControlEvent(ProtectionEvent.CodeTripFailed(sessionId, cycle, requestRevision))
            }
        )

        val coord = InterventionCoordinator(
            policyStore = app.policyStore,
            eventIngress = ingress,
            effectExecutor = executor,
            journal = ProtectionEventJournal(),
            wallClock = app.wallClock,
            monotonicClock = app.monotonicClock,
            scope = scope,
            dispatcher = Dispatchers.Main.immediate
        )
        coordinator = coord
        app.setCoordinator(coord)

        coord.onServiceConnected(currentGeneration)
        coord.start()

        // Register screen state receiver
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
        }
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                when (intent?.action) {
                    Intent.ACTION_SCREEN_OFF -> coord.onScreenOff()
                    Intent.ACTION_SCREEN_ON -> {
                        val km = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
                        if (km?.isKeyguardLocked == false) {
                            coord.onScreenUnlocked()
                        } else {
                            coord.onScreenOnLocked()
                        }
                    }
                    Intent.ACTION_USER_PRESENT -> coord.onScreenUnlocked()
                }
            }
        }
        screenReceiver = receiver
        registerReceiver(receiver, filter)

        _isConnected.value = true
        app.permissionMonitor.setAccessibilityConnected(true)

        // Ensure FocusForegroundService is running to prevent OS from killing the process
        io.ronesec.android.platform.system.FocusForegroundService.start(this)

        // Trigger initial metadata resync
        requestResync(currentGeneration, 1L)
    }

    private fun snapshotWindows(windowList: List<AccessibilityWindowInfo>?): List<WindowSnapshot> {
        if (windowList.isNullOrEmpty()) return emptyList()
        val rect = Rect()
        val snapshots = ArrayList<WindowSnapshot>(windowList.size)
        for (window in windowList) {
            try {
                window.getBoundsInScreen(rect)
                snapshots.add(
                    WindowSnapshot(
                        id = window.id,
                        type = window.type,
                        layer = window.layer,
                        bounds = WindowBounds(rect.left, rect.top, rect.right, rect.bottom),
                        isActive = window.isActive,
                        isFocused = window.isFocused,
                        hasParent = window.parent != null,
                        isInPictureInPictureMode = window.isInPictureInPictureMode
                    )
                )
            } catch (_: Exception) {
                // Skip individual stale window objects gracefully
            }
        }
        return snapshots
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        // Fast-path before Binder IPC (`windows`): only TYPE_WINDOW_STATE_CHANGED is authoritative.
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val coord = coordinator ?: return

        val packageName = event.packageName?.toString()
        val className = event.className?.toString()

        val classification = try {
            val metrics = resources?.displayMetrics
            val displayWidth = metrics?.widthPixels ?: 0
            val displayHeight = metrics?.heightPixels ?: 0
            val snapshots = snapshotWindows(windows)
            WindowHierarchyClassifier.classifyEventWindow(
                eventWindowId = event.windowId,
                eventClassName = className,
                isProtectedTarget = isProtectedTarget(packageName),
                windows = snapshots,
                displayWidth = displayWidth,
                displayHeight = displayHeight
            )
        } catch (_: Exception) {
            EventWindowClassification()
        }

        val payload = RawAccessibilityPayload(
            eventType = event.eventType,
            packageName = packageName,
            className = className,
            uptimeMs = SystemClock.uptimeMillis(),
            isOverlayWindow = false,
            isImeWindow = classification.isImeWindow,
            isSubWindow = classification.isSubWindow,
            isSystemWindow = classification.isSystemWindow,
            isFloatingWidgetWindow = classification.isFloatingWidgetWindow,
            isWindowMissingFromHierarchy = classification.isWindowMissingFromHierarchy,
            hasUnderlyingPrimaryAppWindow = classification.hasUnderlyingPrimaryAppWindow
        )

        val candidate = foregroundTracker.normalizeEvent(payload)
        if (candidate is ProtectionEvent.ForegroundCandidate) {
            coord.onForegroundCandidate(candidate)
        }
    }

    override fun requestResync(generation: Long, requestSequence: Long) {
        if (generation < currentGeneration) return
        val coord = coordinator ?: return

        serviceScope?.launch(Dispatchers.Main) {
            try {
                val windowList = try {
                    windows
                } catch (_: Exception) {
                    null
                }
                val metrics = resources?.displayMetrics
                val displayWidth = metrics?.widthPixels ?: 0
                val displayHeight = metrics?.heightPixels ?: 0
                val snapshots = snapshotWindows(windowList)

                val root = rootInActiveWindow
                val activeWindowPkg = if (root != null) {
                    val rootIsFloatingOrNonPrimary = snapshots.isNotEmpty() &&
                        WindowHierarchyClassifier.isNonPrimaryWindow(
                            windowId = root.windowId,
                            windows = snapshots,
                            displayWidth = displayWidth,
                            displayHeight = displayHeight
                        )
                    if (rootIsFloatingOrNonPrimary) {
                        try {
                            @Suppress("DEPRECATION")
                            root.recycle()
                        } catch (_: Exception) {}
                        null
                    } else {
                        foregroundTracker.extractMetadataPackage(root)
                    }
                } else {
                    null
                }

                val primaryWindowPkg = if (activeWindowPkg == null && !windowList.isNullOrEmpty()) {
                    val primary = WindowHierarchyClassifier.resolvePrimaryApplicationWindow(
                        windows = snapshots,
                        displayWidth = displayWidth,
                        displayHeight = displayHeight
                    )
                    val primaryInfo = primary?.let { p -> windowList.firstOrNull { it.id == p.id } }
                    foregroundTracker.extractMetadataPackage(primaryInfo?.root)
                } else {
                    null
                }

                val pkg = activeWindowPkg
                    ?: primaryWindowPkg
                    ?: foregroundTracker.lastPackage?.takeIf { candidate ->
                        candidate.isNotBlank() &&
                                !foregroundTracker.isIme(candidate) &&
                                !foregroundTracker.isSystemUi(candidate) &&
                                candidate != foregroundTracker.ownPackageName
                    }
                if (pkg != null) {
                    coord.onForegroundCandidate(
                        ProtectionEvent.ForegroundCandidate(
                            packageName = pkg,
                            sourceUptimeMs = SystemClock.uptimeMillis(),
                            eventSequence = foregroundTracker.currentSequence + 1,
                            isLauncher = foregroundTracker.isLauncher(pkg)
                        )
                    )
                }
            } catch (_: Exception) {
                // Ignore accessibility IPC failures gracefully
            }
        }
    }

    override fun onInterrupt() {
        // Android calls onInterrupt when accessibility feedback (e.g. spoken/haptic feedback)
        // should be stopped. Wattim does not provide speech feedback, so we do not tear down
        // the connection or stop the coordinator here.
    }

    override fun onUnbind(intent: Intent?): Boolean {
        tearDownConnection()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        tearDownConnection()
        super.onDestroy()
    }

    private fun tearDownConnection() {
        _isConnected.value = false
        val app = application as? WattimApplication
        app?.permissionMonitor?.setAccessibilityConnected(false)
        app?.permissionMonitor?.setProtectionOperational(false)

        screenReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {}
            screenReceiver = null
        }

        overlayHost?.let {
            it.dismissOverlay(null)
            overlayHost = null
        }

        audioGuard?.let {
            it.releaseAll()
            audioGuard = null
        }

        coordinator?.let { coord ->
            coord.stop()
            app?.setCoordinator(null)
            app?.setPresenter(null)
            coordinator = null
        }

        serviceScope?.cancel()
        serviceScope = null
        foregroundTracker.resetWatermark()
        subscriptionController.reset()
        systemPackageCache.clear()
    }
}
