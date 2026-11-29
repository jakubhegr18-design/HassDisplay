# HassDisplay

[![Build HassDisplay APK](https://github.com/jakubhegr18-design/HassDisplay/actions/workflows/build-apk-dev.yml/badge.svg)](https://github.com/jakubhegr18-design/HassDisplay/actions/workflows/build-apk-dev.yml)
[![Status: Beta](https://img.shields.io/badge/status-beta-orange.svg)](DEVELOPMENT.md)

[![Add to HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=jakubhegr18-design&repository=HassDisplay&category=integration)

HassDisplay turns an old Android phone or tablet into a **Home Assistant voice satellite and wall display**. It keeps the Wyoming voice transport from HassMic and adds a Home Assistant dashboard client, secure long-lived-token storage, and a new `hass_display` integration.

> **Beta software:** HassDisplay is still in beta. Features may change or break, and some items in the roadmap below are not finished yet. Please report issues.

> **Fork notice:** This project is derived from [jeffc/hassmic](https://github.com/jeffc/hassmic) by Jeff Cooper, licensed under [CC BY-SA 4.0](LICENSE). The original Wyoming satellite work, Android audio/service code, and protobuf protocol are retained and extended here. Full attribution is in [NOTICE.md](NOTICE.md).

---

## What works today

- **Wyoming satellite** on port `10700`, discoverable by Home Assistant.
- **Legacy HassMic/Cheyenne protocol** on port `11700` is still present for compatibility.
- **Home Assistant WebSocket client** in the app, with the long-lived access token stored in Android Keystore rather than plain text.
- **Embedded Home Assistant frontend** as the main dashboard, signed in with your saved long-lived token through HA's supported external-auth API.
- **On-device `micro_wake_word` detection** with bundled `Okay Nabu`, `Hey Jarvis`, and `Hey Mycroft` models. Detections are forwarded to HA over Wyoming and the tablet plays a short local activation sound when the phrase is recognised. A **Home Assistant** wake source is also available as a fallback.
- **Clock and photo screensaver** using a device gallery/folder, started manually from the quick menu or automatically after idle.
- **Compact card mode** as a lightweight fallback, with category tabs, suggested cards, and tap-to-toggle for lights, switches, fans, covers, and booleans.
- **Two-finger swipe up from the bottom** opens a modern quick menu with actions, status, live battery/charging state, the active voice timer, and a dedicated **Settings** page. A small battery badge on the dashboard also shows the charge level and charging state.
- **Wyoming timer events** from Home Assistant are tracked on the tablet and mirrored into `hass_display` as timer entities. The quick menu shows the active timer and time remaining.
- **New `hass_display` integration** with a config flow, sensors, binary sensors, numbers, switches, selects, a media player, and WebSocket commands (`hass_display/set_state`, `hass_display/send_command`, `hass_display/subscribe_commands`). Commands are delivered to the tablet without requiring an admin token.
- **Foreground background service** so the satellite can keep running, plus boot autostart.
- **Opt-in local web management** on port `8088`: view status and change settings from another device on the same Wi-Fi, protected by a PIN/password stored as a salted hash in Android Keystore.
- **Setup group**: one primary device can invite other HassDisplay devices and view status or run core actions (screensaver, dashboard, volume, wake source, HA reconnect, background service) over the LAN. Devices are found by zeroconf or manual IP; invites are short-lived and never expose the management PIN.
- **Automatic APK builds** on every push and downloadable releases on version tags.

## Being built next

See [DEVELOPMENT.md](DEVELOPMENT.md) for the full roadmap.

- Broader battery-care modes without root

---

## Dashboard

Once the app is connected to Home Assistant (see below), the **Dashboard** shows the real Home Assistant frontend inside the app. It uses HA's `?external_auth=1` API: the frontend asks the app for credentials and the app supplies the long-lived token from secure storage. You get the same Lovelace views, cards, navigation, and controls as in a browser — no separate custom UI to maintain.

If you prefer a lighter view, open **Settings → Dashboard style** and choose **Compact cards**. That mode shows live entity cards:

- Cards update automatically through HA's `subscribe_entities` WebSocket feed.
- Tabs filter cards by domain: **All**, **Lights**, **Sensors**, **Climate**, **Media**, and **Covers**.
- On first connect, the app picks a set of suggested cards. Use **Suggested cards** to reload them, add any entity by ID (e.g. `light.kitchen`), or remove cards individually.
- Lights, switches, fans, input booleans, automations, and covers show an **On/Off** button; other entities are read-only.

The selected cards and dashboard style are stored on the device, so you can configure them once and leave the tablet on a wall.

---

## Wake word

The default wake source is **Device**. Detection runs on the tablet with the
ported Home Assistant Android `micro_wake_word` code, using 16 kHz mono PCM from
the microphone. When a model fires, the app:

1. Debounces duplicate model hits.
2. Sends a Wyoming `detection` event to Home Assistant.
3. Starts a Wyoming `run-pipeline` request at `start_stage: asr`, so HA skips
   server-side wake detection and listens for the spoken command.
4. Streams microphone audio to HA and plays HA's response over Wyoming.

Because HA starts at ASR, it does not play a wake sound on this path. HassDisplay
plays a short local activation sound and updates its listening indicator and
`hass_display` sensors. Use **Settings → Wake word → Play activation sound** to
turn the sound off if you prefer silence.

**Settings → Display → Assist overlay over apps** enables a floating version of
the assistant-style transcript/response card. Turning it on opens Android's
**Display over other apps** permission screen; after granting it the card is
shown above other apps. Without the permission it remains inside the app as
before. Tap the overlay to dismiss it.

Open **Settings → Wake word** to choose the model (`Okay Nabu`, `Hey Jarvis`, or
`Hey Mycroft`) or switch the wake source to **Home Assistant**. The HA source is
a fallback: it requires a wake-word engine such as `micro_wake_word` to be
configured on the Home Assistant server.

The ported detection code and bundled models are attributed in [NOTICE.md](NOTICE.md).

---

## Voice timers

Home Assistant sends Wyoming `timer-started`, `timer-updated`, `timer-cancelled`,
and `timer-finished` events to the satellite. HassDisplay tracks those events,
shows the active timer in the quick menu, and mirrors the state into the
`hass_display` integration:

- `binary_sensor.timer_active`
- `sensor.active_timers`
- `sensor.timer_name`
- `sensor.timer_seconds_remaining`
- `sensor.last_timer_event`

Verbose entities such as timer ID, requested hours/minutes/seconds, command
text/language, update time, and a JSON snapshot are available but disabled by
default. Home Assistant remains the timer owner — the tablet does not cancel or
reschedule timers itself.

---

## Quick menu and settings

The app opens on the **Dashboard** by default. Swipe up with **two fingers from the bottom edge** to open the quick menu; a small handle at the bottom center also opens it with a tap, in case the gesture needs tuning on your tablet.

The quick menu has:

- **Background service** On/Off
- **Reconnect Home Assistant**
- **Web management** On/Off (if no PIN is set, it takes you to Settings)
- **Refresh dashboard names** (reload the HA entity registry)
- **Start screensaver**
- Compact status chips (HA, service, Wyoming, legacy)
- Status panel with battery level/charging state, active timer, and management URL
- **Settings** — opens the dedicated settings page

The **Settings** page holds the HA connection (URL + long-lived token), dashboard style (Home Assistant UI or Compact cards), wake word source/model, screensaver, web management, background service, device status, and microphone gain. Tap **Done** to return to the dashboard.

---

## Device compatibility

HassDisplay is tested with several Android phones/tablets. The app is a standalone APK and does **not** require Google Play Services, so it also works on Huawei devices.

| Device | Android | Skin |
|---|---|---|
| Redmi 6 | 9 | MIUI 11 |
| Redmi 9C | 10 | MIUI |
| Redmi 10 2022 | 11–13 | MIUI |
| Moto e22 | 12 | Near-stock |
| Huawei Y5 | 9–10 | EMUI |

On MIUI (**Settings → Apps → Manage apps → HassDisplay**):

- Turn **Autostart** on.
- Set battery saver to **No restrictions**.
- Lock HassDisplay in the recent-apps list.

The **Device & battery** section in the app's Settings page has shortcuts to these screens, with a fallback to Android's app-details page if a vendor screen is absent.

On Huawei/EMUI, allow **Run in background**, **Ignore battery optimization**, and add the app to **Protected apps**. On near-stock Android, just disable battery optimization for HassDisplay.

Notes:

- On Android 12+, the background service starts after boot but the microphone stays unavailable until you open the app once.
- Native charge-limit settings are only available on Pixel/AOSP 15+ devices. On the devices above, battery care is monitor-only plus these vendor settings; there is no guaranteed hardware charge cap.
- On MIUI, `adb install` may fail with `INSTALL_FAILED_USER_RESTRICTED`. Enable **Developer options → Install via USB**, or install the APK from the file manager.
- If Home Assistant is served over plain `http://` (including `http://...` on port 80), the app allows cleartext traffic so the `ws://` dashboard connection works. Using `https://` is still recommended when available.
- Web management needs the app to keep running while the screen is off. On MIUI, set **No restrictions** / **Ignore battery optimizations** for HassDisplay; otherwise the page can show “Failed to fetch” after the device sleeps. Enabling web management in the app prompts for this exemption automatically.

---

## Local web management

Web management runs **on the tablet**, not in the cloud, and is off by default.

1. Open the HassDisplay app on the tablet, swipe up with two fingers, and tap **Settings**.
2. Under **Local web management**, enter a PIN/password (at least 4 characters) and tap **Set PIN**, or choose one directly when enabling the switch.
3. Turn on **Enable web management**. The app shows the URL to open, for example `http://192.168.1.23:8088/`.
4. Open that URL from another device on the same Wi-Fi and sign in with the PIN/password.

The page lets you view connection and service status and edit HA URL/token, device name, volumes, mic gain, background service, and the management toggle/PIN. Sessions expire after one hour; five failed sign-in attempts trigger a 30-second lockout. Turning management off in the app (or in the page) stops the server immediately.

---

## Setup group

Setup group lets one device control a set of other HassDisplay devices on the same Wi-Fi. It reuses local web management, so **web management and a PIN must be enabled on every device** before inviting or joining.

1. On the primary device, open **Settings → Setup group** and enable it.
2. Tap **Create invite**. Copy the `HDG-XXXX-XXXX` code and share it with the other device. The code can only be redeemed for ten minutes.
3. On each secondary device, open **Settings → Setup group**, enter the invite code, then either pick a device from **Find devices** or type its IP address and tap **Join by IP**.
4. The primary device lists every joined device under **Devices you control**. Tap **Status** to refresh HA/service/battery state, or use the action buttons to start/stop the screensaver, open the dashboard, adjust volume, change wake source, reconnect Home Assistant, or toggle the background service.

Discovery uses the same zeroconf mechanism as Home Assistant, with manual IP as a fallback. The invite is used to derive a shared secret; requests use a one-time challenge/response, so neither the invite nor the management PIN is sent in plaintext. HA tokens and management PINs are never shared between devices. Removing a device or leaving the group does not change any device's management PIN.

---

## Installing

### 1. Install the Home Assistant integration

HassDisplay ships a HACS-compatible custom integration. Click the **Add to HACS** button above, or add it manually:

1. In HACS, add `https://github.com/jakubhegr18-design/HassDisplay` as a **custom repository** of type **Integration**.
2. Install (or update to) **HassDisplay Integration** version `0.2.2` or newer.
3. Restart Home Assistant. A restart is required after installing or updating the integration so its WebSocket commands are registered.
4. When the Android app is running on the same network, Home Assistant discovers it automatically — click **Configure** on the discovered **HassDisplay** device and give it a name.
5. To add it manually, go to **Settings → Devices & services → Add integration**, search for **HassDisplay**, and enter the tablet's **IP address** (for example `192.168.1.125`). You do **not** need a device ID; one is generated for you. The device ID field is only for re-adding a tablet you paired before.

You can also copy `custom_components/hass_display` into `<config>/custom_components/` manually, then restart Home Assistant. The long-lived token entered in the Android app does not need admin rights; the integration uses its own WebSocket command instead of subscribing to custom events.

### 2. Install the Android app

1. Download the APK from the latest GitHub Actions artifact or a `v*` GitHub Release.
2. Install it on the Android device and grant **microphone** and **notifications** permissions.
3. Open the app once. This matters on Android 12+: the service can auto-start, but it cannot access the microphone until the UI has been opened at least once.
4. Enter your Home Assistant URL, for example `http://192.168.1.10:8123`, and a **long-lived access token** from your HA profile. Tap **Save & connect**.
5. Turn on **Enable running in background**. Without this, the app does nothing.

The device should then appear in Home Assistant as a Wyoming satellite, and the `hass_display` entities should become available.

For voice commands, make sure your Home Assistant Assist pipeline has speech-to-text and text-to-speech configured. With the default **Device** wake source, the satellite detects the wake word locally and HA starts the pipeline at ASR; no server-side wake engine is required. With the **Home Assistant** wake source, configure a wake-word engine such as `micro_wake_word` in HA.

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
