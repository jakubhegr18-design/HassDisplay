// Home Assistant connection settings. URL is ordinary storage; the long-lived
// access token is stored in Android Keystore-backed preferences.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  STORAGE_KEY_HA_TOKEN,
  STORAGE_KEY_HA_URL,
} from './constants';
import {HMLogger} from './logger';
import {secureStorage} from './secureStorage';

const Logger = new HMLogger('haSettings.ts');

export function normalizeHaUrl(input: string): string {
  return input.trim().replace(/\/+$/, '');
}

export function toWebSocketUrl(url: string): string {
  const normalized = normalizeHaUrl(url);
  if (normalized.startsWith('https://')) {
    return `wss://${normalized.slice(8)}`;
  }
  if (normalized.startsWith('http://')) {
    return `ws://${normalized.slice(7)}`;
  }
  return normalized;
}

class HASettings_ {
  private url = '';
  private token = '';
  private setReady: () => void = () => {};
  private readonly ready_: Promise<void>;
  private changeCallbacks: Array<() => void> = [];

  constructor() {
    this.ready_ = new Promise<void>(resolve => {
      this.setReady = resolve;
    });
    this.initialize().then(
      () => Logger.debug('HA settings loaded'),
      e => Logger.error(`Failed to load HA settings: ${e}`),
    );
  }

  private initialize = async (): Promise<void> => {
    try {
      this.url = normalizeHaUrl(
        (await AsyncStorage.getItem(STORAGE_KEY_HA_URL)) ?? '',
      );
      this.token = (await secureStorage.getItem(STORAGE_KEY_HA_TOKEN)) ?? '';
    } catch (e) {
      Logger.error(`Unable to read HA settings: ${e}`);
    } finally {
      this.setReady();
    }
  };

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  getUrl = async (): Promise<string> => {
    await this.waitForReady();
    return this.url;
  };

  getToken = async (): Promise<string> => {
    await this.waitForReady();
    return this.token;
  };

  setUrl = async (url: string): Promise<void> => {
    this.url = normalizeHaUrl(url);
    await AsyncStorage.setItem(STORAGE_KEY_HA_URL, this.url);
    this.notifyChanged();
  };

  setToken = async (token: string): Promise<void> => {
    this.token = token.trim();
    await secureStorage.setItem(STORAGE_KEY_HA_TOKEN, this.token);
    this.notifyChanged();
  };

  clear = async (): Promise<void> => {
    this.url = '';
    this.token = '';
    await AsyncStorage.removeItem(STORAGE_KEY_HA_URL);
    await secureStorage.removeItem(STORAGE_KEY_HA_TOKEN);
    this.notifyChanged();
  };

  isConfigured = async (): Promise<boolean> => {
    await this.waitForReady();
    return this.url.length > 0 && this.token.length > 0;
  };

  onChange = (cb: () => void): (() => void) => {
    this.changeCallbacks.push(cb);
    return () => {
      this.changeCallbacks = this.changeCallbacks.filter(f => f !== cb);
    };
  };

  private notifyChanged = (): void => {
    this.changeCallbacks.forEach(cb => {
      try {
        cb();
      } catch (e) {
        Logger.error(`HA settings callback failed: ${e}`);
      }
    });
  };
}

export const HASettings = new HASettings_();
