import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

/// TripMate Beta 2 — iOS (SwiftUI & UIKit) Design Tokens
/// Synced 1:1 with packages/design-tokens/tokens.json
public enum TripMateTokens {

    public enum Colors {
        public static let bgCanvas = dynamicColor(dark: 0x0B0C10, light: 0xF5F6F8)
        public static let surfaceBase = dynamicColor(dark: 0x141720, light: 0xFFFFFF)
        public static let surfaceElevated = dynamicColor(dark: 0x1B1F2A, light: 0xEEF0F4)

        public static let glassFill = dynamicColor(dark: 0x1A1E29, darkAlpha: 0.72, light: 0xFFFFFF, lightAlpha: 0.78)
        public static let glassFillStrong = dynamicColor(dark: 0x161922, darkAlpha: 0.88, light: 0xFFFFFF, lightAlpha: 0.94)
        public static let glassSpecularRim = dynamicColor(dark: 0xFFFFFF, darkAlpha: 0.14, light: 0xFFFFFF, lightAlpha: 0.85)
        public static let borderSubtle = dynamicColor(dark: 0xFFFFFF, darkAlpha: 0.08, light: 0x111318, lightAlpha: 0.08)

        public static let inkPrimary = dynamicColor(dark: 0xF5F6F8, light: 0x111318)
        public static let inkSecondary = dynamicColor(dark: 0xA2AAB8, light: 0x5E6573)
        public static let inkMuted = dynamicColor(dark: 0x6E7685, light: 0x8A92A1)

        public static let accent = dynamicColor(dark: 0xF47763, light: 0xE0563E)
        public static let accentSoft = dynamicColor(dark: 0xF47763, darkAlpha: 0.16, light: 0xE0563E, lightAlpha: 0.12)
        public static let onAccent = Color.white

        public static let success = dynamicColor(dark: 0x34C77B, light: 0x1E9E5A)
        public static let warning = dynamicColor(dark: 0xF5A623, light: 0xC97A00)
        public static let danger = dynamicColor(dark: 0xF05A5A, light: 0xD63B3B)
    }

    public enum Radius {
        public static let sm: CGFloat = 8
        public static let md: CGFloat = 12
        public static let lg: CGFloat = 16
        public static let xl: CGFloat = 20
        public static let sheetTop: CGFloat = 24
        public static let pill: CGFloat = 999
    }

    public enum Spacing {
        public static let xs: CGFloat = 4
        public static let sm: CGFloat = 8
        public static let md: CGFloat = 12
        public static let lg: CGFloat = 16
        public static let xl: CGFloat = 24
        public static let xxl: CGFloat = 32
    }

    private static func dynamicColor(
        dark: UInt32, darkAlpha: CGFloat = 1.0,
        light: UInt32, lightAlpha: CGFloat = 1.0
    ) -> Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let hex = trait.userInterfaceStyle == .dark ? dark : light
            let alpha = trait.userInterfaceStyle == .dark ? darkAlpha : lightAlpha
            return UIColor(
                red: CGFloat((hex >> 16) & 0xFF) / 255.0,
                green: CGFloat((hex >> 8) & 0xFF) / 255.0,
                blue: CGFloat(hex & 0xFF) / 255.0,
                alpha: alpha
            )
        })
        #else
        return Color(
            red: Double((dark >> 16) & 0xFF) / 255.0,
            green: Double((dark >> 8) & 0xFF) / 255.0,
            blue: Double(dark & 0xFF) / 255.0,
            opacity: Double(darkAlpha)
        )
        #endif
    }
}
