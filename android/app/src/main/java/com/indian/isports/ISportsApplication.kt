package com.indian.isports

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.google.firebase.FirebaseApp

/**
 * Application entry point for iSPORTS native Android.
 *
 * Firebase auto-initializes when android/app/google-services.json is supplied
 * (via local file or GitHub Actions secret GOOGLE_SERVICES_JSON_B64).
 * When google-services.json is absent, the app still launches safely and guides
 * administrators to attach the Firebase Android configuration file.
 */
class ISportsApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        try {
            if (FirebaseApp.getApps(this).isEmpty()) {
                FirebaseApp.initializeApp(this)
            }
        } catch (_: Throwable) {
            // Safe fallback when google-services.json has not been configured yet.
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                getString(R.string.default_notification_channel_id),
                getString(R.string.default_notification_channel_name),
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = "Live match schedules, registration status, and official score updates."
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    companion object {
        fun isFirebaseReady(context: Application): Boolean =
            try {
                FirebaseApp.getApps(context).isNotEmpty()
            } catch (_: Throwable) {
                false
            }
    }
}
