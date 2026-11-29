package com.thejeffcooper.hassmic;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;

/** Battery/screen state exposed to the hass_display integration. */
public class DisplayStateModule extends ReactContextBaseJavaModule {
  private final ReactApplicationContext context;

  public DisplayStateModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.context = reactContext;
  }

  @Override
  public String getName() {
    return "DisplayState";
  }

  private static String batteryHealth(int health) {
    switch (health) {
      case BatteryManager.BATTERY_HEALTH_GOOD:
        return "good";
      case BatteryManager.BATTERY_HEALTH_OVERHEAT:
        return "overheat";
      case BatteryManager.BATTERY_HEALTH_DEAD:
        return "dead";
      case BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE:
        return "over_voltage";
      case BatteryManager.BATTERY_HEALTH_UNSPECIFIED_FAILURE:
        return "unspecified_failure";
      case BatteryManager.BATTERY_HEALTH_COLD:
        return "cold";
      default:
        return "unknown";
    }
  }

  private Intent batteryIntent() {
    IntentFilter filter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      return context.registerReceiver(null, filter, Context.RECEIVER_NOT_EXPORTED);
    }
    return context.registerReceiver(null, filter);
  }

  @ReactMethod
  public void getDisplayState(Promise promise) {
    try {
      WritableMap state = Arguments.createMap();

      Intent battery = batteryIntent();
      if (battery != null) {
        int level = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
        int scale = battery.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
        int status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
        int temperature = battery.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1);
        int health = battery.getIntExtra(BatteryManager.EXTRA_HEALTH, -1);

        int percent = scale > 0 && level >= 0 ? Math.round(level * 100f / scale) : -1;
        state.putInt("battery_level", percent);
        state.putBoolean(
            "battery_charging",
            status == BatteryManager.BATTERY_STATUS_CHARGING);
        state.putDouble(
            "battery_temperature",
            temperature >= 0 ? temperature / 10.0 : -1);
        state.putString("battery_health", batteryHealth(health));
      } else {
        state.putInt("battery_level", -1);
        state.putBoolean("battery_charging", false);
        state.putDouble("battery_temperature", -1);
        state.putString("battery_health", "unknown");
      }

      PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
      boolean screenOn = false;
      if (pm != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT_WATCH) {
          screenOn = pm.isInteractive();
        } else {
          screenOn = pm.isScreenOn();
        }
      }
      state.putBoolean("screen_on", screenOn);

      int rawBrightness = -1;
      try {
        rawBrightness =
            Settings.System.getInt(
                context.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS);
      } catch (Settings.SettingNotFoundException ignored) {
        // Brightness may be unavailable on some ROMs.
      }
      state.putInt(
          "screen_brightness",
          rawBrightness >= 0 ? Math.round(rawBrightness * 100f / 255f) : -1);

      promise.resolve(state);
    } catch (Exception e) {
      promise.reject("DISPLAY_STATE", e.getMessage());
    }
  }

  @ReactMethod
  public void setScreenBrightness(int percent, Promise promise) {
    try {
      int value = Math.max(0, Math.min(100, percent)) * 255 / 100;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
          && !Settings.System.canWrite(context)) {
        Intent intent =
            new Intent(
                Settings.ACTION_MANAGE_WRITE_SETTINGS,
                Uri.parse("package:" + context.getPackageName()));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
        promise.resolve(false);
        return;
      }
      Settings.System.putInt(
          context.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, value);
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SET_BRIGHTNESS", e.getMessage());
    }
  }

  @ReactMethod
  @SuppressWarnings("deprecation")
  public void wakeScreen(Promise promise) {
    try {
      PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
      if (pm == null) {
        promise.resolve(false);
        return;
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT_WATCH && pm.isInteractive()) {
        promise.resolve(true);
        return;
      }
      PowerManager.WakeLock wakeLock =
          pm.newWakeLock(
              PowerManager.SCREEN_BRIGHT_WAKE_LOCK
                  | PowerManager.ACQUIRE_CAUSES_WAKEUP
                  | PowerManager.ON_AFTER_RELEASE,
              "HassDisplay:WakeWord");
      wakeLock.acquire(5000);
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("WAKE_SCREEN", e.getMessage());
    }
  }
}
