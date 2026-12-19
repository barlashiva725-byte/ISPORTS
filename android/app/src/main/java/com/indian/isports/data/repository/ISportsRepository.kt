package com.indian.isports.data.repository

import android.net.Uri
import com.google.firebase.FirebaseApp
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.storage.FirebaseStorage
import com.indian.isports.BuildConfig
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
import com.indian.isports.data.model.ScoringEngine
import com.indian.isports.data.model.SportEvent
import com.indian.isports.data.model.SportItem
import com.indian.isports.data.model.StandingRow
import com.indian.isports.data.model.SubAdminAccount
import com.indian.isports.data.model.SubAdminPermissions
import com.indian.isports.data.model.UserProfile
import com.indian.isports.data.model.UserRole
import kotlinx.coroutines.tasks.await
import java.util.UUID

class ISportsRepository {

    companion object {
        const val CORRECTION_WINDOW_MS = 45L * 60L * 1000L
    }

    val isConfigured: Boolean
        get() = try {
            FirebaseApp.getApps(FirebaseApp.getInstance().applicationContext).isNotEmpty()
        } catch (_: Throwable) {
            false
        }

    private fun requireAuth(): FirebaseAuth = FirebaseAuth.getInstance()

    private fun requireDb(): FirebaseFirestore =
        FirebaseFirestore.getInstance(FirebaseApp.getInstance(), BuildConfig.FIRESTORE_DATABASE_ID)

    private fun requireStorage(): FirebaseStorage = FirebaseStorage.getInstance()

    val currentUser: FirebaseUser?
        get() = if (isConfigured) requireAuth().currentUser else null

    suspend fun signIn(email: String, password: String): FirebaseUser {
        val result = requireAuth().signInWithEmailAndPassword(email.trim(), password).await()
        return result.user ?: error("Authentication returned no user.")
    }

    suspend fun signUp(email: String, password: String, fullName: String): FirebaseUser {
        val result = requireAuth().createUserWithEmailAndPassword(email.trim(), password).await()
        val user = result.user ?: error("Account creation returned no user.")
        if (fullName.isNotBlank()) {
            user.updateProfile(
                UserProfileChangeRequest.Builder()
                    .setDisplayName(fullName.trim().take(100))
                    .build(),
            ).await()
        }
        user.sendEmailVerification().await()
        return user
    }

    suspend fun sendPasswordReset(email: String) {
        requireAuth().sendPasswordResetEmail(email.trim()).await()
    }

    suspend fun resendEmailVerification() {
        currentUser?.sendEmailVerification()?.await()
    }

    suspend fun reloadCurrentUser(): FirebaseUser? {
        val user = currentUser ?: return null
        user.reload().await()
        return requireAuth().currentUser
    }

    fun signOut() {
        if (isConfigured) {
            requireAuth().signOut()
        }
    }

    suspend fun fetchFcmToken(): String? = try {
        if (!isConfigured) null else FirebaseMessaging.getInstance().token.await()
    } catch (_: Throwable) {
        null
    }

    suspend fun uploadCertificateFile(eventId: String, fileUri: Uri, fileName: String): String {
        val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val ref = requireStorage().reference.child("certificates/$eventId/${UUID.randomUUID()}_$safeName")
        ref.putFile(fileUri).await()
        return ref.downloadUrl.await().toString()
    }

