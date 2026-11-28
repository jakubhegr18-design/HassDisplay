import {
  Button,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  StatusBar,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { APP_VERSION } from "./constants";
import { BackgroundTaskManager, TaskState } from "./backgroundtask";
import { CheyenneSocket } from "./cheyenne";
import { NetworkInfo } from "react-native-network-info";
import { WyomingServer } from "./wyoming";
import { Settings } from "./settings";
import { HAClient, HAConnectionState, HAEntity } from "./haClient";
import { HASettings } from "./haSettings";
import {
  DASHBOARD_TABS,
  DashboardSettings,
  DashboardView,
  entitiesForView,
  formatState,
  isToggleable,
  suggestedEntities,
  toggleService,
} from "./dashboard";
import { ManagementServer } from "./managementServer";
import { ManagementSettings, validatePin } from "./managementSettings";
import { useState, useEffect, useRef } from "react";
import { SavedSettings } from "./proto/hassmic";

// note - patched version from
// https://github.com/jeffc/react-native-live-audio-stream
import LiveAudioStream from "react-native-live-audio-stream";

const Separator = () => <View style={styles.separator} />;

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
  const [dashboardView, setDashboardView] = useState<DashboardView>("all");
  const [newEntityId, setNewEntityId] = useState("");
  const [dashboardMessage, setDashboardMessage] = useState("");
  const didSeedDashboard = useRef(false);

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
      // notification permission does not exist before API 33
      setHasNotificationPermission(null);
      return null;
    }
    const notify_ok = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    );
    setHasNotificationPermission(notify_ok);
    return notify_ok;
  };

  // ask for permissions, if need
  const requestPermissions = async () => {
    const audio_ok = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    setHasAudioPermission(audio_ok == PermissionsAndroid.RESULTS.GRANTED);
    console.log(`Audio permission: ${audio_ok}`);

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
    console.log(`Notify permission: ${notif_ok}`);
  };

  const stopStream = async () => {
    LiveAudioStream.stop();
  };

  const bgSwitchChanged = async (newValue: boolean) => {
    console.log(`Background switch changed: ${newValue}`);
    BackgroundTaskManager.setEnabled(newValue);
    if (newValue) {
      await BackgroundTaskManager.run();
    } else {
      BackgroundTaskManager.stop();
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
        "PIN/password saved. Use it to sign in from the management website.",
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
      setManagementMessage(
        enabled
          ? "Web management enabled on port 8088."
          : "Web management disabled.",
      );
    } catch (e: any) {
      setManagementMessage(`Unable to change management state: ${e?.message ?? e}`);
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
      suggested.length
        ? "Suggested cards loaded"
        : "No entities available yet"
    );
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

  // useEffect(..., []) means this code will be called once on component mount
  // (or twice in dev mode, maybe?). Do the setup stuff here.
  useEffect(() => {
    CheyenneSocket.setConnectionStateCallback(setIsCheyenneConnected);
    WyomingServer.setConnectionStateCallback(setIsWyomingConnected);
    NetworkInfo.getIPV4Address().then(setLocalIP);
    Settings.registerSettingsChangedCallback(settingsUpdated);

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
      setDashboardEntities(await DashboardSettings.getSelected());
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

    // kill any existing instance of the background task (ie, task running even
    // though the app was killed)
    BackgroundTaskManager.kill();

    BackgroundTaskManager.setEnableStateCallback(setBackgroundTaskEnabled);
    BackgroundTaskManager.setTaskStateCallback(setBackgroundTaskState);

    // checkAudioPermission and checkNotificationPermission should set their
    // state state values, but in useEffect(..., []) that doesn't work. Using
    // .then() solves that problem.
    checkAudioPermission().then((ok) => {
      setHasAudioPermission(ok);
    });
    checkNotificationPermission().then((ok) => {
      setHasNotificationPermission(ok);
    });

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

  // when background task is toggled on or off, start or stop it accordingly.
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

  const visibleDashboardEntities = entitiesForView(
    dashboardEntities,
    entities,
    dashboardView
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#000000" />
      <ScrollView contentContainerStyle={styles.content}>
        {hasAudioPermission ? null : (
          <View style={styles.buttonRow}>
            <Button title="Get Permissions" onPress={requestPermissions} />
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Home Assistant connection</Text>
          <Text style={styles.status}>State: {haState}</Text>
          <TextInput
            style={styles.input}
            value={haUrl}
            onChangeText={setHaUrl}
            placeholder="http://homeassistant.local:8123"
            placeholderTextColor="#888888"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            value={haToken}
            onChangeText={setHaToken}
            placeholder="Long-lived access token"
            placeholderTextColor="#888888"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          {haMessage ? <Text style={styles.message}>{haMessage}</Text> : null}
          <View style={styles.buttonRow}>
            <Button title="Save & connect" onPress={saveHaSettings} />
            <View style={styles.buttonSpacer} />
            <Button
              title="Test"
              onPress={() => connectHa(haUrl, haToken)}
              disabled={!haUrl || !haToken}
            />
          </View>
        </View>

        <Separator />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dashboard</Text>
          {haState === "connected" ? (
            <>
              <ScrollView horizontal style={styles.tabRow}>
                {DASHBOARD_TABS.map((tab) => (
                  <View key={tab.key} style={styles.tabButton}>
                    <Button
                      title={tab.label}
                      onPress={() => setDashboardView(tab.key)}
                      disabled={dashboardView === tab.key}
                    />
                  </View>
                ))}
              </ScrollView>
              {visibleDashboardEntities.length === 0 ? (
                <Text style={styles.status}>
                  No cards in this view. Add an entity below or reset to
                  suggested cards.
                </Text>
              ) : (
                <View style={styles.cardGrid}>
                  {visibleDashboardEntities.map((id) => {
                    const entity = entities[id];
                    if (!entity) {
                      return null;
                    }
                    const name =
                      registryNames[id] ??
                      entity.attributes?.friendly_name ??
                      id;
                    return (
                      <View key={id} style={styles.card}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {name}
                        </Text>
                        <Text style={styles.cardState}>
                          {formatState(entity)}
                        </Text>
                        <Text style={styles.cardId} numberOfLines={1}>
                          {id}
                        </Text>
                        <View style={styles.cardActions}>
                          {isToggleable(entity) ? (
                            <Button
                              title={entity.state === "on" ? "Off" : "On"}
                              onPress={() => toggleEntity(entity)}
                            />
                          ) : (
                            <Text style={styles.cardHint}>read only</Text>
                          )}
                          <Button
                            title="Remove"
                            onPress={() => removeDashboardEntity(id)}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
              <View style={styles.buttonRow}>
                <TextInput
                  style={styles.entityInput}
                  value={newEntityId}
                  onChangeText={setNewEntityId}
                  placeholder="light.kitchen"
                  placeholderTextColor="#888888"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.buttonSpacer} />
                <Button title="Add card" onPress={addDashboardEntity} />
              </View>
              <View style={styles.buttonRow}>
                <Button title="Suggested cards" onPress={resetDashboard} />
                <View style={styles.buttonSpacer} />
                <Button
                  title="Clear"
                  onPress={async () => {
                    await DashboardSettings.setSelected([]);
                    setDashboardEntities([]);
                  }}
                />
              </View>
              {dashboardMessage ? (
                <Text style={styles.status}>{dashboardMessage}</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.status}>
              Connect to Home Assistant above to see dashboard cards.
            </Text>
          )}
        </View>

        <Separator />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Local web management</Text>
          <Text style={styles.status}>
            View status and change settings from another device on the same
            Wi-Fi. Runs only on this tablet.
          </Text>
          <View style={styles.row}>
            <Text style={styles.label}>Enable web management:</Text>
            <Switch
              onValueChange={toggleManagement}
              value={managementEnabled}
            />
          </View>
          <TextInput
            style={styles.input}
            value={managementPin}
            onChangeText={setManagementPin}
            placeholder={
              hasManagementPin
                ? "New PIN / password (4+ characters)"
                : "Choose a PIN / password (4+ characters)"
            }
            placeholderTextColor="#888888"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.buttonRow}>
            <Button
              title={hasManagementPin ? "Change PIN" : "Set PIN"}
              onPress={saveManagementPin}
            />
          </View>
          {managementEnabled ? (
            <Text style={styles.status}>Management URL: {managementUrl}</Text>
          ) : null}
          {managementMessage ? (
            <Text style={styles.message}>{managementMessage}</Text>
          ) : null}
        </View>

        <Separator />

        <View style={styles.row}>
          <Text style={styles.label}>Enable running in background:</Text>
          <Switch
            onValueChange={BackgroundTaskManager.setEnabled}
            value={isBackgroundTaskEnabled}
            disabled={!hasAudioPermission}
          />
        </View>
        <Text>
          Background Task: {isBackgroundTaskEnabled ? "enabled" : "disabled"} and{" "}
          {backgroundTaskState == TaskState.RUNNING
            ? "running"
            : "not running"}
        </Text>
        <Text>Local IP: {localIP}</Text>
        <Text>Device Unique ID: {uuid}</Text>
        <Text>Wyoming Connected: {isWyomingConnected ? "yes" : "no"}</Text>
        <Text>
          Legacy HassMic Integration Connected: {isCheyenneConnected ? "yes" : "no"}
        </Text>
        <Text>
          Permission to record audio: {hasAudioPermission ? "yes" : "no"}
        </Text>
        <Text>
          Permission to show notification:{" "}
          {hasNotificationPermission === null
            ? "not required"
            : hasNotificationPermission
            ? "yes"
            : "no"}
        </Text>
        <Text>Version {APP_VERSION}</Text>
        <Separator />
        <Text>Microphone Gain: {micGain}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  section: {
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  label: {
    fontSize: 16,
  },
  status: {
    marginBottom: 8,
  },
  message: {
    marginVertical: 8,
    color: "#b00020",
  },
  input: {
    borderColor: "#737373",
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 8,
    color: "#000000",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 8,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 8,
  },
  buttonSpacer: {
    width: 12,
  },
  separator: {
    marginVertical: 8,
    borderBottomColor: "#737373",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  tabButton: {
    marginRight: 8,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  card: {
    width: "48%",
    marginRight: "2%",
    marginBottom: 8,
    padding: 10,
    borderRadius: 8,
    borderColor: "#b0b0b0",
    borderWidth: 1,
  },
  cardName: {
    fontWeight: "600",
    marginBottom: 4,
  },
  cardState: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 4,
  },
  cardId: {
    fontSize: 11,
    color: "#666666",
    marginBottom: 6,
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardHint: {
    fontSize: 12,
    color: "#666666",
  },
  entityInput: {
    flex: 1,
    borderColor: "#737373",
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    color: "#000000",
  },
});
