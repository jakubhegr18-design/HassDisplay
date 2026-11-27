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
import { HAClient, HAConnectionState } from "./haClient";
import { HASettings } from "./haSettings";
import { useState, useEffect } from "react";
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

  // useEffect(..., []) means this code will be called once on component mount
  // (or twice in dev mode, maybe?). Do the setup stuff here.
  useEffect(() => {
    CheyenneSocket.setConnectionStateCallback(setIsCheyenneConnected);
    WyomingServer.setConnectionStateCallback(setIsWyomingConnected);
    NetworkInfo.getIPV4Address().then(setLocalIP);
    Settings.registerSettingsChangedCallback(settingsUpdated);

    const unsubscribeHaState = HAClient.onStateChanged(setHaState);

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
      HAClient.disconnect();
    };
  }, []);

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
});
