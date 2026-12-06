# Jarvis App (PWA) – Your personal AI that opens your apps
Installable assistant: works on Android, iOS and desktop. Powered by Google Gemini (free tier).

## What it does
- 💬 Chat + 🎤 voice commands (English, Tamil, Hindi) · 🔊 spoken replies · 👂 hands-free "Jarvis, ..." while app is open
- Opens apps (WhatsApp, YouTube, Spotify, Gmail, Maps, Swiggy, Uber, PhonePe...), websites, searches, calls, email drafts, navigation
- ⏰ Reminders (while open) · 📝 Notes · 🌦️ Weather · Install to home screen

## Run locally
`python3 -m http.server 8000` then open http://localhost:8000 (use Chrome).

## Deploy (free, needed for install on phones)
Push to GitHub -> Settings -> Pages -> `main` / root -> open `https://<you>.github.io/<repo>/` on your phone -> browser menu -> **Install app / Add to Home screen**.

## First use
Tap ⚙️ -> paste your free Gemini key (aistudio.google.com -> Get API key) -> Save. The key stays on your device only.
Anyone with access to your phone/browser profile can read it.

## Limits (web apps can't do everything)
- Apps open via a tap-button Jarvis shows (browsers block automatic app launches). It can't tap inside other apps.
- Reminders and hands-free listening only work while the app is open.
- To add Gmail/Spotify/Calendar control, add a tool in `app.js` (`FN` + `TOOLS`) that calls that service's API.

## Make a real APK (optional)
https://www.pwabuilder.com -> paste your GitHub Pages URL -> Android -> download.
