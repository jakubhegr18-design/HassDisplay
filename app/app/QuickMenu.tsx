// Bottom-sheet quick menu opened by a two-finger swipe from the bottom edge.
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {TaskState} from './backgroundtask';
import type {HAConnectionState} from './haClient';

interface QuickMenuProps {
  visible: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  haState: HAConnectionState;
  backgroundEnabled: boolean;
  backgroundState: TaskState;
  managementEnabled: boolean;
  managementUrl: string;
  hasManagementPin: boolean;
  wyomingConnected: boolean;
  cheyenneConnected: boolean;
  batteryStatus: string;
  onToggleBackground: () => void;
  onReconnectHa: () => void;
  onToggleManagement: () => void;
  onRefreshDashboard: () => void;
  onStartScreensaver: () => void;
}

function ActionButton({
  title,
  subtitle,
  onPress,
  disabled = false,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.action, disabled && styles.actionDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button">
      <Text style={styles.actionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.actionSubtitle}>{subtitle}</Text> : null}
    </TouchableOpacity>
  );
}

export default function QuickMenu({
  visible,
  onClose,
  onOpenSettings,
  haState,
  backgroundEnabled,
  backgroundState,
  managementEnabled,
  managementUrl,
  hasManagementPin,
  wyomingConnected,
  cheyenneConnected,
  batteryStatus,
  onToggleBackground,
  onReconnectHa,
  onToggleManagement,
  onRefreshDashboard,
  onStartScreensaver,
}: QuickMenuProps) {
  const connectionLine = `HA: ${haState}   Service: ${
    TaskState[backgroundState] ?? 'unknown'
  }`;
  const satelliteLine = `Wyoming: ${wyomingConnected ? 'yes' : 'no'}   Legacy: ${
    cheyenneConnected ? 'yes' : 'no'
  }`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.backdropTouch}
          onPress={onClose}
          activeOpacity={1}
          accessibilityLabel="Close quick menu"
        />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.handle} />
            <Text style={styles.title}>Quick menu</Text>
            <Text style={styles.status}>{connectionLine}</Text>
            <Text style={styles.status}>{satelliteLine}</Text>
            <Text style={styles.status}>Battery: {batteryStatus}</Text>
            {managementEnabled && managementUrl ? (
              <Text style={styles.status}>{managementUrl}</Text>
            ) : null}
          </View>

          <ScrollView style={styles.actions}>
            <ActionButton
              title={`Background service: ${backgroundEnabled ? 'ON' : 'OFF'}`}
              subtitle={TaskState[backgroundState] ?? 'unknown'}
              onPress={onToggleBackground}
            />
            <ActionButton title="Reconnect Home Assistant" onPress={onReconnectHa} />
            <ActionButton
              title={`Web management: ${managementEnabled ? 'ON' : 'OFF'}`}
              subtitle={
                !hasManagementPin ? 'Set a PIN in Settings first' : undefined
              }
              onPress={onToggleManagement}
            />
            <ActionButton
              title="Refresh dashboard names"
              onPress={onRefreshDashboard}
            />
            <ActionButton
              title="Start screensaver"
              subtitle="Clock and gallery photos"
              onPress={onStartScreensaver}
            />
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.settings} onPress={onOpenSettings}>
              <Text style={styles.settingsText}>Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.close} onPress={onClose}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#00000066',
  },
  backdropTouch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    height: '85%',
  },
  header: {
    flexShrink: 0,
  },
  footer: {
    flexShrink: 0,
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#b0b0b0',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  status: {
    fontSize: 12,
    color: '#555555',
    marginBottom: 6,
  },
  actions: {
    flex: 1,
    marginTop: 8,
  },
  action: {
    backgroundColor: '#eef4fb',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  actionDisabled: {
    backgroundColor: '#eeeeee',
    opacity: 0.7,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#173a5e',
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  settings: {
    backgroundColor: '#2f81f7',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  settingsText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  close: {
    padding: 12,
    alignItems: 'center',
  },
  closeText: {
    color: '#666666',
  },
});
