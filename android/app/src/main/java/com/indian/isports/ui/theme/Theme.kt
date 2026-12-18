package com.indian.isports.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val NavyPrimary = Color(0xFF0F172A)
val RoyalBlue = Color(0xFF1D4ED8)
val SkyAccent = Color(0xFF0284C7)
val EmeraldWin = Color(0xFF059669)
val AmberLive = Color(0xFFD97706)
val RoseAlert = Color(0xFFDC2626)
val SlateSurface = Color(0xFFF8FAFC)
val CardWhite = Color(0xFFFFFFFF)

private val LightColors = lightColorScheme(
    primary = RoyalBlue,
    onPrimary = Color.White,
    secondary = EmeraldWin,
    onSecondary = Color.White,
    tertiary = AmberLive,
    background = SlateSurface,
    onBackground = NavyPrimary,
    surface = CardWhite,
    onSurface = NavyPrimary,
    error = RoseAlert,
    onError = Color.White,
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF60A5FA),
    onPrimary = NavyPrimary,
    secondary = Color(0xFF34D399),
    onSecondary = NavyPrimary,
    tertiary = Color(0xFFFBBF24),
    background = NavyPrimary,
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF1E293B),
    onSurface = Color(0xFFF1F5F9),
    error = Color(0xFFF87171),
    onError = NavyPrimary,
)

@Composable
fun ISportsTheme(
    darkTheme: Boolean = false,
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content,
    )
}
