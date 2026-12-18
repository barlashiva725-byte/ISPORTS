package com.indian.isports.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.indian.isports.ui.viewmodel.ISportsUiState

@Composable
fun AuthScreen(
    state: ISportsUiState,
    onSignIn: (String, String) -> Unit,
    onSignUp: (String, String, String) -> Unit,
    onPasswordReset: (String) -> Unit,
    onResendVerification: () -> Unit,
    onRefreshVerification: () -> Unit,
    onSignOut: () -> Unit,
) {
    var isSignUp by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Account & Role Access",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Supports Student Athlete, Scoring In-Charge, Sub-Admin, and Main Admin roles via Firebase Authentication.",
            style = MaterialTheme.typography.bodySmall,
        )

        if (state.userEmail != null) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text("Signed in as", style = MaterialTheme.typography.labelMedium)
                    Text(state.userEmail, fontWeight = FontWeight.Bold)
                    Text("Active Role: ${state.role.label}")
                    Text(
                        if (state.emailVerified) {
                            "Email Verified"
                        } else {
                            "Email NOT verified yet — check your inbox and tap Refresh."
                        },
                        color = if (state.emailVerified) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.error,
                    )
                    state.fcmTokenPreview?.let { token ->
                        Text("Push Notifications Active (token: $token)", style = MaterialTheme.typography.bodySmall)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (!state.emailVerified) {
                            Button(onClick = onResendVerification) {
                                Text("Resend Link")
                            }
                        }
                        OutlinedButton(onClick = onRefreshVerification) {
                            Text("Refresh Status")
                        }
                    }
                    OutlinedButton(onClick = onSignOut) {
                        Text("Sign Out")
                    }
                }
            }
            return@Column
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = { isSignUp = false }) {
                        Text("Sign In", fontWeight = if (!isSignUp) FontWeight.Bold else FontWeight.Normal)
                    }
                    TextButton(onClick = { isSignUp = true }) {
                        Text("Student Sign Up", fontWeight = if (isSignUp) FontWeight.Bold else FontWeight.Normal)
                    }
                }

                if (isSignUp) {
                    OutlinedTextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        label = { Text("Full Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email Address") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                )

                Button(
                    onClick = {
                        if (isSignUp) onSignUp(email, password, fullName) else onSignIn(email, password)
                    },
                    enabled = state.firebaseReady && !state.loading && email.isNotBlank() && password.length >= 6,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(if (isSignUp) "Create Verified Student Account" else "Sign In")
                }

                if (!isSignUp) {
                    TextButton(
                        onClick = { onPasswordReset(email) },
                        enabled = state.firebaseReady && email.isNotBlank(),
                    ) {
                        Text("Send Password Reset Email")
                    }
                }
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
    }
}
