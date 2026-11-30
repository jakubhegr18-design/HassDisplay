import {
  AppState,
  BackHandler,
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
import ListeningOverlay from "./ListeningOverlay";
import {AssistOverlay} from "./assistOverlay";
import ScreensaverView from "./ScreensaverView";
import {ScreensaverSettings, type ScreensaverSettings as ScreensaverSettingsType} from "./screensaver";
import {VoiceSession, type VoiceState} from "./voiceSession";
import {VoiceSettings} from "./voiceSettings";
import {
  TimerState,
  formatTimerStatus,
  type TimerSnapshot,
} from "./timerState";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  STORAGE_KEY_ASSIST_OVERLAY,
  STORAGE_KEY_BATTERY_BADGE,
} from "./constants";
import {IntegrationState, type DisplayState} from "./integrationState";
import {
  WakeWord,
  type WakeWordModel,
  type WakeWordSettings as WakeWordSettingsType,
  type WakeWordSource,
} from "./wakeWord";
import { DeviceCompat, type DeviceInfo } from "./deviceCompat";
import QuickMenu from "./QuickMenu";
import SettingsView from "./SettingsView";
import { ManagementServer } from "./managementServer";
import { ManagementSettings, validatePin } from "./managementSettings";
import { GroupActions } from "./groupActions";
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
  const [voiceState, setVoiceState] = useState<VoiceState>({
    listening: false,
    wakeWord: "none",
    transcript: "",
    response: "",
  });
  const [wakeWordSettings, setWakeWordSettings] = useState<WakeWordSettingsType>(
    {source: "device", model: "okay_nabu"}
  );
  const [wakeWordModels, setWakeWordModels] = useState<WakeWordModel[]>([]);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [indicatorEnabled, setIndicatorEnabled] = useState(true);
  const [assistOverlayAvailable, setAssistOverlayAvailable] = useState(false);
  const [assistOverlayEnabled, setAssistOverlayEnabled] = useState(true);
  const [batteryBadgeEnabled, setBatteryBadgeEnabled] = useState(true);
  const [timerSnapshot, setTimerSnapshot] = useState<TimerSnapshot>({
    active: false,
    count: 0,
    primary: null,
    timers: [],
    lastEvent: "none",
    updatedAt: null,
  });
  const [screensaverSettings, setScreensaverSettings] = useState<
    ScreensaverSettingsType
  >({
    enabled: false,
    idleMinutes: 5,
    source: "gallery",
    folder: "",
    slideSeconds: 12,
  });
  const [screensaverActive, setScreensaverActive] = useState(false);
  const [screensaverPhotos, setScreensaverPhotos] = useState<string[]>([]);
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
  const [displayState, setDisplayState] = useState<DisplayState | null>(null);
  const didSeedDashboard = useRef(false);
  const batteryPrompted = useRef(false);
  const lastInteraction = useRef(Date.now());
  const haCommandSub = useRef<number | null>(null);

  const refreshDisplayState = async () => {
    setDisplayState(await IntegrationState.getDisplayState());
  };

  const batteryLabel = displayState
    ? displayState.battery_level !== null
      ? `${displayState.battery_level}%${displayState.battery_charging ? " · charging" : ""}`
      : displayState.battery_charging
      ? "charging"
      : ""
    : "";

  const openQuickMenu = () => {
    refreshDisplayState().catch(() => {});
    setQuickMenuOpen(true);
  };

  const {panHandlers} = useTwoFingerSwipe({onOpen: openQuickMenu});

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

    if (ANDROID_VERSION >= 33) {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
      );
    }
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
    // config/entity_registry/list_for_display requires an admin token on some
    // HA versions. Friendly names are already in the entity feed, so use those
    // instead of issuing a command that can return Unauthorized.
    const names: Record<string, string> = {};
    Object.values(HAClient.getEntities()).forEach((entity: HAEntity) => {
      const friendly = entity.attributes?.friendly_name;
      if (typeof friendly === "string" && friendly.length > 0) {
        names[entity.entity_id] = friendly;
      }
    });
    setRegistryNames(names);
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

  const noteInteraction = () => {
    lastInteraction.current = Date.now();
  };

  const startScreensaver = async () => {
    noteInteraction();
    setQuickMenuOpen(false);
    setScreensaverPhotos(await ScreensaverSettings.getPhotos());
    setScreensaverActive(true);
  };

  const exitScreensaver = () => {
    setScreensaverActive(false);
    noteInteraction();
  };

  const changeWakeSource = async (source: WakeWordSource) => {
    await WakeWord.setSource(source);
    setWakeWordSettings(await WakeWord.getSettings());
  };

  const changeWakeModel = async (model: string) => {
    await WakeWord.setModel(model);
    setWakeWordSettings(await WakeWord.getSettings());
    HAClient.updateHassDisplayState("wake_word", model).catch(() => {});
  };

  const changeChime = async (enabled: boolean) => {
    await VoiceSettings.setChime(enabled);
    setChimeEnabled(enabled);
  };

  const changeIndicator = async (enabled: boolean) => {
    await VoiceSettings.setIndicator(enabled);
    setIndicatorEnabled(enabled);
  };

  const changeBatteryBadge = async (enabled: boolean) => {
    setBatteryBadgeEnabled(enabled);
    try {
      await AsyncStorage.setItem(STORAGE_KEY_BATTERY_BADGE, String(enabled));
    } catch {
      // Keep UI responsive even if persistence fails.
    }
  };

  const changeAssistOverlay = async (enabled: boolean) => {
    setAssistOverlayEnabled(enabled);
    try {
      await AsyncStorage.setItem(STORAGE_KEY_ASSIST_OVERLAY, String(enabled));
    } catch {
      // Keep UI responsive even if persistence fails.
    }
    if (enabled) {
      const granted = await AssistOverlay.canDraw();
      if (!granted) {
        // Android cannot show a dialog for SYSTEM_ALERT_WINDOW; the system
        // settings screen is the only way for the user to grant it.
        await AssistOverlay.openSettings();
      }
    } else {
      AssistOverlay.hide();
    }
  };

  const changeScreensaverSettings = async (
    changes: Partial<ScreensaverSettingsType>
  ) => {
    await ScreensaverSettings.update(changes);
    setScreensaverSettings(await ScreensaverSettings.get());
  };

  const clampPercent = (value: any): number => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 0;
  };

  /** Apply commands emitted by hass_display entities in Home Assistant. */
  const handleIntegrationCommand = async (event: any) => {
    const payload = event?.event ?? event;
    const command = payload?.command;
    if (typeof command !== "string") {
      return;
    }

    switch (command) {
      case "start_screensaver":
        await startScreensaver();
        break;
      case "stop_screensaver":
        exitScreensaver();
        break;
      case "open_dashboard":
        setScreensaverActive(false);
        setActiveView("dashboard");
        break;
      case "play_chime":
        await VoiceSession.playTestChime();
        break;
      case "stop_chime":
        await VoiceSession.stopChime();
        break;
      case "set_volume": {
        const volume = Number(payload.volume);
        if (Number.isFinite(volume)) {
          await Settings.setAnnounceVolume(Math.max(0, Math.min(1, volume)));
        }
        break;
      }
      case "set_number": {
        const key = payload.key;
        const value = clampPercent(payload.value);
        if (key === "screen_brightness") {
          await IntegrationState.setScreenBrightness(value);
        } else if (key === "charge_limit_percent") {
          await IntegrationState.update({charge_limit_percent: value});
        } else if (key === "resume_charge_percent") {
          await IntegrationState.update({resume_charge_percent: value});
        }
        break;
      }
      case "set_switch": {
        if (payload.key === "charging_limit_enabled") {
          await IntegrationState.update({
            charging_limit_enabled: payload.value === true,
          });
        }
        // screen_on is monitor-only: Android cannot force the display off
        // without root/device-admin, so HA only mirrors the real state.
        break;
      }
      case "select_option": {
        if (payload.key === "wake_word") {
          await WakeWord.setModel(String(payload.option));
          setWakeWordSettings(await WakeWord.getSettings());
        } else if (payload.key === "charge_limit_mode") {
          await IntegrationState.update({
            charge_limit_mode: String(payload.option),
          });
        }
        break;
      }
      default:
        return;
    }

    IntegrationState.pushState().catch(() => {});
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

  const quickStartScreensaver = async () => {
    await startScreensaver();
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
    refreshDisplayState().catch(() => {});
    const displayStateTimer = setInterval(() => {
      refreshDisplayState().catch(() => {});
    }, 30000);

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

    VoiceSession.start();
    const unsubscribeVoice = VoiceSession.subscribe(setVoiceState);
    TimerState.start();
    const unsubscribeTimer = TimerState.subscribe(setTimerSnapshot);
    Promise.all([
      VoiceSettings.getChime(),
      VoiceSettings.getIndicator(),
      ScreensaverSettings.get(),
      WakeWord.getSettings(),
      WakeWord.getModels(),
      AsyncStorage.getItem(STORAGE_KEY_BATTERY_BADGE),
      AsyncStorage.getItem(STORAGE_KEY_ASSIST_OVERLAY),
    ])
      .then(
        ([
          chime,
          indicator,
          screensaver,
          wake,
          models,
          batteryBadge,
          assistOverlay,
        ]) => {
          setChimeEnabled(chime);
          setIndicatorEnabled(indicator);
          setScreensaverSettings(screensaver);
          setWakeWordSettings(wake);
          setWakeWordModels(models);
          setBatteryBadgeEnabled(batteryBadge !== "false");
          setAssistOverlayEnabled(assistOverlay !== "false");
        }
      )
      .catch(() => {});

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

    // Remote setup-group actions are dispatched through the same handlers
    // used by the local UI. The management server only calls these after the
    // caller proves possession of the invite secret.
    GroupActions.register({
      start_screensaver: async () => {
        noteInteraction();
        setQuickMenuOpen(false);
        setScreensaverPhotos(await ScreensaverSettings.getPhotos());
        setScreensaverActive(true);
      },
      stop_screensaver: async () => {
        noteInteraction();
        setScreensaverActive(false);
      },
      open_dashboard: async () => {
        noteInteraction();
        setScreensaverActive(false);
        setActiveView("dashboard");
      },
      set_volume: async params => {
        noteInteraction();
        const parsed = Number(params.volume);
        if (!Number.isFinite(parsed)) {
          return;
        }
        const volume = Math.max(0, Math.min(1, parsed));
        await Settings.setAnnounceVolume(volume);
        await Settings.setPlaybackVolume(volume);
      },
      set_wake_source: async params => {
        noteInteraction();
        if (params.source === "ha" || params.source === "device") {
          await WakeWord.setSource(params.source);
          setWakeWordSettings(await WakeWord.getSettings());
        }
      },
      set_wake_word: async params => {
        noteInteraction();
        const model = String(params.model ?? "");
        if (model) {
          await WakeWord.setModel(model);
          setWakeWordSettings(await WakeWord.getSettings());
          HAClient.updateHassDisplayState("wake_word", model).catch(() => {});
        }
      },
      reconnect_ha: async () => {
        noteInteraction();
        await connectHa();
      },
      toggle_background: async params => {
        noteInteraction();
        const enabled =
          typeof params.enabled === "boolean"
            ? params.enabled
            : !(await BackgroundTaskManager.getIsEnabled());
        await toggleBackground(enabled);
      },
    });

    // kill any existing instance of the background task
    BackgroundTaskManager.kill();

    BackgroundTaskManager.setEnableStateCallback(setBackgroundTaskEnabled);
    BackgroundTaskManager.setTaskStateCallback(setBackgroundTaskState);

    checkAudioPermission().then((ok) => setHasAudioPermission(ok));
    checkNotificationPermission().then((ok) => setHasNotificationPermission(ok));

    // The user may grant "Display over other apps" while the app is running,
    // so re-check whenever the app returns to the foreground.
    const refreshAssistOverlay = () => {
      AssistOverlay.canDraw()
        .then(setAssistOverlayAvailable)
        .catch(() => setAssistOverlayAvailable(false));
    };
    refreshAssistOverlay();
    const appStateSubscription = AppState.addEventListener("change", nextState => {
      if (nextState === "active") {
        refreshAssistOverlay();
      }
    });
    const unsubscribeAssistOverlayDismiss = AssistOverlay.subscribeDismiss(() =>
      VoiceSession.dismiss()
    );

    return () => {
      clearInterval(displayStateTimer);
      GroupActions.register({});
      unsubscribeHaState();
      unsubscribeEntities();
      unsubscribeVoice();
      VoiceSession.stop();
      unsubscribeTimer();
      TimerState.stop();
      appStateSubscription.remove();
      unsubscribeAssistOverlayDismiss();
      AssistOverlay.hide();
      if (haCommandSub.current != null) {
        HAClient.unsubscribe(haCommandSub.current).catch(() => {});
        haCommandSub.current = null;
      }
      HAClient.disconnect();
    };
  }, []);

  useEffect(() => {
    if (haState !== "connected") {
      if (haCommandSub.current != null) {
        HAClient.unsubscribe(haCommandSub.current).catch(() => {});
        haCommandSub.current = null;
      }
      return;
    }

    refreshRegistry();
    IntegrationState.pushState().catch(() => {});
    TimerState.pushState().catch(() => {});
    const stateTimer = setInterval(() => {
      IntegrationState.pushState().catch(() => {});
      TimerState.pushState().catch(() => {});
    }, 60000);

    HAClient.subscribeHassDisplay(handleIntegrationCommand)
      .then(id => {
        haCommandSub.current = id;
      })
      .catch(() => {});

    return () => {
      clearInterval(stateTimer);
      if (haCommandSub.current != null) {
        HAClient.unsubscribe(haCommandSub.current).catch(() => {});
        haCommandSub.current = null;
      }
    };
  }, [haState]);

  // Start the screensaver after a period of inactivity.
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        !screensaverSettings.enabled ||
        screensaverActive ||
        quickMenuOpen ||
        activeView !== "dashboard"
      ) {
        return;
      }
      const idleMs = screensaverSettings.idleMinutes * 60 * 1000;
      if (Date.now() - lastInteraction.current >= idleMs) {
        ScreensaverSettings.getPhotos().then(photos => {
          setScreensaverPhotos(photos);
          setScreensaverActive(true);
        });
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [screensaverSettings, screensaverActive, quickMenuOpen, activeView]);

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

  // Show the assist card as a native overlay when permission is available.
  // Otherwise the in-app ListeningOverlay below remains the fallback.
  useEffect(() => {
    const shouldShow =
      indicatorEnabled &&
      assistOverlayEnabled &&
      voiceState.listening &&
      !screensaverActive &&
      assistOverlayAvailable;
    if (shouldShow) {
      AssistOverlay.show(
        voiceState.wakeWord,
        voiceState.transcript,
        voiceState.response,
      );
    } else {
      AssistOverlay.hide();
    }
  }, [
    voiceState,
    indicatorEnabled,
    assistOverlayEnabled,
    screensaverActive,
    assistOverlayAvailable,
  ]);

  // A wake word must bring the display back from the screensaver. Otherwise
  // the listening card stays hidden by the !screensaverActive condition above.
  useEffect(() => {
    if (voiceState.listening && screensaverActive) {
      exitScreensaver();
    }
  }, [voiceState.listening, screensaverActive]);

  // Android hardware back button: go back through app navigation instead of
  // exiting immediately. Priority: exit screensaver → close quick menu →
  // leave settings → otherwise let Android exit the app.
  useEffect(() => {
    const onBackPress = (): boolean => {
      if (screensaverActive) {
        exitScreensaver();
        return true;
      }
      if (quickMenuOpen) {
        setQuickMenuOpen(false);
        return true;
      }
      if (activeView === "settings") {
        setActiveView("dashboard");
        return true;
      }
      return false;
    };
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, [screensaverActive, quickMenuOpen, activeView]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#000000" />
      <View style={styles.root} {...panHandlers} onTouchStart={noteInteraction}>
        {batteryBadgeEnabled && batteryLabel ? (
          <View style={styles.batteryBadge} pointerEvents="none">
            <Text style={styles.batteryBadgeText}>{batteryLabel}</Text>
          </View>
        ) : null}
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
            wakeWordSettings={wakeWordSettings}
            wakeWordModels={wakeWordModels}
            onWakeSourceChange={changeWakeSource}
            onWakeModelChange={changeWakeModel}
            chimeEnabled={chimeEnabled}
            onChimeChange={changeChime}
            indicatorEnabled={indicatorEnabled}
            onIndicatorChange={changeIndicator}
            batteryBadgeEnabled={batteryBadgeEnabled}
            onBatteryBadgeChange={changeBatteryBadge}
            assistOverlayEnabled={assistOverlayEnabled}
            assistOverlayPermissionGranted={assistOverlayAvailable}
            onAssistOverlayChange={changeAssistOverlay}
            screensaverSettings={screensaverSettings}
            onScreensaverChange={changeScreensaverSettings}
            managementEnabled={managementEnabled}
            hasManagementPin={hasManagementPin}
            managementPin={managementPin}
            managementUrl={managementUrl}
            managementMessage={managementMessage}
            deviceInfo={deviceInfo}
            ignoringBattery={ignoringBattery}
            batteryStatus={batteryLabel || "unavailable"}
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

        <ListeningOverlay
          visible={
            indicatorEnabled &&
            voiceState.listening &&
            !screensaverActive &&
            (!assistOverlayEnabled || !assistOverlayAvailable)
          }
          wakeWord={voiceState.wakeWord}
          transcript={voiceState.transcript}
          response={voiceState.response}
          onDismiss={() => VoiceSession.dismiss()}
        />

        <TouchableOpacity
          style={styles.edgeHandle}
          onPress={openQuickMenu}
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
        batteryStatus={batteryLabel || "unavailable"}
        timerStatus={formatTimerStatus(timerSnapshot)}
        onToggleBackground={quickToggleBackground}
        onReconnectHa={quickReconnectHa}
        onToggleManagement={quickToggleManagement}
        onRefreshDashboard={quickRefreshDashboard}
        onStartScreensaver={quickStartScreensaver}
        onStartVoice={() => {
          setQuickMenuOpen(false);
          VoiceSession.startManual();
        }}
      />

      {screensaverActive ? (
        <ScreensaverView
          photos={screensaverPhotos}
          slideSeconds={screensaverSettings.slideSeconds}
          onExit={exitScreensaver}
        />
      ) : null}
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
  batteryBadge: {
    position: "absolute",
    top: 10,
    right: 12,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#101a29e6",
    borderColor: "#2f81f766",
    borderWidth: 1,
    zIndex: 5,
  },
  batteryBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#eaf3ff",
  },
  edgeHandle: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: "#101a29e6",
    borderColor: "#2f81f766",
    borderWidth: 1,
  },
  edgeBar: {
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#2f81f7",
    marginBottom: 3,
  },
  edgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#b9cbe2",
  },
});
