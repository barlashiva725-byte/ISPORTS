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
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.indian.isports.ui.theme.EmeraldWin
import com.indian.isports.ui.theme.NavyPrimary
import com.indian.isports.ui.theme.RoyalBlue
import com.indian.isports.ui.viewmodel.ISportsUiState

@Composable
fun HomeScreen(
    state: ISportsUiState,
    onRefresh: () -> Unit,
    onNavigateAuth: () -> Unit,
) {
    var selectedTab by remember { mutableIntStateOf(0) }
    val tabs = listOf("Events", "Scores", "Standings", "Medals")

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Spacer(modifier = Modifier.height(8.dp))
            Card(
                colors = CardDefaults.cardColors(containerColor = NavyPrimary),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "iSPORTS · Native Android",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.tertiary,
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Live Campus Sports Meet",
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onPrimary,
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "${state.sports.size} Sports · ${state.events.size} Events · ${state.matches.size} Matches",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.85f),
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = onRefresh) {
                            Text("Refresh Live Data")
                        }
                        if (state.userEmail == null) {
                            Button(onClick = onNavigateAuth) {
                                Text("Sign In")
                            }
                        }
                    }
                }
            }
        }

        if (!state.firebaseReady) {
            item {
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                    ),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = "Firebase Config Required",
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onErrorContainer,
                        )
                        Text(
                            text = "Add android/app/google-services.json (or set GitHub Secret GOOGLE_SERVICES_JSON_B64) for project smooth-streamer-2c43l to enable live Firestore, Auth, Storage, and FCM.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onErrorContainer,
                        )
                    }
                }
            }
        }

        item {
            TabRow(selectedTabIndex = selectedTab) {
                tabs.forEachIndexed { index, title ->
                    Tab(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        text = { Text(title, maxLines = 1) },
                    )
                }
            }
        }

        when (selectedTab) {
            0 -> {
                if (state.events.isEmpty()) {
                    item {
                        EmptyCard("No published events loaded yet. Connect Firebase and refresh.")
                    }
                } else {
                    items(state.events, key = { it.id }) { event ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(event.name, fontWeight = FontWeight.Bold)
                                    Text(
                                        event.status,
                                        color = if (event.status == "Live") EmeraldWin else RoyalBlue,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                                Text(
                                    "${event.sportName} · ${event.competitionLevel} · ${event.genderCategory} (${event.minAge}–${event.maxAge} yrs)",
                                    style = MaterialTheme.typography.bodySmall,
                                )
                                Text(
                                    "Venue: ${event.venue} · Engine: ${event.scoringEngine.name}",
                                    style = MaterialTheme.typography.bodySmall,
                                )
                            }
                        }
                    }
                }
            }

            1 -> {
                if (state.matches.isEmpty()) {
                    item { EmptyCard("No match fixtures available yet.") }
                } else {
                    items(state.matches, key = { it.id }) { match ->
                        val score = state.scores.firstOrNull { it.matchId == match.id }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text(
                                    "${match.eventName} · ${match.roundName} M${match.matchNumber}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = RoyalBlue,
                                )
                                Text(
                                    "${match.participantAName} vs ${match.participantBName}",
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    if (score != null && score.status != "Draft") {
                                        "${score.scoreA} – ${score.scoreB} · Winner: ${score.winnerName} (${score.status})"
                                    } else {
                                        "Status: ${match.status} · Awaiting official score"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                )
                            }
                        }
                    }
                }
            }

            2 -> {
                if (state.standings.isEmpty()) {
                    item { EmptyCard("Standings appear once submitted match scores exist.") }
                } else {
                    items(state.standings, key = { "${it.rank}_${it.participantName}" }) { row ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text("#${row.rank}  ${row.participantName}", fontWeight = FontWeight.SemiBold)
                                Text("P${row.played} W${row.won} D${row.drawn} L${row.lost} · ${row.points} pts")
                            }
                        }
                    }
                }
            }

            3 -> {
                if (state.medals.isEmpty()) {
                    item { EmptyCard("Medal tally appears after events are completed and published.") }
                } else {
                    items(state.medals, key = { "${it.rank}_${it.participantName}" }) { row ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text("#${row.rank}  ${row.participantName}", fontWeight = FontWeight.SemiBold)
                                Text("G:${row.gold} S:${row.silver} B:${row.bronze} (${row.total})")
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(16.dp)) }
    }
}

@Composable
private fun EmptyCard(message: String) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = message,
            modifier = Modifier.padding(16.dp),
            style = MaterialTheme.typography.bodyMedium,
        )
    }
}
