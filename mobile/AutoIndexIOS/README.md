# AutoIndex iOS App (Expo)

React Native iPhone app for Organize, Analysis, and Batch workflows.

## Prerequisites

- Xcode (for iOS simulator/device builds)
- iOS Simulator or physical iPhone with Expo Go
- Running backend API (`python backend/app.py` or hosted API)

## Configure API base URL

Set an Expo public env var before starting:

```bash
export EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:10034
```

For physical device testing, use your machine LAN IP instead of localhost.

## Run

```bash
cd mobile/AutoIndexIOS
npm install
npm run ios
```

Alternative:

```bash
npm start
```

Then press `i` for iOS simulator, or scan the QR code in Expo Go.

## Validation checklist

- Open Organize tab and select multiple photos from Photos or Files.
- Confirm preview results render in Batch tab.
- Open Analysis tab and analyze a single image.
- Confirm API errors surface clearly when backend is unavailable.
