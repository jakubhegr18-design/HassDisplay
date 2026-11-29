cmake_minimum_required(VERSION 3.22.1)
project("microfrontend")

# Ported from Home Assistant Android (Apache-2.0), see NOTICE.md.
add_compile_options(-O3 -ffunction-sections -fdata-sections)
add_link_options(-Wl,--gc-sections)

include(FetchContent)

FetchContent_Declare(
    kissfft
    GIT_REPOSITORY https://github.com/mborgerding/kissfft.git
    GIT_TAG 131.2.0
)
set(KISSFFT_STATIC ON CACHE BOOL "" FORCE)
set(KISSFFT_TEST OFF CACHE BOOL "" FORCE)
set(KISSFFT_TOOLS OFF CACHE BOOL "" FORCE)

FetchContent_Declare(
    tflite_micro
    GIT_REPOSITORY https://github.com/tensorflow/tflite-micro.git
    GIT_TAG 2747abd5c82a95fb1624106a946fc671c31f16e8
)

FetchContent_MakeAvailable(kissfft tflite_micro)

# The TFLite Micro frontend expects kiss_fftr in tools/, kissfft keeps it at root.
file(MAKE_DIRECTORY ${kissfft_SOURCE_DIR}/tools)
file(COPY_FILE
    ${kissfft_SOURCE_DIR}/kiss_fftr.c
    ${kissfft_SOURCE_DIR}/tools/kiss_fftr.c
    ONLY_IF_DIFFERENT
)
file(COPY_FILE
    ${kissfft_SOURCE_DIR}/kiss_fftr.h
    ${kissfft_SOURCE_DIR}/tools/kiss_fftr.h
    ONLY_IF_DIFFERENT
)

set(TFLITE_FRONTEND "${tflite_micro_SOURCE_DIR}/tensorflow/lite/experimental/microfrontend/lib")

add_library(tflite_micro_frontend STATIC
    ${TFLITE_FRONTEND}/fft.cc
    ${TFLITE_FRONTEND}/fft_util.cc
    ${TFLITE_FRONTEND}/kiss_fft_int16.cc
    ${TFLITE_FRONTEND}/filterbank.c
    ${TFLITE_FRONTEND}/filterbank_util.c
    ${TFLITE_FRONTEND}/frontend.c
    ${TFLITE_FRONTEND}/frontend_util.c
    ${TFLITE_FRONTEND}/log_lut.c
    ${TFLITE_FRONTEND}/log_scale.c
    ${TFLITE_FRONTEND}/log_scale_util.c
    ${TFLITE_FRONTEND}/noise_reduction.c
    ${TFLITE_FRONTEND}/noise_reduction_util.c
    ${TFLITE_FRONTEND}/pcan_gain_control.c
    ${TFLITE_FRONTEND}/pcan_gain_control_util.c
    ${TFLITE_FRONTEND}/window.c
    ${TFLITE_FRONTEND}/window_util.c
)

target_include_directories(tflite_micro_frontend PUBLIC
    ${tflite_micro_SOURCE_DIR}
    ${kissfft_SOURCE_DIR}
)

# Fixed-point 16-bit arithmetic matches model training.
target_compile_definitions(tflite_micro_frontend PUBLIC FIXED_POINT=16)

target_compile_options(tflite_micro_frontend PRIVATE
    -Wno-unused-parameter
    -Wno-sign-compare
    -ffast-math
)

add_library(microfrontend SHARED
    MicroFrontend_jni.cpp
    MicroFrontendWrapper.cpp
)

target_include_directories(microfrontend PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})

target_link_libraries(microfrontend
    tflite_micro_frontend
    android
    log
)
