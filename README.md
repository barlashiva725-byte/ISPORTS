# iSPORTS — Sports Event Management, Registration & Live Scoring Platform

**One Platform. Every Sport. Every Score. Every Result.**

---

## 🌐 Open iSPORTS Web App

- **Live Web App (Instant Access):** [Open iSPORTS](https://ais-pre-67tj3pm7jwsoicu2zrenyv-436628555920.asia-east1.run.app)
- **GitHub Pages (Auto-Deployed on every push to `main`):**
  Enable once under **Settings → Pages → Source → GitHub Actions**.
  After the `Deploy iSPORTS Web App (GitHub Pages)` workflow finishes, GitHub will show your live clickable link (`https://<your-username>.github.io/<repo-name>/`).

> **Custom Domain (`www.isports.indian.in`):** See **Admin Console → Settings** for Google Cloud Run domain mapping and DNS CNAME instructions (`ghs.googlehosted.com`).
> **Note for GitHub Pages:** GitHub Pages hosts the frontend only (no Node/Express server routes like `/api/server-time` or GitHub OAuth push). Firebase Auth, Firestore, Google Calendar, and Google Drive work directly from the browser; add your GitHub Pages domain to **Firebase Authentication → Authorized domains** if you use it for login.

---

## 📱 Download iSPORTS Android APK (Mobile)

Every push to `main` automatically runs **Actions → Build iSPORTS Android APK** (using Capacitor + Android SDK on GitHub's cloud runners—no local Android Studio required) and publishes the installable file to **GitHub Releases**.

1. On your Android phone, open this repository on GitHub.
2. Tap **Releases → iSPORTS Android App (Latest APK)**.
3. Download **`iSPORTS-app.apk`** and tap it to install.
   *(If prompted, allow your browser to install apps from this source.)*

> To trigger a fresh APK build anytime, open **Actions → Build iSPORTS Android APK → Run workflow**.

---

## Key Features Included

- **40+ Indian Sports & 10 Core Scoring Systems** (Scoring Manual V2, Mandal to International levels, SGFI age divisions).
- **4 Role-Based Portals**: Student Athlete, Scoring In-Charge (offline queue + 45-minute auto-lock), Sub-Administrator, and Main Administrator.
- **Automated 6-Point Eligibility Check** for solo and team registrations.
- **Live Standings, Tie-Aware Rankings (1,1,3,4), Medal Tables & Knockout Brackets**.
- **Google Calendar & Google Drive Sync** (built-in inside Student Portal, Admin Console, and `/workspace`).
- **PWA Support** — installable on Android and iOS directly from the browser too.

---

## Included Automation Files

- `.github/workflows/deploy-web.yml` — Automatically builds and deploys the iSPORTS web app to **GitHub Pages**.
- `.github/workflows/build-android-apk.yml` — Automatically builds **`iSPORTS-app.apk`** with Capacitor and publishes it to **GitHub Releases**.
- `capacitor.config.json` — Android app metadata (`in.indian.isports`, `iSPORTS`).
