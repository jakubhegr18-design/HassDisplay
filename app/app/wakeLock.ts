// Thin wrapper around the native partial wake lock. Best-effort: if the native
// module is unavailable, the app still works while it is in the foreground.
import {NativeModules} from 'react-native';

const Native = (NativeModules as any).HassDisplayWakeLock;

export const WakeLock = {
  acquire: (tag: string): void => {
    try {
      Native?.acquire?.(tag);
    } catch (_) {
      // Ignore: wake lock is an enhancement, not a requirement.
    }
  },
  release: (): void => {
    try {
      Native?.release?.();
    } catch (_) {
      // Ignore.
    }
  },
};
