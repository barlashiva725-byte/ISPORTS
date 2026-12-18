package com.indian.isports.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.auth.FirebaseUser
import com.indian.isports.ISportsApplication
import com.indian.isports.data.model.AuditAlertItem
import com.indian.isports.data.model.CertificateItem
import com.indian.isports.data.model.EligibilityResult
import com.indian.isports.data.model.InChargeAccount
import com.indian.isports.data.model.MatchItem
import com.indian.isports.data.model.MedalRow
import com.indian.isports.data.model.NotificationItem
import com.indian.isports.data.model.RegistrationItem
import com.indian.isports.data.model.ScoreAuditItem
import com.indian.isports.data.model.ScoreRecord
import com.indian.isports.data.model.SportEvent
import com.indian.isports.data.model.SportItem
import com.indian.isports.data.model.StandingRow
import com.indian.isports.data.model.SubAdminAccount
import com.indian.isports.data.model.UserProfile
import com.indian.isports.data.model.UserRole
import com.indian.isports.data.repository.ISportsRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ISportsUiState(
    val firebaseReady: Boolean = false,
    val loading: Boolean = false,
    val error: String? = null,
    val notice: String? = null,
    val userEmail: String? = null,
    val emailVerified: Boolean = false,
    val role: UserRole = UserRole.PUBLIC,
    val profile: UserProfile? = null,
    val subAdminAccount: SubAdminAccount? = null,
    val inChargeAccount: InChargeAccount? = null,
    val sports: List<SportItem> = emptyList(),
    val events: List<SportEvent> = emptyList(),
    val matches: List<MatchItem> = emptyList(),
    val scores: List<ScoreRecord> = emptyList(),
    val standings: List<StandingRow> = emptyList(),
    val medals: List<MedalRow> = emptyList(),
    val myRegistrations: List<RegistrationItem> = emptyList(),
    val allRegistrations: List<RegistrationItem> = emptyList(),
    val certificates: List<CertificateItem> = emptyList(),
    val notifications: List<NotificationItem> = emptyList(),
    val auditAlerts: List<AuditAlertItem> = emptyList(),
    val auditLogs: List<ScoreAuditItem> = emptyList(),
    val fcmTokenPreview: String? = null,
)

class ISportsViewModel(application: Application) : AndroidViewModel(application) {
    private val repository = ISportsRepository()
    private val _state = MutableStateFlow(
        ISportsUiState(firebaseReady = ISportsApplication.isFirebaseReady(application)),
    )
    val state: StateFlow<ISportsUiState> = _state.asStateFlow()

    init {
        if (_state.value.firebaseReady) {
            refreshAll()
        }
    }

    fun clearFeedback() {
        _state.update { it.copy(error = null, notice = null) }
    }

    fun refreshAll() {
        if (!repository.isConfigured) {
            _state.update {
                it.copy(
                    firebaseReady = false,
                    error = "Add android/app/google-services.json (or GitHub secret GOOGLE_SERVICES_JSON_B64) to connect Firebase.",
                )
            }
            return
        }
        viewModelScope.launch {
            _state.update { it.copy(loading = true, error = null) }
            try {
                val sports = runCatching { repository.loadSports() }.getOrDefault(emptyList())
                val events = runCatching { repository.loadEvents() }.getOrDefault(emptyList())
                val matches = runCatching { repository.loadMatches() }.getOrDefault(emptyList())
                val scores = runCatching { repository.loadScores() }.getOrDefault(emptyList())
                val standings = repository.computeStandings(matches, scores)
                val medals = repository.computeMedalTable(events, matches, scores)

                val user = repository.currentUser
                var role = UserRole.PUBLIC
                var profile: UserProfile? = null
                var subAdmin: SubAdminAccount? = null
                var inCharge: InChargeAccount? = null
                var myRegs: List<RegistrationItem> = emptyList()
                var allRegs: List<RegistrationItem> = emptyList()
                var certs: List<CertificateItem> = emptyList()
                var notifs: List<NotificationItem> = emptyList()
                var alerts: List<AuditAlertItem> = emptyList()
                var logs: List<ScoreAuditItem> = emptyList()
                var fcmToken: String? = null

                if (user != null) {
                    val resolved = repository.resolveUserRole(user)
                    role = resolved.first
                    subAdmin = resolved.second
                    inCharge = resolved.third
                    if (user.isEmailVerified) {
                        profile = runCatching { repository.loadUserProfile(user.uid) }.getOrNull()
                        myRegs = runCatching { repository.loadStudentRegistrations(user.uid) }.getOrDefault(emptyList())
                        certs = runCatching { repository.loadCertificates(user.uid) }.getOrDefault(emptyList())
                        notifs = runCatching { repository.loadNotifications(user.uid) }.getOrDefault(emptyList())
                        fcmToken = repository.fetchFcmToken()
                        if (role == UserRole.MAIN_ADMIN || role == UserRole.SUB_ADMIN) {
                            allRegs = runCatching { repository.loadAllRegistrations() }.getOrDefault(emptyList())
                            alerts = runCatching { repository.loadAuditAlerts() }.getOrDefault(emptyList())
                            logs = runCatching { repository.loadScoreAudit() }.getOrDefault(emptyList())
                        } else if (role == UserRole.IN_CHARGE) {
                            alerts = runCatching { repository.loadAuditAlerts() }.getOrDefault(emptyList())
                            logs = runCatching { repository.loadScoreAudit() }.getOrDefault(emptyList())
                        }
                    }
                }

                _state.update {
                    it.copy(
                        firebaseReady = true,
                        loading = false,
                        userEmail = user?.email,
                        emailVerified = user?.isEmailVerified == true,
                        role = role,
                        profile = profile,
                        subAdminAccount = subAdmin,
                        inChargeAccount = inCharge,
                        sports = sports,
                        events = events,
                        matches = matches,
                        scores = scores,
                        standings = standings,
                        medals = medals,
                        myRegistrations = myRegs,
                        allRegistrations = allRegs,
                        certificates = certs,
                        notifications = notifs,
                        auditAlerts = alerts,
                        auditLogs = logs,
                        fcmTokenPreview = fcmToken?.take(18)?.let { tok -> "$tok…" },
                    )
                }
            } catch (err: Throwable) {
                _state.update {
                    it.copy(loading = false, error = err.message ?: "Failed to load iSPORTS data.")
                }
            }
        }
    }

