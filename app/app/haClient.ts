// Minimal Home Assistant WebSocket API client for HassDisplay.
// Handles auth, command/result correlation, subscriptions, and reconnects.
import {HMLogger} from './logger';
import {HASettings, toWebSocketUrl} from './haSettings';
import {UUIDManager} from './util';

const Logger = new HMLogger('haClient.ts');

export type HAConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface HAEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed?: string;
  last_updated?: string;
}

type Pending = {
  type: string;
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

type CommandHandle = {id: number; result: Promise<any>};

type StateListener = (state: HAConnectionState) => void;
type EventListener = (event: any) => void;
type EntityListener = (entities: Record<string, HAEntity>) => void;

class HAClient_ {
  private ws: WebSocket | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private eventListeners = new Map<number, EventListener>();
  private stateListeners = new Set<StateListener>();
  private entityListeners = new Set<EntityListener>();
  private entitySubIds = new Set<number>();
  private entities = new Map<string, HAEntity>();
  private state: HAConnectionState = 'disconnected';
  private url = '';
  private token = '';
  private shouldReconnect = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  getState = (): HAConnectionState => this.state;

  getEntities = (): Record<string, HAEntity> => {
    const out: Record<string, HAEntity> = {};
    this.entities.forEach((entity, id) => {
      out[id] = entity;
    });
    return out;
  };

  onStateChanged = (cb: StateListener): (() => void) => {
    this.stateListeners.add(cb);
    cb(this.state);
    return () => this.stateListeners.delete(cb);
  };

  onEntitiesChanged = (cb: EntityListener): (() => void) => {
    this.entityListeners.add(cb);
    cb(this.getEntities());
    return () => this.entityListeners.delete(cb);
  };

  private setState = (state: HAConnectionState): void => {
    this.state = state;
    this.stateListeners.forEach(cb => {
      try {
        cb(state);
      } catch (e) {
        Logger.error(`Connection state listener failed: ${e}`);
      }
    });
  };

  private notifyEntities = (): void => {
    const snapshot = this.getEntities();
    this.entityListeners.forEach(cb => {
      try {
        cb(snapshot);
      } catch (e) {
        Logger.error(`Entity listener failed: ${e}`);
      }
    });
  };

  connect = async (url?: string, token?: string): Promise<void> => {
    const haUrl = url ?? (await HASettings.getUrl());
    const haToken = token ?? (await HASettings.getToken());
    if (!haUrl || !haToken) {
      throw new Error('Home Assistant URL and token are required');
    }
    this.url = toWebSocketUrl(haUrl);
    this.token = haToken;
    this.shouldReconnect = true;
    this.clearReconnectTimer();
    if (this.ws) {
      // Replace an existing connection without letting its close handler
      // schedule a second reconnect.
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
      this.rejectPending(new Error('Home Assistant connection replaced'));
    }
    await this.open();
  };

  private open = (): Promise<void> => {
    return new Promise<void>((resolve, reject) => {
      this.setState('connecting');
      let settled = false;
      const ws = new WebSocket(`${this.url}/api/websocket`);
      this.ws = ws;

      const fail = (error: Error): void => {
        if (!settled) {
          settled = true;
          reject(error);
        }
      };

      ws.onopen = () => {
        Logger.info('WebSocket open, waiting for HA auth challenge');
      };

      ws.onmessage = ev => {
        let msg: any;
        try {
          msg = JSON.parse(String(ev.data));
        } catch (e) {
          Logger.error(`Unable to parse HA message: ${e}`);
          return;
        }

        if (msg.type === 'auth_required') {
          ws.send(
            JSON.stringify({type: 'auth', access_token: this.token}),
          );
          return;
        }
        if (msg.type === 'auth_ok') {
          this.setState('connected');
          this.reconnectAttempt = 0;
          // Subscriptions do not survive a reconnect, so drop the old ones and
          // re-establish the entity feed for every successful authentication.
          this.entitySubIds.forEach(id => this.eventListeners.delete(id));
          this.entitySubIds.clear();
          this.subscribeEntities().catch(e =>
            Logger.error(`Entity subscription failed: ${e}`),
          );
          if (!settled) {
            settled = true;
            resolve();
          }
          return;
        }
        if (msg.type === 'auth_invalid') {
          this.shouldReconnect = false;
          ws.onclose = null;
          ws.close();
          this.ws = null;
          this.setState('error');
          fail(new Error(msg.message ?? 'Home Assistant rejected the token'));
          return;
        }
        this.handleMessage(msg);
      };

      ws.onerror = (ev: any) => {
        this.setState('error');
        const detail = ev?.message ? ` (${ev.message})` : '';
        fail(new Error(`WebSocket error connecting to ${this.url}${detail}`));
      };

      ws.onclose = (ev: any) => {
        this.ws = null;
        this.entitySubIds.forEach(id => this.eventListeners.delete(id));
        this.entitySubIds.clear();
        this.rejectPending(new Error('Home Assistant connection closed'));
        this.setState('disconnected');
        const code = ev?.code ? ` (code ${ev.code})` : '';
        fail(new Error(`Connection to ${this.url} closed${code}`));
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        }
      };
    });
  };

  private handleMessage = (msg: any): void => {
    if (msg.type === 'result') {
      const entry = this.pending.get(msg.id);
      if (!entry) {
        return;
      }
      this.pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.success) {
        entry.resolve(msg.result);
      } else {
        const message = msg.error?.message ?? 'Home Assistant command failed';
        Logger.error(`Command ${msg.id} (${entry.type}) failed: ${message}`);
        entry.reject(new Error(message));
      }
      return;
    }
    if (msg.type === 'event') {
      const listener = this.eventListeners.get(msg.id);
      if (listener) {
        try {
          listener(msg.event);
        } catch (e: any) {
          const detail = e?.stack ?? e?.message ?? String(e);
          Logger.error(`Event listener for ${msg.id} failed: ${detail}`);
        }
      }
    }
  };

  private rejectPending = (error: Error): void => {
    this.pending.forEach(entry => {
      clearTimeout(entry.timer);
      entry.reject(error);
    });
    this.pending.clear();
  };

  private command = (type: string, extra: Record<string, any> = {}): CommandHandle => {
    const ws = this.ws;
    if (!ws || this.state !== 'connected') {
      throw new Error('Home Assistant is not connected');
    }
    const id = this.nextId++;
    const result = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Home Assistant command timed out: ${type}`));
      }, 20000);
      this.pending.set(id, {type, resolve, reject, timer});
    });
    ws.send(JSON.stringify({id, type, ...extra}));
    return {id, result};
  };

  private async call(type: string, extra: Record<string, any> = {}): Promise<any> {
    return this.command(type, extra).result;
  }

  disconnect = (): void => {
    this.shouldReconnect = false;
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setState('disconnected');
  };

  private clearReconnectTimer = (): void => {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  };

  private scheduleReconnect = (): void => {
    this.clearReconnectTimer();
    const delay = Math.min(30000, 1000 * 2 ** this.reconnectAttempt);
    this.reconnectAttempt += 1;
    Logger.info(`Reconnecting to Home Assistant in ${delay / 1000}s`);
    this.reconnectTimer = setTimeout(() => {
      this.open().catch(e => Logger.error(`Reconnect failed: ${e}`));
    }, delay);
  };

  /** Follow entity states. HA sends an initial snapshot, then compact deltas. */
  subscribeEntities = async (entityIds?: string[]): Promise<number> => {
    const {id, result} = this.command(
      'subscribe_entities',
      entityIds ? {entity_ids: entityIds} : {},
    );
    this.entitySubIds.add(id);
    this.eventListeners.set(id, event => {
      this.applyEntityEvent(event);
    });
    await result;
    return id;
  };

  private applyEntityEvent = (event: any): void => {
    // HA's compact subscribe_entities format is mostly stable, but ROMs with
    // older Hermes builds can choke on optional chaining here. Normalise every
    // payload defensively so one malformed delta cannot break the feed.
    const asRecord = (value: any): Record<string, any> =>
      value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const added = asRecord(event?.a);
    const changed = asRecord(event?.c);
    const removed = Array.isArray(event?.r) ? event.r : [];

    Object.keys(added).forEach(id => {
      const raw = asRecord(added[id]);
      this.entities.set(id, {
        entity_id: id,
        state: raw.s ?? 'unknown',
        attributes: asRecord(raw.a),
        last_changed: raw.lc,
        last_updated: raw.lu,
      });
    });

    Object.keys(changed).forEach(id => {
      const existing = this.entities.get(id);
      if (!existing) {
        return;
      }
      const delta = asRecord(changed[id]);
      const plus = asRecord(delta['+']);
      const minus = Array.isArray(delta['-']) ? delta['-'] : [];
      const attributes = {...existing.attributes, ...asRecord(plus.a)};
      minus.forEach((key: string) => delete attributes[key]);
      this.entities.set(id, {
        ...existing,
        state: plus.s ?? existing.state,
        attributes,
        last_changed: plus.lc ?? existing.last_changed,
        last_updated: plus.lu ?? existing.last_updated,
      });
    });

    removed.forEach((id: string) => this.entities.delete(id));
    this.notifyEntities();
  };

  getStates = (): Promise<any> => this.call('get_states');

  listEntitiesForDisplay = (): Promise<any> =>
    this.call('config/entity_registry/list_for_display');

  renderTemplate = (template: string): Promise<any> =>
    this.call('render_template', {template});

  callService = (
    domain: string,
    service: string,
    options: {
      entityId?: string | string[];
      target?: Record<string, any>;
      serviceData?: Record<string, any>;
      returnResponse?: boolean;
    } = {},
  ): Promise<any> => {
    const target = options.target ?? {};
    if (options.entityId) {
      target.entity_id = options.entityId;
    }
    return this.call('call_service', {
      domain,
      service,
      target,
      service_data: options.serviceData ?? {},
      return_response: options.returnResponse ?? false,
    });
  };

  subscribeEvents = async (
    eventType: string,
    cb: EventListener,
  ): Promise<number> => {
    const {id, result} = this.command('subscribe_events', {
      event_type: eventType,
    });
    this.eventListeners.set(id, cb);
    await result;
    return id;
  };

  unsubscribe = async (subscription: number): Promise<void> => {
    this.eventListeners.delete(subscription);
    this.entitySubIds.delete(subscription);
    await this.call('unsubscribe_events', {subscription});
  };

  /** Verify credentials without touching the live dashboard connection. */
  testConnection = (url: string, token: string): Promise<void> => {
    const wsUrl = toWebSocketUrl(url);
    return new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${wsUrl}/api/websocket`);
      let settled = false;
      const finish = (error?: Error): void => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        try {
          ws.close();
        } catch (_) {
          // Already closed.
        }
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };
      const timer = setTimeout(() => {
        finish(new Error(`Timed out connecting to ${wsUrl}`));
      }, 15000);

      ws.onmessage = ev => {
        let msg: any;
        try {
          msg = JSON.parse(String(ev.data));
        } catch (_) {
          return;
        }
        if (msg.type === 'auth_required') {
          ws.send(JSON.stringify({type: 'auth', access_token: token}));
        } else if (msg.type === 'auth_ok') {
          finish();
        } else if (msg.type === 'auth_invalid') {
          finish(new Error(msg.message ?? 'Home Assistant rejected the token'));
        }
      };
      ws.onerror = (ev: any) => {
        const detail = ev?.message ? ` (${ev.message})` : '';
        finish(new Error(`WebSocket error connecting to ${wsUrl}${detail}`));
      };
      ws.onclose = () => {
        finish(new Error(`Connection to ${wsUrl} closed`));
      };
    });
  };

  /** Push state into the hass_display integration. */
  updateHassDisplayState = async (key: string, value: any): Promise<any> => {
    const deviceId = await UUIDManager.getUUID();
    return this.call('hass_display/set_state', {device_id: deviceId, key, value});
  };

  /** Receive commands emitted by the hass_display integration. */
  subscribeHassDisplay = async (cb: EventListener): Promise<number> => {
    const deviceId = await UUIDManager.getUUID();
    const {id, result} = this.command('hass_display/subscribe_commands', {
      device_id: deviceId,
    });
    this.eventListeners.set(id, cb);
    await result;
    return id;
  };
}

export const HAClient = new HAClient_();
