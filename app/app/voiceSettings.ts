// Persisted preferences for the activation sound and listening indicator.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  STORAGE_KEY_VOICE_CHIME,
  STORAGE_KEY_VOICE_INDICATOR,
} from './constants';
import {HMLogger} from './logger';

const Logger = new HMLogger('voiceSettings.ts');

class VoiceSettings_ {
  private ready_: Promise<void>;
  private chime = true;
  private indicator = true;

  constructor() {
    this.ready_ = (async () => {
      try {
        const [chime, indicator] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_VOICE_CHIME),
          AsyncStorage.getItem(STORAGE_KEY_VOICE_INDICATOR),
        ]);
        this.chime = chime !== 'false';
        this.indicator = indicator !== 'false';
      } catch (e) {
        Logger.error(`Unable to load voice settings: ${e}`);
      }
    })();
  }

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  getChime = async (): Promise<boolean> => {
    await this.waitForReady();
    return this.chime;
  };

  setChime = async (enabled: boolean): Promise<void> => {
    await this.waitForReady();
    this.chime = enabled;
    try {
      await AsyncStorage.setItem(STORAGE_KEY_VOICE_CHIME, String(enabled));
    } catch (e) {
      Logger.error(`Unable to save activation sound setting: ${e}`);
    }
  };

  getIndicator = async (): Promise<boolean> => {
    await this.waitForReady();
    return this.indicator;
  };

  setIndicator = async (enabled: boolean): Promise<void> => {
    await this.waitForReady();
    this.indicator = enabled;
    try {
      await AsyncStorage.setItem(STORAGE_KEY_VOICE_INDICATOR, String(enabled));
    } catch (e) {
      Logger.error(`Unable to save indicator setting: ${e}`);
    }
  };
}

export const VoiceSettings = new VoiceSettings_();
