# iSPORTS — Sports Event Management, Registration & Live Scoring Platform

**One Platform. Every Sport. Every Score. Every Result.**

---

## 🌐 Open iSPORTS Web App

- **Live Web App:** [Open iSPORTS](https://ais-pre-67tj3pm7jwsoicu2zrenyv-436628555920.asia-east1.run.app)
- **GitHub Pages:** [https://barlashiva725-byte.github.io/ISPORTS/](https://barlashiva725-byte.github.io/ISPORTS/)
  *(Enable once under **Settings → Pages → Source → GitHub Actions**.)*

> **Note:** GitHub Pages hosts the frontend only (no Express backend routes). Firebase Auth, Firestore, Google Calendar, and Google Drive run directly from the browser—add `barlashiva725-byte.github.io` under **Firebase Authentication → Authorized domains** if signing in there.

---

## 📱 Download iSPORTS Android APK (Mobile)

- **Latest Release APK:** [Download iSPORTS-app.apk](https://github.com/barlashiva725-byte/ISPORTS/releases/latest)

1. Open the link above on your Android phone (or tap **Releases → iSPORTS Android App (Latest APK)** in this repository).
2. Download **`iSPORTS-app.apk`** and tap it to install.
   *(If prompted, allow your browser to install apps from this source.)*

> If the APK release is not visible yet, open **Actions → Build iSPORTS Android APK → Run workflow**.
> *(GitHub Actions sometimes reports a temporary `Failed to connect to github.com port 443` error during checkout—simply click **Re-run all jobs** when GitHub's network recovers.)*

---

## Key Features Included

- **40+ Indian Sports & 10 Core Scoring Systems** (Scoring Manual V2, Mandal to International levels, SGFI age divisions).
- **4 Role-Based Portals**: Student Athlete, Scoring In-Charge (offline queue + 45-minute auto-lock), Sub-Administrator, and Main Administrator.
- **Automated 6-Point Eligibility Check** for solo and team registrations.
- **Live Standings, Tie-Aware Rankings (1,1,3,4), Medal Tables & Knockout Brackets**.
- **Google Calendar & Google Drive Sync** inside Student Portal, Admin Console, and `/workspace`.
- **PWA Support** — installable on Android and iOS directly from the browser too.

---

## Automation Files

- `.github/workflows/deploy-web.yml` — Builds and deploys the web app to **GitHub Pages**.
- `.github/workflows/android-apk.yml` — Builds the native Kotlin + Jetpack Compose Android APK (**`iSPORTS-v1.0.0-debug.apk`**, package `com.indian.isports`) with Java 21, Android SDK 35, and Gradle 8.11.1.
- `.github/workflows/build-android-apk.yml` — Legacy Capacitor APK workflow (manual `workflow_dispatch` only; never overwrites the native `android/` project).
- `capacitor.config.json` — Android app metadata (`com.indian.isports`, `iSPORTS`).
