// Bridges wake-word detections to a local activation sound, a visible
// listening indicator, and hass_display sensor state. Home Assistant starts
// the pipeline at ASR when the tablet detects the phrase, so it never runs its
// own wake stage and cannot supply an activation sound for this path.
import {DeviceEventEmitter, EmitterSubscription, NativeModules} from 'react-native';
import {
  EVENT_VOICE_RESPONSE,
  EVENT_VOICE_STOPPED,
  EVENT_VOICE_TRANSCRIPT,
  EVENT_WAKE_DETECTION,
  NO_SPEECH_TRANSCRIPT,
} from './constants';
import {HAClient} from './haClient';
import {HMLogger} from './logger';
import {PCMPlayer} from './pcm';
import {VoiceSettings} from './voiceSettings';
import {WakeWord} from './wakeWord';
import {WyomingServer} from './wyoming';

const Logger = new HMLogger('voiceSession.ts');

export interface VoiceState {
  listening: boolean;
  wakeWord: string;
  transcript: string;
  response: string;
}

type VoiceListener = (state: VoiceState) => void;

// A single spoken phrase can produce more than one model detection.
const DETECTION_DEBOUNCE_MS = 1500;

/** Build a short two-tone activation sound as 16-bit little-endian PCM. */
function makeChime(): Uint8Array {
  const rate = 16000;
  const duration = 0.18;
  const count = Math.floor(rate * duration);
  const data = new Uint8Array(count * 2);
  const view = new DataView(data.buffer);
  const tones = [880, 1320];
  const half = duration / 2;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const firstHalf = t < half;
    const tone = tones[firstHalf ? 0 : 1];
    const localTime = firstHalf ? t : t - half;
    // Fade in/out to avoid clicks at the tone boundaries.
    const envelope = Math.min(1, localTime / 0.01, (half - localTime) / 0.01);
    const sample = Math.round(
      Math.sin(2 * Math.PI * tone * t) * 9000 * Math.max(0, envelope),
    );
    view.setInt16(i * 2, sample, true);
  }
  return data;
}

const CHIME_PCM = makeChime();

/** Treat blank or punctuation-only STT output as "nothing was said". */
function isNoSpeechText(text: string): boolean {
  return !text || /^[\s.,!?;:…\-–—]*$/u.test(text);
}

class VoiceSession_ {
  private state: VoiceState = {
    listening: false,
    wakeWord: 'none',
    transcript: '',
    response: '',
  };
  private listeners = new Set<VoiceListener>();
  private subscriptions: EmitterSubscription[] = [];
  private chimeStream: number | null = null;
  private lastDetectionAt = 0;
  private dismissTimer: ReturnType<typeof setTimeout> | null = null;
  private started = false;

  start = (): void => {
    if (this.started) {
      return;
    }
    this.started = true;
    this.subscriptions.push(
      DeviceEventEmitter.addListener(EVENT_WAKE_DETECTION, this.handleDetection),
      DeviceEventEmitter.addListener(EVENT_VOICE_STOPPED, this.onVoiceStopped),
      DeviceEventEmitter.addListener(
        EVENT_VOICE_TRANSCRIPT,
        this.onTranscript,
      ),
      DeviceEventEmitter.addListener(EVENT_VOICE_RESPONSE, this.onResponse),
    );
    Logger.info('Listening for micro_wake_word detection events');
  };

  stop = (): void => {
    this.subscriptions.forEach(subscription => subscription.remove());
    this.subscriptions = [];
    this.clearDismissTimer();
    this.started = false;
  };

  subscribe = (listener: VoiceListener): (() => void) => {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  };

  getState = (): VoiceState => this.state;

  /** Manually clear the indicator (HA did not send voice-stopped). */
  dismiss = (): void => {
    if (!this.state.listening) {
      return;
    }
    this.clearDismissTimer();
    this.state = {
      listening: false,
      wakeWord: 'none',
      transcript: '',
      response: '',
    };
    this.notify();
    this.pushState();
  };

  private clearDismissTimer = (): void => {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
  };

  private scheduleDismiss = (ms: number): void => {
    this.clearDismissTimer();
    this.dismissTimer = setTimeout(() => {
      this.dismissTimer = null;
      if (this.state.listening) {
        this.state = {
          listening: false,
          wakeWord: 'none',
          transcript: '',
          response: '',
        };
        this.notify();
        this.pushState();
      }
    }, ms);
  };

  private notify = (): void => {
    this.listeners.forEach(listener => listener(this.state));
  };