    suspend fun resolveUserRole(user: FirebaseUser): Triple<UserRole, SubAdminAccount?, InChargeAccount?> {
        if (!user.isEmailVerified) {
            return Triple(UserRole.PUBLIC, null, null)
        }
        val email = user.email.orEmpty()
        val db = requireDb()

        if (email.equals(BuildConfig.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)) {
            return Triple(UserRole.MAIN_ADMIN, null, null)
        }
        val adminDoc = db.collection("admins").document(user.uid).get().await()
        if (adminDoc.exists()) {
            return Triple(UserRole.MAIN_ADMIN, null, null)
        }

        val subSnap = db.collection("sub_admin_accounts")
            .whereEqualTo("assignedEmail", email)
            .limit(10)
            .get()
            .await()
        val subAccount = subSnap.documents.mapNotNull(::parseSubAdmin).firstOrNull { it.isActive }
        if (subAccount != null) {
            bindRoleDocument("sub_admin_bindings", user.uid, subAccount.id, email)
            return Triple(UserRole.SUB_ADMIN, subAccount, null)
        }

        val nowMs = System.currentTimeMillis()
        val inChargeSnap = db.collection("incharge_accounts")
            .whereEqualTo("assignedEmail", email)
            .limit(10)
            .get()
            .await()
        val inChargeAccount = inChargeSnap.documents
            .mapNotNull(::parseInCharge)
            .firstOrNull { it.isActive && it.expiresAtMs > nowMs }
        if (inChargeAccount != null) {
            bindRoleDocument("incharge_bindings", user.uid, inChargeAccount.id, email)
            return Triple(UserRole.IN_CHARGE, null, inChargeAccount)
        }

        return Triple(UserRole.STUDENT, null, null)
    }

    private suspend fun bindRoleDocument(
        collection: String,
        uid: String,
        accountId: String,
        email: String,
    ) {
        val ref = requireDb().collection(collection).document(uid)
        val existing = ref.get().await()
        if (!existing.exists()) {
            ref.set(
                mapOf(
                    "uid" to uid,
                    "accountId" to accountId,
                    "email" to email,
                    "createdAt" to FieldValue.serverTimestamp(),
                ),
            ).await()
        } else if (existing.getString("accountId") != accountId) {
            ref.update("accountId", accountId).await()
        }
    }

    suspend fun loadUserProfile(uid: String): UserProfile? {
        val snap = requireDb().collection("users").document(uid).get().await()
        if (!snap.exists()) return null
        return UserProfile(
            uid = snap.getString("uid").orEmpty(),
            email = snap.getString("email").orEmpty(),
            fullName = snap.getString("fullName").orEmpty(),
            rollNumber = snap.getString("rollNumber").orEmpty(),
            dob = snap.getString("dob").orEmpty(),
            age = (snap.getLong("age") ?: 0L).toInt(),
            department = snap.getString("department").orEmpty(),
            institutionName = snap.getString("institutionName").orEmpty(),
            gender = snap.getString("gender") ?: "Male",
            phone = snap.getString("phone").orEmpty(),
        )
    }

    suspend fun saveUserProfile(user: FirebaseUser, profile: UserProfile) {
        val ref = requireDb().collection("users").document(user.uid)
        val exists = ref.get().await().exists()
        val payload = mutableMapOf<String, Any>(
            "uid" to user.uid,
            "email" to user.email.orEmpty(),
            "fullName" to profile.fullName.trim().take(100),
            "rollNumber" to profile.rollNumber.trim().take(32),
            "dob" to profile.dob.trim(),
            "age" to profile.age,
            "department" to profile.department.trim().take(64),
            "institutionName" to profile.institutionName.trim().take(100),
            "gender" to profile.gender,
            "phone" to profile.phone.trim().take(20),
            "updatedAt" to FieldValue.serverTimestamp(),
        )
        if (!exists) {
            payload["createdAt"] = FieldValue.serverTimestamp()
            ref.set(payload).await()
        } else {
            val updates = payload.filterKeys { it !in setOf("uid", "email", "createdAt") }
            ref.update(updates).await()
        }
    }

    suspend fun loadSports(): List<SportItem> =
        requireDb().collection("sports")
            .orderBy("name")
            .limit(120)
            .get()
            .await()
            .documents
            .map(::parseSport)

    suspend fun loadEvents(): List<SportEvent> =
        requireDb().collection("events")
            .orderBy("eventDate", Query.Direction.ASCENDING)
            .limit(100)
            .get()
            .await()
            .documents
            .map(::parseEvent)

    suspend fun loadMatches(): List<MatchItem> =
        requireDb().collection("matches")
            .orderBy("matchNumber", Query.Direction.ASCENDING)
            .limit(150)
            .get()
            .await()
            .documents
            .map(::parseMatch)

    suspend fun loadScores(): List<ScoreRecord> =
        requireDb().collection("scores")
            .limit(150)
            .get()
            .await()
            .documents
            .map(::parseScore)

