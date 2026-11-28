// Thin wrapper around the native DeviceCompat module. Every call degrades
// gracefully so the UI still works on ROMs where a vendor screen is missing.
import {NativeModules, Platform} from 'react-native';

export interface DeviceInfo {
  brand: string;
  manufacturer: string;
  model: string;
  sdkInt: number;
  release: string;
  isXiaomi: boolean;
  isHuawei: boolean;
  isMotorola: boolean;
  packageName: string;
}

const Native = (NativeModules as any).DeviceCompat;

function fallbackInfo(): DeviceInfo {
  const constants = (Platform.constants ?? {}) as Record<string, any>;
  const brand = String(constants.Brand ?? '');
  const manufacturer = String(constants.Manufacturer ?? '');
  const model = String(constants.Model ?? '');
  const normalized = `${brand} ${manufacturer} ${model}`.toLowerCase();
  return {
    brand,
    manufacturer,
    model,
    sdkInt: Number(constants.Version ?? 0),
    release: String(constants.Release ?? ''),
    isXiaomi:
      normalized.includes('xiaomi') ||
      normalized.includes('redmi') ||
      normalized.includes('poco'),
    isHuawei: normalized.includes('huawei') || normalized.includes('honor'),
    isMotorola:
      normalized.includes('motorola') || normalized.includes('moto'),
    packageName: '',
  };
}

async function call<T>(
  method: keyof typeof Native,
  fallback: T,
  args: unknown[] = [],
): Promise<T> {
  if (!Native || typeof Native[method] !== 'function') {
    return fallback;
  }
  try {
    const result = await Native[method](...args);
    return result === undefined || result === null ? fallback : result;
  } catch {
    return fallback;
  }
}

export const DeviceCompat = {
  getInfo: async (): Promise<DeviceInfo> => {
    const native = await call<DeviceInfo | null>('getDeviceInfo', null);
    return {...fallbackInfo(), ...(native ?? {})};
  },

  isIgnoringBatteryOptimizations: (): Promise<boolean> =>
    call<boolean>('isIgnoringBatteryOptimizations', true),

  openBatteryOptimizationSettings: (): Promise<boolean> =>
    call<boolean>('openBatteryOptimizationSettings', false),

  openVendorAutostart: (): Promise<boolean> =>
    call<boolean>('openVendorAutostart', false),

  openAppDetails: (): Promise<boolean> => call<boolean>('openAppDetails', false),
};
