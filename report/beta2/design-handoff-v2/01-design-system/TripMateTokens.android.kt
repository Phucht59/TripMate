package me.heytripmate.design.tokens

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * TripMate Beta 2 — Android (Kotlin / Jetpack Compose) Design Tokens
 * Synced 1:1 with packages/design-tokens/tokens.json
 */
@Immutable
data class TripMateColorPalette(
    val bgCanvas: Color,
    val bgSidebar: Color,
    val surfaceBase: Color,
    val surfaceElevated: Color,
    val glassFill: Color,
    val glassFillStrong: Color,
    val glassSpecularRim: Color,
    val borderSubtle: Color,
    val inkPrimary: Color,
    val inkSecondary: Color,
    val inkMuted: Color,
    val accent: Color,
    val accentSoft: Color,
    val onAccent: Color,
    val success: Color,
    val warning: Color,
    val danger: Color,
    val isDark: Boolean,
)

object TripMatePalettes {
    val Dark = TripMateColorPalette(
        bgCanvas = Color(0xFF0B0C10),
        bgSidebar = Color(0xFF101218),
        surfaceBase = Color(0xFF141720),
        surfaceElevated = Color(0xFF1B1F2A),
        glassFill = Color(0xB81A1E29),
        glassFillStrong = Color(0xE0161922),
        glassSpecularRim = Color(0x24FFFFFF),
        borderSubtle = Color(0x14FFFFFF),
        inkPrimary = Color(0xFFF5F6F8),
        inkSecondary = Color(0xFFA2AAB8),
        inkMuted = Color(0xFF6E7685),
        accent = Color(0xFFF47763),
        accentSoft = Color(0x29F47763),
        onAccent = Color(0xFFFFFFFF),
        success = Color(0xFF34C77B),
        warning = Color(0xFFF5A623),
        danger = Color(0xFFF05A5A),
        isDark = true,
    )

    val Light = TripMateColorPalette(
        bgCanvas = Color(0xFFF5F6F8),
        bgSidebar = Color(0xCCFFFFFF),
        surfaceBase = Color(0xFFFFFFFF),
        surfaceElevated = Color(0xFFEEF0F4),
        glassFill = Color(0xC7FFFFFF),
        glassFillStrong = Color(0xF0FFFFFF),
        glassSpecularRim = Color(0xD9FFFFFF),
        borderSubtle = Color(0x14111318),
        inkPrimary = Color(0xFF111318),
        inkSecondary = Color(0xFF5E6573),
        inkMuted = Color(0xFF8A92A1),
        accent = Color(0xFFE0563E),
        accentSoft = Color(0x1FE0563E),
        onAccent = Color(0xFFFFFFFF),
        success = Color(0xFF1E9E5A),
        warning = Color(0xFFC97A00),
        danger = Color(0xFFD63B3B),
        isDark = false,
    )
}

object TripMateRadius {
    val Sm = 8.dp
    val Md = 12.dp
    val Lg = 16.dp
    val Xl = 20.dp
    val SheetTop = 24.dp
    val Pill = 999.dp
}

object TripMateSpacing {
    val Xs = 4.dp
    val Sm = 8.dp
    val Md = 12.dp
    val Lg = 16.dp
    val Xl = 24.dp
    val Xxl = 32.dp
}

val LocalTripMateColors = staticCompositionLocalOf { TripMatePalettes.Dark }
