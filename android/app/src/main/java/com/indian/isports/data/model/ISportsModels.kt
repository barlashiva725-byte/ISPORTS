package com.indian.isports.data.model

enum class UserRole(val label: String) {
    PUBLIC("Public Viewer"),
    STUDENT("Student Athlete"),
    IN_CHARGE("Scoring In-Charge"),
    SUB_ADMIN("Sub-Admin"),
    MAIN_ADMIN("Main Admin"),
}

enum class ScoringEngine(val label: String, val unitHint: String) {
    TIME("Time (Lowest Wins)", "seconds"),
    DISTANCE("Distance / Weight", "meters / kg"),
    MULTI_EVENT("Multi-Event Points", "points"),
    GOALS("Goals", "goals"),
    POINTS("Match Points", "points"),
    RUNS("Runs / Wickets", "runs"),
    SETS("Sets Won", "sets"),
    JUDGING("Judging Score", "score"),
    COMBAT("Combat Bout", "points"),
    PAR_STROKE("Par / Stroke / Ring", "score"),
}

data class UserProfile(
    val uid: String = "",
    val email: String = "",
    val fullName: String = "",
    val rollNumber: String = "",
    val dob: String = "",
    val age: Int = 0,
    val department: String = "",
    val institutionName: String = "",
    val gender: String = "Male",
    val phone: String = "",
)

data class SubAdminPermissions(
    val canManageEvents: Boolean = false,
    val canApproveRegistrations: Boolean = false,
    val canManageFixtures: Boolean = false,
    val canReviewAudit: Boolean = false,
    val canUploadCertificates: Boolean = false,
)

data class SubAdminAccount(
    val id: String = "",
    val name: String = "",
    val assignedEmail: String = "",
    val assignedEventIds: List<String> = emptyList(),
    val permissions: SubAdminPermissions = SubAdminPermissions(),
    val isActive: Boolean = false,
)

data class InChargeAccount(
    val id: String = "",
    val name: String = "",
    val assignedEmail: String = "",
    val assignedEventIds: List<String> = emptyList(),
    val assignedMatchIds: List<String> = emptyList(),
    val expiresAtMs: Long = 0L,
    val isActive: Boolean = false,
)

data class SportItem(
    val id: String = "",
    val sportKey: String = "",
    val name: String = "",
    val category: String = "",
    val defaultScoringEngine: ScoringEngine = ScoringEngine.POINTS,
    val governingBody: String = "",
    val teamSizeMin: Int = 1,
    val teamSizeMax: Int = 1,
    val isActive: Boolean = true,
)

data class SportEvent(
    val id: String = "",
    val name: String = "",
    val sportId: String = "",
    val sportKey: String = "",
    val sportName: String = "",
    val institutionName: String = "",
    val competitionLevel: String = "College",
    val genderCategory: String = "Open",
    val tournamentFormat: String = "Knockout",
    val eventDateMs: Long = 0L,
    val venue: String = "",
    val rules: String = "",
    val minAge: Int = 15,
    val maxAge: Int = 30,
    val registrationDeadlineMs: Long = 0L,
    val registrationType: String = "Individual",
    val scoringEngine: ScoringEngine = ScoringEngine.POINTS,
    val status: String = "Open",
    val resultsPublished: Boolean = false,
    val maxParticipants: Int = 32,
)

data class RegistrationItem(
    val id: String = "",
    val eventId: String = "",
    val eventName: String = "",
    val studentUid: String = "",
    val studentName: String = "",
    val rollNumber: String = "",
    val studentAge: Int = 0,
    val department: String = "",
    val registrationType: String = "Individual",
    val teamName: String = "",
    val teamMembers: List<String> = emptyList(),
    val status: String = "Pending",
    val adminNote: String = "",
    val reviewedBy: String = "",
)

data class MatchItem(
    val id: String = "",
    val eventId: String = "",
    val eventName: String = "",
    val sportKey: String = "",
    val roundName: String = "",
    val matchNumber: Int = 1,
    val scoringEngine: ScoringEngine = ScoringEngine.POINTS,
    val participantAName: String = "",
    val participantBName: String = "",
    val scheduledAtMs: Long = 0L,
    val venue: String = "",
    val status: String = "Scheduled",
    val winnerName: String = "",
)

data class ScoreRecord(
    val id: String = "",
    val matchId: String = "",
    val eventId: String = "",
    val sportKey: String = "",
    val scoringEngine: ScoringEngine = ScoringEngine.POINTS,
    val scoreA: Double = 0.0,
    val scoreB: Double = 0.0,
    val metricLabel: String = "",
    val winnerName: String = "",
    val status: String = "Draft",
    val correctionCount: Int = 0,
    val submittedAtMs: Long? = null,
    val lockedAtMs: Long? = null,
    val lastUpdatedByName: String = "",
)

data class AuditAlertItem(
    val id: String = "",
    val eventId: String = "",
    val matchId: String = "",
    val scoreId: String = "",
    val alertType: String = "",
    val severity: String = "Medium",
    val message: String = "",
    val triggeredByName: String = "",
    val status: String = "Open",
)

data class ScoreAuditItem(
    val id: String = "",
    val eventId: String = "",
    val matchId: String = "",
    val action: String = "",
    val previousSummary: String = "",
    val newSummary: String = "",
    val reason: String = "",
    val actorName: String = "",
    val actorRole: String = "",
)

data class CertificateItem(
    val id: String = "",
    val studentUid: String = "",
    val studentName: String = "",
    val rollNumber: String = "",
    val eventName: String = "",
    val sportName: String = "",
    val position: String = "",
    val imageUrl: String = "",
    val awardedDate: String = "",
)

data class NotificationItem(
    val id: String = "",
    val recipientUid: String = "",
    val title: String = "",
    val message: String = "",
    val category: String = "Announcement",
    val isRead: Boolean = false,
)

data class EligibilityResult(
    val eligible: Boolean,
    val emailVerifiedOk: Boolean,
    val profileCompleteOk: Boolean,
    val ageOk: Boolean,
    val genderOk: Boolean,
    val deadlineOk: Boolean,
    val noDuplicateOk: Boolean,
    val summary: String,
)

data class StandingRow(
    val rank: Int,
    val participantName: String,
    val played: Int,
    val won: Int,
    val drawn: Int,
    val lost: Int,
    val points: Int,
)

data class MedalRow(
    val rank: Int,
    val participantName: String,
    val gold: Int,
    val silver: Int,
    val bronze: Int,
    val total: Int,
)
