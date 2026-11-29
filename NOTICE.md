# Attribution

## HassDisplay fork

HassDisplay is derived from **HassMic** by Jeff Cooper.

- Original project: https://github.com/jeffc/hassmic
- Original license: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)
- License text: [LICENSE](LICENSE)

The original Wyoming voice-satellite transport, Android audio/service code,
protobuf definitions, and HACS integration structure are retained and extended
here. All HassDisplay-specific modifications are licensed under the same
CC BY-SA 4.0 terms.

New work in this fork: Home Assistant dashboard client, screensaver, local
`micro_wake_word` detection, activation sound, listening indicator, battery
care, and the `hass_display` integration. The activation sound is generated
locally because Wyoming starts Home Assistant at ASR after an on-device
detection, so HA does not run its own wake stage and plays no wake sound.

## Home Assistant Android code and wake-word models

The on-device wake-word feature ports code and bundles models from the
**Home Assistant Android** project, which is licensed under the
**Apache License, Version 2.0**:

- Project: https://github.com/home-assistant/android
- Apache-2.0 license text: https://www.apache.org/licenses/LICENSE-2.0
- Source revision used: `9e80b5aa0b290cca73f44e933724238308143943`

Ported/adapted files:

- `WakeWordDetector.java` — detection logic adapted from
  `app/src/main/kotlin/io/homeassistant/companion/android/assist/wakeword/MicroWakeWord.kt`
  and its wake-word state handling:
  https://github.com/home-assistant/android/blob/9e80b5aa0b290cca73f44e933724238308143943/app/src/main/kotlin/io/homeassistant/companion/android/assist/wakeword/MicroWakeWord.kt
- `MicroFrontend.java` and `app/src/main/cpp/` — JNI wrapper and microfrontend
  implementation adapted from Home Assistant Android's `microfrontend` module:
  https://github.com/home-assistant/android/tree/9e80b5aa0b290cca73f44e933724238308143943/microfrontend

Bundled wake-word models in `app/android/app/src/main/assets/wakeword/`
(`okay_nabu`, `hey_jarvis`, `hey_mycroft`, and their JSON configuration files)
come from Home Assistant's `micro_wake_word` model set and are used under the
Apache-2.0 terms of the Home Assistant Android project.

These Apache-2.0 portions remain under Apache-2.0; they are not relicensed by
the HassDisplay CC BY-SA 4.0 fork notice above.
