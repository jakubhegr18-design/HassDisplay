# React Native New Architecture app modules (standard default-app-setup) plus
# the HassDisplay native micro_wake_word frontend.
cmake_minimum_required(VERSION 3.13)

project(appmodules)

# React Native's Gradle plugin only supplies REACT_ANDROID_DIR when the New
# Architecture is enabled. HassDisplay can run with either architecture, so
# resolve it from node_modules when the plugin did not set it.
if(NOT REACT_ANDROID_DIR)
  get_filename_component(REACT_ANDROID_DIR
    "${CMAKE_CURRENT_SOURCE_DIR}/../../../../../node_modules/react-native/ReactAndroid"
    ABSOLUTE)
endif()

include(${REACT_ANDROID_DIR}/cmake-utils/ReactNative-application.cmake)

add_subdirectory(${CMAKE_CURRENT_SOURCE_DIR}/../cpp ${CMAKE_CURRENT_BINARY_DIR}/microfrontend)
