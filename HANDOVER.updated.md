# HassDisplay — handover (updated)

Poslední aktualizace / Last updated: 2026-11-30
Supersedes `HANDOVER.md` (stale, untracked; do not use). Original handover is in
Czech; this update is in English and adds a full investigation of two issues.
**The fixes proposed in §9 were applied on 2026-11-29** (see §11 for status);
the `v0.1.7-hassdisplay` verification is in §13. The diff text below is kept for
reference.

---

## 1. What HassDisplay is

Attributed fork of HassMic (`jeffc/hassmic`), CC BY-SA 4.0 + Apache-2.0,
attribution in `NOTICE.md`. Goal: Android Home Assistant voice satellite / wall
dashboard / screensaver / battery-care / multi-device management.

- Repo: https://github.com/jakubhegr18-design/HassDisplay
- Branch: `dev`; `HANDOVER.md` is stale/untracked, `HANDOVER.updated.md` is authoritative
- Last commit before this handover update: `0b7bf9a` (before: `11b075b`, `f9a8b78`)
- Previous GitHub release: `v0.1.4-hassdisplay`
- `v0.1.7-hassdisplay` is the release for this verification round
  (`v0.1.5`/`v0.1.6` were intentionally skipped)

---

## 2. Important constants

- App version in UI: `0.1.7-hassdisplay` (`app/app/constants.ts`, `APP_VERSION`)
- Integration `custom_components/hass_display`: manifest `0.2.3`
- Wyoming port: `10700` (`WYOMING_PORT`, `constants.ts`)
- Legacy Cheyenne port: `11700` (`HASSMIC_PORT`)
- Web management port: `8088` (`MANAGEMENT_PORT`)
- HA server: `192.168.1.123:80`
- Audio: `AUDIO_INFO = {rate:16000, channels:1, width:2, source:6}`
- Events: `EVENT_VOICE_TRANSCRIPT='hassdisplay-voice-transcript'`,
  `EVENT_VOICE_RESPONSE='hassdisplay-voice-response'`,
  `EVENT_VOICE_STOPPED='hassdisplay-voice-stopped'`,
  `EVENT_WAKE_DETECTION='hassdisplay-wake-detection'`

---

## 3. Repo map

**Top-level** (`C:\Users\petrh\Documents\HassDisplay`):
`app/`, `app/app/`, `app/android/`, `custom_components/`, `proto/`, `scripts/`,
`.github/`, `hacs.json`, `requirements.txt`, `VERSION`, `LICENSE`, `NOTICE.md`,
`README.md`, `DEVELOPMENT.md`, `HANDOVER.md`.

**Android app — React Native, package `com.thejeffcooper.hassmic`, `MainActivity` `"HassDisplay"`:**

- `app/android/app/src/main/AndroidManifest.xml`
- `app/android/app/src/main/java/com/thejeffcooper/hassmic/`
  `MainActivity.kt`, `MainApplication.kt`, `BackgroundTaskService.java`,
  `BackgroundEventService.java`, `BackgroundTaskModule.java`,
  `AssistOverlayModule.java`, `WakeLockModule.java`, `DisplayStateModule.java`,
  `WakeWordModule.java`, `WakeWordDetector.java`, `MicroFrontend.java`,
  `AutostartModule.java`, `SecureStorageModule.java`, `GalleryModule.java`,
  `DeviceCompatModule.java`, `HassMicPackage.java`, `proto/`, `cpp/`, `jni/`
- `app/app/wyoming.ts` — **Wyoming server** (TCP 10700), `WyomingPacket`,
  `ReceiveStateMachine`, `ClientHandler`, `WyomingServer`
- `app/app/cheyenne.ts` — legacy Cheyenne (TCP 11700)
- `app/app/backgroundtask.ts` — `BackgroundTaskManager`
- `app/app/zeroconf.ts` — `_wyoming._tcp`, `_hassmic._tcp`, `_hassdisplay._tcp`
- `app/app/voiceSession.ts`, `ListeningOverlay.tsx`, `assistOverlay.ts`, `main.tsx`
- `app/app/wakeWord.ts`, `settings.ts`, `constants.ts`, `pcm.ts`, `haClient.ts`
- `app/index.js` — `AppRegistry.registerHeadlessTask('HassmicBackgroundTask', ...)`
- `app/node_modules/react-native-tcp-socket` (6.2.0), `react-native-zeroconf`,
  `react-native-live-audio-stream`
