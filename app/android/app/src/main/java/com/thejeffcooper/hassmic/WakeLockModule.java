package com.thejeffcooper.hassmic;

import android.content.Context;
import android.os.PowerManager;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

/** Keeps the JS thread alive while an opt-in feature (e.g. local management) needs it. */
public class WakeLockModule extends ReactContextBaseJavaModule {
  private final ReactApplicationContext context;
  private PowerManager.WakeLock wakeLock;

  public WakeLockModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.context = reactContext;
  }

  @Override
  public String getName() {
    return "HassDisplayWakeLock";
  }

  @ReactMethod
  public synchronized void acquire(String tag) {
    try {
      if (wakeLock == null) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm == null) {
          return;
        }
        wakeLock = pm.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK, "HassDisplay:" + tag);
        wakeLock.setReferenceCounted(false);
      }
      if (!wakeLock.isHeld()) {
        wakeLock.acquire();
      }
    } catch (Exception ignored) {
      // A wake lock is best-effort; management should still work while the app is foregrounded.
    }
  }

  @ReactMethod
  public synchronized void release() {
    try {
      if (wakeLock != null && wakeLock.isHeld()) {
        wakeLock.release();
      }
    } catch (Exception ignored) {
      // Already released or process shutting down.
    }
  }
}
