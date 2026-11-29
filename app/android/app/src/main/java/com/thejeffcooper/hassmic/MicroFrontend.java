package com.thejeffcooper.hassmic;

// Ported from Home Assistant Android (Apache-2.0), see NOTICE.md.
import java.io.Closeable;
import java.util.ArrayList;
import java.util.List;

/** JNI wrapper for the fixed-point TFLite Micro frontend (ESPHome settings). */
public class MicroFrontend implements Closeable {
  static {
    System.loadLibrary("microfrontend");
  }

  private long nativeHandle;

  public MicroFrontend(int sampleRate, int stepSizeMs) {
    nativeHandle = nativeCreate(sampleRate, stepSizeMs);
    if (nativeHandle == 0L) {
      throw new IllegalStateException("Failed to create MicroFrontend");
    }
  }

  /** @return feature frames, each containing 40 mel bins. */
  public List<float[]> processSamples(short[] samples) {
    if (nativeHandle == 0L) {
      throw new IllegalStateException("MicroFrontend has been closed");
    }
    @SuppressWarnings("unchecked")
    List<float[]> result = (List<float[]>) (List<?>) nativeProcessSamples(nativeHandle, samples);
    return result == null ? new ArrayList<>() : result;
  }

  public void reset() {
    if (nativeHandle != 0L) {
      nativeReset(nativeHandle);
    }
  }

  @Override
  public void close() {
    if (nativeHandle != 0L) {
      nativeDestroy(nativeHandle);
      nativeHandle = 0L;
    }
  }

  private static native long nativeCreate(int sampleRate, int stepSizeMs);
  private static native void nativeDestroy(long handle);
  private static native Object nativeProcessSamples(long handle, short[] samples);
  private static native void nativeReset(long handle);
}
