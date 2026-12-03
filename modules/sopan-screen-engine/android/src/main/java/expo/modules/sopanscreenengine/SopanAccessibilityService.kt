package expo.modules.sopanscreenengine

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.LinearLayout
import android.widget.TextView
import java.util.concurrent.ConcurrentHashMap

/**
 * SopanAccessibilityService
 *
 * Extracts structured, privacy-filtered UI hierarchy information ONLY when the user
 * has explicitly enabled guidance (isGuidanceActive == true), and can render a
 * lightweight Accessibility Overlay banner + target highlight box over other apps.
 *
 * SAFETY GUARANTEES:
 * - Never inspects password fields (node.isPassword == true).
 * - Never inspects sensitive banking/UPI/wallet packages.
 * - Never captures screenshots continuously or silently.
 * - Never dispatches automated clicks or controls external apps.
 */
class SopanAccessibilityService : AccessibilityService() {

  companion object {
    @Volatile
    var instance: SopanAccessibilityService? = null

    @Volatile
    var isGuidanceActive: Boolean = false

    @Volatile
    var latestSnapshot: Map<String, Any?>? = null

    @Volatile
    var onStateUpdate: ((Map<String, Any?>) -> Unit)? = null

    @Volatile
    var onGuidanceStopped: (() -> Unit)? = null

    val latestBoundsMap = ConcurrentHashMap<String, Rect>()

    private val SENSITIVE_PACKAGES = listOf(
      "com.sbi.",
      "com.hdfc.",
      "com.icici.",
      "com.axis.",
      "com.phonepe.",
      "net.one97.paytm",
      "com.google.android.apps.nbu.paisa.user",
      "in.org.npci.upiapp"
    )
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private var windowManager: WindowManager? = null
  private var bannerView: LinearLayout? = null
  private var bannerParams: WindowManager.LayoutParams? = null
  private var badgeTextView: TextView? = null
  private var messageTextView: TextView? = null
  private var highlightView: View? = null

  override fun onServiceConnected() {
    super.onServiceConnected()
    instance = this
    windowManager = getSystemService(WINDOW_SERVICE) as? WindowManager
  }

  override fun onUnbind(intent: Intent?): Boolean {
    hideOverlay()
    if (instance === this) {
      instance = null
    }
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    hideOverlay()
    if (instance === this) {
      instance = null
    }
    super.onDestroy()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (!isGuidanceActive || event == null) return

    val pkg = event.packageName?.toString() ?: return
    // Ignore SOPAN's own screens and our own overlay window events so they never pollute latestSnapshot
    if (pkg == applicationContext.packageName) return

    val snapshot = captureActiveWindowSnapshot(pkg) ?: return
    latestSnapshot = snapshot
    onStateUpdate?.invoke(snapshot)
  }

  fun captureActiveWindowSnapshot(overridePkg: String? = null): Map<String, Any?>? {
    val root = rootInActiveWindow ?: return null
    val pkg = overridePkg ?: root.packageName?.toString() ?: return null.also { root.recycle() }
    val pkgLower = pkg.lowercase()
    if (
      pkg == applicationContext.packageName ||
      pkgLower.contains("inputmethod") ||
      pkgLower.contains("honeyboard") ||
      pkgLower.contains("swiftkey") ||
      pkgLower.contains("gboard") ||
      pkgLower.contains("latinime")
    ) {
      root.recycle()
      return null
    }

    if (isSensitivePackage(pkg)) {
      root.recycle()
      latestBoundsMap.clear()
      return mapOf(
        "packageName" to pkg,
        "screenTitle" to "Protected Banking Screen",
        "visibleText" to emptyList<String>(),
        "interactiveElements" to emptyList<String>(),
        "detectedButtons" to emptyList<String>(),
        "inputFields" to emptyList<String>(),
        "workflowState" to "SENSITIVE_BLOCKED",
        "confidence" to 1.0,
        "isSensitiveScreen" to true,
        "source" to "accessibility"
      )
    }

    val dm = resources.displayMetrics
    val screenWidth = dm.widthPixels
    val screenHeight = dm.heightPixels
    val visibleText = LinkedHashSet<String>()
    val interactiveElements = LinkedHashSet<String>()
    val detectedButtons = LinkedHashSet<String>()
    val inputFields = LinkedHashSet<String>()
    val boundsMap = HashMap<String, Rect>()

    traverseNode(
      node = root,
      clickableAncestorBounds = null,
      screenWidth = screenWidth,
      screenHeight = screenHeight,
      visibleText = visibleText,
      interactiveElements = interactiveElements,
      detectedButtons = detectedButtons,
      inputFields = inputFields,
      boundsMap = boundsMap,
      depth = 0
    )
    root.recycle()

    latestBoundsMap.clear()
    latestBoundsMap.putAll(boundsMap)

    val visibleList = visibleText.toList()
    val interactiveList = interactiveElements.toList()
    val buttonList = detectedButtons.toList()
    val screenTitle = visibleList.firstOrNull() ?: pkg
    val confidence = computeConfidence(visibleList.size, buttonList.size)
    val inferredState = inferWorkflowState(visibleList, buttonList)

    val snapshot = mapOf(
      "packageName" to pkg,
      "screenTitle" to screenTitle,
      "visibleText" to visibleList.take(120),
      "interactiveElements" to interactiveList.take(100),
      "detectedButtons" to buttonList.take(30),
      "inputFields" to inputFields.take(12),
      "workflowState" to inferredState,
      "confidence" to confidence,
      "isSensitiveScreen" to false,
      "source" to "accessibility"
    )
    latestSnapshot = snapshot
    return snapshot
  }

  override fun onInterrupt() {
    isGuidanceActive = false
    hideOverlay()
  }

  fun showOrUpdateOverlay(
    message: String,
    stepStatus: String,
    targetLabel: String?,
    goal: String?
  ) {
    mainHandler.post {
      val wm = windowManager ?: (getSystemService(WINDOW_SERVICE) as? WindowManager)
      windowManager = wm
      if (wm == null) return@post

      try {
        ensureBannerView(wm)
        updateBannerAppearance(message, stepStatus, goal)
        updateHighlightBox(wm, targetLabel, stepStatus)
      } catch (_: Exception) {
        // Ignore transient WindowManager errors if service is disconnecting
      }
    }
  }

  fun hideOverlay() {
    mainHandler.post {
      val wm = windowManager ?: return@post
      bannerView?.let { view ->
        try {
          wm.removeViewImmediate(view)
        } catch (_: Exception) {
        }
      }
      highlightView?.let { view ->
        try {
          wm.removeViewImmediate(view)
        } catch (_: Exception) {
        }
      }
      bannerView = null
      bannerParams = null
      badgeTextView = null
      messageTextView = null
      highlightView = null
    }
  }

  private fun dp(value: Int): Int {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      resources.displayMetrics
    ).toInt()
  }

