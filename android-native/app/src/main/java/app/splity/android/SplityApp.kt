package app.splity.android

import android.app.Application
import app.splity.android.core.SplityLogger
import app.splity.android.data.local.SessionStore
import app.splity.android.data.remote.SplityApiClient
import app.splity.android.data.remote.SupabaseAuthClient

class SplityApp : Application() {
    lateinit var sessionStore: SessionStore
        private set
    lateinit var authClient: SupabaseAuthClient
        private set
    lateinit var apiClient: SplityApiClient
        private set

    override fun onCreate() {
        super.onCreate()
        SplityLogger.i("App", "SplityApp initialized (default API: ${BuildConfig.DEFAULT_API_BASE_URL})")
        sessionStore = SessionStore(this)
        authClient = SupabaseAuthClient()
        apiClient = SplityApiClient(sessionStore, authClient)
    }
}
