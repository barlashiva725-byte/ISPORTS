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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.indian.isports.data.model.MatchItem
import com.indian.isports.data.model.UserRole
import com.indian.isports.ui.viewmodel.ISportsUiState

@Composable
fun InChargeScreen(
    state: ISportsUiState,
    onSaveScore: (MatchItem, Double, Double, String, String) -> Unit,
) {
    val allowed = state.role == UserRole.IN_CHARGE || state.role == UserRole.MAIN_ADMIN
    val assignedMatches = remember(state.matches, state.inChargeAccount, state.role) {
        val acct = state.inChargeAccount
        if (state.role == UserRole.MAIN_ADMIN || acct == null) {
            state.matches
        } else {
            state.matches.filter { m ->
                m.eventId in acct.assignedEventIds &&
                    (acct.assignedMatchIds.isEmpty() || m.id in acct.assignedMatchIds)
            }
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Spacer(modifier = Modifier.height(8.dp))
            Text("Scoring In-Charge Console", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(
                "Supports all 10 scoring engines, draft saves, 45-minute post-submit correction window, and automatic audit logging.",
                style = MaterialTheme.typography.bodySmall,
            )
        }

        if (!allowed) {
            item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        "Sign in with an active Scoring In-Charge or Main Admin account to enter and submit official match scores.",
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
            return@LazyColumn
        }

        items(assignedMatches, key = { it.id }) { match ->
            val existing = state.scores.firstOrNull { it.matchId == match.id }
            var scoreAText by remember(existing) { mutableStateOf((existing?.scoreA ?: 0.0).toString()) }
            var scoreBText by remember(existing) { mutableStateOf((existing?.scoreB ?: 0.0).toString()) }
            var reason by remember { mutableStateOf("") }
            val locked = existing?.status == "Locked" && state.role != UserRole.MAIN_ADMIN

            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("${match.eventName} · ${match.roundName} M${match.matchNumber}", style = MaterialTheme.typography.labelMedium)
                    Text("${match.participantAName} vs ${match.participantBName}", fontWeight = FontWeight.Bold)
                    Text(
                        "Engine: ${match.scoringEngine.label} (${match.scoringEngine.unitHint}) · Status: ${existing?.status ?: "New"}",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = scoreAText,
                            onValueChange = { scoreAText = it },
                            label = { Text(match.participantAName.take(14)) },
                            enabled = !locked,
                            modifier = Modifier.weight(1f),
                        )
                        OutlinedTextField(
                            value = scoreBText,
                            onValueChange = { scoreBText = it },
                            label = { Text(match.participantBName.take(14)) },
                            enabled = !locked,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it },
                        label = { Text("Correction reason (min 5 chars if post-submit)") },
                        enabled = !locked,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            enabled = !locked && !state.loading,
                            onClick = {
                                onSaveScore(
                                    match,
                                    scoreAText.toDoubleOrNull() ?: 0.0,
                                    scoreBText.toDoubleOrNull() ?: 0.0,
                                    "Draft",
                                    reason,
                                )
                            },
                        ) {
                            Text("Save Draft")
                        }
                        Button(
                            enabled = !locked && !state.loading,
                            onClick = {
                                onSaveScore(
                                    match,
                                    scoreAText.toDoubleOrNull() ?: 0.0,
                                    scoreBText.toDoubleOrNull() ?: 0.0,
                                    "Submitted",
                                    reason,
                                )
                            },
                        ) {
                            Text("Submit Score")
                        }
                    }
                }
            }
        }
        item { Spacer(modifier = Modifier.height(16.dp)) }
    }
}
