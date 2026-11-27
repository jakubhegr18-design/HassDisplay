// Persistence and challenge/response logic for local web management.
// The PIN/password is never stored in plaintext; only a salted SHA-256 hash is
// kept in Keystore-backed secure storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {sha256} from 'js-sha256';
import uuid from 'react-native-uuid';
import {
  STORAGE_KEY_MGMT_ENABLED,
  STORAGE_KEY_MGMT_PIN_HASH,
  STORAGE_KEY_MGMT_PIN_SALT,
} from './constants';
import {HMLogger} from './logger';
import {secureStorage} from './secureStorage';

const Logger = new HMLogger('managementSettings.ts');

const MIN_PIN_LENGTH = 4;
const MAX_PIN_LENGTH = 64;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

function randomHex(length: number): string {
  let out = '';
  while (out.length < length) {
    out += String(uuid.v4()).replace(/-/g, '');
  }
  return out.slice(0, length);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function validatePin(pin: string): string | null {
  if (typeof pin !== 'string' || pin.length < MIN_PIN_LENGTH) {
    return `PIN/password must be at least ${MIN_PIN_LENGTH} characters`;
  }
  if (pin.length > MAX_PIN_LENGTH) {
    return `PIN/password must be at most ${MAX_PIN_LENGTH} characters`;
  }
  return null;
}

class ManagementSettings_ {
  private readonly ready_: Promise<void>;
  private enabled = false;
  private salt = '';
  private pinHash = '';
  private challenges = new Map<string, number>();

  constructor() {
    this.ready_ = this.load();
    this.ready_.catch(e => Logger.error(`Unable to load management settings: ${e}`));
  }

  private load = async (): Promise<void> => {
    try {
      const [enabled, salt, pinHash] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY_MGMT_ENABLED),
        secureStorage.getItem(STORAGE_KEY_MGMT_PIN_SALT),
        secureStorage.getItem(STORAGE_KEY_MGMT_PIN_HASH),
      ]);
      this.enabled = enabled === 'true';
      this.salt = salt ?? '';
      this.pinHash = pinHash ?? '';
    } catch (e) {
      Logger.error(`Failed to read management settings: ${e}`);
    }
  };

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  isEnabled = async (): Promise<boolean> => {
    await this.waitForReady();
    return this.enabled;
  };

  setEnabled = async (enabled: boolean): Promise<void> => {
    await this.waitForReady();
    this.enabled = enabled;
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY_MGMT_ENABLED,
        enabled ? 'true' : 'false',
      );
    } catch (e) {
      Logger.error(`Unable to save management enable state: ${e}`);
    }
  };

  hasPin = async (): Promise<boolean> => {
    await this.waitForReady();
    return this.salt.length > 0 && this.pinHash.length > 0;
  };

  getSalt = async (): Promise<string> => {
    await this.waitForReady();
    return this.salt;
  };

  private hashPin = (salt: string, pin: string): string => sha256(salt + pin);

  setPin = async (pin: string): Promise<void> => {
    const error = validatePin(pin);
    if (error) {
      throw new Error(error);
    }
    await this.waitForReady();
    const salt = randomHex(64);
    const hash = this.hashPin(salt, pin);
    await Promise.all([
      secureStorage.setItem(STORAGE_KEY_MGMT_PIN_SALT, salt),
      secureStorage.setItem(STORAGE_KEY_MGMT_PIN_HASH, hash),
    ]);
    this.salt = salt;
    this.pinHash = hash;
    this.challenges.clear();
  };

  clearPin = async (): Promise<void> => {
    await this.waitForReady();
    await Promise.all([
      secureStorage.removeItem(STORAGE_KEY_MGMT_PIN_SALT),
      secureStorage.removeItem(STORAGE_KEY_MGMT_PIN_HASH),
    ]);
    this.salt = '';
    this.pinHash = '';
    this.challenges.clear();
  };

  /** Issue a one-time challenge. The client hashes salt+PIN, then challenge+that hash. */
  newChallenge = async (): Promise<{
    challenge: string;
    salt: string;
    hasPin: boolean;
  }> => {
    await this.waitForReady();
    const now = Date.now();
    this.challenges.forEach((expires, challenge) => {
      if (expires <= now) {
        this.challenges.delete(challenge);
      }
    });
    const challenge = randomHex(32);
    this.challenges.set(challenge, now + CHALLENGE_TTL_MS);
    return {challenge, salt: this.salt, hasPin: this.pinHash.length > 0};
  };

  verifyChallengeResponse = async (
    challenge: string,
    response: string,
  ): Promise<boolean> => {
    await this.waitForReady();
    const expires = this.challenges.get(challenge);
    this.challenges.delete(challenge);
    if (!expires || expires <= Date.now() || !this.pinHash) {
      return false;
    }
    const expected = sha256(challenge + this.pinHash);
    return safeEqual(expected, response);
  };
}

export const ManagementSettings = new ManagementSettings_();
