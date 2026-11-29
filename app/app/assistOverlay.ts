// Thin bridge to the native floating assist card. The native window is only
// created when the user has granted "Display over other apps", so callers must
// check canDraw() and keep the in-card listener as a fallback.
import {DeviceEventEmitter, EmitterSubscription, NativeModules} from 'react-native';
import {EVENT_ASSIST_OVERLAY_DISMISS} from './constants';

type AssistOverlayNative = {
  canDraw?: () => Promise<boolean>;
  show?: (wakeWord: string, transcript: string, response: string) => void;
  hide?: () => void;
  openSettings?: () => Promise<boolean>;
};

const Native: AssistOverlayNative = (NativeModules as any).AssistOverlay ?? {};

class AssistOverlay_ {
  canDraw = async (): Promise<boolean> => {
    if (!Native.canDraw) {
      return false;
    }
    try {
      return await Native.canDraw();
    } catch {
      return false;
    }
  };

  show = (wakeWord: string, transcript: string, response: string): void => {
    Native.show?.(wakeWord, transcript, response);
  };

  hide = (): void => {
    Native.hide?.();
  };

  openSettings = async (): Promise<boolean> => {
    if (!Native.openSettings) {
      return false;
    }
    try {
      return await Native.openSettings();
    } catch {
      return false;
    }
  };

  subscribeDismiss = (listener: () => void): (() => void) => {
    const subscription: EmitterSubscription = DeviceEventEmitter.addListener(
      EVENT_ASSIST_OVERLAY_DISMISS,
      listener,
    );
    return () => subscription.remove();
  };
}

export const AssistOverlay = new AssistOverlay_();
