// Dashboard helpers: persisted card selection, entity categorization, and
// formatting for Home Assistant states.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  STORAGE_KEY_DASHBOARD_ENTITIES,
  STORAGE_KEY_DASHBOARD_MODE,
} from './constants';
import {HAEntity} from './haClient';
import {HMLogger} from './logger';

const Logger = new HMLogger('dashboard.ts');

export type DashboardMode = 'ha' | 'cards';

export type DashboardView =
  | 'all'
  | 'lights'
  | 'sensors'
  | 'climate'
  | 'media'
  | 'covers';

export interface DashboardTab {
  key: DashboardView;
  label: string;
  domains: string[];
}

export const DASHBOARD_TABS: DashboardTab[] = [
  {key: 'all', label: 'All', domains: []},
  {key: 'lights', label: 'Lights', domains: ['light']},
  {key: 'sensors', label: 'Sensors', domains: ['sensor', 'binary_sensor']},
  {key: 'climate', label: 'Climate', domains: ['climate', 'thermostat']},
  {key: 'media', label: 'Media', domains: ['media_player']},
  {key: 'covers', label: 'Covers', domains: ['cover']},
];

const SUGGESTED_DOMAINS = [
  'light',
  'switch',
  'sensor',
  'binary_sensor',
  'climate',
  'media_player',
  'cover',
];

class DashboardSettings_ {
  private readonly ready_: Promise<void>;
  private selected: string[] = [];

  constructor() {
    this.ready_ = this.load();
    this.ready_.catch(e => Logger.error(`Dashboard load failed: ${e}`));
  }

  private load = async (): Promise<void> => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY_DASHBOARD_ENTITIES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.selected = parsed.filter(id => typeof id === 'string');
        }
      }
    } catch (e) {
      Logger.error(`Unable to read dashboard settings: ${e}`);
    }
  };

  waitForReady = async (): Promise<void> => {
    await this.ready_;
  };

  getSelected = async (): Promise<string[]> => {
    await this.waitForReady();
    return [...this.selected];
  };

  setSelected = async (ids: string[]): Promise<void> => {
    await this.waitForReady();
    this.selected = Array.from(new Set(ids.filter(id => !!id))).slice(0, 48);
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY_DASHBOARD_ENTITIES,
        JSON.stringify(this.selected),
      );
    } catch (e) {
      Logger.error(`Unable to save dashboard settings: ${e}`);
    }
  };

  getMode = async (): Promise<DashboardMode> => {
    await this.waitForReady();
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY_DASHBOARD_MODE);
      return raw === 'cards' ? 'cards' : 'ha';
    } catch (e) {
      Logger.error(`Unable to read dashboard mode: ${e}`);
      return 'ha';
    }
  };

  setMode = async (mode: DashboardMode): Promise<void> => {
    await this.waitForReady();
    try {
      await AsyncStorage.setItem(STORAGE_KEY_DASHBOARD_MODE, mode);
    } catch (e) {
      Logger.error(`Unable to save dashboard mode: ${e}`);
    }
  };

  add = async (id: string): Promise<void> => {
    const normalized = id.trim().toLowerCase();
    if (!normalized.includes('.')) {
      throw new Error('Use an entity id such as light.kitchen');
    }
    const current = await this.getSelected();
    if (!current.includes(normalized)) {
      await this.setSelected([...current, normalized]);
    }
  };

  remove = async (id: string): Promise<void> => {
    await this.setSelected((await this.getSelected()).filter(x => x !== id));
  };
}

export const DashboardSettings = new DashboardSettings_();

export function entityDomain(entityId: string): string {
  return entityId.split('.')[0] ?? '';
}

export function formatState(entity: HAEntity): string {
  const unit = entity.attributes?.unit_of_measurement;
  const state = entity.state ?? 'unknown';
  if (!unit) {
    return state;
  }
  return `${state} ${unit}`;
}

export function isToggleable(entity: HAEntity): boolean {
  return [
    'light',
    'switch',
    'fan',
    'input_boolean',
    'cover',
    'automation',
  ].includes(entityDomain(entity.entity_id));
}

export function toggleService(entityId: string): {domain: string; service: string} {
  const domain = entityDomain(entityId);
  if (domain === 'media_player') {
    return {domain, service: 'toggle'};
  }
  return {domain, service: 'toggle'};
}

export function suggestedEntities(
  entities: Record<string, HAEntity>,
  limit = 12,
): string[] {
  const grouped = new Map<string, string[]>();
  Object.keys(entities).forEach(id => {
    const domain = entityDomain(id);
    const list = grouped.get(domain) ?? [];
    list.push(id);
    grouped.set(domain, list);
  });
  const picked: string[] = [];
  SUGGESTED_DOMAINS.forEach(domain => {
    (grouped.get(domain) ?? []).sort().slice(0, 4).forEach(id => picked.push(id));
  });
  return picked.slice(0, limit);
}

export function entitiesForView(
  selected: string[],
  entities: Record<string, HAEntity>,
  view: DashboardView,
): string[] {
  const tab = DASHBOARD_TABS.find(t => t.key === view);
  if (!tab || tab.domains.length === 0) {
    return selected;
  }
  return selected.filter(id =>
    tab.domains.includes(entityDomain(id)),
  );
}
