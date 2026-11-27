// Small wrapper around the Android Keystore-backed preferences module.
import {NativeModules} from 'react-native';

const {SecureStorageModule} = NativeModules as {
  SecureStorageModule?: {
    setItem(key: string, value: string): Promise<boolean>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<boolean>;
  };
};

function module(): NonNullable<typeof SecureStorageModule> {
  if (!SecureStorageModule) {
    throw new Error('SecureStorageModule is unavailable on this device');
  }
  return SecureStorageModule;
}

export const secureStorage = {
  setItem: async (key: string, value: string): Promise<void> => {
    await module().setItem(key, value);
  },
  getItem: async (key: string): Promise<string | null> => {
    return module().getItem(key);
  },
  removeItem: async (key: string): Promise<void> => {
    await module().removeItem(key);
  },
};
