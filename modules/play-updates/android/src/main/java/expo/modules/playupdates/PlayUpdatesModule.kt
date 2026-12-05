package expo.modules.playupdates

import android.app.Activity
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val DOWNLOADED_EVENT = "onDownloaded"

/**
 * Google Play's "flexible" in-app update, and nothing else: the person is asked, can say no, and keeps using the
 * app while the new version downloads. The forced ("immediate") kind is deliberately not offered here.
 * It only works in an app that was installed from Google Play.
 */
class PlayUpdatesModule : Module() {
  private var manager: AppUpdateManager? = null

  private val listener = InstallStateUpdatedListener { state ->
    if (state.installStatus() == InstallStatus.DOWNLOADED) {
      sendEvent(DOWNLOADED_EVENT, emptyMap<String, Any?>())
    }
  }

  private fun play(): AppUpdateManager =
    manager ?: AppUpdateManagerFactory.create(appContext.reactContext ?: throw Exceptions.ReactContextLost()).also {
      it.registerListener(listener)
      manager = it
    }

  override fun definition() = ModuleDefinition {
    Name("PlayUpdates")
    Events(DOWNLOADED_EVENT)

    OnDestroy {
      manager?.unregisterListener(listener)
      manager = null
    }

    // Is there a newer version on Google Play, or one already downloaded and waiting to be installed?
    AsyncFunction("check") { promise: Promise ->
      play().appUpdateInfo
        .addOnSuccessListener { info ->
          promise.resolve(
            mapOf(
              "available" to (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)),
              "downloaded" to (info.installStatus() == InstallStatus.DOWNLOADED),
              // Already on its way: do not ask again.
              "busy" to (info.installStatus() == InstallStatus.PENDING || info.installStatus() == InstallStatus.DOWNLOADING || info.installStatus() == InstallStatus.INSTALLING),
              "versionCode" to info.availableVersionCode()
            )
          )
        }
        .addOnFailureListener { promise.reject("ERR_PLAY_UPDATE_CHECK", it.message, it) }
    }

    // Shows Google Play's own "Update available" sheet. Resolves true if the person accepts.
    AsyncFunction("start") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.resolve(false)
      } else {
        val updates = play()
        updates.appUpdateInfo
          .addOnSuccessListener { info ->
            if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) {
              promise.resolve(false)
            } else {
              updates.startUpdateFlow(info, activity, AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build())
                .addOnSuccessListener { result -> promise.resolve(result == Activity.RESULT_OK) }
                .addOnFailureListener { promise.reject("ERR_PLAY_UPDATE_START", it.message, it) }
            }
          }
          .addOnFailureListener { promise.reject("ERR_PLAY_UPDATE_START", it.message, it) }
      }
    }

    // Installs a downloaded update. In the foreground the app restarts; in the background it installs silently.
    AsyncFunction("complete") { promise: Promise ->
      play().completeUpdate()
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { promise.reject("ERR_PLAY_UPDATE_COMPLETE", it.message, it) }
    }
  }
}
