# HassDisplay

[![Build HassDisplay APK](https://github.com/jakubhegr18-design/HassDisplay/actions/workflows/build-apk-dev.yml/badge.svg)](https://github.com/jakubhegr18-design/HassDisplay/actions/workflows/build-apk-dev.yml)

HassDisplay turns an old Android phone or tablet into a **Home Assistant voice satellite and wall display**. It keeps the Wyoming voice transport from HassMic and adds a Home Assistant dashboard client, secure long-lived-token storage, and a new `hass_display` integration.

> **Fork notice:** This project is derived from [jeffc/hassmic](https://github.com/jeffc/hassmic) by Jeff Cooper, licensed under [CC BY-SA 4.0](LICENSE). The original Wyoming satellite work, Android audio/service code, and protobuf protocol are retained and extended here. Full attribution is in [NOTICE.md](NOTICE.md).

---

## What works today

- **Wyoming satellite** on port `10700`, discoverable by Home Assistant.
- **Legacy HassMic/Cheyenne protocol** on port `11700` is still present for compatibility.
- **Home Assistant WebSocket client** in the app, with the long-lived access token stored in Android Keystore rather than plain text.
- **New `hass_display` integration** with a config flow, sensors, numbers, switches, selects, a media player, and WebSocket commands (`hass_display/set_state`, `hass_display/send_command`).
- **Foreground background service** so the satellite can keep running, plus boot autostart.
- **Automatic APK builds** on every push and downloadable releases on version tags.

## Being built next

See [DEVELOPMENT.md](DEVELOPMENT.md) for the full roadmap.

- Dashboard views driven by HA entity subscriptions
- Screensaver with clock and photos from a device gallery/folder
- Listening chime and Wyoming timer handling
- Local `micro_wake_word` wake word
- Battery-care modes without root
- Optional local web management with an enable/disable switch and PIN/password

---

## Installing

### 1. Install the Home Assistant integration

HassDisplay ships a HACS-compatible custom integration.

1. In HACS, add `https://github.com/jakubhegr18-design/HassDisplay` as a **custom repository** of type **Integration**.
2. Install **HassDisplay Integration**.
3. Restart Home Assistant.
4. Go to **Settings → Devices & services → Add integration** and search for **HassDisplay**.

You can also copy `custom_components/hass_display` into `<config>/custom_components/` manually.

### 2. Install the Android app

1. Download the APK from the latest GitHub Actions artifact or a `v*` GitHub Release.
2. Install it on the Android device and grant **microphone** and **notifications** permissions.
3. Open the app once. This matters on Android 12+: the service can auto-start, but it cannot access the microphone until the UI has been opened at least once.
4. Enter your Home Assistant URL, for example `http://192.168.1.10:8123`, and a **long-lived access token** from your HA profile. Tap **Save & connect**.
5. Turn on **Enable running in background**. Without this, the app does nothing.

The device should then appear in Home Assistant as a Wyoming satellite, and the `hass_display` entities should become available.

---

## Getting an APK

The workflow at `.github/workflows/build-apk-dev.yml` builds automatically:

- **Every push** → an artifact named `hassdisplay-latest.apk`.
- **Every tag starting with `v`** → a GitHub Release with `app-release.apk` attached and generated release notes.
- **Manual runs** → use the **Run workflow** button on the Actions page.

The build job retries up to three times to survive transient Maven Central rate limits, caches Gradle dependencies, and uses `npm ci` for reproducible installs.

---

## Repository layout

| Path | Purpose |
| --- | --- |
| `app/` | React Native Android application |
| `app/app/` | TypeScript app code: HA client, settings, Wyoming/Cheyenne servers, UI |
| `app/android/` | Native Android project and service code |
| `custom_components/hass_display/` | Home Assistant custom integration |
| `proto/` | Protobuf definitions for the legacy HassMic protocol |
| `.github/workflows/build-apk-dev.yml` | Automatic APK build and release workflow |
| `DEVELOPMENT.md` | Roadmap and local build instructions |
| `NOTICE.md` | Fork attribution |

---

## Building locally

Requires Node 18+, JDK 21 (Android Studio JBR works), and Android SDK 35.

```powershell
cd app
npm.cmd install
cd android
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat assembleRelease --no-daemon
```

The APK is written to `app/android/app/build/outputs/apk/release/app-release.apk`. Use `installRelease` instead of `assembleRelease` to install directly over ADB. More details are in [DEVELOPMENT.md](DEVELOPMENT.md).

Useful checks before pushing:

```powershell
cd app
npm.cmd run typecheck
npm.cmd run lint
```

---

## Protocol notes

HassDisplay speaks two TCP protocols:

- **Wyoming** on port `10700` — the modern Home Assistant voice-satellite protocol.
- **Cheyenne** on port `11700` — the original HassMic integration protocol. The name is an outdated pun from early HassMic versions; the protocol is protobuf-based, with messages encoded to binary, base64-encoded, and sent as newline-separated strings. There is no handshaking; client and server messages are handled independently, and the client sends periodic pings.

See `proto/hassmic.proto` for the message definitions.

---

## License

[![CC BY-SA 4.0][cc-by-sa-shield]][cc-by-sa]

This work is licensed under the [Creative Commons Attribution-ShareAlike 4.0 International License][cc-by-sa]. Original HassMic code remains attributed to Jeff Cooper; see [NOTICE.md](NOTICE.md) and [LICENSE](LICENSE).

[cc-by-sa]: http://creativecommons.org/licenses/by-sa/4.0/
[cc-by-sa-shield]: https://img.shields.io/badge/License-CC%20BY--SA%204.0-lightgrey.svg
