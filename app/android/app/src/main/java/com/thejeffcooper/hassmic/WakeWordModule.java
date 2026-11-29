package com.thejeffcooper.hassmic;

// On-device micro_wake_word detection for HassDisplay.
import android.util.Base64;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.module.annotations.ReactModule;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** React Native bridge for local wake-word inference. */
@ReactModule(name = WakeWordModule.NAME)
public class WakeWordModule extends ReactContextBaseJavaModule {
  public static final String NAME = "WakeWordModule";
  public static final String EVENT_DETECTED = "hassdisplay-on-device-wake";

  private final ExecutorService executor = Executors.newSingleThreadExecutor();
  private volatile WakeWordDetector detector;
  private volatile String activeModel = "";

  public WakeWordModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return NAME;
  }

  /** List bundled models so Settings can show friendly names. */
  @ReactMethod
  public void getModels(Promise promise) {
    WritableArray models = Arguments.createArray();
    try {
      String[] files = getReactApplicationContext().getAssets().list("wakeword");
      if (files != null) {
        for (String file : files) {
          if (!file.endsWith(".json")) {
            continue;
          }
          String json = readAsset("wakeword/" + file);
          JSONObject config = new JSONObject(json);
          WritableMap model = Arguments.createMap();
          model.putString("key", file.substring(0, file.length() - 5));
          model.putString("name", config.optString("wake_word", file));
          model.putString("language", config.optJSONArray("trained_languages") == null
              ? "" : config.optJSONArray("trained_languages").optString(0, ""));
          models.pushMap(model);
        }
      }
      promise.resolve(models);
    } catch (Exception e) {
      promise.reject("WAKEWORD_MODELS", e.getMessage(), e);
    }
  }

  /** Load a model and start detecting. Calling this replaces any active model. */
  @ReactMethod
  public void start(final String modelKey, final Promise promise) {
    executor.execute(() -> {
      try {
        WakeWordDetector next = new WakeWordDetector(getReactApplicationContext(), modelKey);
        WakeWordDetector old = detector;
        detector = next;
        activeModel = modelKey;
        if (old != null) {
          old.close();
        }
        promise.resolve(true);
      } catch (Exception e) {
        promise.reject("WAKEWORD_START", e.getMessage(), e);
      }
    });
  }

  /** Stop inference and release native resources. */
  @ReactMethod
  public void stop() {
    executor.execute(() -> {
      WakeWordDetector old = detector;
      detector = null;
      activeModel = "";
      if (old != null) {
        old.close();
      }
    });
  }

  @ReactMethod
  public void getState(Promise promise) {
    WritableMap state = Arguments.createMap();
    WakeWordDetector current = detector;
    state.putBoolean("running", current != null);
    state.putString("model", activeModel);
    state.putString("wakeWord", current == null ? "" : current.getWakeWord());
    promise.resolve(state);
  }

  /**
   * Feed one base64-encoded 16-bit PCM chunk from the microphone stream.
   * Inference always runs on the same background thread as model state.
   */
  @ReactMethod
  public void processAudio(final String base64) {
    executor.execute(() -> {
      WakeWordDetector current = detector;
      if (current == null || base64 == null) {
        return;
      }
      try {
        byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
        if (bytes.length < 2) {
          return;
        }
        int samples = bytes.length / 2;
        short[] pcm = new short[samples];
        for (int i = 0; i < samples; i++) {
          pcm[i] = (short) ((bytes[i * 2] & 0xFF) | ((bytes[i * 2 + 1] & 0xFF) << 8));
        }
        if (current.processAudio(pcm)) {
          emitDetection(current.getWakeWord());
        }
      } catch (Exception e) {
        android.util.Log.e(TAG, "Wake-word processing failed", e);
      }
    });
  }

  private static final String TAG = "WakeWordModule";

  private void emitDetection(String name) {
    WritableMap event = Arguments.createMap();
    event.putString("name", name);
    event.putString("model", activeModel);
    getReactApplicationContext()
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
        .emit(EVENT_DETECTED, event);
  }

  private String readAsset(String path) throws Exception {
    java.io.InputStream stream = getReactApplicationContext().getAssets().open(path);
    try {
      int length = stream.available();
      byte[] data = new byte[length];
      int read = 0;
      while (read < length) {
        int n = stream.read(data, read, length - read);
        if (n < 0) {
          break;
        }
        read += n;
      }
      return new String(data, 0, read, java.nio.charset.StandardCharsets.UTF_8);
    } finally {
      stream.close();
    }
  }
}
