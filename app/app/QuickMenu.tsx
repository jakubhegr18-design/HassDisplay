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
  timerStatus: string;
  onToggleBackground: () => void;
  onReconnectHa: () => void;
  onToggleManagement: () => void;
  onRefreshDashboard: () => void;
  onStartScreensaver: () => void;
  onStartVoice: () => void;
}

function StatusChip({
  label,
  value,
  good,
}: {
  label: string;
  value: string;
  good?: boolean;
}) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipLabel}>{label}</Text>
      <Text style={[styles.chipValue, good === false && styles.chipValueBad]}>
        {value}
      </Text>
    </View>
  );
}

function ActionButton({
  title,
  subtitle,
  onPress,
  disabled = false,
  primary = false,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.action,
        primary && styles.actionPrimary,
        disabled && styles.actionDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button">
      <Text style={[styles.actionTitle, primary && styles.actionTitlePrimary]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.actionSubtitle, primary && styles.actionSubtitlePrimary]}>
          {subtitle}
        </Text>
      ) : null}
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
  timerStatus,
  onToggleBackground,
  onReconnectHa,
  onToggleManagement,
  onRefreshDashboard,
  onStartScreensaver,
  onStartVoice,
}: QuickMenuProps) {
  const serviceState = TaskState[backgroundState] ?? 'unknown';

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
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.eyebrow}>HASSDISPLAY</Text>
            <Text style={styles.title}>Quick menu</Text>
          </View>

          <View style={styles.chipRow}>
            <StatusChip label="HA" value={haState} good={haState === 'connected'} />
            <StatusChip label="Service" value={serviceState} good={serviceState === 'RUNNING'} />
            <StatusChip label="Wyoming" value={wyomingConnected ? 'online' : 'waiting'} good={wyomingConnected} />
            <StatusChip label="Legacy" value={cheyenneConnected ? 'online' : 'waiting'} good={cheyenneConnected} />
          </View>

          <View style={styles.statusPanel}>
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Battery</Text>
              <Text style={styles.statusValue}>{batteryStatus}</Text>
            </View>
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Timer</Text>
              <Text style={styles.statusValue}>{timerStatus || 'none'}</Text>
            </View>
            {managementEnabled && managementUrl ? (
              <View style={styles.statusRow}>
                <Text style={styles.statusLabel}>Management</Text>
                <Text style={[styles.statusValue, styles.statusValueSmall]}>
                  {managementUrl}
                </Text>
              </View>
            ) : null}
          </View>

          <ScrollView style={styles.actions} showsVerticalScrollIndicator={false}>
            <ActionButton
              primary
              title="Mluvit (spustit Assist)"
              subtitle="Ručně spustí hlasovou smyčku přes Wyoming"
              onPress={onStartVoice}
              disabled={!wyomingConnected}
            />
            <ActionButton
              title={`Background service: ${backgroundEnabled ? 'ON' : 'OFF'}`}
              subtitle={serviceState}
              onPress={onToggleBackground}
            />
            <ActionButton
              title="Reconnect Home Assistant"
              subtitle="Reopen the WebSocket connection"
              onPress={onReconnectHa}
            />
            <ActionButton
              title={`Web management: ${managementEnabled ? 'ON' : 'OFF'}`}
              subtitle={
                !hasManagementPin ? 'Set a PIN in Settings first' : managementUrl || undefined
              }
              onPress={onToggleManagement}
            />
            <ActionButton
              title="Refresh dashboard names"
              subtitle="Reload entity names from Home Assistant"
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
    backgroundColor: '#050b14aa',
  },
  backdropTouch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    backgroundColor: '#101a29',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16,
    height: '86%',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 16,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3b4a60',
    marginBottom: 14,
  },
  header: {
    marginBottom: 12,
  },
  eyebrow: {
    color: '#5ea8ff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  title: {
    color: '#f4f8ff',
    fontSize: 24,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  chip: {
    backgroundColor: '#17263a',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginRight: 8,
    marginBottom: 8,
    minWidth: 88,
  },
  chipLabel: {
    color: '#7f95b2',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  chipValue: {
    color: '#dcecff',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  chipValueBad: {
    color: '#ffb4a8',
  },
  statusPanel: {
    backgroundColor: '#0b1421',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statusLabel: {
    color: '#7f95b2',
    fontSize: 12,
  },
  statusValue: {
    color: '#e8f2ff',
    fontSize: 13,
    fontWeight: '600',
    maxWidth: '72%',
    textAlign: 'right',
  },
  statusValueSmall: {
    fontSize: 11,
  },
  actions: {
    flex: 1,
    marginTop: 2,
  },
  action: {
    backgroundColor: '#17263a',
    borderColor: '#25374f',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 9,
  },
  actionPrimary: {
    backgroundColor: '#1b5fb8',
    borderColor: '#2f81f7',
  },
  actionDisabled: {
    backgroundColor: '#141c27',
    borderColor: '#202b39',
    opacity: 0.65,
  },
  actionTitle: {
    color: '#eaf3ff',
    fontSize: 15,
    fontWeight: '700',
  },
  actionTitlePrimary: {
    color: '#ffffff',
  },
  actionSubtitle: {
    color: '#8da3bf',
    fontSize: 12,
    marginTop: 3,
  },
  actionSubtitlePrimary: {
    color: '#cfe3ff',
  },
  footer: {
    flexDirection: 'row',
    marginTop: 8,
  },
  settings: {
    flex: 1,
    backgroundColor: '#2f81f7',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginRight: 8,
  },
  settingsText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  close: {
    backgroundColor: '#1a293c',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  closeText: {
    color: '#b9cbe2',
    fontWeight: '600',
  },
});