- `proto/hassmic.proto` — legacy hassmic protobuf

**Home Assistant custom integration `custom_components/hass_display/`:**
`__init__.py`, `config_flow.py`, `const.py`, `coordinator.py`, `entity.py`,
`websocket.py`, `sensor.py`, `binary_sensor.py`, `number.py`, `switch.py`,
`select.py`, `media_player.py`, `strings.json`, `translations/`, `manifest.json`.
Manifest `version 0.2.3`, `zeroconf:["_hassmic._tcp.local."]`, no `requirements`.
**No Wyoming code.** (Separate `custom_components/hassmic/` legacy integration
exists with Wyoming-event→`sensor.*_stt` and Cheyenne; not `hass_display`.)
HA-side Wyoming satellite is **HA core `wyoming`**, independent of `hass_display`.

---

## 4. Devices

### Redmi 6 (main test device)
- USB serial `535090817d25` (Android 9 / SDK 28)
- Wi‑Fi ADB `192.168.1.120:5555` (`adb tcpip 5555`)
- Management `http://192.168.1.120:8088/`
- UUID `0b6a7412-9898-4958-b297-8b86a950b6e5`
- Note: after phone restart ADB may return to USB mode.
- Screen lock disabled: `locksettings set-disabled true`, `settings put secure lockscreen.disabled 1`
- Charging: original issue was cable/source (`CDP`, 0.5 A, 4.57 V,
  `input_current_now=100 mA`, negative `current_now`); after replacing source/cable
  `DCP`, `input_current_now≈1.1 A`, `current_now≈+1 A`, `charge_counter` rising.
  Battery 500 cycles, 2881/3000 mAh.
- Google Play Protect dialog “Send app for security check?” may appear after custom
  APK install — dismiss “Don’t send” / “Always don’t send”.

### moto e22
- USB serial `ZY32H7TT69` (Android 12 / SDK 31)
- IP `192.168.1.122`
- Management `http://192.168.1.122:8088/`
- UUID `e3d84247-1788-4c87-8539-4d6f04395582`
- HA Wyoming entry: `01M8P123PT454MD473R9HHT0MP`
  (device `17396adfe5e2d391e8b1564aa8b75f8f`, satellite
  `assist_satellite.hassmic_wyoming_e3d84247`)
- The old entry `01M8KJ5MNYS4A644NAS7ASK211` was deleted and re-added via zeroconf
  because Wyoming entries do not support in-place host/port reconfiguration.

ADB: `C:\Users\petrh\AppData\Local\Android\Sdk\platform-tools\adb.exe`

---

## 5. Build

