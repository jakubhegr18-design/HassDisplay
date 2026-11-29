// Setup group UI: generate invites, discover/join other devices, and run the
// supported core actions on devices that joined through the primary device.
import {useCallback, useEffect, useState} from 'react';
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
import {
  discoverDevices,
  getGroupStatus,
  GroupCandidate,
  joinPrimary,
  sendGroupAction,
} from './groupClient';
import {
  GroupInvite,
  GroupJoined,
  GroupMember,
  GroupSettings,
} from './groupSettings';
import {HMLogger} from './logger';
import {Settings} from './settings';

const Logger = new HMLogger('SetupGroupView.tsx');

interface SetupGroupViewProps {
  managementEnabled: boolean;
  hasManagementPin: boolean;
}

type Chip = {
  label: string;
  action: () => void;
};

function GroupButton({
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
        s.button,
        subtle && s.buttonSubtle,
        disabled && s.buttonDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button">
      <Text style={[s.buttonText, subtle && s.buttonTextSubtle]}>{title}</Text>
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

export default function SetupGroupView({
  managementEnabled,
  hasManagementPin,
}: SetupGroupViewProps) {
  const [enabled, setEnabled] = useState(false);
  const [invites, setInvites] = useState<GroupInvite[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [joined, setJoined] = useState<GroupJoined | null>(null);
  const [discovered, setDiscovered] = useState<GroupCandidate[]>([]);
  const [localUuid, setLocalUuid] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [manualHost, setManualHost] = useState('');
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    await GroupSettings.waitForReady();
    setEnabled(await GroupSettings.isEnabled());
    setInvites(await GroupSettings.listInvites());
    setMembers(await GroupSettings.listMembers());
    setJoined(await GroupSettings.getJoined());
    setLocalUuid(await Settings.getHMUUID().catch(() => ''));
  }, []);

  useEffect(() => {
    refresh().catch(e => setMessage(`Unable to load setup group: ${e}`));
  }, [refresh]);

  const managementReady = (): boolean => {
    if (!managementEnabled || !hasManagementPin) {
      setMessage(
        'Enable local web management and set its PIN first. Setup group reuses that protection.',
      );
      return false;
    }
    return true;
  };

  const toggleEnabled = async (next: boolean) => {
    setBusy(true);
    try {
      await GroupSettings.setEnabled(next);
      await refresh();
      setMessage(
        next
          ? 'Setup group enabled. Create an invite to add another device.'
          : 'Setup group disabled.',
      );
    } catch (e: any) {
      setMessage(`Unable to change setup group: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const createInvite = async () => {
    if (!managementReady()) {
      return;
    }
    setBusy(true);
    try {
      await GroupSettings.setEnabled(true);
      const invite = await GroupSettings.createInvite();
      await refresh();
      setMessage(
        `Invite ${invite.code} is ready. Enter it on the other device within 10 minutes.`,
      );
    } catch (e: any) {
      setMessage(`Unable to create invite: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const scan = async () => {
    setBusy(true);
    try {
      const found = (await discoverDevices()).filter(
        candidate => candidate.uuid !== localUuid,
      );
      setDiscovered(found);
      setMessage(
        found.length
          ? `Found ${found.length} HassDisplay device${found.length === 1 ? '' : 's'}.`
          : 'No devices found. You can still join by IP address.',
      );
    } catch (e: any) {
      setMessage(`Discovery failed: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const join = async (input: string) => {
    if (!managementReady()) {
      return;
    }
    if (!inviteCode.trim()) {
      setMessage('Enter the invite code from the primary device.');
      return;
    }
    setBusy(true);
    try {
      const primary = await joinPrimary(input, inviteCode);
      await refresh();
      setMessage(`Joined ${primary.name || input}.`);
    } catch (e: any) {
      setMessage(`Unable to join: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const loadStatus = async (member: GroupMember) => {
    setBusy(true);
    try {
      const status = await getGroupStatus(member);
      const battery =
        status.batteryLevel == null
          ? ''
          : ` · ${status.batteryLevel}%${status.batteryCharging ? ' charging' : ''}`;
      setStatuses(previous => ({
        ...previous,
        [member.id]: `${status.deviceName ?? member.name} · HA ${
          status.haState ?? 'unknown'
        } · ${status.backgroundState ?? 'unknown'}${battery}`,
      }));
      setMessage(`${member.name} is reachable.`);
    } catch (e: any) {
      setStatuses(previous => ({...previous, [member.id]: 'offline'}));
      setMessage(`Unable to reach ${member.name}: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (
    member: GroupMember,
    action: string,
    params: Record<string, unknown>,
    label: string,
  ) => {
    setBusy(true);
    try {
      await sendGroupAction(member, action, params);
      setMessage(`${member.name}: ${label}`);
    } catch (e: any) {
      setMessage(`Unable to ${label.toLowerCase()} on ${member.name}: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const leaveGroup = async () => {
    setBusy(true);
    try {
      await GroupSettings.clearJoined();
      await GroupSettings.setEnabled(false);
      await refresh();
      setMessage('Left the setup group.');
    } catch (e: any) {
      setMessage(`Unable to leave group: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (member: GroupMember) => {
    setBusy(true);
    try {
      await GroupSettings.removeMember(member.id);
      await refresh();
      setMessage(`${member.name} removed.`);
    } catch (e: any) {
      setMessage(`Unable to remove ${member.name}: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const activeInvite = invites.find(invite => invite.expiresAt > Date.now());

  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>Setup group</Text>
      <Text style={s.status}>
        Control several HassDisplay devices from one primary device. The primary
        creates an invite; other devices enter that invite and their management
        PIN. Only status and core actions are shared — HA tokens and management
        PINs are never sent between devices.
      </Text>

      <View style={s.row}>
        <Text style={s.label}>Enable setup group:</Text>
        <ModernSwitch
          onValueChange={toggleEnabled}
          value={enabled}
          disabled={busy}
        />
      </View>

      <View style={s.buttonRow}>
        <GroupButton title="Create invite" onPress={createInvite} disabled={busy} />
        <View style={s.spacer} />
        <GroupButton title="Find devices" onPress={scan} disabled={busy} subtle />
      </View>
      {activeInvite ? (
        <Text style={s.invite}>
          Invite: {activeInvite.code} (expires in{' '}
          {Math.max(1, Math.round((activeInvite.expiresAt - Date.now()) / 60000))}{' '}
          min)
        </Text>
      ) : null}

      <Text style={s.subTitle}>Join another device</Text>
      <TextInput
        style={s.input}
        value={inviteCode}
        onChangeText={setInviteCode}
        placeholder="Invite code from primary (HDG-XXXX-XXXX)"
        placeholderTextColor="#888888"
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {discovered.map(candidate => (
        <View key={candidate.host} style={s.discoveredRow}>
          <Text style={s.discoveredName}>
            {candidate.name} ({candidate.host})
          </Text>
          <GroupButton
            title="Join"
            disabled={busy}
            onPress={() => join(candidate.url)}
          />
        </View>
      ))}
      <TextInput
        style={s.input}
        value={manualHost}
        onChangeText={setManualHost}
        placeholder="Or enter a device IP, e.g. 192.168.1.125"
        placeholderTextColor="#888888"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View style={s.buttonRow}>
        <GroupButton
          title="Join by IP"
          disabled={busy || !manualHost.trim()}
          onPress={() => join(manualHost)}
          subtle
        />
      </View>
      {joined ? (
        <View style={s.joinedBox}>
          <Text style={s.status}>
            Joined {joined.name || joined.url} ({joined.url})
          </Text>
          <GroupButton title="Leave group" onPress={leaveGroup} disabled={busy} subtle />
        </View>
      ) : null}

      <Text style={s.subTitle}>Devices you control ({members.length})</Text>
      {members.length === 0 ? (
        <Text style={s.status}>
          No devices yet. Share an invite, or join this device to another group.
        </Text>
      ) : null}
      <ScrollView horizontal={false} nestedScrollEnabled>
        {members.map(member => {
          const chips: Chip[] = [
            {label: 'Status', action: () => loadStatus(member)},
            {
              label: 'Screensaver',
              action: () =>
                runAction(member, 'start_screensaver', {}, 'started screensaver'),
            },
            {
              label: 'Stop screen',
              action: () =>
                runAction(member, 'stop_screensaver', {}, 'stopped screensaver'),
            },
            {
              label: 'Dashboard',
              action: () =>
                runAction(member, 'open_dashboard', {}, 'opened dashboard'),
            },
            {
              label: 'Reconnect HA',
              action: () =>
                runAction(member, 'reconnect_ha', {}, 'reconnected Home Assistant'),
            },
            {
              label: 'Quiet',
              action: () =>
                runAction(member, 'set_volume', {volume: 0.2}, 'set quiet volume'),
            },
            {
              label: 'Normal volume',
              action: () =>
                runAction(member, 'set_volume', {volume: 0.8}, 'set normal volume'),
            },
            {
              label: 'Wake on device',
              action: () =>
                runAction(
                  member,
                  'set_wake_source',
                  {source: 'device'},
                  'enabled on-device wake word',
                ),
            },
            {
              label: 'Wake via HA',
              action: () =>
                runAction(
                  member,
                  'set_wake_source',
                  {source: 'ha'},
                  'enabled Home Assistant wake word',
                ),
            },
            {
              label: 'Background ON',
              action: () =>
                runAction(
                  member,
                  'toggle_background',
                  {enabled: true},
                  'enabled background service',
                ),
            },
            {
              label: 'Background OFF',
              action: () =>
                runAction(
                  member,
                  'toggle_background',
                  {enabled: false},
                  'disabled background service',
                ),
            },
          ];
          return (
            <View key={member.id} style={s.member}>
              <View style={s.memberHeader}>
                <Text style={s.memberName}>
                  {member.name} ({member.host})
                </Text>
                <GroupButton
                  title="Remove"
                  disabled={busy}
                  onPress={() => removeMember(member)}
                  subtle
                />
              </View>
              {statuses[member.id] ? (
                <Text style={s.status}>{statuses[member.id]}</Text>
              ) : null}
              <View style={s.chips}>
                {chips.map(chip => (
                  <TouchableOpacity
                    key={chip.label}
                    style={s.chip}
                    disabled={busy}
                    onPress={chip.action}>
                    <Text style={s.chipText}>{chip.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
      {message ? <Text style={s.message}>{message}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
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
  subTitle: {
    color: '#173a5e',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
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
  message: {
    marginTop: 8,
    color: '#c0392b',
    fontSize: 13,
  },
  invite: {
    marginVertical: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#1a7f4b',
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
  spacer: {
    width: 10,
  },
  button: {
    backgroundColor: '#2f81f7',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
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
    fontSize: 13,
    fontWeight: '700',
  },
  buttonTextSubtle: {
    color: '#245fa8',
  },
  discoveredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  discoveredName: {
    flexShrink: 1,
    marginRight: 8,
    color: '#26384f',
    fontSize: 13,
  },
  joinedBox: {
    marginTop: 8,
    padding: 10,
    backgroundColor: '#f4f8fd',
    borderColor: '#d6deea',
    borderWidth: 1,
    borderRadius: 12,
  },
  member: {
    padding: 12,
    marginBottom: 8,
    backgroundColor: '#fbfcfe',
    borderColor: '#d6deea',
    borderWidth: 1,
    borderRadius: 12,
  },
  memberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memberName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#173a5e',
    marginRight: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  chip: {
    backgroundColor: '#e9f1fc',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    margin: 3,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#245fa8',
  },
});
