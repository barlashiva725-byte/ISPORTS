package com.indian.isports

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.SportsScore
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.indian.isports.ui.screens.AdminScreen
import com.indian.isports.ui.screens.AuthScreen
import com.indian.isports.ui.screens.HomeScreen
import com.indian.isports.ui.screens.InChargeScreen
import com.indian.isports.ui.screens.StudentScreen
import com.indian.isports.ui.theme.ISportsTheme
import com.indian.isports.ui.viewmodel.ISportsViewModel

private data class NavDestination(val label: String, val icon: ImageVector)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ISportsTheme {
                ISportsApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ISportsApp(vm: ISportsViewModel = viewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }
    var selectedTab by remember { mutableIntStateOf(0) }
    val context = LocalContext.current

    val notifPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { }

    LaunchedEffect(Unit) {
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
        ) {
            notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    LaunchedEffect(state.error, state.notice) {
        val message = state.error ?: state.notice ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(message)
        vm.clearFeedback()
    }

    val destinations = listOf(
        NavDestination("Home", Icons.Default.EmojiEvents),
        NavDestination("Student", Icons.Default.School),
        NavDestination("Scoring", Icons.Default.SportsScore),
        NavDestination("Admin", Icons.Default.AdminPanelSettings),
        NavDestination("Account", Icons.Default.Person),
    )

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        snackbarHost = { SnackbarHost(snackbarHostState) },
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        "iSPORTS · v${BuildConfig.VERSION_NAME}",
                        fontWeight = FontWeight.Bold,
                    )
                },
                actions = {
                    Text(
                        text = state.role.label,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary,
                    )
                },
            )
        },
        bottomBar = {
            NavigationBar {
                destinations.forEachIndexed { index, dest ->
                    NavigationBarItem(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        icon = { Icon(dest.icon, contentDescription = dest.label) },
                        label = { Text(dest.label, maxLines = 1) },
                    )
                }
            }
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            if (state.loading) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }
            when (selectedTab) {
                0 -> HomeScreen(
                    state = state,
                    onRefresh = vm::refreshAll,
                    onNavigateAuth = { selectedTab = 4 },
                )
                1 -> StudentScreen(
                    state = state,
                    eligibilityFor = vm::eligibilityFor,
                    onSaveProfile = vm::saveProfile,
                    onRegister = vm::registerForEvent,
                )
                2 -> InChargeScreen(
                    state = state,
                    onSaveScore = vm::saveScore,
                )
                3 -> AdminScreen(
                    state = state,
                    onReviewRegistration = vm::reviewRegistration,
                    onToggleScoreLock = vm::toggleScoreLock,
                    onResolveAlert = vm::resolveAlert,
                )
                4 -> AuthScreen(
                    state = state,
                    onSignIn = vm::signIn,
                    onSignUp = vm::signUp,
                    onPasswordReset = vm::sendPasswordReset,
                    onResendVerification = vm::resendVerification,
                    onRefreshVerification = vm::refreshVerification,
                    onSignOut = vm::signOut,
                )
            }
        }
    }
}