JAVA_HOME must be Android Studio JBR, not system Java 27:
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "C:\Users\petrh\AppData\Local\Android\Sdk"
cd app\android
.\gradlew.bat assembleRelease
```
APK `app\android\app\build\outputs\apk\release\app-release.apk`. Typecheck `cd app; npx tsc --noEmit --pretty false`.

---

## 6. Completed features (unchanged)

Wyoming voice transport + legacy Cheyenne; HA WebSocket client, token in Android
Keystore; dashboard = real HA frontend `?external_auth=1` + compact-card fallback;
on-device `micro_wake_word`, local activation sound, wake-screen; Czech UTF‑8 in
Wyoming packets; screensaver; setup group `_hassdisplay._tcp.`; charging binary
sensor; Wyoming timer events → HA mirror; modern UI; native floating assist overlay
(`AssistOverlayModule.java`, `assistOverlay.ts`, `SYSTEM_ALERT_WINDOW`);
`appops get com.thejeffcooper.hassmic SYSTEM_ALERT_WINDOW → allow`; wake word exits
screensaver; quick-menu button `Mluvit (spustit Assist)` starts a manual Wyoming
ASR session; empty/whitespace/punctuation-only transcript and `voice-stopped`
without text show `Nic nebylo řečeno` in the native overlay (Czech UTF-8).

---

## 7. Current open problem (updated with investigation)

### Symptoms reported

- (a) HA log repeated every 10–60 min:
  `homeassistant.components.wyoming.coordinator: Error fetching 192.168.1.120:10700 data: Unable to get info from 192.168.1.120:10700`
  **and same for `192.168.1.116:10700`.**
- (b) Transcript on screen is an **empty full-screen block**; HA reply shows but
  **“YOU SAID” transcript missing**; no `hass_display` errors; no `assist_pipeline`
  /`stt` errors.
- HA has custom integration `hass_display` loaded; warning **“Detected that custom
  integration 'hass_display' has an update listener”** (benign; `add_update_listener`
  → `async_reload`, `__init__.py`).
- Wake word on device (`micro_wake_word`); audio → HA over Wyoming; HA pipeline
  **“Sage AI”**, **`stt.groqcloud_whisper`** (custom `groq_cloud_api`), **language `cs`**.
- App receives `describe` pings from HA (logcat); no `transcript`/`synthesize`/
  `voice-stopped` seen in earlier logcat; `SYSTEM_ALERT_WINDOW` allowed;
  `AssistOverlayModule.updateOverlay` logic correct.

### Investigation summary (no code changed)

Full evidence in the investigation report. Short version:

**Wyoming `describe`→`info` is PROVABLY CORRECT in code and wire format.**
`describe` handler `app/app/wyoming.ts:530-602`. `WyomingPacket.toBytes()`
`wyoming.ts:164-179`: header `JSON.stringify({type,payload_length,data})` + `\n`
(0x0A) + `payload_length` raw bytes. `data` inline; `data_length` not emitted.
`payload_length` correct; UTF-8. `info` = `{asr:[],tts:[],handle:[],intent:[],
wake:[micro_wake_word…]|[], satellite:{name,attribution,installed,description,
version,area,has_vad,supports_trigger,active_wake_words,max_active_wake_words,
snd_format}, version}`. Verified against real **`wyoming` 1.11.0**
`async_read_event`/`Info.from_event` and a **live `describe`→`info` on
`192.168.1.120:10700`** (`satellite.installed=true`).
`custom_components/hass_display` has **no Wyoming**; `Unable to get info` is
**HA core `wyoming`**, not `hass_display`.

### Most likely cause of (a)

`Unable to get info` ⇒ HA got no `info` within 5 s. Ranked:

1. **Wyoming server not listening / not reachable on `0.0.0.0:10700`.**
   `WyomingServer.startServer()` `wyoming.ts:964-1039` is called **only** inside
   optional background `BackgroundTaskManager.run_fn` `backgroundtask.ts:153`;
   `listen({port:10700,host:'0.0.0.0'})` `wyoming.ts:1033`; gated by
   `isEnabled`/`STORAGE_KEY_RUN_BACKGROUND_TASK` + `RECORD_AUDIO` +
   `Settings.waitForReady()` `backgroundtask.ts:133-164`; started/stopped by
   `main.tsx` `isBackgroundTaskEnabled`; foreground service `BackgroundTaskService`
   (`microphone|mediaPlayback`, `WAKE_LOCK`, `acquireWakeLockNow`); **async
   `listen()` error silent** `wyoming.ts:979-1037` (no `server.on('error')`);
   `stopServer`; 60 s `socket.setTimeout` `wyoming.ts:354,998-1010`; Android
   kill/doze/battery. **`192.168.1.116` currently ConnectionRefused; `192.168.1.120`
   answered in test.**
2. **`describe` can fail to emit `info`.** `await Settings.getHMUUID()`
   `wyoming.ts:532` inside blanket `try/catch` `wyoming.ts:529-800`.
   `Settings.getHMUUID` `settings.ts:221-228` throws `No UUID set in settings!`
   (`out==''`, loose `==`); `zcuuid.slice(0,8)` `wyoming.ts:572,578`.
   **`setReady()` never called if `_settings_setup_promise` rejects**
   `settings.ts:34-38,53-124` (`fail(e)` `settings.ts:66` + no-op `resolve`
   `settings.ts:124`; `.then(ok,nok)` swallows) ⇒ `waitForReady()` hangs ⇒ no
   `info`, **and** `run_fn` `await Settings.waitForReady()` `backgroundtask.ts:134`
   hangs ⇒ server never starts. (Requires AsyncStorage/init reject.)
3. **HA 5 s timeout / `_byteWriterHandler` async.** `_byteWriterHandler`
   `wyoming.ts:380-420`. Latent (not proven): `while(!socket.write(...))`
   re-writes `p.toBytes()` on `drain` `wyoming.ts:389-408`; concurrent
   `_byteHandler.next()` `Generator is already executing` `wyoming.ts:219-238,335`;
   `_setDisconnected` doesn’t set `readyState='closed'`; idle-60 s `_activateTimer`
   resets only on `written`. 
4. **Zeroconf advertising wrong/stale IP** `zeroconf.ts` + `react-native-zeroconf`
   **NSD**, no explicit IP, no multicast-lock on publish. **Not `_wyoming` in
   `hass_display`.** But user logs show explicit `host:port`, so TCP reachability
   dominates. `_wyoming._tcp`, `wy-<uuid>`, port `10700`.

**Single sharpest line for (a):** `wyoming.ts:532` `let zcuuid = await Settings.getHMUUID();`
+ `settings.ts:221-228` + `setReady()` skipped on `_settings_setup_promise`
rejection `settings.ts:34-38,53-124`, **plus** `wyoming.ts:1033/979-1037` silent
listen + `backgroundtask.ts:153`. Protocol/`info` are not the problem.

### Most likely cause of (b)

**Empty/absent transcript + listening shell.** Wyoming `transcript`
`wyoming.ts:700-705` emits `text || ''`. `VoiceSession.onTranscript`
`voiceSession.ts:226-239` **drops empty/whitespace** (`if(!text) return;`).
`hasTranscript=transcript.trim().length>0` `ListeningOverlay.tsx:28` ⇒ `YOU SAID`
block omitted (`ListeningOverlay.tsx:71-76`); `AssistOverlayModule`
`hasSpoken` ⇒ `transcriptBlock GONE` (`AssistOverlayModule.java:295-309`).
**No full-screen transcript view exists; `hass_display` renders nothing.** What
remains is the still-`listening` overlay **shell rendered full width**
(`ListeningOverlay.tsx` `styles.wrapper{position:absolute;top:52;left:0;zIndex:20}`
+ `{width}`, `styles.card`, title `Listening…`; native `root` `WRAP_CONTENT`),
because `listening=true` and it clears only on `voice-stopped` /
`scheduleDismiss(10000)` / `dismiss()` / 20 s timeout / `AssistOverlay.hide()`
(`voiceSession.ts`; `main.tsx`). `listening` never resets if HA never sends
`transcript`/`voice-stopped`. **`transcript.text` empty** ⇒ `Transcript(text='')`
⇒ dropped. HA `stt.groqcloud_whisper` returns empty/odd transcript with no
`stt`/`assist_pipeline` error. **`hass_display` not involved.**

**Single sharpest line for (b):** `voiceSession.ts:228` `if (!text) return;`
(with `wyoming.ts:703` `p.getProp('text') || ''` and `ListeningOverlay.tsx:28`).

### Contributing factor for transcript: audio framing gap (question 6)

- **`audio-start` is NOT sent** by app on mic→HA. `audio-start` only **incoming**
  HA→satellite TTS `wyoming.ts:725-737`. `notifyWakeWord` sends `detection` +
  `run-pipeline(start_stage:'asr',end_stage:'tts',restart_on_end:false,
  wake_word_name,snd_format:{rate:16000,width:2,channels:1})` `wyoming.ts:464-490`.
- **`audio-stop` is NOT sent** on mic→HA; mic stop is app-side `setMicAudioStreaming(false)`.
  `audio-stop` only incoming TTS `wyoming.ts:756-788`. HA `assist_satellite` ends
  STT on `AudioStop`; here HA VAD / pipeline end must do it. 
- **`audio-chunk`** only `wyoming.ts:803-832`, `data {rate:16000,width:2,channels:1}`,
  raw little-endian PCM16 mono 16 kHz payload, `payload_length`, `streamAudio &&
  _pipelineRunning`, `_micGain`. 
- Capture `LiveAudioStream.init(sampleRate:16000, channels:1, bitsPerSample:16,
  audioSource:6, wavFile:'')` `backgroundtask.ts:167-184`, `AUDIO_INFO`. 
- `run-pipeline.snd_format` + `info.satellite.snd_format` `16000/1/2`. 
- **HA expects 16000 Hz, 2 bytes/sample, 1 channel. App chunks match.** 
- `info` `has_vad:false` (`wyoming.ts`), HA uses its own VAD. 

### `hass_display` (question 5)

No Wyoming, no transcript, no transcript/full-screen display. `hassmic` legacy
`sensor/stt.py` maps Wyoming `transcript`→`sensor.*_stt`. `hass_display`
`config_entry_update_listener`→`async_reload`; `_hassmic._tcp`. `screen_on` only.
**“update listener” warning is expected.**

---

## 8. Uncertain + runtime data to confirm

**Uncertain:** user’s exact HA `wyoming` version (schema + `UPDATE_INTERVAL` +
log text); actual receive side; Android process state/doze/MIUI/EMUI; whether
`listen()` failed; whether `_settings_setup_promise` rejected; whether `getHMUUID`
threw; reentrancy/duplicate-under-backpressure; whether `hassmic` also installed;
`stt.groqcloud_whisper` empty-output cause; which screen user calls “empty
full-screen block”; `.120` intermittent timing; zeroconf which IP NsdManager picked.

**Confirm:**
```powershell
Test-NetConnection 192.168.1.120 -Port 10700
Test-NetConnection 192.168.1.116 -Port 10700
Test-NetConnection 192.168.1.120 -Port 10700 -InformationLevel Detailed
# real Wyoming `describe`->`info` with `wyoming` AsyncTcpClient (or `nc -vz`)
```
```powershell
$adb='C:\Users\petrh\AppData\Local\Android\Sdk\platform-tools\adb.exe'
& $adb -s 192.168.1.120:5555 logcat -c            # moto e22: -s ZY32H7TT69
& $adb -s 192.168.1.120:5555 logcat -d -v time | Select-String `
 "Wyoming Got connection|Got wyoming|Sending info response|Unable to|Error processing incoming packet|Socket timed out|Closed connection|Socket error|Starting TCP server|Wyoming server error|No socket to write|write failed|write succeeded after retry|Init not ok|wrote settings|UUID is|No UUID set|Wyoming Zeroconf|Wyoming all set up|Wake word detected|On-device wake word|Transcript:|Synthesize:|voice-stopped|voice-started|audio-start|audio-stop|Playing audio|No active PCM|Generator is already executing"
& $adb -s 192.168.1.120:5555 shell dumpsys activity services | Select-String hassmic
& $adb -s 192.168.1.120:5555 shell dumpsys power | Select-String -i wake
& $adb -s 192.168.1.120:5555 shell appops get com.thejeffcooper.hassmic
```
Distinguish on a `describe` round trip: no `Wyoming Got connection` ⇒ TCP/listen;
`Got wyoming describe` + no `Sending info response` ⇒ `getHMUUID`/`setReady`/throw;
`Sending info response`+`info` + HA error ⇒ `wyoming` version/timeout; `Socket timed out`.
**HA logs:** `wyoming` version; `WyomingInfoCoordinator UPDATE_INTERVAL`;
`load_wyoming_info` retries; `assist_pipeline`/`stt` events; `sensor.*_stt`.
**mDNS:** `adb shell dumpsys nsd`; resolve `wy-<uuid>.local`; HA zeroconf.