    fun signIn(email: String, password: String) = runAction("Signed in successfully.") {
        repository.signIn(email, password)
        refreshAll()
    }

    fun signUp(email: String, password: String, fullName: String) =
        runAction("Account created! Verify the link sent to your email.") {
            repository.signUp(email, password, fullName)
            refreshAll()
        }

    fun sendPasswordReset(email: String) = runAction("Password reset link sent.") {
        repository.sendPasswordReset(email)
    }

    fun resendVerification() = runAction("Verification email sent.") {
        repository.resendEmailVerification()
    }

    fun refreshVerification() = runAction("Account status refreshed.") {
        repository.reloadCurrentUser()
        refreshAll()
    }

    fun signOut() {
        repository.signOut()
        _state.update {
            it.copy(
                userEmail = null,
                emailVerified = false,
                role = UserRole.PUBLIC,
                profile = null,
                subAdminAccount = null,
                inChargeAccount = null,
                myRegistrations = emptyList(),
                allRegistrations = emptyList(),
                certificates = emptyList(),
                notifications = emptyList(),
                auditAlerts = emptyList(),
                auditLogs = emptyList(),
                notice = "Signed out.",
            )
        }
    }

    fun saveProfile(profile: UserProfile) = runAction("Student profile saved.") {
        val user = requireVerifiedUser()
        repository.saveUserProfile(user, profile)
        refreshAll()
    }

    fun eligibilityFor(event: SportEvent): EligibilityResult =
        repository.evaluateEligibility(
            user = repository.currentUser,
            profile = _state.value.profile,
            event = event,
            existingRegistrations = _state.value.myRegistrations,
        )

    fun registerForEvent(event: SportEvent, teamName: String, teamMembersCsv: String) =
        runAction("Registration submitted for ${event.name}.") {
            val user = requireVerifiedUser()
            val profile = _state.value.profile ?: error("Save your student profile first.")
            val members = teamMembersCsv.split(",").map { it.trim() }.filter { it.isNotBlank() }
            repository.submitRegistration(user, profile, event, teamName, members)
            refreshAll()
        }

    fun saveScore(
        match: MatchItem,
        scoreA: Double,
        scoreB: Double,
        targetStatus: String,
        correctionReason: String,
    ) = runAction("Score saved ($targetStatus) for M${match.matchNumber}.") {
        val user = requireVerifiedUser()
        val existing = _state.value.scores.firstOrNull { it.matchId == match.id }
        val actorRole = when (_state.value.role) {
            UserRole.MAIN_ADMIN -> "Admin"
            UserRole.SUB_ADMIN -> "SubAdmin"
            UserRole.IN_CHARGE -> "InCharge"
            else -> error("Insufficient role to record scores.")
        }
        val actorName = _state.value.inChargeAccount?.name
            ?: _state.value.subAdminAccount?.name
            ?: _state.value.profile?.fullName
            ?: user.email.orEmpty()
        repository.saveScoreEntry(
            user = user,
            actorName = actorName,
            actorRole = actorRole,
            match = match,
            existing = existing,
            scoreA = scoreA,
            scoreB = scoreB,
            targetStatus = targetStatus,
            correctionReason = correctionReason,
        )
        refreshAll()
    }

    fun reviewRegistration(registration: RegistrationItem, approve: Boolean, note: String) =
        runAction("Registration ${if (approve) "approved" else "rejected"}.") {
            val user = requireVerifiedUser()
            val actorRole = if (_state.value.role == UserRole.MAIN_ADMIN) "Admin" else "SubAdmin"
            val actorName = _state.value.subAdminAccount?.name ?: _state.value.profile?.fullName ?: user.email.orEmpty()
            repository.reviewRegistration(
                reviewerUid = user.uid,
                reviewerName = actorName,
                actorRole = actorRole,
                registration = registration,
                newStatus = if (approve) "Approved" else "Rejected",
                note = note,
            )
            refreshAll()
        }

    fun toggleScoreLock(score: ScoreRecord, lock: Boolean) =
        runAction(if (lock) "Score locked." else "Score unlocked.") {
            val user = requireVerifiedUser()
            val adminName = _state.value.profile?.fullName ?: user.email.orEmpty()
            repository.toggleScoreLock(user.uid, adminName, score, lock)
            refreshAll()
        }

    fun resolveAlert(alert: AuditAlertItem, status: String) =
        runAction("Alert marked as $status.") {
            val user = requireVerifiedUser()
            repository.resolveAuditAlert(user.uid, alert.id, status)
            refreshAll()
        }

    private fun requireVerifiedUser(): FirebaseUser {
        val user = repository.currentUser ?: error("Please sign in first.")
        if (!user.isEmailVerified) error("Please verify your email address first.")
        return user
    }

    private fun runAction(successMessage: String, block: suspend () -> Unit) {
        viewModelScope.launch {
            _state.update { it.copy(loading = true, error = null, notice = null) }
            try {
                block()
                _state.update { it.copy(loading = false, notice = successMessage) }
            } catch (err: Throwable) {
                _state.update {
                    it.copy(loading = false, error = err.message ?: "Action failed.")
                }
            }
        }
    }
}
