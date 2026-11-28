import {
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BackgroundTaskManager, TaskState } from "./backgroundtask";
import { CheyenneSocket } from "./cheyenne";
import { NetworkInfo } from "react-native-network-info";
import { WyomingServer } from "./wyoming";
import { Settings } from "./settings";
import { HAClient, HAConnectionState, HAEntity } from "./haClient";
import { HASettings } from "./haSettings";
import {
  DashboardSettings,
  DashboardMode,
  DashboardView as DashboardViewKey,
  suggestedEntities,
  toggleService,
} from "./dashboard";
import DashboardView from "./DashboardView";
import HaWebView from "./HaWebView";
import { DeviceCompat, type DeviceInfo } from "./deviceCompat";
import QuickMenu from "./QuickMenu";
import SettingsView from "./SettingsView";
import { ManagementServer } from "./managementServer";
import { ManagementSettings, validatePin } from "./managementSettings";
import { useState, useEffect, useRef } from "react";
import { SavedSettings } from "./proto/hassmic";
import { useTwoFingerSwipe } from "./useTwoFingerSwipe";

type ActiveView = "dashboard" | "settings";

const ANDROID_VERSION: number = +Platform.Version;

export default function Index() {
  const [hasAudioPermission, setHasAudioPermission] = useState(false);
  const [hasNotificationPermission, setHasNotificationPermission] = useState<
    boolean | null
  >(false);
  const [isCheyenneConnected, setIsCheyenneConnected] = useState(false);
  const [isWyomingConnected, setIsWyomingConnected] = useState(false);
  const [localIP, setLocalIP] = useState<string | null>("");
  const [isBackgroundTaskEnabled, setBackgroundTaskEnabled] = useState(false);
  const [backgroundTaskState, setBackgroundTaskState] = useState(
    TaskState.UNKNOWN
  );
  const [uuid, setUUID] = useState("");
  const [micGain, setMicGain] = useState(1);
  const [haUrl, setHaUrl] = useState("");
  const [haToken, setHaToken] = useState("");
  const [haState, setHaState] = useState<HAConnectionState>("disconnected");
  const [haMessage, setHaMessage] = useState("");
  const [managementEnabled, setManagementEnabled] = useState(false);
  const [hasManagementPin, setHasManagementPin] = useState(false);
  const [managementPin, setManagementPin] = useState("");
  const [managementUrl, setManagementUrl] = useState("");
  const [managementMessage, setManagementMessage] = useState("");
  const [entities, setEntities] = useState<Record<string, HAEntity>>({});
  const [registryNames, setRegistryNames] = useState<Record<string, string>>(
    {}
  );
  const [dashboardEntities, setDashboardEntities] = useState<string[]>([]);
  const [dashboardView, setDashboardView] = useState<DashboardViewKey>("all");
  const [dashboardMode, setDashboardMode] = useState<DashboardMode>("ha");
  const [newEntityId, setNewEntityId] = useState("");
  const [dashboardMessage, setDashboardMessage] = useState("");
  const [activeView, setActiveView] = useState<ActiveView>("dashboard");
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>({
    brand: "",
    manufacturer: "",
    model: "",
    sdkInt: 0,
    release: "",
    isXiaomi: false,
    isHuawei: false,
    isMotorola: false,
    packageName: "",
  });
  const [ignoringBattery, setIgnoringBattery] = useState(true);
  const [deviceMessage, setDeviceMessage] = useState("");
  const didSeedDashboard = useRef(false);
  const batteryPrompted = useRef(false);
  const {panHandlers} = useTwoFingerSwipe({
    onOpen: () => setQuickMenuOpen(true),
  });

  // check audio permission silently
  const checkAudioPermission = async (): Promise<boolean> => {
    const audio_ok = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    setHasAudioPermission(audio_ok);
    return audio_ok;
  };

  // check notification permission silently
  const checkNotificationPermission = async (): Promise<boolean | null> => {
    if (ANDROID_VERSION < 33) {
      setHasNotificationPermission(null);
      return null;
    }
    const notify_ok = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    );
    setHasNotificationPermission(notify_ok);
    return notify_ok;
  };

  // ask for permissions, if needed
  const requestPermissions = async () => {
    const audio_ok = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    setHasAudioPermission(audio_ok == PermissionsAndroid.RESULTS.GRANTED);

    const notif_ok =
      ANDROID_VERSION < 33
        ? null
        : await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
          );
    setHasNotificationPermission(
      ANDROID_VERSION < 33
        ? null
        : notif_ok == PermissionsAndroid.RESULTS.GRANTED
    );
  };

  const settingsUpdated = async (newSettings: SavedSettings) => {
    setUUID(newSettings.hassmicUuid);
    setMicGain(newSettings.micGain || 1);
  };

  const connectHa = async (url?: string, token?: string) => {
    try {
      await HAClient.connect(url, token);
      await HAClient.getStates();
      setHaMessage("Connected to Home Assistant");
    } catch (e: any) {
      setHaMessage(`Home Assistant error: ${e?.message ?? e}`);
    }
  };

  const saveHaSettings = async () => {
    try {
      await HASettings.setUrl(haUrl);
      await HASettings.setToken(haToken);
      await connectHa(haUrl, haToken);
    } catch (e: any) {
      setHaMessage(`Unable to save settings: ${e?.message ?? e}`);
    }
  };

  const saveManagementPin = async () => {
    const error = validatePin(managementPin);
    if (error) {
      setManagementMessage(error);
      return;
    }
    try {
      await ManagementSettings.setPin(managementPin);
      setManagementPin("");
      setHasManagementPin(true);
      setManagementMessage(
        "PIN/password saved. Use it to sign in from the management website."
      );
    } catch (e: any) {
      setManagementMessage(`Unable to save PIN: ${e?.message ?? e}`);
    }
  };

  const toggleManagement = async (enabled: boolean) => {
    if (enabled && !(await ManagementSettings.hasPin())) {
      const error = validatePin(managementPin);
      if (error) {
        setManagementMessage(error);
        return;
      }
      try {
        await ManagementSettings.setPin(managementPin);
        setManagementPin("");
        setHasManagementPin(true);
      } catch (e: any) {
        setManagementMessage(`Unable to save PIN: ${e?.message ?? e}`);
        return;
      }
    }
    try {
      await ManagementServer.setEnabled(enabled);
      setManagementEnabled(enabled);
      setManagementUrl(enabled ? await ManagementServer.getUrl() : "");
      if (
        enabled &&
        !batteryPrompted.current &&
        !(await DeviceCompat.isIgnoringBatteryOptimizations())
      ) {
        batteryPrompted.current = true;
        setManagementMessage(
          "Web management enabled. Allow battery exemption so it stays reachable with the screen off."
        );
        await DeviceCompat.openBatteryOptimizationSettings();
        await refreshBattery();
      } else {
        setManagementMessage(
          enabled
            ? "Web management enabled on port 8088."
            : "Web management disabled."
        );
      }
    } catch (e: any) {
      setManagementMessage(`Unable to change management state: ${e?.message ?? e}`);
    }
  };

  const toggleBackground = async (enabled: boolean) => {
    BackgroundTaskManager.setEnabled(enabled);
    if (enabled) {
      await BackgroundTaskManager.run();
    } else {
      BackgroundTaskManager.stop();
    }
  };

  const refreshRegistry = async () => {
    try {
      const list = await HAClient.listEntitiesForDisplay();
      const names: Record<string, string> = {};
      (Array.isArray(list) ? list : []).forEach((entry: any) => {
        if (entry?.entity_id && entry.name) {
          names[entry.entity_id] = entry.name;
        }
      });
      setRegistryNames(names);
    } catch (e) {
      // Friendly names are optional; entity attributes provide a fallback.
    }
  };

  const addDashboardEntity = async () => {
    try {
      await DashboardSettings.add(newEntityId);
      setDashboardEntities(await DashboardSettings.getSelected());
      setNewEntityId("");
      setDashboardMessage("Card added");
    } catch (e: any) {
      setDashboardMessage(e?.message ?? String(e));
    }
  };

  const removeDashboardEntity = async (id: string) => {
    await DashboardSettings.remove(id);
    setDashboardEntities(await DashboardSettings.getSelected());
  };

  const resetDashboard = async () => {
    const suggested = suggestedEntities(entities);
    await DashboardSettings.setSelected(suggested);
    setDashboardEntities(await DashboardSettings.getSelected());
    setDashboardMessage(
      suggested.length ? "Suggested cards loaded" : "No entities available yet"
    );
  };

  const clearDashboard = async () => {
    await DashboardSettings.setSelected([]);
    setDashboardEntities([]);
  };

  const changeDashboardMode = async (mode: DashboardMode) => {
    await DashboardSettings.setMode(mode);
    setDashboardMode(mode);
  };

  const toggleEntity = async (entity: HAEntity) => {
    const {domain, service} = toggleService(entity.entity_id);
    try {
      await HAClient.callService(domain, service, {
        entityId: entity.entity_id,
      });
    } catch (e: any) {
      setDashboardMessage(
        `Could not toggle ${entity.entity_id}: ${e?.message ?? e}`
      );
    }
  };

  const openSettings = () => {
    setQuickMenuOpen(false);
    setActiveView("settings");
  };

  const quickToggleBackground = async () => {
    await toggleBackground(!isBackgroundTaskEnabled);
    setQuickMenuOpen(false);
  };

  const quickReconnectHa = async () => {
    await connectHa();
    setQuickMenuOpen(false);
  };

  const quickToggleManagement = async () => {
    if (!managementEnabled && !(await ManagementSettings.hasPin())) {
      setQuickMenuOpen(false);
      setActiveView("settings");
      setManagementMessage("Set a PIN before enabling web management.");
      return;
    }
    await toggleManagement(!managementEnabled);
    setQuickMenuOpen(false);
  };

  const quickRefreshDashboard = async () => {
    await refreshRegistry();
    setQuickMenuOpen(false);
  };

  const refreshBattery = async () => {
    setIgnoringBattery(await DeviceCompat.isIgnoringBatteryOptimizations());
  };

  const openBatterySettings = async () => {
    await DeviceCompat.openBatteryOptimizationSettings();
    await refreshBattery();
  };

  const openVendorAutostart = async () => {
    const opened = await DeviceCompat.openVendorAutostart();
    setDeviceMessage(
      opened ? "" : "Vendor screen not found; opened app details instead."
    );
  };

  const openAppDetails = async () => {
    await DeviceCompat.openAppDetails();
  };

  // useEffect(..., []) means this code will be called once on component mount.
  useEffect(() => {
    CheyenneSocket.setConnectionStateCallback(setIsCheyenneConnected);
    WyomingServer.setConnectionStateCallback(setIsWyomingConnected);
    NetworkInfo.getIPV4Address().then(setLocalIP);
    Settings.registerSettingsChangedCallback(settingsUpdated);
    DeviceCompat.getInfo().then(setDeviceInfo);
    refreshBattery();

    const unsubscribeHaState = HAClient.onStateChanged(setHaState);

    const handleEntities = (next: Record<string, HAEntity>) => {
      setEntities(next);
      if (!didSeedDashboard.current && Object.keys(next).length > 0) {
        didSeedDashboard.current = true;
        DashboardSettings.waitForReady().then(async () => {
          const selected = await DashboardSettings.getSelected();
          if (selected.length === 0) {
            const suggested = suggestedEntities(next);
            if (suggested.length) {
              await DashboardSettings.setSelected(suggested);
              setDashboardEntities(await DashboardSettings.getSelected());
            }
          }
        });
      }
    };
    const unsubscribeEntities = HAClient.onEntitiesChanged(handleEntities);

    DashboardSettings.waitForReady().then(async () => {
      const [selected, mode] = await Promise.all([
        DashboardSettings.getSelected(),
        DashboardSettings.getMode(),
      ]);
      setDashboardEntities(selected);
      setDashboardMode(mode);
    });

    HASettings.waitForReady().then(async () => {
      const [url, token] = await Promise.all([
        HASettings.getUrl(),
        HASettings.getToken(),
      ]);
      setHaUrl(url);
      setHaToken(token);
      if (url && token) {
        await connectHa();
      }
    });

    ManagementSettings.waitForReady().then(async () => {
      const [enabled, hasPin] = await Promise.all([
        ManagementSettings.isEnabled(),
        ManagementSettings.hasPin(),
      ]);
      setManagementEnabled(enabled);
      setHasManagementPin(hasPin);
      if (enabled) {
        await ManagementServer.maybeStart();
        setManagementUrl(await ManagementServer.getUrl());
      }
    }).catch((e) => {
      setManagementMessage(`Unable to start management: ${e}`);
    });

    // kill any existing instance of the background task
    BackgroundTaskManager.kill();

    BackgroundTaskManager.setEnableStateCallback(setBackgroundTaskEnabled);
    BackgroundTaskManager.setTaskStateCallback(setBackgroundTaskState);

    checkAudioPermission().then((ok) => setHasAudioPermission(ok));
    checkNotificationPermission().then((ok) => setHasNotificationPermission(ok));

    return () => {
      unsubscribeHaState();
      unsubscribeEntities();
      HAClient.disconnect();
    };
  }, []);

  useEffect(() => {
    if (haState === "connected") {
      refreshRegistry();
    }
  }, [haState]);

  useEffect(() => {
    if (isBackgroundTaskEnabled) {
      if (backgroundTaskState != TaskState.RUNNING) {
        BackgroundTaskManager.run();
      }
    } else {
      if (backgroundTaskState == TaskState.RUNNING) {
        BackgroundTaskManager.stop();
      }
    }
  }, [isBackgroundTaskEnabled]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#000000" />
      <View style={styles.root} {...panHandlers}>
        {activeView === "dashboard" ? (
          dashboardMode === "ha" ? (
            <HaWebView haUrl={haUrl} onOpenSettings={openSettings} />
          ) : (
            <DashboardView
              haState={haState}
              entities={entities}
              registryNames={registryNames}
              selected={dashboardEntities}
              view={dashboardView}
              newEntityId={newEntityId}
              message={dashboardMessage}
              onViewChange={setDashboardView}
              onNewEntityIdChange={setNewEntityId}
              onAdd={addDashboardEntity}
              onRemove={removeDashboardEntity}
              onReset={resetDashboard}
              onClear={clearDashboard}
              onToggleEntity={toggleEntity}
              onOpenSettings={openSettings}
            />
          )
        ) : (
          <SettingsView
            hasAudioPermission={hasAudioPermission}
            hasNotificationPermission={hasNotificationPermission}
            localIP={localIP}
            uuid={uuid}
            micGain={micGain}
            isBackgroundTaskEnabled={isBackgroundTaskEnabled}
            backgroundTaskState={backgroundTaskState}
            isWyomingConnected={isWyomingConnected}
            isCheyenneConnected={isCheyenneConnected}
            haUrl={haUrl}
            haToken={haToken}
            haState={haState}
            haMessage={haMessage}
            dashboardMode={dashboardMode}
            onDashboardModeChange={changeDashboardMode}
            managementEnabled={managementEnabled}
            hasManagementPin={hasManagementPin}
            managementPin={managementPin}
            managementUrl={managementUrl}
            managementMessage={managementMessage}
            deviceInfo={deviceInfo}
            ignoringBattery={ignoringBattery}
            deviceMessage={deviceMessage}
            onBack={() => setActiveView("dashboard")}
            onRequestPermissions={requestPermissions}
            onHaUrlChange={setHaUrl}
            onHaTokenChange={setHaToken}
            onSaveHa={saveHaSettings}
            onTestHa={() => connectHa(haUrl, haToken)}
            onManagementPinChange={setManagementPin}
            onSavePin={saveManagementPin}
            onToggleManagement={toggleManagement}
            onToggleBackground={toggleBackground}
            onOpenBatterySettings={openBatterySettings}
            onOpenVendorAutostart={openVendorAutostart}
            onOpenAppDetails={openAppDetails}
          />
        )}

        <TouchableOpacity
          style={styles.edgeHandle}
          onPress={() => setQuickMenuOpen(true)}
          accessibilityLabel="Open quick menu">
          <View style={styles.edgeBar} />
          <Text style={styles.edgeText}>Quick menu</Text>
        </TouchableOpacity>
      </View>

      <QuickMenu
        visible={quickMenuOpen}
        onClose={() => setQuickMenuOpen(false)}
        onOpenSettings={openSettings}
        haState={haState}
        backgroundEnabled={isBackgroundTaskEnabled}
        backgroundState={backgroundTaskState}
        managementEnabled={managementEnabled}
        managementUrl={managementUrl}
        hasManagementPin={hasManagementPin}
        wyomingConnected={isWyomingConnected}
        cheyenneConnected={isCheyenneConnected}
        onToggleBackground={quickToggleBackground}
        onReconnectHa={quickReconnectHa}
        onToggleManagement={quickToggleManagement}
        onRefreshDashboard={quickRefreshDashboard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  root: {
    flex: 1,
  },
  edgeHandle: {
    position: "absolute",
    bottom: 8,
    alignSelf: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#e8eef5cc",
  },
  edgeBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#8899aa",
    marginBottom: 2,
  },
  edgeText: {
    fontSize: 10,
    color: "#445566",
  },
});