---

## 9. Minimal fix proposed as text diff (NOT applied)

**(a1) `setReady` always + `describe` never blocks on UUID**
```diff
--- a/app/app/settings.ts
+++ b/app/app/settings.ts
@@ private initialize_ = async () => {
-    let out = await this._settings_setup_promise;
-    this.setReady();
-    return out;
+    try { let out = await this._settings_setup_promise; return out; }
+    finally { this.setReady(); }
 };
@@ _settings_setup_promise ... 
-        } catch (e) { Logger.error(`Error getting UUID: ${e}`); fail(e); }
+        } catch (e) { Logger.error(`Error getting UUID: ${e}`); }
@@-        if (this.settings.hassmicUuid == '') {
+        if (!this.settings.hassmicUuid) {
@@ getHMUUID = async (): Promise<string> => {
-    if (out == '') { throw new Error('No UUID set in settings!'); }
+    if (!out) { throw new Error('No UUID set in settings!'); }
```
```diff
--- a/app/app/wyoming.ts
+++ b/app/app/wyoming.ts
@@ case 'describe':
-   let zcuuid: string = await Settings.getHMUUID();
+   let zcuuid: string = await Settings.getHMUUID().catch(() => '');
```
**(a2) surface `listen()` errors**
```diff
- }).listen({port: WYOMING_PORT, host: '0.0.0.0'});
+ }).listen({port: WYOMING_PORT, host: '0.0.0.0'});
+ this._server.on('error', (e) => Logger.error(`Wyoming server error: ${e}`));
```
**(b/6) frame mic audio**
```diff
   this.writePkt(new WyomingPacket({type:'run-pipeline', data:{...}}));
+  this.writePkt(new WyomingPacket({type:'audio-start',
+    data:{rate:AUDIO_INFO.rate,width:AUDIO_INFO.width,channels:AUDIO_INFO.channels,timestamp:0}}));
   this.setMicAudioStreaming(true);
@@ case 'voice-stopped':
+   this.writePkt(new WyomingPacket({type:'audio-stop', data:{timestamp:0}})); // before setMicAudioStreaming(false)
```
**(optional) `getDataLength` UTF-8** `wyoming.ts:107-109`:
```diff
-    return JSON.stringify(this._data).length;
+    return new TextEncoder().encode(JSON.stringify(this._data)).length;
```
**(optional robustness)** `setTimeout(0)`/longer on satellite; reset `_activateTimer`
on incoming data; `_setDisconnected` set `_readyState='closed'`; serialize
`handleBytes`; `write` once + await `drain`. 