    suspend fun loadStudentRegistrations(uid: String): List<RegistrationItem> =
        requireDb().collection("registrations")
            .whereEqualTo("studentUid", uid)
            .limit(100)
            .get()
            .await()
            .documents
            .map(::parseRegistration)

    suspend fun loadAllRegistrations(): List<RegistrationItem> =
        requireDb().collection("registrations")
            .limit(200)
            .get()
            .await()
            .documents
            .map(::parseRegistration)

    suspend fun loadCertificates(uid: String): List<CertificateItem> =
        requireDb().collection("certificates")
            .whereEqualTo("studentUid", uid)
            .limit(50)
            .get()
            .await()
            .documents
            .map { d ->
                CertificateItem(
                    id = d.id,
                    studentUid = d.getString("studentUid").orEmpty(),
                    studentName = d.getString("studentName").orEmpty(),
                    rollNumber = d.getString("rollNumber").orEmpty(),
                    eventName = d.getString("eventName").orEmpty(),
                    sportName = d.getString("sportName").orEmpty(),
                    position = d.getString("position").orEmpty(),
                    imageUrl = d.getString("imageUrl").orEmpty(),
                    awardedDate = d.getString("awardedDate").orEmpty(),
                )
            }

    suspend fun loadNotifications(uid: String): List<NotificationItem> =
        requireDb().collection("notifications")
            .whereIn("recipientUid", listOf(uid, "ALL"))
            .limit(40)
            .get()
            .await()
            .documents
            .map { d ->
                NotificationItem(
                    id = d.id,
                    recipientUid = d.getString("recipientUid").orEmpty(),
                    title = d.getString("title").orEmpty(),
                    message = d.getString("message").orEmpty(),
                    category = d.getString("category") ?: "Announcement",
                    isRead = d.getBoolean("isRead") ?: false,
                )
            }

    suspend fun loadAuditAlerts(): List<AuditAlertItem> =
        requireDb().collection("audit_alerts")
            .limit(100)
            .get()
            .await()
            .documents
            .map { d ->
                AuditAlertItem(
                    id = d.id,
                    eventId = d.getString("eventId").orEmpty(),
                    matchId = d.getString("matchId").orEmpty(),
                    scoreId = d.getString("scoreId").orEmpty(),
                    alertType = d.getString("alertType").orEmpty(),
                    severity = d.getString("severity") ?: "Medium",
                    message = d.getString("message").orEmpty(),
                    triggeredByName = d.getString("triggeredByName").orEmpty(),
                    status = d.getString("status") ?: "Open",
                )
            }

    suspend fun loadScoreAudit(): List<ScoreAuditItem> =
        requireDb().collection("score_audit")
            .limit(120)
            .get()
            .await()
            .documents
            .map { d ->
                ScoreAuditItem(
                    id = d.id,
                    eventId = d.getString("eventId").orEmpty(),
                    matchId = d.getString("matchId").orEmpty(),
                    action = d.getString("action").orEmpty(),
                    previousSummary = d.getString("previousSummary").orEmpty(),
                    newSummary = d.getString("newSummary").orEmpty(),
                    reason = d.getString("reason").orEmpty(),
                    actorName = d.getString("actorName").orEmpty(),
                    actorRole = d.getString("actorRole").orEmpty(),
                )
            }

    suspend fun submitRegistration(
        user: FirebaseUser,
        profile: UserProfile,
        event: SportEvent,
        teamName: String,
        teamMembers: List<String>,
    ) {
        val regId = "${event.id}_${user.uid}"
        val payload = mapOf(
            "eventId" to event.id,
            "eventName" to event.name,
            "studentUid" to user.uid,
            "studentName" to profile.fullName,
            "rollNumber" to profile.rollNumber,
            "studentAge" to profile.age,
            "department" to profile.department,
            "registrationType" to event.registrationType,
            "teamName" to teamName.trim().take(80),
            "teamMembers" to teamMembers.take(15),
            "status" to "Pending",
            "adminNote" to "",
            "reviewedBy" to "",
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp(),
        )
        requireDb().collection("registrations").document(regId).set(payload).await()
    }

