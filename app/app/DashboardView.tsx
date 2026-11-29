// Dashboard page: live Home Assistant entity cards, grouped by category.
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  DASHBOARD_TABS,
  DashboardView as DashboardViewKey,
  entitiesForView,
  formatState,
  isToggleable,
} from './dashboard';
import type {HAConnectionState, HAEntity} from './haClient';

interface DashboardViewProps {
  haState: HAConnectionState;
  entities: Record<string, HAEntity>;
  registryNames: Record<string, string>;
  selected: string[];
  view: DashboardViewKey;
  newEntityId: string;
  message: string;
  onViewChange: (view: DashboardViewKey) => void;
  onNewEntityIdChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onReset: () => void;
  onClear: () => void;
  onToggleEntity: (entity: HAEntity) => void;
  onOpenSettings: () => void;
}

function PillButton({
  title,
  onPress,
  disabled = false,
  subtle = false,
  danger = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  subtle?: boolean;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        subtle && styles.buttonSubtle,
        danger && styles.buttonDanger,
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

export default function DashboardView({
  haState,
  entities,
  registryNames,
  selected,
  view,
  newEntityId,
  message,
  onViewChange,
  onNewEntityIdChange,
  onAdd,
  onRemove,
  onReset,
  onClear,
  onToggleEntity,
  onOpenSettings,
}: DashboardViewProps) {
  const visible = entitiesForView(selected, entities, view);
  const {width} = useWindowDimensions();
  const compact = width < 400;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>HASSDISPLAY</Text>
      <Text style={styles.title}>Dashboard</Text>
      <Text style={styles.hint}>Swipe up with two fingers for the quick menu.</Text>

      {haState !== 'connected' ? (
        <View style={styles.empty}>
          <Text style={styles.status}>
            Connect to Home Assistant to see dashboard cards.
          </Text>
          <PillButton title="Open settings" onPress={onOpenSettings} />
        </View>
      ) : (
        <>
          <ScrollView horizontal style={styles.tabRow} showsHorizontalScrollIndicator={false}>
            {DASHBOARD_TABS.map(tab => (
              <View key={tab.key} style={styles.tabButton}>
                <TouchableOpacity
                  style={[styles.tab, view === tab.key && styles.tabActive]}
                  onPress={() => onViewChange(tab.key)}
                  disabled={view === tab.key}>
                  <Text style={[styles.tabText, view === tab.key && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>

          {visible.length === 0 ? (
            <Text style={styles.status}>
              No cards in this view. Add an entity below or load suggested cards.
            </Text>
          ) : (
            <View style={styles.cardGrid}>
              {visible.map(id => {
                const entity = entities[id];
                if (!entity) {
                  return null;
                }
                const name =
                  registryNames[id] ?? entity.attributes?.friendly_name ?? id;
                return (
                  <View key={id} style={[styles.card, compact && styles.cardCompact]}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {name}
                    </Text>
                    <Text style={styles.cardState}>{formatState(entity)}</Text>
                    <Text style={styles.cardId} numberOfLines={1}>
                      {id}
                    </Text>
                    <View style={styles.cardActions}>
                      {isToggleable(entity) ? (
                        <PillButton
                          title={entity.state === 'on' ? 'Off' : 'On'}
                          onPress={() => onToggleEntity(entity)}
                          subtle
                        />
                      ) : (
                        <Text style={styles.cardHint}>read only</Text>
                      )}
                      <PillButton
                        title="Remove"
                        onPress={() => onRemove(id)}
                        subtle
                        danger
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
              onChangeText={onNewEntityIdChange}
              placeholder="light.kitchen"
              placeholderTextColor="#8fa0b6"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.buttonSpacer} />
            <PillButton title="Add card" onPress={onAdd} />
          </View>
          <View style={styles.buttonRow}>
            <PillButton title="Suggested cards" onPress={onReset} subtle />
            <View style={styles.buttonSpacer} />
            <PillButton title="Clear" onPress={onClear} subtle danger />
          </View>
        </>
      )}

      {message ? <Text style={styles.message}>{message}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 56,
    backgroundColor: '#f4f7fb',
  },
  eyebrow: {
    color: '#2f81f7',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  title: {
    color: '#12233b',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 4,
  },
  hint: {
    color: '#61758d',
    fontSize: 12,
    marginBottom: 16,
  },
  empty: {
    paddingVertical: 24,
  },
  status: {
    color: '#5d7087',
    fontSize: 13,
    marginBottom: 12,
  },
  message: {
    marginVertical: 8,
    color: '#c0392b',
    fontSize: 13,
  },
  tabRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  tabButton: {
    marginRight: 8,
  },
  tab: {
    backgroundColor: '#ffffff',
    borderColor: '#d6deea',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  tabActive: {
    backgroundColor: '#2f81f7',
    borderColor: '#2f81f7',
  },
  tabText: {
    color: '#40546d',
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  card: {
    width: '48%',
    marginRight: '2%',
    marginBottom: 10,
    padding: 14,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderColor: '#e3e9f2',
    borderWidth: 1,
    shadowColor: '#1b3a63',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardCompact: {
    width: '100%',
    marginRight: 0,
  },
  cardName: {
    color: '#173a5e',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  cardState: {
    color: '#12233b',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  cardId: {
    fontSize: 11,
    color: '#7f93aa',
    marginBottom: 10,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHint: {
    fontSize: 12,
    color: '#8193a8',
  },
  entityInput: {
    flex: 1,
    borderColor: '#d6deea',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#15263b',
    fontSize: 14,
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
  buttonDanger: {
    backgroundColor: '#fdeceb',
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
});
