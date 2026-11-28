package com.thejeffcooper.hassmic;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;

/** Device/vendor information and safe deep links to battery/background settings. */
public class DeviceCompatModule extends ReactContextBaseJavaModule {
  private final ReactApplicationContext context;

  public DeviceCompatModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.context = reactContext;
  }

  @Override
  public String getName() {
    return "DeviceCompat";
  }

  private static String lower(String value) {
    return value == null ? "" : value.toLowerCase();
  }

  private boolean brandMatches(String... needles) {
    String brand = lower(Build.BRAND);
    String manufacturer = lower(Build.MANUFACTURER);
    String model = lower(Build.MODEL);
    for (String needle : needles) {
      if (brand.contains(needle) || manufacturer.contains(needle) || model.contains(needle)) {
        return true;
      }
    }
    return false;
  }

  @ReactMethod
  public void getDeviceInfo(Promise promise) {
    try {
      WritableMap info = Arguments.createMap();
      info.putString("brand", Build.BRAND);
      info.putString("manufacturer", Build.MANUFACTURER);
      info.putString("model", Build.MODEL);
      info.putInt("sdkInt", Build.VERSION.SDK_INT);
      info.putString("release", Build.VERSION.RELEASE);
      info.putBoolean("isXiaomi", brandMatches("xiaomi", "redmi", "poco"));
      info.putBoolean("isHuawei", brandMatches("huawei", "honor"));
      info.putBoolean("isMotorola", brandMatches("motorola", "moto"));
      info.putString("packageName", context.getPackageName());
      promise.resolve(info);
    } catch (Exception e) {
      promise.reject("DEVICE_INFO", e.getMessage());
    }
  }

  @ReactMethod
  public void isIgnoringBatteryOptimizations(Promise promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        promise.resolve(pm != null && pm.isIgnoringBatteryOptimizations(context.getPackageName()));
      } else {
        promise.resolve(true);
      }
    } catch (Exception e) {
      promise.resolve(false);
    }
  }

  private void openAppDetails() {
    Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
    intent.setData(Uri.parse("package:" + context.getPackageName()));
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    if (intent.resolveActivity(context.getPackageManager()) != null) {
      context.startActivity(intent);
    }
  }

  private boolean openComponent(String packageName, String className) {
    Intent intent = new Intent();
    intent.setComponent(new ComponentName(packageName, className));
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    if (intent.resolveActivity(context.getPackageManager()) != null) {
      context.startActivity(intent);
      return true;
    }
    return false;
  }

  private boolean openAction(String action, String packageName) {
    Intent intent = new Intent(action);
    if (packageName != null && !packageName.isEmpty()) {
      intent.setPackage(packageName);
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    if (intent.resolveActivity(context.getPackageManager()) != null) {
      context.startActivity(intent);
      return true;
    }
    return false;
  }

  @ReactMethod
  public void openBatteryOptimizationSettings(Promise promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent request = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
        request.setData(Uri.parse("package:" + context.getPackageName()));
        request.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (request.resolveActivity(context.getPackageManager()) != null) {
          context.startActivity(request);
          promise.resolve(true);
          return;
        }
        Intent list = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
        list.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (list.resolveActivity(context.getPackageManager()) != null) {
          context.startActivity(list);
          promise.resolve(true);
          return;
        }
      }
      openAppDetails();
      promise.resolve(false);
    } catch (Exception e) {
      try {
        openAppDetails();
      } catch (Exception ignored) {
        // Nothing else we can do.
      }
      promise.resolve(false);
    }
  }

  @ReactMethod
  public void openVendorAutostart(Promise promise) {
    try {
      boolean opened = false;
      if (brandMatches("xiaomi", "redmi", "poco")) {
        // MIUI 11+ exposes the autostart list through this action/component.
        opened =
            openComponent(
                "com.miui.securitycenter",
                "com.miui.permcenter.autostart.AutoStartManagementActivity")
            || openAction("miui.intent.action.OP_AUTO_START", "com.miui.securitycenter")
            || openComponent(
                "com.miui.securitycenter",
                "com.miui.securitycenter.appmanager.autostart.AutoStartActivity")
            || openComponent(
                "com.miui.securitycenter",
                "com.miui.securitycenter.appmanager.AutostartActivity")
            || openComponent(
                "com.miui.securitycenter",
                "com.miui.securitycenter.appmanager.AutostartManagerActivity");
      } else if (brandMatches("huawei", "honor")) {
        opened =
            openComponent(
                "com.huawei.systemmanager",
                "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity")
            || openComponent(
                "com.huawei.systemmanager",
                "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity");
      }
      if (!opened) {
        openAppDetails();
      }
      promise.resolve(opened);
    } catch (Exception e) {
      try {
        openAppDetails();
      } catch (Exception ignored) {
        // Nothing else we can do.
      }
      promise.resolve(false);
    }
  }

  @ReactMethod
  public void openAppDetails(Promise promise) {
    try {
      openAppDetails();
      promise.resolve(true);
    } catch (Exception e) {
      promise.resolve(false);
    }
  }
}
