// Dashboard page: live Home Assistant entity cards, grouped by category.
import {
  Button,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
      <Text style={styles.title}>Dashboard</Text>
      <Text style={styles.hint}>Swipe up with two fingers for the quick menu.</Text>

      {haState !== 'connected' ? (
        <View style={styles.empty}>
          <Text style={styles.status}>
            Connect to Home Assistant to see dashboard cards.
          </Text>
          <Button title="Open settings" onPress={onOpenSettings} />
        </View>
      ) : (
        <>
          <ScrollView horizontal style={styles.tabRow}>
            {DASHBOARD_TABS.map((tab) => (
              <View key={tab.key} style={styles.tabButton}>
                <Button
                  title={tab.label}
                  onPress={() => onViewChange(tab.key)}
                  disabled={view === tab.key}
                />
              </View>
            ))}
          </ScrollView>

          {visible.length === 0 ? (
            <Text style={styles.status}>
              No cards in this view. Add an entity below or load suggested
              cards.
            </Text>
          ) : (
            <View style={styles.cardGrid}>
              {visible.map((id) => {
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
                        <Button
                          title={entity.state === 'on' ? 'Off' : 'On'}
                          onPress={() => onToggleEntity(entity)}
                        />
                      ) : (
                        <Text style={styles.cardHint}>read only</Text>
                      )}
                      <Button title="Remove" onPress={() => onRemove(id)} />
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
              placeholderTextColor="#888888"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.buttonSpacer} />
            <Button title="Add card" onPress={onAdd} />
          </View>
          <View style={styles.buttonRow}>
            <Button title="Suggested cards" onPress={onReset} />
            <View style={styles.buttonSpacer} />
            <Button title="Clear" onPress={onClear} />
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
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  hint: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 16,
  },
  empty: {
    paddingVertical: 24,
  },
  status: {
    marginBottom: 12,
  },
  message: {
    marginVertical: 8,
    color: '#b00020',
  },
  tabRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  tabButton: {
    marginRight: 8,
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  card: {
    width: '48%',
    marginRight: '2%',
    marginBottom: 8,
    padding: 10,
    borderRadius: 8,
    borderColor: '#b0b0b0',
    borderWidth: 1,
  },
  cardCompact: {
    width: '100%',
    marginRight: 0,
  },
  cardName: {
    fontWeight: '600',
    marginBottom: 4,
  },
  cardState: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardId: {
    fontSize: 11,
    color: '#666666',
    marginBottom: 6,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHint: {
    fontSize: 12,
    color: '#666666',
  },
  entityInput: {
    flex: 1,
    borderColor: '#737373',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    color: '#000000',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
  },
  buttonSpacer: {
    width: 12,
  },
});
