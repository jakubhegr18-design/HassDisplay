// State bridge for the hass_display Home Assistant integration.
//
// Pushes real tablet state into HA and applies commands coming back from HA.
// Values that need root or vendor APIs (charge limiting, forcing the screen
// off) are kept as monitor/setting state only and never pretend to be enforced.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {NativeModules} from 'react-native';
import {
  STORAGE_KEY_CHARGING_LIMIT_ENABLED,
  STORAGE_KEY_CHARGE_LIMIT_MODE,
  STORAGE_KEY_CHARGE_LIMIT_PERCENT,
  STORAGE_KEY_RESUME_CHARGE_PERCENT,
} from './constants';
import {HAClient} from './haClient';
import {HMLogger} from './logger';
import {Settings} from './settings';

const Logger = new HMLogger('integrationState.ts');
const Native = (NativeModules as any).DisplayState;

export interface DisplayState {
  battery_level: number | null;
  battery_charging: boolean;
  battery_temperature: number | null;
  battery_health: string;
  screen_on: boolean;
  screen_brightness: number | null;
}

export interface IntegrationValues {
  charge_limit_mode: string;
  charge_limit_percent: number;
  resume_charge_percent: number;
  charging_limit_enabled: boolean;
}

const DEFAULTS: IntegrationValues = {
  charge_limit_mode: 'native',
  charge_limit_percent: 80,
  resume_charge_percent: 70,
  charging_limit_enabled: false,
};

function numberFrom(value: string | null, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function optionalNumber(value: any): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

class IntegrationState_ {
  private ready_: Promise<void>;
  private values: IntegrationValues = {...DEFAULTS};

  constructor() {
    this.ready_ = (async () => {
      try {
        const [mode, limit, resume, enabled] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_CHARGE_LIMIT_MODE),
          AsyncStorage.getItem(STORAGE_KEY_CHARGE_LIMIT_PERCENT),
          AsyncStorage.getItem(STORAGE_KEY_RESUME_CHARGE_PERCENT),
          AsyncStorage.getItem(STORAGE_KEY_CHARGING_LIMIT_ENABLED),
        ]);
        this.values = {
          charge_limit_mode: mode || DEFAULTS.charge_limit_mode,
          charge_limit_percent: numberFrom(limit, DEFAULTS.charge_limit_percent),
          resume_charge_percent: numberFrom(
            resume,
            DEFAULTS.resume_charge_percent,
          ),
          charging_limit_enabled: enabled === 'true',
        };
      } catch (e) {
        Logger.error(`Unable to load integration settings: ${e}`);
      }
    })();
  }

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  get = async (): Promise<IntegrationValues> => {
    await this.waitForReady();
    return {...this.values};
  };

  update = async (changes: Partial<IntegrationValues>): Promise<void> => {
    await this.waitForReady();
    this.values = {...this.values, ...changes};
    try {
      await Promise.all([
        AsyncStorage.setItem(
          STORAGE_KEY_CHARGE_LIMIT_MODE,
          this.values.charge_limit_mode,
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_CHARGE_LIMIT_PERCENT,
          String(this.values.charge_limit_percent),
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_RESUME_CHARGE_PERCENT,
          String(this.values.resume_charge_percent),
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_CHARGING_LIMIT_ENABLED,
          String(this.values.charging_limit_enabled),
        ),
      ]);
    } catch (e) {
      Logger.error(`Unable to save integration settings: ${e}`);
    }
  };

  getDisplayState = async (): Promise<DisplayState | null> => {
    if (!Native || typeof Native.getDisplayState !== 'function') {
      return null;
    }
    try {
      const raw = await Native.getDisplayState();
      if (!raw || typeof raw !== 'object') {
        return null;
      }
      return {
        battery_level: optionalNumber(raw.battery_level),
        battery_charging: raw.battery_charging === true,
        battery_temperature: optionalNumber(raw.battery_temperature),
        battery_health:
          typeof raw.battery_health === 'string'
            ? raw.battery_health
            : 'unknown',
        screen_on: raw.screen_on === true,
        screen_brightness: optionalNumber(raw.screen_brightness),
      };
    } catch (e) {
      Logger.error(`Unable to read display state: ${e}`);
      return null;
    }
  };

  setScreenBrightness = async (percent: number): Promise<boolean> => {
    if (!Native || typeof Native.setScreenBrightness !== 'function') {
      return false;
    }
    try {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      return (await Native.setScreenBrightness(clamped)) === true;
    } catch (e) {
      Logger.error(`Unable to set screen brightness: ${e}`);
      return false;
    }
  };

  /** Push all available state to HA. Missing integration entries are ignored. */
  pushState = async (): Promise<void> => {
    const [display, stored, announceVolume] = await Promise.all([
      this.getDisplayState(),
      this.get(),
      Settings.getAnnounceVolume(),
    ]);

    const values: Record<string, any> = {
      announce_volume: announceVolume,
      ...stored,
    };
    if (display) {
      values.battery_level = display.battery_level;
      values.battery_charging = display.battery_charging;
      values.battery_temperature = display.battery_temperature;
      values.battery_health = display.battery_health;
      values.screen_on = display.screen_on;
      values.screen_brightness = display.screen_brightness;
    }

    await Promise.all(
      Object.entries(values).map(([key, value]) =>
        HAClient.updateHassDisplayState(key, value).catch(() => {}),
      ),
    );
  };
}

export const IntegrationState = new IntegrationState_();
