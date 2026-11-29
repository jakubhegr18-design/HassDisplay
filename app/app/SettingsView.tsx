// Settings page: HA connection, web management, background service, status.
import {
  Button,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type {ReactNode} from 'react';
import {TaskState} from './backgroundtask';
import {APP_VERSION} from './constants';
import type {DashboardMode} from './dashboard';
import type {
  ScreensaverSettings as ScreensaverSettingsType,
  PhotoSource,
} from './screensaver';
import type {DeviceInfo} from './deviceCompat';
import type {HAConnectionState} from './haClient';
import type {
  WakeWordModel,
  WakeWordSettings,
  WakeWordSource,
} from './wakeWord';
import SetupGroupView from './SetupGroupView';

interface SettingsViewProps {
  hasAudioPermission: boolean;
  hasNotificationPermission: boolean | null;
  localIP: string | null;
  uuid: string;
  micGain: number;
  isBackgroundTaskEnabled: boolean;
  backgroundTaskState: TaskState;
  isWyomingConnected: boolean;
  isCheyenneConnected: boolean;
  haUrl: string;
  haToken: string;
  haState: HAConnectionState;
  haMessage: string;
  dashboardMode: DashboardMode;
  onDashboardModeChange: (mode: DashboardMode) => void;
  wakeWordSettings: WakeWordSettings;
  wakeWordModels: WakeWordModel[];
  onWakeSourceChange: (source: WakeWordSource) => void;
  onWakeModelChange: (model: string) => void;
  chimeEnabled: boolean;
  onChimeChange: (enabled: boolean) => void;
  indicatorEnabled: boolean;
  onIndicatorChange: (enabled: boolean) => void;
  batteryBadgeEnabled: boolean;
  onBatteryBadgeChange: (enabled: boolean) => void;
  screensaverSettings: ScreensaverSettingsType;
  onScreensaverChange: (changes: Partial<ScreensaverSettingsType>) => void;
  managementEnabled: boolean;
  hasManagementPin: boolean;
  managementPin: string;
  managementUrl: string;
  managementMessage: string;
  deviceInfo: DeviceInfo;
  ignoringBattery: boolean;
  batteryStatus: string;
  deviceMessage: string;
  onBack: () => void;
  onRequestPermissions: () => void;
  onHaUrlChange: (value: string) => void;
  onHaTokenChange: (value: string) => void;
  onSaveHa: () => void;
  onTestHa: () => void;
  onManagementPinChange: (value: string) => void;
  onSavePin: () => void;
  onToggleManagement: (enabled: boolean) => void;
  onToggleBackground: (enabled: boolean) => void;
  onOpenBatterySettings: () => void;
  onOpenVendorAutostart: () => void;
  onOpenAppDetails: () => void;
}

export default function SettingsView({
  hasAudioPermission,
  hasNotificationPermission,
  localIP,
  uuid,
  micGain,
  isBackgroundTaskEnabled,
  backgroundTaskState,
  isWyomingConnected,
  isCheyenneConnected,
  haUrl,
  haToken,
  haState,
  haMessage,
  dashboardMode,
  onDashboardModeChange,
  wakeWordSettings,
  wakeWordModels,
  onWakeSourceChange,
  onWakeModelChange,
  chimeEnabled,
  onChimeChange,
  indicatorEnabled,
  onIndicatorChange,
  batteryBadgeEnabled,
  onBatteryBadgeChange,
  screensaverSettings,
  onScreensaverChange,
  managementEnabled,
  hasManagementPin,
  managementPin,
  managementUrl,
  managementMessage,
  deviceInfo,
  ignoringBattery,
  batteryStatus,
  deviceMessage,
  onBack,
  onRequestPermissions,
  onHaUrlChange,
  onHaTokenChange,
  onSaveHa,
  onTestHa,
  onManagementPinChange,
  onSavePin,
  onToggleManagement,
  onToggleBackground,
  onOpenBatterySettings,
  onOpenVendorAutostart,
  onOpenAppDetails,
}: SettingsViewProps) {
  const autostartLabel = deviceInfo.isXiaomi
    ? 'MIUI autostart'
    : deviceInfo.isHuawei
    ? 'Protected apps'
    : 'Autostart settings';
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Button title="Done" onPress={onBack} />
      </View>

      {hasAudioPermission ? null : (
        <View style={styles.buttonRow}>
          <Button title="Get Permissions" onPress={onRequestPermissions} />
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Home Assistant connection</Text>
        <Text style={styles.status}>State: {haState}</Text>
        <TextInput
          style={styles.input}
          value={haUrl}
          onChangeText={onHaUrlChange}
          placeholder="http://homeassistant.local:8123"
          placeholderTextColor="#888888"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextInput
          style={styles.input}
          value={haToken}
          onChangeText={onHaTokenChange}
          placeholder="Long-lived access token"
          placeholderTextColor="#888888"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        {haMessage ? <Text style={styles.message}>{haMessage}</Text> : null}
        <View style={styles.buttonRow}>
          <Button title="Save & connect" onPress={onSaveHa} />
          <View style={styles.buttonSpacer} />
          <Button
            title="Test"
            onPress={onTestHa}
            disabled={!haUrl || !haToken}
          />
        </View>
      </View>

      <Separator />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dashboard style</Text>
        <Text style={styles.status}>
          The Home Assistant UI is the default. Compact cards are a lightweight
          fallback made from your selected entities.
        </Text>
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[
              styles.modeButton,
              dashboardMode === 'ha' && styles.modeButtonActive,
            ]}
            onPress={() => onDashboardModeChange('ha')}>
            <Text
              style={[
                styles.modeButtonText,
                dashboardMode === 'ha' && styles.modeButtonTextActive,
              ]}>
              Home Assistant UI
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modeButton,
              dashboardMode === 'cards' && styles.modeButtonActive,
            ]}
            onPress={() => onDashboardModeChange('cards')}>
            <Text
              style={[
                styles.modeButtonText,
                dashboardMode === 'cards' && styles.modeButtonTextActive,
              ]}>
              Compact cards
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <Separator />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Wake word (micro_wake_word)</Text>
        <Text style={styles.status}>Detection source:</Text>
        <View style={styles.modeRow}>
          {(['device', 'ha'] as WakeWordSource[]).map(source => (
            <TouchableOpacity
              key={source}
              style={[
                styles.modeButton,
                wakeWordSettings.source === source && styles.modeButtonActive,
              ]}
              onPress={() => onWakeSourceChange(source)}>
              <Text
                style={[
                  styles.modeButtonText,
                  wakeWordSettings.source === source &&
                    styles.modeButtonTextActive,
                ]}>
                {source === 'device' ? 'On-device' : 'Home Assistant'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.status}>
          {wakeWordSettings.source === 'device'
            ? 'The tablet runs the micro_wake_word model locally and tells Home Assistant when the phrase is spoken.'
            : 'Home Assistant detects the phrase and sends a detection event to the tablet.'}
        </Text>
        {wakeWordSettings.source === 'device' ? (
          <View style={styles.modeRow}>
            {(wakeWordModels.length > 0
              ? wakeWordModels
              : [
                  {key: 'okay_nabu', name: 'Okay Nabu', language: 'en'},
                  {key: 'hey_jarvis', name: 'Hey Jarvis', language: 'en'},
                  {key: 'hey_mycroft', name: 'Hey Mycroft', language: 'en'},
                ]
            ).map(model => (
              <TouchableOpacity
                key={model.key}
                style={[
                  styles.modeButton,
                  wakeWordSettings.model === model.key &&
                    styles.modeButtonActive,
                ]}
                onPress={() => onWakeModelChange(model.key)}>
                <Text
                  style={[
                    styles.modeButtonText,
                    wakeWordSettings.model === model.key &&
                      styles.modeButtonTextActive,
                  ]}>
                  {model.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
        <View style={styles.row}>
          <Text style={styles.label}>Play activation sound:</Text>
          <Switch onValueChange={onChimeChange} value={chimeEnabled} />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Show listening indicator:</Text>
          <Switch onValueChange={onIndicatorChange} value={indicatorEnabled} />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Show battery percentage:</Text>
          <Switch
            onValueChange={onBatteryBadgeChange}
            value={batteryBadgeEnabled}
          />
        </View>
      </View>

      <Separator />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Clock &amp; screensaver</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Enable screensaver:</Text>
          <Switch
            onValueChange={enabled => onScreensaverChange({enabled})}
            value={screensaverSettings.enabled}
          />
        </View>
        <Text style={styles.status}>Photos (tap to change):</Text>
        <View style={styles.modeRow}>
          {(['gallery', 'folder', 'none'] as PhotoSource[]).map(source => (
            <TouchableOpacity
              key={source}
              style={[
                styles.modeButton,
                screensaverSettings.source === source &&
                  styles.modeButtonActive,
              ]}
              onPress={() => onScreensaverChange({source})}>
              <Text
                style={[
                  styles.modeButtonText,
                  screensaverSettings.source === source &&
                    styles.modeButtonTextActive,
                ]}>
                {source === 'gallery'
                  ? 'Gallery'
                  : source === 'folder'
                  ? 'Folder'
                  : 'Clock only'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {screensaverSettings.source === 'folder' ? (
          <TextInput
            style={styles.input}
            value={screensaverSettings.folder}
            onChangeText={folder => onScreensaverChange({folder})}
            placeholder="/storage/emulated/0/Pictures/Wall"
            placeholderTextColor="#888888"
            autoCapitalize="none"
            autoCorrect={false}
          />
        ) : null}
        <TextInput
          style={styles.input}
          value={String(screensaverSettings.idleMinutes)}
          onChangeText={text => {
            const value = Number(text);
            if (Number.isFinite(value) && value > 0) {
              onScreensaverChange({idleMinutes: value});
            }
          }}
          keyboardType="numeric"
          placeholder="Idle minutes"
          placeholderTextColor="#888888"
        />
        <Text style={styles.status}>
          Start after this many minutes of inactivity.
        </Text>
        <TextInput
          style={styles.input}
          value={String(screensaverSettings.slideSeconds)}
          onChangeText={text => {
            const value = Number(text);
            if (Number.isFinite(value) && value > 0) {
              onScreensaverChange({slideSeconds: value});
            }
          }}
          keyboardType="numeric"
          placeholder="Seconds per photo"
          placeholderTextColor="#888888"
        />
      </View>

      <Separator />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Local web management</Text>
        <Text style={styles.status}>
          View status and change settings from another device on the same Wi-Fi.
          Runs only on this tablet.
        </Text>
        <View style={styles.row}>
          <Text style={styles.label}>Enable web management:</Text>
          <Switch
            onValueChange={onToggleManagement}
            value={managementEnabled}
          />
        </View>
        <TextInput
          style={styles.input}
          value={managementPin}
          onChangeText={onManagementPinChange}
          placeholder={
            hasManagementPin
              ? 'New PIN / password (4+ characters)'
              : 'Choose a PIN / password (4+ characters)'
          }
          placeholderTextColor="#888888"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.buttonRow}>
          <Button
            title={hasManagementPin ? 'Change PIN' : 'Set PIN'}
            onPress={onSavePin}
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

      <SetupGroupView
        managementEnabled={managementEnabled}
        hasManagementPin={hasManagementPin}
      />

      <Separator />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Device &amp; battery</Text>
        <StatusLine label="Device">
          {deviceInfo.brand} {deviceInfo.model} (Android {deviceInfo.release})
        </StatusLine>
        <StatusLine label="Battery">{batteryStatus}</StatusLine>
        <StatusLine label="Battery optimization">
          {ignoringBattery ? 'ignored (good)' : 'active — may stop the app'}
        </StatusLine>
        <Text style={styles.status}>
          {deviceInfo.isXiaomi
            ? 'On MIUI, also enable Autostart and lock HassDisplay in Recents.'
            : deviceInfo.isHuawei
            ? 'On EMUI, also allow HassDisplay to run in the background.'
            : 'Allow background activity so the satellite keeps running.'}
        </Text>
        <View style={styles.buttonRow}>
          <Button
            title={
              ignoringBattery
                ? 'Battery: unrestricted'
                : 'Ignore battery optimizations'
            }
            onPress={onOpenBatterySettings}
            disabled={ignoringBattery}
          />
        </View>
        <View style={styles.buttonRow}>
          <Button title={autostartLabel} onPress={onOpenVendorAutostart} />
          <View style={styles.buttonSpacer} />
          <Button title="App details" onPress={onOpenAppDetails} />
        </View>
        {deviceMessage ? <Text style={styles.message}>{deviceMessage}</Text> : null}
      </View>

      <Separator />

      <View style={styles.row}>
        <Text style={styles.label}>Enable running in background:</Text>
        <Switch
          onValueChange={onToggleBackground}
          value={isBackgroundTaskEnabled}
          disabled={!hasAudioPermission}
        />
      </View>
      <StatusLine label="Background task">
        {isBackgroundTaskEnabled ? 'enabled' : 'disabled'} and{' '}
        {backgroundTaskState === TaskState.RUNNING ? 'running' : 'not running'}
      </StatusLine>
      <StatusLine label="Local IP">{localIP}</StatusLine>
      <StatusLine label="Device ID">{uuid}</StatusLine>
      <StatusLine label="Wyoming">
        {isWyomingConnected ? 'connected' : 'waiting'}
      </StatusLine>
      <StatusLine label="Legacy integration">
        {isCheyenneConnected ? 'connected' : 'waiting'}
      </StatusLine>
      <StatusLine label="Record audio">
        {hasAudioPermission ? 'yes' : 'no'}
      </StatusLine>
      <StatusLine label="Notifications">
        {hasNotificationPermission === null
          ? 'not required'
          : hasNotificationPermission
          ? 'yes'
          : 'no'}
      </StatusLine>
      <StatusLine label="Version">{APP_VERSION}</StatusLine>
      <StatusLine label="Microphone gain">{micGain}</StatusLine>
    </ScrollView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

function StatusLine({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Text style={styles.statusLine}>
      {label}: {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  section: {
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  label: {
    fontSize: 16,
  },
  status: {
    marginBottom: 8,
  },
  statusLine: {
    marginVertical: 2,
  },
  message: {
    marginVertical: 8,
    color: '#b00020',
  },
  input: {
    borderColor: '#737373',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 8,
    color: '#000000',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
  },
  buttonSpacer: {
    width: 12,
  },
  modeRow: {
    flexDirection: 'row',
    marginVertical: 8,
  },
  modeButton: {
    flex: 1,
    borderColor: '#737373',
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 10,
    alignItems: 'center',
    marginRight: 8,
  },
  modeButtonActive: {
    backgroundColor: '#03a9f4',
    borderColor: '#03a9f4',
  },
  modeButtonText: {
    color: '#000000',
    fontWeight: '600',
  },
  modeButtonTextActive: {
    color: '#ffffff',
  },
  separator: {
    marginVertical: 8,
    borderBottomColor: '#737373',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