    suspend fun reviewRegistration(
        reviewerUid: String,
        reviewerName: String,
        actorRole: String,
        registration: RegistrationItem,
        newStatus: String,
        note: String,
    ) {
        val db = requireDb()
        db.collection("registrations").document(registration.id).update(
            mapOf(
                "status" to newStatus,
                "adminNote" to note.trim().take(300),
                "reviewedBy" to reviewerUid,
                "updatedAt" to FieldValue.serverTimestamp(),
            ),
        ).await()

        writeAuditEntry(
            scoreId = registration.id,
            matchId = registration.id,
            eventId = registration.eventId,
            action = if (newStatus == "Approved") "REG_APPROVED" else "REG_REJECTED",
            previousSummary = registration.status,
            newSummary = newStatus,
            reason = note.ifBlank { "Reviewed by $reviewerName" },
            actorUid = reviewerUid,
            actorName = reviewerName,
            actorRole = actorRole,
        )
    }

    suspend fun saveScoreEntry(
        user: FirebaseUser,
        actorName: String,
        actorRole: String,
        match: MatchItem,
        existing: ScoreRecord?,
        scoreA: Double,
        scoreB: Double,
        targetStatus: String,
        correctionReason: String,
    ) {
        val db = requireDb()
        val winner = computeWinnerName(match.scoringEngine, match.participantAName, match.participantBName, scoreA, scoreB)
        val summary = "${match.participantAName}: $scoreA vs ${match.participantBName}: $scoreB ($winner)"
        val prevSummary = existing?.metricLabel?.ifBlank { "${existing.scoreA} - ${existing.scoreB}" } ?: "New Entry"
        val isCorrection = existing != null && (existing.status == "Submitted" || existing.status == "Corrected")
        if (existing?.status == "Locked" && actorRole != "Admin") {
            error("This score is locked by Main Admin.")
        }
        val existingSubmittedAtMs = existing?.submittedAtMs
        if (isCorrection && actorRole == "InCharge") {
            if (existingSubmittedAtMs == null || System.currentTimeMillis() - existingSubmittedAtMs > CORRECTION_WINDOW_MS) {
                error("45-minute score correction window has expired. Contact Main Admin.")
            }
            if (correctionReason.trim().length < 5) {
                error("Enter a correction reason (minimum 5 characters).")
            }
        }
        val nextStatus = if (isCorrection && targetStatus == "Submitted") "Corrected" else targetStatus
        val nextCorrectionCount = if (isCorrection) existing!!.correctionCount + 1 else (existing?.correctionCount ?: 0)
        val docRef = db.collection("scores").document(match.id)
        val submittedAtValue: Any? = when {
            existingSubmittedAtMs != null -> Timestamp(
                existingSubmittedAtMs / 1000L,
                ((existingSubmittedAtMs % 1000L) * 1_000_000L).toInt(),
            )
            nextStatus == "Submitted" -> FieldValue.serverTimestamp()
            else -> null
        }
        val lockedAtValue: Any? = if (nextStatus == "Locked") FieldValue.serverTimestamp() else null

        if (existing == null) {
            val payload = hashMapOf<String, Any?>(
                "matchId" to match.id,
                "eventId" to match.eventId,
                "sportKey" to match.sportKey,
                "scoringEngine" to match.scoringEngine.name,
                "scoreA" to scoreA,
                "scoreB" to scoreB,
                "metricLabel" to summary.take(240),
                "details" to emptyMap<String, Any>(),
                "heatEntries" to emptyList<Map<String, Any>>(),
                "winnerName" to winner,
                "status" to nextStatus,
                "correctionCount" to nextCorrectionCount,
                "submittedAt" to submittedAtValue,
                "lockedAt" to lockedAtValue,
                "lastUpdatedByUid" to user.uid,
                "lastUpdatedByName" to actorName.take(100),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            docRef.set(payload).await()
        } else {
            // Use varargs update(field, value, ...) so nullable timestamp values are accepted cleanly in Kotlin 2.0.
            docRef.update(
                "scoreA", scoreA,
                "scoreB", scoreB,
                "metricLabel", summary.take(240),
                "details", emptyMap<String, Any>(),
                "heatEntries", emptyList<Map<String, Any>>(),
                "winnerName", winner,
                "status", nextStatus,
                "correctionCount", nextCorrectionCount,
                "submittedAt", submittedAtValue,
                "lockedAt", lockedAtValue,
                "lastUpdatedByUid", user.uid,
                "lastUpdatedByName", actorName.take(100),
                "updatedAt", FieldValue.serverTimestamp(),
            ).await()
        }

        if (isCorrection && correctionReason.trim().length >= 5) {
            db.collection("score_corrections").add(
                mapOf(
                    "scoreId" to match.id,
                    "matchId" to match.id,
                    "eventId" to match.eventId,
                    "previousSummary" to prevSummary.take(240),
                    "newSummary" to summary.take(240),
                    "reason" to correctionReason.trim().take(300),
                    "actorUid" to user.uid,
                    "actorName" to actorName.take(100),
                    "actorRole" to actorRole,
                    "createdAt" to FieldValue.serverTimestamp(),
                ),
            ).await()

            db.collection("audit_alerts").add(
                mapOf(
                    "eventId" to match.eventId,
                    "matchId" to match.id,
                    "scoreId" to match.id,
                    "alertType" to if (nextCorrectionCount >= 3) "THREE_PLUS_CORRECTIONS_MATCH" else "POST_SUBMIT_CORRECTION",
                    "severity" to if (nextCorrectionCount >= 3) "High" else "Medium",
                    "message" to "Post-submit score correction #$nextCorrectionCount on ${match.eventName} M${match.matchNumber}: ${correctionReason.trim()}".take(320),
                    "triggeredByUid" to user.uid,
                    "triggeredByName" to actorName.take(100),
                    "status" to "Open",
                    "resolvedBy" to "",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                ),
            ).await()
        }

        writeAuditEntry(
            scoreId = match.id,
            matchId = match.id,
            eventId = match.eventId,
            action = when (nextStatus) {
                "Draft" -> "DRAFT_SAVED"
                "Corrected" -> "CORRECTED"
                "Locked" -> "LOCKED"
                else -> "SUBMITTED"
            },
            previousSummary = prevSummary,
            newSummary = summary,
            reason = correctionReason.ifBlank { "Updated via native Android app" },
            actorUid = user.uid,
            actorName = actorName,
            actorRole = actorRole,
        )
    }

    suspend fun toggleScoreLock(
        adminUid: String,
        adminName: String,
        score: ScoreRecord,
        lock: Boolean,
    ) {
        val db = requireDb()
        val nextStatus = if (lock) "Locked" else "Submitted"
        db.collection("scores").document(score.id).update(
            "status", nextStatus,
            "lockedAt", if (lock) FieldValue.serverTimestamp() else null,
            "lastUpdatedByUid", adminUid,
            "lastUpdatedByName", adminName.take(100),
            "updatedAt", FieldValue.serverTimestamp(),
        ).await()
        writeAuditEntry(
            scoreId = score.id,
            matchId = score.matchId,
            eventId = score.eventId,
            action = if (lock) "LOCKED" else "UNLOCKED",
            previousSummary = score.status,
            newSummary = nextStatus,
            reason = if (lock) "Locked by Main Admin" else "Unlocked for review by Main Admin",
            actorUid = adminUid,
            actorName = adminName,
            actorRole = "Admin",
        )
    }

    suspend fun resolveAuditAlert(adminUid: String, alertId: String, nextStatus: String) {
        requireDb().collection("audit_alerts").document(alertId).update(
            mapOf(
                "status" to nextStatus,
                "resolvedBy" to adminUid,
                "updatedAt" to FieldValue.serverTimestamp(),
            ),
        ).await()
    }

    private suspend fun writeAuditEntry(
        scoreId: String,
        matchId: String,
        eventId: String,
        action: String,
        previousSummary: String,
        newSummary: String,
        reason: String,
        actorUid: String,
        actorName: String,
        actorRole: String,
    ) {
        requireDb().collection("score_audit").add(
            mapOf(
                "scoreId" to scoreId,
                "matchId" to matchId,
                "eventId" to eventId,
                "action" to action,
                "previousSummary" to previousSummary.take(240),
                "newSummary" to newSummary.take(240),
                "reason" to reason.take(300),
                "actorUid" to actorUid,
                "actorName" to actorName.take(100),
                "actorRole" to actorRole,
                "createdAt" to FieldValue.serverTimestamp(),
            ),
        ).await()
    }

    fun evaluateEligibility(
        user: FirebaseUser?,
        profile: UserProfile?,
        event: SportEvent,
        existingRegistrations: List<RegistrationItem>,
        nowMs: Long = System.currentTimeMillis(),
    ): EligibilityResult {
        val emailVerifiedOk = user?.isEmailVerified == true
        val profileCompleteOk = profile != null &&
            profile.fullName.length >= 2 &&
            profile.rollNumber.length >= 2 &&
            profile.age in 10..60 &&
            profile.department.length >= 2
        val ageOk = profile != null && profile.age in event.minAge..event.maxAge
        val genderOk = when (event.genderCategory) {
            "Men" -> profile?.gender == "Male"
            "Women" -> profile?.gender == "Female"
            else -> true
        }
        val deadlineOk = event.registrationDeadlineMs > nowMs && event.status != "Completed"
        val noDuplicateOk = existingRegistrations.none { it.eventId == event.id }
        val eligible = emailVerifiedOk && profileCompleteOk && ageOk && genderOk && deadlineOk && noDuplicateOk
        val summary = when {
            eligible -> "Eligible — all 6 checks passed."
            !emailVerifiedOk -> "Verify your email address first."
            !profileCompleteOk -> "Complete your student profile."
            !ageOk -> "Age outside ${event.minAge}–${event.maxAge} yrs limit."
            !genderOk -> "Restricted to ${event.genderCategory} category."
            !deadlineOk -> "Registration deadline closed or event completed."
            else -> "Already registered for this event."
        }
        return EligibilityResult(
            eligible = eligible,
            emailVerifiedOk = emailVerifiedOk,
            profileCompleteOk = profileCompleteOk,
            ageOk = ageOk,
            genderOk = genderOk,
            deadlineOk = deadlineOk,
            noDuplicateOk = noDuplicateOk,
            summary = summary,
        )
    }

    fun computeWinnerName(
        engine: ScoringEngine,
        participantA: String,
        participantB: String,
        scoreA: Double,
        scoreB: Double,
    ): String {
        if (scoreA == scoreB) return "Draw"
        val lowerWins = engine == ScoringEngine.TIME
        val aWins = if (lowerWins) scoreA < scoreB else scoreA > scoreB
        return if (aWins) participantA else participantB
    }

    fun computeStandings(matches: List<MatchItem>, scores: List<ScoreRecord>): List<StandingRow> {
        val scoreMap = scores.associateBy { it.matchId }
        val table = linkedMapOf<String, IntArray>() // [played, won, drawn, lost, points]

        fun entry(name: String): IntArray = table.getOrPut(name) { IntArray(5) }

        for (match in matches) {
            val score = scoreMap[match.id] ?: continue
            if (score.status == "Draft") continue
            val a = match.participantAName
            val b = match.participantBName
            if (a.isBlank() || b.isBlank()) continue
            val rowA = entry(a)
            val rowB = entry(b)
            rowA[0] += 1
            rowB[0] += 1
            when (score.winnerName) {
                a -> {
                    rowA[1] += 1
                    rowA[4] += 2
                    rowB[3] += 1
                }
                b -> {
                    rowB[1] += 1
                    rowB[4] += 2
                    rowA[3] += 1
                }
                else -> {
                    rowA[2] += 1
                    rowB[2] += 1
                    rowA[4] += 1
                    rowB[4] += 1
                }
            }
        }

        val sorted = table.entries.sortedWith(
            compareByDescending<Map.Entry<String, IntArray>> { it.value[4] }
                .thenByDescending { it.value[1] }
                .thenBy { it.key },
        )

        var lastPoints = Int.MIN_VALUE
        var currentRank = 0
        return sorted.mapIndexed { idx, (name, stats) ->
            if (stats[4] != lastPoints) {
                currentRank = idx + 1
                lastPoints = stats[4]
            }
            StandingRow(
                rank = currentRank,
                participantName = name,
                played = stats[0],
                won = stats[1],
                drawn = stats[2],
                lost = stats[3],
                points = stats[4],
            )
        }
    }

    fun computeMedalTable(
        events: List<SportEvent>,
        matches: List<MatchItem>,
        scores: List<ScoreRecord>,
    ): List<MedalRow> {
        val completedIds = events.filter { it.resultsPublished && it.status == "Completed" }.map { it.id }.toSet()
        val scoreMap = scores.associateBy { it.matchId }
        val tally = linkedMapOf<String, IntArray>() // [gold, silver, bronze]

        for (match in matches.filter { it.eventId in completedIds }) {
            val score = scoreMap[match.id] ?: continue
            if (score.status == "Draft") continue
            val winner = score.winnerName
            if (winner.isBlank() || winner == "Draw") continue
            val loser = if (winner == match.participantAName) match.participantBName else match.participantAName
            tally.getOrPut(winner) { IntArray(3) }[0] += 1
            if (loser.isNotBlank()) {
                tally.getOrPut(loser) { IntArray(3) }[1] += 1
            }
        }

        val sorted = tally.entries.sortedWith(
            compareByDescending<Map.Entry<String, IntArray>> { it.value[0] }
                .thenByDescending { it.value[1] }
                .thenByDescending { it.value[2] }
                .thenBy { it.key },
        )
        return sorted.mapIndexed { idx, (name, c) ->
            MedalRow(
                rank = idx + 1,
                participantName = name,
                gold = c[0],
                silver = c[1],
                bronze = c[2],
                total = c[0] + c[1] + c[2],
            )
        }
    }

    private fun parseEngine(raw: String?): ScoringEngine =
        ScoringEngine.entries.firstOrNull { it.name == raw } ?: ScoringEngine.POINTS

    private fun parseSubAdmin(d: DocumentSnapshot): SubAdminAccount? {
        val permsMap = d.get("permissions") as? Map<*, *> ?: emptyMap<Any, Any>()
        val eventIds = (d.get("assignedEventIds") as? List<*>)?.mapNotNull { it as? String } ?: emptyList()
        return SubAdminAccount(
            id = d.id,
            name = d.getString("name").orEmpty(),
            assignedEmail = d.getString("assignedEmail").orEmpty(),
            assignedEventIds = eventIds,
            permissions = SubAdminPermissions(
                canManageEvents = permsMap["canManageEvents"] as? Boolean ?: false,
                canApproveRegistrations = permsMap["canApproveRegistrations"] as? Boolean ?: false,
                canManageFixtures = permsMap["canManageFixtures"] as? Boolean ?: false,
                canReviewAudit = permsMap["canReviewAudit"] as? Boolean ?: false,
                canUploadCertificates = permsMap["canUploadCertificates"] as? Boolean ?: false,
            ),
            isActive = d.getBoolean("isActive") ?: false,
        )
    }

    private fun parseInCharge(d: DocumentSnapshot): InChargeAccount? = InChargeAccount(
        id = d.id,
        name = d.getString("name").orEmpty(),
        assignedEmail = d.getString("assignedEmail").orEmpty(),
        assignedEventIds = (d.get("assignedEventIds") as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
        assignedMatchIds = (d.get("assignedMatchIds") as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
        expiresAtMs = d.getTimestamp("expiresAt")?.toDate()?.time ?: 0L,
        isActive = d.getBoolean("isActive") ?: false,
    )

    private fun parseSport(d: DocumentSnapshot): SportItem = SportItem(
        id = d.id,
        sportKey = d.getString("sportKey").orEmpty(),
        name = d.getString("name").orEmpty(),
        category = d.getString("category").orEmpty(),
        defaultScoringEngine = parseEngine(d.getString("defaultScoringEngine")),
        governingBody = d.getString("governingBody").orEmpty(),
        teamSizeMin = (d.getLong("teamSizeMin") ?: 1L).toInt(),
        teamSizeMax = (d.getLong("teamSizeMax") ?: 1L).toInt(),
        isActive = d.getBoolean("isActive") ?: true,
    )

    private fun parseEvent(d: DocumentSnapshot): SportEvent = SportEvent(
        id = d.id,
        name = d.getString("name").orEmpty(),
        sportId = d.getString("sportId").orEmpty(),
        sportKey = d.getString("sportKey").orEmpty(),
        sportName = d.getString("sportName").orEmpty(),
        institutionName = d.getString("institutionName").orEmpty(),
        competitionLevel = d.getString("competitionLevel") ?: "College",
        genderCategory = d.getString("genderCategory") ?: "Open",
        tournamentFormat = d.getString("tournamentFormat") ?: "Knockout",
        eventDateMs = d.getTimestamp("eventDate")?.toDate()?.time ?: 0L,
        venue = d.getString("venue").orEmpty(),
        rules = d.getString("rules").orEmpty(),
        minAge = (d.getLong("minAge") ?: 15L).toInt(),
        maxAge = (d.getLong("maxAge") ?: 30L).toInt(),
        registrationDeadlineMs = d.getTimestamp("registrationDeadline")?.toDate()?.time ?: 0L,
        registrationType = d.getString("registrationType") ?: "Individual",
        scoringEngine = parseEngine(d.getString("scoringEngine")),
        status = d.getString("status") ?: "Open",
        resultsPublished = d.getBoolean("resultsPublished") ?: false,
        maxParticipants = (d.getLong("maxParticipants") ?: 32L).toInt(),
    )

    private fun parseRegistration(d: DocumentSnapshot): RegistrationItem = RegistrationItem(
        id = d.id,
        eventId = d.getString("eventId").orEmpty(),
        eventName = d.getString("eventName").orEmpty(),
        studentUid = d.getString("studentUid").orEmpty(),
        studentName = d.getString("studentName").orEmpty(),
        rollNumber = d.getString("rollNumber").orEmpty(),
        studentAge = (d.getLong("studentAge") ?: 0L).toInt(),
        department = d.getString("department").orEmpty(),
        registrationType = d.getString("registrationType") ?: "Individual",
        teamName = d.getString("teamName").orEmpty(),
        teamMembers = (d.get("teamMembers") as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
        status = d.getString("status") ?: "Pending",
        adminNote = d.getString("adminNote").orEmpty(),
        reviewedBy = d.getString("reviewedBy").orEmpty(),
    )

    private fun parseMatch(d: DocumentSnapshot): MatchItem = MatchItem(
        id = d.id,
        eventId = d.getString("eventId").orEmpty(),
        eventName = d.getString("eventName").orEmpty(),
        sportKey = d.getString("sportKey").orEmpty(),
        roundName = d.getString("roundName").orEmpty(),
        matchNumber = (d.getLong("matchNumber") ?: 1L).toInt(),
        scoringEngine = parseEngine(d.getString("scoringEngine")),
        participantAName = d.getString("participantAName").orEmpty(),
        participantBName = d.getString("participantBName").orEmpty(),
        scheduledAtMs = d.getTimestamp("scheduledAt")?.toDate()?.time ?: 0L,
        venue = d.getString("venue").orEmpty(),
        status = d.getString("status") ?: "Scheduled",
        winnerName = d.getString("winnerName").orEmpty(),
    )

    private fun parseScore(d: DocumentSnapshot): ScoreRecord = ScoreRecord(
        id = d.id,
        matchId = d.getString("matchId").orEmpty(),
        eventId = d.getString("eventId").orEmpty(),
        sportKey = d.getString("sportKey").orEmpty(),
        scoringEngine = parseEngine(d.getString("scoringEngine")),
        scoreA = d.getDouble("scoreA") ?: 0.0,
        scoreB = d.getDouble("scoreB") ?: 0.0,
        metricLabel = d.getString("metricLabel").orEmpty(),
        winnerName = d.getString("winnerName").orEmpty(),
        status = d.getString("status") ?: "Draft",
        correctionCount = (d.getLong("correctionCount") ?: 0L).toInt(),
        submittedAtMs = d.getTimestamp("submittedAt")?.toDate()?.time,
        lockedAtMs = d.getTimestamp("lockedAt")?.toDate()?.time,
        lastUpdatedByName = d.getString("lastUpdatedByName").orEmpty(),
    )
}
