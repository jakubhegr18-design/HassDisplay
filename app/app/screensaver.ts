// Settings and photo source for the clock/photo screensaver.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import {
  STORAGE_KEY_SCREENSAVER_ENABLED,
  STORAGE_KEY_SCREENSAVER_FOLDER,
  STORAGE_KEY_SCREENSAVER_IDLE_MINUTES,
  STORAGE_KEY_SCREENSAVER_SLIDE_SECONDS,
  STORAGE_KEY_SCREENSAVER_SOURCE,
} from './constants';
import {HMLogger} from './logger';

const Logger = new HMLogger('screensaver.ts');
const {GalleryModule} = NativeModules;

const ANDROID_VERSION: number = +Platform.Version;

export type PhotoSource = 'gallery' | 'folder' | 'none';

export interface ScreensaverSettings {
  enabled: boolean;
  idleMinutes: number;
  source: PhotoSource;
  folder: string;
  slideSeconds: number;
}

const DEFAULTS: ScreensaverSettings = {
  enabled: false,
  idleMinutes: 5,
  source: 'gallery',
  folder: '',
  slideSeconds: 12,
};

async function requestGalleryPermission(): Promise<boolean> {
  if (ANDROID_VERSION < 33) {
    // Pre-Android 13: READ_EXTERNAL_STORAGE is declared in the manifest;
    // on older versions it's granted at install time.
    return true;
  }
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
      {
        title: 'Gallery access',
        message: 'HassDisplay needs access to your photos for the screensaver slideshow.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'OK',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch (e) {
    Logger.error(`Gallery permission request failed: ${e}`);
    return false;
  }
}

function num(value: string | null, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

class ScreensaverSettings_ {
  private ready_: Promise<void>;
  private values: ScreensaverSettings = {...DEFAULTS};

  constructor() {
    this.ready_ = (async () => {
      try {
        const [enabled, idle, source, folder, slide] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_SCREENSAVER_ENABLED),
          AsyncStorage.getItem(STORAGE_KEY_SCREENSAVER_IDLE_MINUTES),
          AsyncStorage.getItem(STORAGE_KEY_SCREENSAVER_SOURCE),
          AsyncStorage.getItem(STORAGE_KEY_SCREENSAVER_FOLDER),
          AsyncStorage.getItem(STORAGE_KEY_SCREENSAVER_SLIDE_SECONDS),
        ]);
        this.values = {
          enabled: enabled === 'true',
          idleMinutes: num(idle, DEFAULTS.idleMinutes),
          source:
            source === 'folder' || source === 'none'
              ? source
              : DEFAULTS.source,
          folder: folder ?? '',
          slideSeconds: num(slide, DEFAULTS.slideSeconds),
        };
      } catch (e) {
        Logger.error(`Unable to load screensaver settings: ${e}`);
      }
    })();
  }

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  get = async (): Promise<ScreensaverSettings> => {
    await this.waitForReady();
    return {...this.values};
  };

  update = async (changes: Partial<ScreensaverSettings>): Promise<void> => {
    await this.waitForReady();
    this.values = {...this.values, ...changes};
    try {
      await Promise.all([
        AsyncStorage.setItem(
          STORAGE_KEY_SCREENSAVER_ENABLED,
          String(this.values.enabled),
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_SCREENSAVER_IDLE_MINUTES,
          String(this.values.idleMinutes),
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_SCREENSAVER_SOURCE,
          this.values.source,
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_SCREENSAVER_FOLDER,
          this.values.folder,
        ),
        AsyncStorage.setItem(
          STORAGE_KEY_SCREENSAVER_SLIDE_SECONDS,
          String(this.values.slideSeconds),
        ),
      ]);
    } catch (e) {
      Logger.error(`Unable to save screensaver settings: ${e}`);
    }
  };

  /** Load recent gallery photos as content:// URIs. */
  getPhotos = async (): Promise<string[]> => {
    await this.waitForReady();
    if (this.values.source === 'none' || !GalleryModule) {
      return [];
    }
    const hasPermission = await requestGalleryPermission();
    if (!hasPermission) {
      Logger.warning('Gallery permission not granted; screensaver will show clock only');
      return [];
    }
    try {
      const folder = this.values.source === 'folder' ? this.values.folder : '';
      const photos: string[] = await GalleryModule.getPhotos(60, folder);
      return Array.isArray(photos) ? photos : [];
    } catch (e) {
      Logger.error(`Unable to load screensaver photos: ${e}`);
      return [];
    }
  };
}

export const ScreensaverSettings = new ScreensaverSettings_();