---

## 10. Original open-problem notes (preserved, Czech)

- Zvuk/odpověď funguje, ale transcript („YOU SAID“) se neukazuje; na kartě je
  odpověď (např. `ERROR: Cannot read image (this model does not support image input).`, „Jsi tam“).
- Overlay `SYSTEM_ALERT_WINDOW: allow`; `AssistOverlayModule.updateOverlay()` ok.
- Čerstvý logcat z Redmi 6 i e22 po zkoušce **bez** `detection`,`transcript`,
  `synthesize`,`run-pipeline`,`voice-stopped` — jen `describe` pingy z HA.
- Hypotéza: zkouška šla přes mikrofon v HA WebView/dashboardu, ne Wyoming
  satellite, nebo se události ztratily dřív. (Viz investigace výše.)
- Čistý test: wake word + krátká otázka, pak `... logcat -d -t 600 | Select-String
  "Transcript|Synthesize|Wake word detected|voice-stopped"`. `Transcript:` +
  karta neukáže ⇒ `VoiceSession.onTranscript`→`voiceState`→`AssistOverlay.show`.
  `Transcript:` ne ⇒ HA/Wyoming pipeline. (Viz §7,§8.)
- Model v session neumí číst obrázky; použít logcat/uiautomator dump.

---

## 11. Remaining tasks (preserved)

