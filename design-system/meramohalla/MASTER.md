# Design System Master: MeraMohalla

Built with `ui-ux-pro-max-skill` rules (Accessible & Ethical + Dark OLED Ops Console) and Karachi Heritage Civic palette inspired by `karachiwala.pk`.

## Public Citizen App — Karachi Heritage Civic (Light, WCAG AA/AAA)
- **Canvas (Warm Saddar Limestone):** `#F7F3EC` (`--color-background`)
- **Surface Card:** `#FFFFFF` (`--color-card`)
- **Sandstone Border:** `#E4DCCB` (`--color-border`)
- **Warm Sand Accent:** `#E8D9C5` (`--color-sand`)
- **Primary Deep Arabian Sea Navy:** `#0D1B2A` (`--color-primary`) / On Primary `#FFFFFF`
- **Signature Karachi Mustard CTA:** `#F2B705` (`--color-accent`) / On Accent `#0D1B2A` (10.4:1 AAA contrast)
- **Muted Text:** `#5B6472` (5.7:1 on white, 5.1:1 on `#F7F3EC`)
- **Sea Blue Link:** `#1D5C82`
- **Resolved Civic Green:** `#1E8E5A`
- **Urgent Terracotta Red:** `#E8543E`

## PWA / Mobile Add to Home Screen
- Web App Manifest at `/manifest.webmanifest` (`app/manifest.ts`)
- Service worker at `/sw.js` (`public/sw.js`)
- PNG icons at `/icon-192.png`, `/icon-512.png`, `/apple-touch-icon.png`
- Interactive `PwaInstallProvider` handling native Android/Desktop `beforeinstallprompt` + iOS Safari 2-step "Add to Home Screen" guide modal + dismissible mobile install bar.
