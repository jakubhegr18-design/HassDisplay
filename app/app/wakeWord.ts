// On-device micro_wake_word detection.
//
// A native module runs the bundled TFLite wake-word models against the same
// microphone chunks used by the Wyoming satellite. When a phrase is detected
// locally we notify Home Assistant over Wyoming so the voice pipeline can
// continue, and emit the normal detection event for the UI indicator.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DeviceEventEmitter, EmitterSubscription, NativeModules} from 'react-native';
import {
  EVENT_ON_DEVICE_WAKE,
  EVENT_WAKE_DETECTION,
  STORAGE_KEY_WAKE_MODEL,
  STORAGE_KEY_WAKE_SOURCE,
} from './constants';
import {HMLogger} from './logger';
import {WyomingServer} from './wyoming';

const Logger = new HMLogger('wakeWord.ts');
const {WakeWordModule} = NativeModules;

export type WakeWordSource = 'ha' | 'device';

export interface WakeWordSettings {
  source: WakeWordSource;
  model: string;
}

export interface WakeWordModel {
  key: string;
  name: string;
  language: string;
}

const DEFAULTS: WakeWordSettings = {source: 'device', model: 'okay_nabu'};

class WakeWordManager_ {
  private ready_: Promise<void>;
  private settings: WakeWordSettings = {...DEFAULTS};
  private subscription: EmitterSubscription | null = null;
  private started = false;
  private lastDetectionAt = 0;

  constructor() {
    this.ready_ = (async () => {
      try {
        const [source, model] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_WAKE_SOURCE),
          AsyncStorage.getItem(STORAGE_KEY_WAKE_MODEL),
        ]);
        this.settings = {
          source: source === 'ha' ? 'ha' : 'device',
          model: model || DEFAULTS.model,
        };
      } catch (e) {
        Logger.error(`Unable to load wake word settings: ${e}`);
      }
      WyomingServer.setWakeWordSource(
        this.settings.source,
        this.settings.model,
      );
    })();
  }

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  getSettings = async (): Promise<WakeWordSettings> => {
    await this.waitForReady();
    return {...this.settings};
  };

  setSource = async (source: WakeWordSource): Promise<void> => {
    await this.waitForReady();
    this.settings = {...this.settings, source};
    await this.persist();
    WyomingServer.setWakeWordSource(source, this.settings.model);
    if (this.started) {
      if (source === 'device') {
        await this.startDetector();
      } else {
        this.stopDetector();
      }
    }
  };

  setModel = async (model: string): Promise<void> => {
    await this.waitForReady();
    this.settings = {...this.settings, model};
    await this.persist();
    WyomingServer.setWakeWordSource(this.settings.source, model);
    if (this.started && this.settings.source === 'device') {
      await this.startDetector();
    }
  };

  getModels = async (): Promise<WakeWordModel[]> => {
    try {
      const models: WakeWordModel[] = await WakeWordModule.getModels();
      return Array.isArray(models) ? models : [];
    } catch (e) {
      Logger.error(`Unable to list wake word models: ${e}`);
      return [];
    }
  };

  /** Called once when the background audio task starts. */
  start = async (): Promise<void> => {
    await this.waitForReady();
    if (this.started) {
      return;
    }
    this.started = true;
    this.subscription = DeviceEventEmitter.addListener(
      EVENT_ON_DEVICE_WAKE,
      this.onDetection,
    );
    if (this.settings.source === 'device') {
      await this.startDetector();
    }
    Logger.info(
      `Wake word source: ${this.settings.source}, model: ${this.settings.model}`,
    );
  };

  /** Called when the background audio task stops. */
  stop = (): void => {
    this.subscription?.remove();
    this.subscription = null;
    this.started = false;
    this.lastDetectionAt = 0;
    this.stopDetector();
  };

  /** Feed a base64-encoded 16-bit PCM chunk to the native detector. */
  processAudio = (base64: string): void => {
    if (this.settings.source !== 'device' || !WakeWordModule) {
      return;
    }
    try {
      WakeWordModule.processAudio(base64);
    } catch (e) {
      Logger.error(`Unable to process wake word audio: ${e}`);
    }
  };

  private startDetector = async (): Promise<void> => {
    if (!WakeWordModule) {
      Logger.error('WakeWordModule is unavailable');
      return;
    }
    try {
      await WakeWordModule.start(this.settings.model);
      Logger.info(`On-device wake word started: ${this.settings.model}`);
    } catch (e) {
      Logger.error(`Unable to start on-device wake word: ${e}`);
    }
  };

  private stopDetector = (): void => {
    try {
      WakeWordModule?.stop();
    } catch (e) {
      Logger.error(`Unable to stop on-device wake word: ${e}`);
    }
  };

  private onDetection = (event: any): void => {
    if (this.settings.source !== 'device') {
      return;
    }
    const now = Date.now();
    if (now - this.lastDetectionAt < 1500) {
      Logger.debug('Ignoring duplicate on-device wake detection');
      return;
    }
    this.lastDetectionAt = now;
    const name = typeof event?.name === 'string' ? event.name : 'micro_wake_word';
    Logger.info(`On-device wake word detected: ${name}`);
    DeviceEventEmitter.emit(EVENT_WAKE_DETECTION, {name});
    WyomingServer.notifyLocalWakeWord(name);
  };

  private persist = async (): Promise<void> => {
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEY_WAKE_SOURCE, this.settings.source),
        AsyncStorage.setItem(STORAGE_KEY_WAKE_MODEL, this.settings.model),
      ]);
    } catch (e) {
      Logger.error(`Unable to save wake word settings: ${e}`);
    }
  };
}

export const WakeWord = new WakeWordManager_();