- HA: copy `custom_components/hass_display` 0.2.3 to `<config>/custom_components/`,
  restart HA, verify timer entities + `binary_sensor.battery_charging`.
- ✅ Tagged/released `v0.1.7-hassdisplay` with the final APK (see §13).
- Compatibility pass: Redmi 10 2022, Redmi 9C, Huawei Y5, …
- Battery-care without root (vendor Settings handoff / monitor-only) — roadmap.
- Phase 7: autostart/kiosk hardening, signed release.
- ✅ Applied: (a1) `setReady()` always + `describe` UUID fallback, (a2) server
  `error` logging, (b/6) `audio-start`/`audio-stop` framing, UTF-8
  `getDataLength`, serialized socket writes/parsing. Typecheck + release build
  pass; APK installed on both devices; `describe`→`info` verified on Redmi 6.
  Runtime wake-word test with the new audio framing is still pending.

---

## 12. Rules (preserved)

- Never paste long-lived HA token or management PIN into chat.
- Setup group shares only invite; secret derived `secretForInvite()`.
- HA owns timers; app only observes + mirrors.
- `screen_on` monitor-only; no forcing screen off via root.

---

## 13. `v0.1.7-hassdisplay` verification (2026-11-30)

### Code / build
- `app/app/constants.ts`: `APP_VERSION = "0.1.7-hassdisplay"`,
  `NO_SPEECH_TRANSCRIPT = "Nic nebylo řečeno"`.
