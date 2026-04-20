# AutoIndex iOS App (Expo)

Single-screen iPhone app: pick images from **Photos** or **Files** (including **HEIC**), get AI-suggested filenames from the backend, then **Apply renames in Photos**.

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

iOS does not expose a simple “rename in place” API for every case; this flow matches what Expo can do reliably.

## Checklist

- Pick several images → **Get suggested names** → confirm list looks right → **Apply renames in Photos**.
- If nothing renames, confirm the backend is reachable at `EXPO_PUBLIC_API_BASE_URL` and that Photos permissions are granted.
