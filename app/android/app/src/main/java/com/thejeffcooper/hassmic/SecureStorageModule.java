package com.thejeffcooper.hassmic;

import android.content.SharedPreferences;

import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

/** Stores the Home Assistant long-lived token in Android Keystore-backed preferences. */
public class SecureStorageModule extends ReactContextBaseJavaModule {
  private static final String PREFS_NAME = "hassdisplay_secure_prefs";

  public SecureStorageModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @Override
  public String getName() {
    return "SecureStorageModule";
  }

  private SharedPreferences prefs() throws Exception {
    ReactApplicationContext context = getReactApplicationContext();
    MasterKey masterKey = new MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build();
    return EncryptedSharedPreferences.create(
        context,
        PREFS_NAME,
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
  }

  @ReactMethod
  public void setItem(String key, String value, Promise promise) {
    try {
      prefs().edit().putString(key, value).apply();
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SECURE_STORAGE_ERROR", "Unable to store value", e);
    }
  }

  @ReactMethod
  public void getItem(String key, Promise promise) {
    try {
      promise.resolve(prefs().getString(key, null));
    } catch (Exception e) {
      promise.reject("SECURE_STORAGE_ERROR", "Unable to read value", e);
    }
  }

  @ReactMethod
  public void removeItem(String key, Promise promise) {
    try {
      prefs().edit().remove(key).apply();
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SECURE_STORAGE_ERROR", "Unable to remove value", e);
    }
  }
}