  private fun ensureBannerView(wm: WindowManager) {
    if (bannerView != null) return

    val container = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(14), dp(10), dp(10), dp(10))
      elevation = dp(8).toFloat()
    }

    val badge = TextView(this).apply {
      textSize = 13f
      setTypeface(null, Typeface.BOLD)
      setPadding(dp(8), dp(4), dp(8), dp(4))
      setTextColor(Color.WHITE)
    }

    val msgView = TextView(this).apply {
      textSize = 14f
      setTypeface(null, Typeface.BOLD)
      setTextColor(Color.parseColor("#1D2238"))
      maxLines = 3
      ellipsize = TextUtils.TruncateAt.END
      setPadding(dp(10), 0, dp(8), 0)
    }
    val msgLp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    msgView.layoutParams = msgLp

    val closeBtn = TextView(this).apply {
      text = "✕"
      textSize = 15f
      setTypeface(null, Typeface.BOLD)
      setTextColor(Color.parseColor("#823445"))
      gravity = Gravity.CENTER
      setPadding(dp(10), dp(6), dp(10), dp(6))
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.parseColor("#FCECEB"))
      }
      setOnClickListener {
        isGuidanceActive = false
        hideOverlay()
        onGuidanceStopped?.invoke()
      }
    }

    container.addView(badge)
    container.addView(msgView)
    container.addView(closeBtn)

    val displayWidth = resources.displayMetrics.widthPixels
    val params = WindowManager.LayoutParams(
      (displayWidth - dp(24)).coerceAtLeast(dp(260)),
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      y = dp(42)
    }

    // Allow user to drag the banner up/down if it sits over something they want to tap
    var initialY = 0
    var initialTouchY = 0f
    container.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          initialY = params.y
          initialTouchY = event.rawY
          true
        }
        MotionEvent.ACTION_MOVE -> {
          params.y = (initialY + (event.rawY - initialTouchY).toInt()).coerceAtLeast(dp(24))
          try {
            wm.updateViewLayout(container, params)
          } catch (_: Exception) {
          }
          true
        }
        else -> false
      }
    }

    wm.addView(container, params)
    bannerView = container
    bannerParams = params
    badgeTextView = badge
    messageTextView = msgView
  }

  private fun updateBannerAppearance(message: String, stepStatus: String, goal: String?) {
    val container = bannerView ?: return
    val badge = badgeTextView ?: return
    val msgView = messageTextView ?: return

    val accentColor = when (stepStatus) {
      "on_track", "completed" -> Color.parseColor("#1D6F42")
      "wrong_step" -> Color.parseColor("#B91C1C")
      else -> Color.parseColor("#A44A5D")
    }

    val badgeLabel = when (stepStatus) {
      "on_track" -> "✓"
      "completed" -> "★"
      "wrong_step" -> "✕"
      else -> "SOPAN"
    }

    container.background = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(18).toFloat()
      setColor(Color.parseColor("#FFFDFB"))
      setStroke(dp(2), accentColor)
    }

    badge.text = badgeLabel
    badge.background = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(10).toFloat()
      setColor(accentColor)
    }

    msgView.text = if (!goal.isNullOrBlank()) {
      "$message\n(${goal.trim()})"
    } else {
      message
    }
  }

  private fun updateHighlightBox(wm: WindowManager, targetLabel: String?, stepStatus: String) {
    val rect = findMatchingBounds(targetLabel)
    if (rect == null || rect.width() <= 8 || rect.height() <= 8) {
      highlightView?.let { existing ->
        try {
          wm.removeViewImmediate(existing)
        } catch (_: Exception) {
        }
        highlightView = null
      }
      return
    }

    val pad = dp(6)
    val left = (rect.left - pad).coerceAtLeast(0)
    val top = (rect.top - pad).coerceAtLeast(0)
    val width = rect.width() + pad * 2
    val height = rect.height() + pad * 2

    val strokeColor = when (stepStatus) {
      "wrong_step" -> Color.parseColor("#B91C1C")
      "on_track", "completed" -> Color.parseColor("#1D6F42")
      else -> Color.parseColor("#A44A5D")
    }
    val fillColor = when (stepStatus) {
      "wrong_step" -> Color.parseColor("#22B91C1C")
      "on_track", "completed" -> Color.parseColor("#221D6F42")
      else -> Color.parseColor("#22A44A5D")
    }

    val boxDrawable = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(14).toFloat()
      setColor(fillColor)
      setStroke(dp(4), strokeColor)
    }

    val params = WindowManager.LayoutParams(
      width,
      height,
      left,
      top,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
    }

    val existing = highlightView
    if (existing == null) {
      val box = View(this).apply {
        background = boxDrawable
      }
      wm.addView(box, params)
      highlightView = box
    } else {
      existing.background = boxDrawable
      wm.updateViewLayout(existing, params)
    }
  }

  private fun findMatchingBounds(targetLabel: String?): Rect? {
    val clean = targetLabel?.trim()?.lowercase()?.takeIf { it.length >= 2 } ?: return null
    latestBoundsMap[clean]?.let { return it }
    val normalizedTarget = clean.replace(" ", "")
    for ((label, rect) in latestBoundsMap) {
      if (label.length < 3) continue
      val normalizedLabel = label.replace(" ", "")
      if (
        label.contains(clean) ||
        clean.contains(label) ||
        normalizedLabel.contains(normalizedTarget) ||
        normalizedTarget.contains(normalizedLabel)
      ) {
        return rect
      }
    }
    return null
  }

  private fun isSensitivePackage(packageName: String): Boolean {
    val lower = packageName.lowercase()
    return SENSITIVE_PACKAGES.any { lower.startsWith(it) }
  }

  private fun traverseNode(
    node: AccessibilityNodeInfo?,
    clickableAncestorBounds: Rect?,
    screenWidth: Int,
    screenHeight: Int,
    visibleText: MutableSet<String>,
    interactiveElements: MutableSet<String>,
    detectedButtons: MutableSet<String>,
    inputFields: MutableSet<String>,
    boundsMap: MutableMap<String, Rect>,
    depth: Int
  ) {
    if (node == null || depth > 25) return

    // Privacy guard: skip password/PIN fields completely
    if (node.isPassword) return

    val nodeRect = Rect()
    node.getBoundsInScreen(nodeRect)
    val effectiveBounds = if (node.isClickable && !nodeRect.isEmpty) {
      nodeRect
    } else {
      clickableAncestorBounds
    }

    val onScreen =
      !nodeRect.isEmpty &&
        nodeRect.right > 0 &&
        nodeRect.left < screenWidth &&
        nodeRect.bottom > 0 &&
        nodeRect.top < screenHeight

    if (onScreen && node.isVisibleToUser) {
      val text = node.text?.toString()?.trim()?.takeIf { it.isNotEmpty() }
      val desc = node.contentDescription?.toString()?.trim()?.takeIf { it.isNotEmpty() }
      val labels = listOfNotNull(text, desc?.takeIf { it != text })
      val className = node.className?.toString().orEmpty()
      val isInteractive = node.isClickable || clickableAncestorBounds != null
      val targetRect = effectiveBounds ?: nodeRect

      for (label in labels) {
        if (isLikelyOtpOrSensitive(label)) continue
        visibleText.add(label)
        if (isInteractive) {
          interactiveElements.add(label)
          if (className.contains("Button", ignoreCase = true)) {
            detectedButtons.add(label)
          }
        }
        if (className.contains("EditText", ignoreCase = true)) {
          inputFields.add(label)
        }
        if (!targetRect.isEmpty) {
          boundsMap.putIfAbsent(label.lowercase(), Rect(targetRect))
        }
      }
    }

    for (i in 0 until node.childCount) {
      val child = node.getChild(i)
      traverseNode(
        node = child,
        clickableAncestorBounds = effectiveBounds,
        screenWidth = screenWidth,
        screenHeight = screenHeight,
        visibleText = visibleText,
        interactiveElements = interactiveElements,
        detectedButtons = detectedButtons,
        inputFields = inputFields,
        boundsMap = boundsMap,
        depth = depth + 1
      )
      child?.recycle()
    }
  }

  private fun isLikelyOtpOrSensitive(text: String): Boolean {
    val lower = text.lowercase()
    return lower.contains("upi pin") || lower.contains("enter otp") || lower.contains("cvv")
  }

  private fun computeConfidence(textCount: Int, buttonCount: Int): Double {
    return when {
      textCount >= 4 && buttonCount >= 1 -> 0.92
      textCount >= 2 -> 0.78
      textCount == 1 -> 0.55
      else -> 0.35
    }
  }

  private fun inferWorkflowState(text: List<String>, buttons: List<String>): String {
    val combined = (text + buttons).joinToString(" ").lowercase()
    return when {
      combined.contains("download pdf") -> "DOCUMENT_PREVIEW"
      combined.contains("open downloads") || combined.contains("downloaded") -> "DOWNLOAD_COMPLETE"
      combined.contains("my documents") -> "PORTAL_HOME"
      combined.contains("bill details") || combined.contains("proceed to pay") -> "BILL_DETAILS"
      combined.contains("payment successful") || combined.contains("save receipt") -> "PAYMENT_RECEIPT"
      else -> "GENERIC_SCREEN"
    }
  }
}
