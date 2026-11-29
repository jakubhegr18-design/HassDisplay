// SPDX-License-Identifier: Apache-2.0
// Ported from Home Assistant Android (microfrontend module), see NOTICE.md.
#ifndef MICRO_FRONTEND_WRAPPER_H
#define MICRO_FRONTEND_WRAPPER_H

#include <cstddef>
#include <cstdint>
#include <vector>

extern "C" {
#include "tensorflow/lite/experimental/microfrontend/lib/frontend.h"
}

/** C++ wrapper for TFLite Micro Frontend feature extraction (ESPHome settings). */
class MicroFrontendWrapper {
public:
  MicroFrontendWrapper(int sampleRate, size_t stepSizeMs);
  ~MicroFrontendWrapper();

  MicroFrontendWrapper(const MicroFrontendWrapper&) = delete;
  MicroFrontendWrapper& operator=(const MicroFrontendWrapper&) = delete;

  bool isInitialized() const { return initialized_; }

  std::vector<std::vector<float>> processSamples(const int16_t* samples, size_t numSamples);
  void reset();

private:
  struct FrontendState state_;
  int sampleRate_;
  size_t stepSizeMs_;
  bool initialized_ = false;
};

#endif // MICRO_FRONTEND_WRAPPER_H
