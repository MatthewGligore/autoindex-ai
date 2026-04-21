# AutoIndex iOS App (Expo)

Single-screen iPhone app: pick images from **Photos** or **Files** (including **HEIC**), get AI-suggested filenames from the backend, preview results, then **Apply Renames in Photos**.

Owner: Simply Tech Solutions (Matthew Gligore)

Contact: contact@simplytechsolutions.dev

## Prerequisites

- Xcode (for the iOS simulator / dev client)
- Physical iPhone with Expo Go, or simulator
- Backend API running (`python backend/app.py` or a hosted URL), with `pip install -r backend/requirements.txt` (includes HEIC decoding)

## Configure API base URL

```bash
export EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:10034
```

On a physical device, use your Mac’s LAN IP (not `localhost`).

## Run

```bash
cd mobile/AutoIndexIOS
npm install
npm run ios
```

Or:

```bash
npm start
```

Then press `i` or scan the QR code in Expo Go.

## How renaming works on iPhone

- **Photos**: After you apply, the app saves a **new** photo with the suggested name and asks iOS to **delete the original** asset you picked (Photos may show a confirmation).
- **Files**: There is no Photos asset to delete; the app **adds** a new image to your library with the new name.
- During apply, each file is copied through a dedicated temporary cache folder before creating the new asset, then temp files/folders are cleaned up.

iOS does not expose a simple “rename in place” API for every case; this flow matches what Expo can do reliably.

## UI notes

- Top section includes a branded `AutoIndex AI` header and quick stats.
- Suggested names are shown with row status (`Pending`, `Ready`, `Error`).
- Tap a suggested name to open an image preview modal.
- App icon and splash/adaptive icon now use `assets/logo.png`.

## Checklist

- Pick several images → **Get AI Suggestions** → optionally tap a suggested name to preview → **Apply Renames in Photos**.
- If nothing renames, confirm the backend is reachable at `EXPO_PUBLIC_API_BASE_URL` and that Photos permissions are granted.

## App Store Release (EAS)

This app now includes `eas.json` and a production iOS bundle identifier in `app.json`.

## First-Time Apple Developer Setup (Beginner Path)

If this is your first iOS release, complete this once before running production builds.

1. Create and secure your Apple account
	- Use one Apple ID for all app publishing activity.
	- Enable 2-factor authentication on that Apple ID.

2. Enroll in Apple Developer Program
	- Go to developer.apple.com/programs and enroll.
	- For your situation (solo operator), Individual enrollment is usually correct.
	- Wait for enrollment approval before continuing.

3. Sign in to App Store Connect
	- Open appstoreconnect.apple.com and accept any pending agreements.
	- In Agreements, Tax, and Banking, complete required forms.

4. Create your app identifier (Bundle ID)
	- Open developer.apple.com/account/resources/identifiers/list.
	- Create an App ID using this explicit identifier:
	  - com.simplytechsolutions.autoindex
	- This should match the value in `app.json` under `expo.ios.bundleIdentifier`.

5. Create the app record in App Store Connect
	- In My Apps, click + and create a new iOS app.
	- App name: AutoIndex
	- Primary language: English (or your target language)
	- Bundle ID: com.simplytechsolutions.autoindex
	- SKU: choose any unique internal value, for example AUTOINDEX-IOS-001

6. Prepare required listing fields before submission
	- App description, subtitle, and keywords
	- Privacy policy URL
	- Support URL
	- Screenshots for required iPhone sizes
	- Age rating and App Privacy questionnaire

7. Let EAS manage signing credentials
	- During first production build, allow Expo/EAS to manage certificates and provisioning profiles.
	- This is the fastest and safest path for first-time publishing.

Typical release flow:

```bash
cd mobile/AutoIndexIOS
npx eas login
npx eas build --platform ios --profile production
npx eas submit --platform ios --profile production
```

If your first command fails, run these checks in order:

```bash
cd /Users/mgligore/code/Smart-Image-File-Organizer/mobile/AutoIndexIOS
npx eas --version
npx eas login
npx eas build:configure
npx eas build --platform ios --profile production
```

Common first-time issues:

- Apple Developer enrollment is not complete yet.
- Apple account is missing 2-factor authentication.
- Bundle ID is not created or does not match `app.json`.
- You are not logged into EAS (`npx eas whoami` shows no user).
- App Store Connect agreements/tax forms are incomplete.

Before submitting, ensure App Store Connect metadata and URLs are set:

- Marketing URL: https://simplytechsolutions.dev
- Support URL: https://simplytechsolutions.dev/support.html
- Privacy URL: https://simplytechsolutions.dev/privacy.html
- Contact email: contact@simplytechsolutions.dev