- `app/app/voiceSession.ts`: `isNoSpeechText()` treats blank/punctuation-only STT
  output as silence; `onTranscript()` maps it to `NO_SPEECH_TRANSCRIPT`;
  `onResponse()` suppresses any assistant answer for that state;
  `onVoiceStopped()` also shows the message when HA ends the run with no text.
- `app/app/QuickMenu.tsx` + `app/app/main.tsx`: reliable manual voice button
  `Mluvit (spustit Assist)`; native overlay shown/hidden from `voiceState`.
- `app/android/.../AssistOverlayModule.java`: Czech UTF-8 text and
  `contentDescription` for title/wake/transcript/response so the overlay can be
  checked with text-based tooling.
- `npx tsc --noEmit --pretty false` passed; `gradlew assembleRelease` passed.
- Final APK contains none of the temporary hooks
  (`DebugVoiceReceiver`, `DEBUG_VOICE_STOPPED`, `FEED_WAKE_AUDIO`, `DIAG …`,
  `loggedFirstAudio`); `check_apk_debug.py` reported `debug strings: {}`.

### End-to-end silence check (moto e22, ADB/text only)
1. Connected a synthetic Wyoming client to `192.168.1.122:10700`, sent
   `run-satellite`; opened QuickMenu and tapped `Mluvit (spustit Assist)`.
2. Client received the app's `run-pipeline`, then sent an empty `transcript`
   followed by `voice-stopped`.
3. Native overlay logged `overlay text: Nic nebylo řečeno / ` (empty response),
   and `dumpsys window windows` confirmed
   `appop=SYSTEM_ALERT_WINDOW`, `ty=APPLICATION_OVERLAY`, `isVisible=true`.
4. Temporary verification hooks were removed and the final APK was reinstalled.
   No screenshots were used.

### Real HA pipeline checks earlier in this round
- `01M8P13XDPTZKPNE24T3ZFRSTV`: „Kolegě, hodinu.“ → „Nastavil jsem časovač na
  jednu hodinu.“
- `01M8P14RSFNSKQDBQ0792KEFY8`: „Vypni časovat.“ → „Časovač jsem vypnul.“
- Both transcript and response were rendered in Czech in the overlay.

### Network finding
- moto e22 was associated to extender BSSID `7c:f1:7e:d6:c8:89`, which blocked
  LAN peer traffic to `192.168.1.123:80` while gateway/Internet worked. A
  temporary PC proxy on `192.168.1.133:8123` was used only for verification,
  then stopped; the app URL was restored to `http://192.168.1.123` and showed
  `State: connected`. Wyoming QuickMenu state returned to `online`.
- Preferred pipeline remains `01m8gpgzxwpc1k2nxe982nwxen` (`cs`,
  `stt.groqcloud_whisper`, `tts.homeway_sage_free_text_to_speech`).
