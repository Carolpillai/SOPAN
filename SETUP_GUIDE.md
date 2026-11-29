# SOPAN — Setup, Build & Deployment Guide

## 1. Architecture Overview
- **Layer A (`src/`)**: Expo SDK 52 + React Native + TypeScript + Expo Router + `expo-sqlite` + `expo-secure-store` + `expo-speech`.
- **Layer B (`modules/sopan-screen-engine/`)**: Custom Expo Modules API Kotlin native Android engine (`SopanAccessibilityService`, UI hierarchy extraction, sensitive banking screen blocker, ML Kit OCR dependency).
- **Layer C (`backend/` & `firebase/`)**: Secure Express + `@google/genai` server holding `GEMINI_API_KEY`, plus `firebase/firestore.rules`.

---

## 2. Credentials You Must Supply Manually
1. **Mobile App (`.env` in project root — copy from `.env.example`)**:
   - `EXPO_PUBLIC_API_URL`: URL of your deployed SOPAN backend (e.g., `http://10.0.2.2:8787` for Android emulator or your Cloud Run URL).
   - `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`.
   > Without these, SOPAN automatically runs in **Offline Ready** mode using local SQLite and deterministic fallback guidance.

2. **AI Backend (`backend/.env` — copy from `backend/.env.example`)**:
   - `GEMINI_API_KEY`: Your Google Gemini API key (kept strictly on the server, never in the mobile app).

---

## 3. Running Locally
```bash
# 1. Start the secure AI backend (optional, offline fallback works without it)
cd backend
npm install
npm run dev

# 2. Start the Expo app
cd ..
npx expo start
```

---

## 4. Building for a Real Android Phone (with Native AccessibilityService)
Expo Go does not include custom native Kotlin modules (`SopanScreenEngine`). Build an Android Development or Preview APK using EAS Build:

```bash
# Install dependencies & verify project health
npx expo-doctor

# Generate native android/ directory if building locally
npx expo prebuild --platform android

# Cloud build via EAS (no local Android Studio required)
npx eas-cli@latest build --platform android --profile development
# Or standalone shareable APK:
npx eas-cli@latest build --platform android --profile preview
```

Once installed on an Android phone:
1. Open **SOPAN -> Settings -> Permissions & Screen Access**.
2. Tap **Set Up Screen Access** to open Android Accessibility Settings.
3. Enable **SOPAN Screen Guidance**.
4. Return to SOPAN and tap **Understand My Screen -> Start Screen Guidance**.

---

## 5. Verification Commands
```bash
npx tsc --noEmit
npx expo lint
npm test
```
