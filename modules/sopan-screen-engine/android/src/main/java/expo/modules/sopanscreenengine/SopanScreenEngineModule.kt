package expo.modules.sopanscreenengine

import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.text.TextUtils
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SopanScreenEngineModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SopanScreenEngine")

    Events("onScreenStateChanged", "onGuidanceStopped")

    OnCreate {
      SopanAccessibilityService.onStateUpdate = { snapshot ->
        sendEvent("onScreenStateChanged", snapshot)
      }
      SopanAccessibilityService.onGuidanceStopped = {
        sendEvent("onGuidanceStopped", emptyMap<String, Any>())
      }
    }

    OnDestroy {
      SopanAccessibilityService.onStateUpdate = null
      SopanAccessibilityService.onGuidanceStopped = null
      SopanAccessibilityService.isGuidanceActive = false
      SopanAccessibilityService.instance?.hideOverlay()
    }

    AsyncFunction("getStatus") {
      val ctx = appContext.reactContext
      val enabled = ctx != null && isAccessibilityServiceEnabled(ctx)
      mapOf(
        "nativeModuleAvailable" to true,
        "accessibilityEnabled" to enabled,
        "isObserving" to SopanAccessibilityService.isGuidanceActive,
        "ocrAvailable" to true,
        "platform" to "android"
      )
    }

    AsyncFunction("isAccessibilityEnabled") {
      val ctx = appContext.reactContext ?: return@AsyncFunction false
      isAccessibilityServiceEnabled(ctx)
    }

    AsyncFunction("requestAccessibilityPermission") {
      val ctx = appContext.reactContext ?: return@AsyncFunction false
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      true
    }

    AsyncFunction("startGuidance") {
      SopanAccessibilityService.isGuidanceActive = true
      true
    }

    AsyncFunction("stopGuidance") {
      SopanAccessibilityService.isGuidanceActive = false
      SopanAccessibilityService.instance?.hideOverlay()
      true
    }

    AsyncFunction("updateOverlayGuide") { message: String, stepStatus: String, targetLabel: String?, goal: String? ->
      SopanAccessibilityService.instance?.showOrUpdateOverlay(message, stepStatus, targetLabel, goal)
      true
    }

    AsyncFunction("hideOverlayGuide") {
      SopanAccessibilityService.instance?.hideOverlay()
      true
    }

    AsyncFunction("getCurrentScreenState") {
      if (SopanAccessibilityService.isGuidanceActive) {
        SopanAccessibilityService.instance?.captureActiveWindowSnapshot()
          ?: SopanAccessibilityService.latestSnapshot
      } else {
        SopanAccessibilityService.latestSnapshot
      }
    }
  }

  private fun isAccessibilityServiceEnabled(context: Context): Boolean {
    val expected = "${context.packageName}/${SopanAccessibilityService::class.java.name}"
    val enabledServices = Settings.Secure.getString(
      context.contentResolver,
      Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
    ) ?: return false

    val splitter = TextUtils.SimpleStringSplitter(':')
    splitter.setString(enabledServices)
    while (splitter.hasNext()) {
      val component = splitter.next()
      if (component.equals(expected, ignoreCase = true)) {
        return true
      }
    }
    return false
  }
}
