package com.indian.isports.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.indian.isports.data.model.AuditAlertItem
import com.indian.isports.data.model.RegistrationItem
import com.indian.isports.data.model.ScoreRecord
import com.indian.isports.data.model.UserRole
import com.indian.isports.ui.viewmodel.ISportsUiState

@Composable
fun AdminScreen(
    state: ISportsUiState,
    onReviewRegistration: (RegistrationItem, Boolean, String) -> Unit,
    onToggleScoreLock: (ScoreRecord, Boolean) -> Unit,
    onResolveAlert: (AuditAlertItem, String) -> Unit,
) {
    val isAdmin = state.role == UserRole.MAIN_ADMIN || state.role == UserRole.SUB_ADMIN

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                if (state.role == UserRole.MAIN_ADMIN) "Main Admin Console" else "Sub-Admin Console",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                "Registrations, score locking, audit alerts, and governance records.",
                style = MaterialTheme.typography.bodySmall,
            )
        }

        if (!isAdmin) {
            item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        "Sign in with a verified Main Admin or Sub-Admin account to manage registrations, score locks, and audit alerts.",
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
            return@LazyColumn
        }

        item { Text("Pending Registrations (${state.allRegistrations.count { it.status == "Pending" }})", fontWeight = FontWeight.Bold) }
        items(state.allRegistrations.take(40), key = { it.id }) { reg ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${reg.studentName} (${reg.rollNumber}) · ${reg.eventName}", fontWeight = FontWeight.SemiBold)
                    Text("${reg.department} · Age ${reg.studentAge} · Status: ${reg.status}", style = MaterialTheme.typography.bodySmall)
                    if (reg.status == "Pending") {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onReviewRegistration(reg, true, "Approved in Android console") }, enabled = !state.loading) {
                                Text("Approve")
                            }
                            OutlinedButton(onClick = { onReviewRegistration(reg, false, "Rejected in Android console") }, enabled = !state.loading) {
                                Text("Reject")
                            }
                        }
                    }
                }
            }
        }

        if (state.role == UserRole.MAIN_ADMIN) {
            item { Text("Score Lock Controls (${state.scores.size})", fontWeight = FontWeight.Bold) }
            items(state.scores.take(30), key = { it.id }) { score ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(score.metricLabel.ifBlank { "Match ${score.matchId}" }, fontWeight = FontWeight.SemiBold)
                        Text("Status: ${score.status} · Corrections: ${score.correctionCount}", style = MaterialTheme.typography.bodySmall)
                        val locked = score.status == "Locked"
                        OutlinedButton(
                            onClick = { onToggleScoreLock(score, !locked) },
                            enabled = !state.loading,
                        ) {
                            Text(if (locked) "Unlock Score" else "Lock Score")
                        }
                    }
                }
            }
        }

        item { Text("Audit Alerts (${state.auditAlerts.size})", fontWeight = FontWeight.Bold) }
        items(state.auditAlerts.take(30), key = { it.id }) { alert ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("[${alert.severity}] ${alert.alertType}", fontWeight = FontWeight.SemiBold)
                    Text(alert.message, style = MaterialTheme.typography.bodySmall)
                    Text("Status: ${alert.status} · Triggered by ${alert.triggeredByName}", style = MaterialTheme.typography.bodySmall)
                    if (alert.status != "Resolved") {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { onResolveAlert(alert, "Acknowledged") }, enabled = !state.loading) {
                                Text("Acknowledge")
                            }
                            Button(onClick = { onResolveAlert(alert, "Resolved") }, enabled = !state.loading) {
                                Text("Resolve")
                            }
                        }
                    }
                }
            }
        }

        item { Text("Recent Audit Log (${state.auditLogs.size})", fontWeight = FontWeight.Bold) }
        items(state.auditLogs.take(25), key = { it.id }) { log ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text("${log.action} · ${log.actorRole} (${log.actorName})", fontWeight = FontWeight.SemiBold)
                    Text("${log.previousSummary} → ${log.newSummary}", style = MaterialTheme.typography.bodySmall)
                    if (log.reason.isNotBlank()) {
                        Text("Reason: ${log.reason}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
        item { Spacer(modifier = Modifier.height(16.dp)) }
    }
}
