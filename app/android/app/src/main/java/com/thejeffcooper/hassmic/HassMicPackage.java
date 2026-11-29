package com.thejeffcooper.hassmic;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class HassMicPackage implements ReactPackage {

  @Override
  public List<ViewManager> createViewManagers(ReactApplicationContext reactContext) {
    return Collections.emptyList();
  }

  @Override
  public List<NativeModule> createNativeModules(ReactApplicationContext reactContext) {
    List<NativeModule> modules = new ArrayList<>();

    modules.add(new BackgroundTaskModule(reactContext));
    modules.add(new SecureStorageModule(reactContext));
    modules.add(new DeviceCompatModule(reactContext));
    modules.add(new DisplayStateModule(reactContext));
    modules.add(new AssistOverlayModule(reactContext));
    modules.add(new WakeLockModule(reactContext));
    modules.add(new GalleryModule(reactContext));
    modules.add(new WakeWordModule(reactContext));

    return modules;
  }
}
