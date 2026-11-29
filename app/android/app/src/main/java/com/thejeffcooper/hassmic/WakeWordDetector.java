package com.thejeffcooper.hassmic;

// Detection logic ported from Home Assistant Android's MicroWakeWord and
// WakeWordDetectionState (Apache-2.0), see NOTICE.md.
import android.content.Context;
import android.content.res.AssetFileDescriptor;

import org.json.JSONObject;
import org.tensorflow.lite.Interpreter;
import org.tensorflow.lite.Tensor;

import java.io.Closeable;
import java.io.FileInputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.MappedByteBuffer;
import java.nio.channels.FileChannel;
import java.util.ArrayList;
import java.util.List;

/** Runs a bundled micro_wake_word TFLite model against 16 kHz mono PCM audio. */
class WakeWordDetector implements Closeable {
  private static final String TAG = "WakeWordDetector";
  private static final String ASSET_DIR = "wakeword";
  private static final int FEATURE_STRIDE = 3;
  private static final int FEATURE_SIZE = 40;
  private static final float OUTPUT_SCALE = 0.00390625f;

  private final String wakeWord;
  private final Interpreter interpreter;
  private final MicroFrontend frontend;
  private final ByteBuffer inputBuffer;
  private final ByteBuffer outputBuffer;
  private final float inputScale;
  private final int inputZeroPoint;

  private final float[] probabilities;
  private int probabilityIndex = 0;
  private int probabilityCount = 0;
  private int cooldownFrames = 0;
  private final int cooldownDuration;
  private final float probabilityCutoff;
  private final List<float[]> featureBuffer = new ArrayList<>(FEATURE_STRIDE);

  WakeWordDetector(Context context, String modelKey) throws Exception {
    JSONObject config = new JSONObject(readAsset(context, ASSET_DIR + "/" + modelKey + ".json"));
    wakeWord = config.optString("wake_word", modelKey);
    JSONObject micro = config.getJSONObject("micro");
    probabilityCutoff = (float) micro.getDouble("probability_cutoff");
    int stepSizeMs = micro.getInt("feature_step_size");
    int windowSize = micro.getInt("sliding_window_size");
    probabilities = new float[windowSize];
    cooldownDuration = windowSize * 2;

    String modelName = config.getString("model");
    MappedByteBuffer model = loadModel(context, ASSET_DIR + "/" + modelName);
    interpreter = new Interpreter(model);
    Tensor inputTensor = interpreter.getInputTensor(0);
    int[] inputShape = inputTensor.shape();
    if (inputShape.length != 3 || inputShape[0] != 1 || inputShape[1] != FEATURE_STRIDE
        || inputShape[2] != FEATURE_SIZE) {
      throw new IllegalStateException("Unexpected wake-word input shape");
    }
    inputScale = inputTensor.quantizationParams().getScale();
    inputZeroPoint = inputTensor.quantizationParams().getZeroPoint();
    inputBuffer = ByteBuffer.allocateDirect(FEATURE_STRIDE * FEATURE_SIZE);
    inputBuffer.order(ByteOrder.nativeOrder());
    outputBuffer = ByteBuffer.allocateDirect(4);
    outputBuffer.order(ByteOrder.nativeOrder());
    frontend = new MicroFrontend(16000, stepSizeMs);
  }

  String getWakeWord() {
    return wakeWord;
  }

  /** @return true when the wake word was detected in this audio chunk. */
  boolean processAudio(short[] samples) {
    for (float[] frame : frontend.processSamples(samples)) {
      if (processFeatureFrame(frame)) {
        return true;
      }
    }
    return false;
  }

  private boolean processFeatureFrame(float[] frame) {
    if (cooldownFrames > 0) {
      cooldownFrames--;
      return false;
    }
    featureBuffer.add(frame);
    if (featureBuffer.size() < FEATURE_STRIDE) {
      return false;
    }

    float probability = runInference();
    featureBuffer.clear();

    probabilities[probabilityIndex] = probability;
    probabilityIndex = (probabilityIndex + 1) % probabilities.length;
    if (probabilityCount < probabilities.length) {
      probabilityCount++;
    }
    if (probabilityCount >= probabilities.length) {
      float sum = 0f;
      for (float value : probabilities) {
        sum += value;
      }
      if (sum / probabilities.length >= probabilityCutoff) {
        reset();
        cooldownFrames = cooldownDuration;
        return true;
      }
    }
    return false;
  }

  private float runInference() {
    inputBuffer.clear();
    for (float[] frame : featureBuffer) {
      for (float value : frame) {
        int quantized = Math.round(value / inputScale) + inputZeroPoint;
        inputBuffer.put((byte) Math.max(-128, Math.min(127, quantized)));
      }
    }
    inputBuffer.rewind();
    outputBuffer.clear();
    try {
      interpreter.run(inputBuffer, outputBuffer);
    } catch (Exception e) {
      android.util.Log.e(TAG, "TFLite inference failed", e);
      return 0f;
    }
    return (outputBuffer.get(0) & 0xFF) * OUTPUT_SCALE;
  }

  void reset() {
    featureBuffer.clear();
    for (int i = 0; i < probabilities.length; i++) {
      probabilities[i] = 0f;
    }
    probabilityIndex = 0;
    probabilityCount = 0;
    cooldownFrames = 0;
    frontend.reset();
  }

  @Override
  public void close() {
    interpreter.close();
    frontend.close();
  }

  private static String readAsset(Context context, String path) throws Exception {
    java.io.InputStream stream = context.getAssets().open(path);
    try {
      byte[] data = new byte[stream.available()];
      int read = 0;
      while (read < data.length) {
        int n = stream.read(data, read, data.length - read);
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

  private static MappedByteBuffer loadModel(Context context, String path) throws Exception {
    AssetFileDescriptor fd = context.getAssets().openFd(path);
    FileInputStream stream = new FileInputStream(fd.getFileDescriptor());
    try {
      return stream.getChannel().map(
          FileChannel.MapMode.READ_ONLY, fd.getStartOffset(), fd.getDeclaredLength());
    } finally {
      stream.close();
      fd.close();
    }
  }
}
