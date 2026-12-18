package com.indian.isports.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import com.indian.isports.data.model.EligibilityResult
import com.indian.isports.data.model.SportEvent
import com.indian.isports.data.model.UserProfile
import com.indian.isports.ui.viewmodel.ISportsUiState

@Composable
fun StudentScreen(
    state: ISportsUiState,
    eligibilityFor: (SportEvent) -> EligibilityResult,
    onSaveProfile: (UserProfile) -> Unit,
    onRegister: (SportEvent, String, String) -> Unit,
) {
    val initial = state.profile
    var fullName by remember(initial) { mutableStateOf(initial?.fullName.orEmpty()) }
    var rollNumber by remember(initial) { mutableStateOf(initial?.rollNumber.orEmpty()) }
    var dob by remember(initial) { mutableStateOf(initial?.dob ?: "2006-05-10") }
    var ageText by remember(initial) { mutableStateOf((initial?.age ?: 19).toString()) }
    var department by remember(initial) { mutableStateOf(initial?.department ?: "CSE") }
    var institution by remember(initial) {
        mutableStateOf(initial?.institutionName ?: "Govt. Polytechnic College, Nalgonda")
    }
    var gender by remember(initial) { mutableStateOf(initial?.gender ?: "Male") }
    var phone by remember(initial) { mutableStateOf(initial?.phone.orEmpty()) }
    var teamName by remember { mutableStateOf("") }
    var teamMembersCsv by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Spacer(modifier = Modifier.height(8.dp))
            Text("Student Athlete Portal", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        }

        if (state.userEmail == null || !state.emailVerified) {
            item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        "Sign in with a verified student account in the Account tab to manage your profile and register for events.",
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
            return@LazyColumn
        }

        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Athlete Profile", fontWeight = FontWeight.Bold)
                    OutlinedTextField(fullName, { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(rollNumber, { rollNumber = it }, label = { Text("Roll Number") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(dob, { dob = it }, label = { Text("DOB (YYYY-MM-DD)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(ageText, { ageText = it }, label = { Text("Age") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(department, { department = it }, label = { Text("Department") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(institution, { institution = it }, label = { Text("Institution") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(gender, { gender = it }, label = { Text("Gender (Male / Female / Other)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(phone, { phone = it }, label = { Text("Phone Number") }, modifier = Modifier.fillMaxWidth())
                    Button(
                        onClick = {
                            onSaveProfile(
                                UserProfile(
                                    fullName = fullName,
                                    rollNumber = rollNumber,
                                    dob = dob,
                                    age = ageText.toIntOrNull() ?: 19,
                                    department = department,
                                    institutionName = institution,
                                    gender = gender.takeIf { it in listOf("Male", "Female", "Other") } ?: "Other",
                                    phone = phone,
                                ),
                            )
                        },
                        enabled = !state.loading,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Save Student Profile")
                    }
                }
            }
        }

        item {
            Text("Event Registration (6-Point Eligibility)", fontWeight = FontWeight.Bold)
            OutlinedTextField(teamName, { teamName = it }, label = { Text("Team Name (for Team events)") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(teamMembersCsv, { teamMembersCsv = it }, label = { Text("Team Members (comma-separated)") }, modifier = Modifier.fillMaxWidth())
        }

        items(state.events, key = { it.id }) { event ->
            val check = eligibilityFor(event)
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(event.name, fontWeight = FontWeight.Bold)
                    Text("${event.sportName} · ${event.registrationType} · ${event.genderCategory} · Ages ${event.minAge}–${event.maxAge}", style = MaterialTheme.typography.bodySmall)
                    Text(
                        check.summary,
                        style = MaterialTheme.typography.bodySmall,
                        color = if (check.eligible) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.error,
                    )
                    Button(
                        onClick = { onRegister(event, teamName, teamMembersCsv) },
                        enabled = check.eligible && !state.loading,
                    ) {
                        Text("Register")
                    }
                }
            }
        }

        item {
            Text("My Registrations (${state.myRegistrations.size})", fontWeight = FontWeight.Bold)
        }
        items(state.myRegistrations, key = { it.id }) { reg ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(reg.eventName, fontWeight = FontWeight.SemiBold)
                    Text("Status: ${reg.status} · Type: ${reg.registrationType}", style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        item {
            Text("Winner Certificates (${state.certificates.size})", fontWeight = FontWeight.Bold)
        }
        items(state.certificates, key = { it.id }) { cert ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text("${cert.eventName} — ${cert.position}", fontWeight = FontWeight.SemiBold)
                    Text("${cert.sportName} · ${cert.awardedDate}", style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        item {
            Text("Notifications (${state.notifications.size})", fontWeight = FontWeight.Bold)
        }
        items(state.notifications, key = { it.id }) { notif ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(notif.title, fontWeight = FontWeight.SemiBold)
                    Text(notif.message, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        item { Spacer(modifier = Modifier.height(16.dp)) }
    }
}
