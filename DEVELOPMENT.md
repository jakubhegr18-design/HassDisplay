# HassDisplay development

This repository is a fork of `jeffc/hassmic`. The upstream repository is kept as
the `upstream` git remote. Add your own fork as `origin` when publishing:

```powershell
git remote add origin https://github.com/<you>/HassDisplay.git
git push -u origin dev
```

## Roadmap

- [x] Phase 0: baseline fork builds a release APK
- [x] Phase 1: HA WebSocket client, secure token storage, new `hass_display` integration
- [x] Phase 2: dashboard cards/pages, two-finger quick menu, dedicated Settings page
- [x] Phase 3: screensaver (clock + photos) and listening indicator (audio feedback is supplied by HA/Wyoming)
- [ ] Phase 4: Wyoming timer events and integration bridge
- [x] Phase 5: local `micro_wake_word` wake word
- [ ] Phase 6: battery monitoring and charge-limit adapters
- [x] Local web management (status + settings, PIN/password, enable/disable)
- [x] Multi-device compatibility pass (responsive UI, gesture tuning, vendor battery/autostart shortcuts)
- [ ] Phase 7: autostart/kiosk hardening, signed release

## Build

Requires Node 18+, JDK 21 (Android Studio JBR works), Android SDK 35.

```powershell
cd app
npm.cmd install
cd android
$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat assembleRelease --no-daemon
```

APK: `app/android/app/build/outputs/apk/release/app-release.apk`
