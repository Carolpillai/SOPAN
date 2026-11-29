package expo.modules.sopanscreenengine

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * SopanAccessibilityService
 *
 * Extracts structured, privacy-filtered UI hierarchy information ONLY when the user
 * has explicitly enabled guidance (isGuidanceActive == true).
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
    var isGuidanceActive: Boolean = false

    @Volatile
    var latestSnapshot: Map<String, Any?>? = null

    @Volatile
    var onStateUpdate: ((Map<String, Any?>) -> Unit)? = null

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

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (!isGuidanceActive || event == null) return

    val pkg = event.packageName?.toString() ?: return
    if (isSensitivePackage(pkg)) {
      val blocked = mapOf(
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
      latestSnapshot = blocked
      onStateUpdate?.invoke(blocked)
      return
    }

    val root = rootInActiveWindow ?: return
    val visibleText = mutableListOf<String>()
    val interactiveElements = mutableListOf<String>()
    val detectedButtons = mutableListOf<String>()
    val inputFields = mutableListOf<String>()

    traverseNode(root, visibleText, interactiveElements, detectedButtons, inputFields, depth = 0)
    root.recycle()

    val screenTitle = visibleText.firstOrNull() ?: pkg
    val confidence = computeConfidence(visibleText.size, detectedButtons.size)
    val inferredState = inferWorkflowState(visibleText, detectedButtons)

    val snapshot = mapOf(
      "packageName" to pkg,
      "screenTitle" to screenTitle,
      "visibleText" to visibleText.take(25),
      "interactiveElements" to interactiveElements.take(20),
      "detectedButtons" to detectedButtons.take(12),
      "inputFields" to inputFields.take(8),
      "workflowState" to inferredState,
      "confidence" to confidence,
      "isSensitiveScreen" to false,
      "source" to "accessibility"
    )

    latestSnapshot = snapshot
    onStateUpdate?.invoke(snapshot)
  }

  override fun onInterrupt() {
    isGuidanceActive = false
  }

  private fun isSensitivePackage(packageName: String): Boolean {
    val lower = packageName.lowercase()
    return SENSITIVE_PACKAGES.any { lower.startsWith(it) }
  }

  private fun traverseNode(
    node: AccessibilityNodeInfo?,
    visibleText: MutableList<String>,
    interactiveElements: MutableList<String>,
    detectedButtons: MutableList<String>,
    inputFields: MutableList<String>,
    depth: Int
  ) {
    if (node == null || depth > 14) return

    // Privacy guard: skip password/PIN fields completely
    if (node.isPassword) return

    val text = node.text?.toString()?.trim()
    val desc = node.contentDescription?.toString()?.trim()
    val label = text?.takeIf { it.isNotEmpty() } ?: desc?.takeIf { it.isNotEmpty() }

    if (label != null && !isLikelyOtpOrSensitive(label)) {
      visibleText.add(label)
      val className = node.className?.toString().orEmpty()
      if (node.isClickable) {
        interactiveElements.add(label)
        if (className.contains("Button", ignoreCase = true)) {
          detectedButtons.add(label)
        }
      }
      if (className.contains("EditText", ignoreCase = true)) {
        inputFields.add(label)
      }
    }

    for (i in 0 until node.childCount) {
      val child = node.getChild(i)
      traverseNode(child, visibleText, interactiveElements, detectedButtons, inputFields, depth + 1)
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
