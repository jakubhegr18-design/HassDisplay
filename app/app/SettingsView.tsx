// Settings page: HA connection, web management, background service, status.
import {
  ScrollView,
  StyleSheet,
  Switch,
  type SwitchProps,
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
  assistOverlayEnabled: boolean;
  assistOverlayPermissionGranted: boolean;
  onAssistOverlayChange: (enabled: boolean) => void;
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

function PillButton({
  title,
  onPress,
  disabled = false,
  subtle = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  subtle?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        subtle && styles.buttonSubtle,
        disabled && styles.buttonDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button">
      <Text style={[styles.buttonText, subtle && styles.buttonTextSubtle]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function ModernSwitch(props: SwitchProps) {
  return (
    <Switch
      {...props}
      trackColor={{false: '#334155', true: '#2f81f7'}}
      thumbColor={props.value ? '#ffffff' : '#94a3b8'}
      ios_backgroundColor="#334155"
    />
  );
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
  assistOverlayEnabled,
  assistOverlayPermissionGranted,
  onAssistOverlayChange,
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
        <PillButton title="Done" onPress={onBack} subtle />
      </View>

      {hasAudioPermission ? null : (
        <View style={styles.buttonRow}>
          <PillButton title="Get permissions" onPress={onRequestPermissions} />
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
          <PillButton title="Save & connect" onPress={onSaveHa} />
          <View style={styles.buttonSpacer} />
          <PillButton
            title="Test"
            onPress={onTestHa}
            disabled={!haUrl || !haToken}
            subtle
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
          <ModernSwitch onValueChange={onChimeChange} value={chimeEnabled} />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Show listening indicator:</Text>
          <ModernSwitch onValueChange={onIndicatorChange} value={indicatorEnabled} />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Show battery percentage:</Text>
          <ModernSwitch
            onValueChange={onBatteryBadgeChange}
            value={batteryBadgeEnabled}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Assist overlay over apps:</Text>
          <ModernSwitch
            onValueChange={onAssistOverlayChange}
            value={assistOverlayEnabled}
          />
        </View>
        <Text style={styles.status}>
          {assistOverlayPermissionGranted
            ? 'Permission granted — the card also appears above other apps.'
            : 'Permission missing — the indicator stays inside HassDisplay.'}
        </Text>
        {assistOverlayEnabled && !assistOverlayPermissionGranted ? (
          <PillButton
            title="Grant overlay permission"
            onPress={() => onAssistOverlayChange(true)}
            subtle
          />
        ) : null}
      </View>

      <Separator />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Clock &amp; screensaver</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Enable screensaver:</Text>
          <ModernSwitch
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
          <ModernSwitch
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
          <PillButton
            title={hasManagementPin ? 'Change PIN' : 'Set PIN'}
            onPress={onSavePin}
            subtle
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
          <PillButton
            title={
              ignoringBattery
                ? 'Battery: unrestricted'
                : 'Ignore battery optimizations'
            }
            onPress={onOpenBatterySettings}
            disabled={ignoringBattery}
            subtle
          />
        </View>
        <View style={styles.buttonRow}>
          <PillButton title={autostartLabel} onPress={onOpenVendorAutostart} subtle />
          <View style={styles.buttonSpacer} />
          <PillButton title="App details" onPress={onOpenAppDetails} subtle />
        </View>
        {deviceMessage ? <Text style={styles.message}>{deviceMessage}</Text> : null}
      </View>

      <Separator />

      <View style={styles.row}>
        <Text style={styles.label}>Enable running in background:</Text>
        <ModernSwitch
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
    paddingBottom: 40,
    backgroundColor: '#f4f7fb',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    color: '#12233b',
    fontSize: 26,
    fontWeight: '800',
  },
  section: {
    backgroundColor: '#ffffff',
    borderColor: '#e3e9f2',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginVertical: 8,
    shadowColor: '#1b3a63',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    color: '#173a5e',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  label: {
    color: '#26384f',
    fontSize: 15,
    fontWeight: '600',
  },
  status: {
    color: '#5d7087',
    fontSize: 13,
    marginBottom: 8,
  },
  statusLine: {
    color: '#52667f',
    fontSize: 13,
    marginVertical: 2,
  },
  message: {
    marginVertical: 8,
    color: '#c0392b',
    fontSize: 13,
  },
  input: {
    borderColor: '#d6deea',
    borderWidth: 1,
    backgroundColor: '#fbfcfe',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    color: '#15263b',
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
  },
  buttonSpacer: {
    width: 10,
  },
  button: {
    backgroundColor: '#2f81f7',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSubtle: {
    backgroundColor: '#e9f1fc',
  },
  buttonDisabled: {
    backgroundColor: '#e7ebf0',
    opacity: 0.65,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonTextSubtle: {
    color: '#245fa8',
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 8,
  },
  modeButton: {
    flexGrow: 1,
    flexBasis: 90,
    borderColor: '#d6deea',
    backgroundColor: '#fbfcfe',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginRight: 8,
    marginBottom: 8,
  },
  modeButtonActive: {
    backgroundColor: '#2f81f7',
    borderColor: '#2f81f7',
  },
  modeButtonText: {
    color: '#40546d',
    fontWeight: '700',
    fontSize: 13,
  },
  modeButtonTextActive: {
    color: '#ffffff',
  },
  separator: {
    height: 4,
  },
});
