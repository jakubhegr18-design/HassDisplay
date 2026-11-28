// Settings page: HA connection, web management, background service, status.
import {
  Button,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {ReactNode} from 'react';
import {TaskState} from './backgroundtask';
import {APP_VERSION} from './constants';
import type {HAConnectionState} from './haClient';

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
  managementEnabled: boolean;
  hasManagementPin: boolean;
  managementPin: string;
  managementUrl: string;
  managementMessage: string;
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
  managementEnabled,
  hasManagementPin,
  managementPin,
  managementUrl,
  managementMessage,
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
}: SettingsViewProps) {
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
  separator: {
    marginVertical: 8,
    borderBottomColor: '#737373',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