  private pushState = (): void => {
    HAClient.updateHassDisplayState('listening', this.state.listening).catch(
      () => {},
    );
    // The select entity in HA expects the configured model key, not the
    // spoken phrase that was recognised.
    WakeWord.getSettings()
      .then(settings =>
        HAClient.updateHassDisplayState('wake_word', settings.model),
      )
      .catch(() => {});
  };

  /** Play the activation sound on demand (used by HA media_player commands). */
  playTestChime = async (): Promise<void> => {
    await this.playChime(true);
  };

  /**
   * Start a voice command manually (quick menu button). This uses the same
   * Wyoming path as a wake-word detection, so HA runs the pipeline at ASR and
   * the transcript/response events reach the overlay.
   */
  startManual = (): void => {
    const name = WyomingServer.getWakeWordName();
    Logger.info(`Manual voice session requested (${name})`);
    WyomingServer.startManualVoiceSession();
    this.handleDetection({name}, true);
  };

  stopChime = async (): Promise<void> => {
    if (this.chimeStream == null) {
      return;
    }
    await PCMPlayer.stopAudioStream(this.chimeStream).catch(() => {});
    this.chimeStream = null;
  };

  private playChime = async (force = false): Promise<void> => {
    if (!force && !(await VoiceSettings.getChime())) {
      return;
    }
    Logger.info('Playing activation sound');
    try {
      if (this.chimeStream != null) {
        await PCMPlayer.stopAudioStream(this.chimeStream);
      }
      const id = await PCMPlayer.startAudioStream({
        encoding: '16bit',
        usage: 'announce',
        sampleRate: 16000,
        channels: 1,
        mode: 'streaming',
        gain: 0.6,
      });
      this.chimeStream = id;
      await PCMPlayer.writeAudioStream(id, CHIME_PCM);
      setTimeout(() => {
        PCMPlayer.stopAudioStream(id).catch(() => {});
        if (this.chimeStream === id) {
          this.chimeStream = null;
        }
      }, 400);
    } catch (e) {
      Logger.error(`Unable to play activation sound: ${e}`);
    }
  };

  private handleDetection = async (
    data: any,
    force = false,
  ): Promise<void> => {
    const name = typeof data?.name === 'string' ? data.name : 'micro_wake_word';
    const now = Date.now();
    if (!force && now - this.lastDetectionAt < DETECTION_DEBOUNCE_MS) {
      Logger.debug(`Ignoring duplicate wake detection: ${name}`);
      return;
    }
    this.lastDetectionAt = now;
    this.clearDismissTimer();
    (NativeModules as any).DisplayState?.wakeScreen?.().catch(() => {});
    this.state = {
      listening: true,
      wakeWord: name,
      transcript: '',
      response: '',
    };
    this.notify();
    this.pushState();
    Logger.info(`Wake word detected: ${name}`);
    await this.playChime();
  };

  private onTranscript = (data: any): void => {
    const raw = typeof data?.text === 'string' ? data.text.trim() : '';
    const text = isNoSpeechText(raw) ? NO_SPEECH_TRANSCRIPT : raw;
    this.clearDismissTimer();
    this.state = {
      ...this.state,
      listening: true,
      transcript: text,
    };
    this.notify();
    Logger.info(`Transcript: ${text}`);
  };

  private onResponse = (data: any): void => {
    const text = typeof data?.text === 'string' ? data.text.trim() : '';
    if (!text || this.state.transcript === NO_SPEECH_TRANSCRIPT) {
      return;
    }
    this.clearDismissTimer();
    this.state = {
      ...this.state,
      listening: true,
      response: text,
    };
    this.notify();
    Logger.info(`Assistant response: ${text}`);
  };

  private onVoiceStopped = (): void => {
    if (this.state.transcript || this.state.response) {
      // Keep the conversation visible briefly so the user can read it.
      this.state = {...this.state, listening: true};
      this.notify();
      this.pushState();
      this.scheduleDismiss(10000);
    } else {
      // The pipeline finished without a transcript (silence or noise only).
      // Keep the card up briefly with an explicit message so the user knows
      // the tap worked and no command was recognised.
      this.clearDismissTimer();
      this.state = {
        ...this.state,
        listening: true,
        transcript: NO_SPEECH_TRANSCRIPT,
        response: '',
      };
      this.notify();
      this.pushState();
      this.scheduleDismiss(10000);
    }
  };
}

export const VoiceSession = new VoiceSession_();
