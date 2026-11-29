// Tracks Wyoming voice timer events forwarded by Home Assistant and mirrors
// them into the hass_display integration. HA remains the timer owner; this
// module only observes and reports state.
import {DeviceEventEmitter, EmitterSubscription} from 'react-native';
import {
  EVENT_TIMER_CANCELLED,
  EVENT_TIMER_FINISHED,
  EVENT_TIMER_STARTED,
  EVENT_TIMER_UPDATED,
} from './constants';
import {HAClient} from './haClient';
import {HMLogger} from './logger';

const Logger = new HMLogger('timerState.ts');

export type TimerEventType = 'started' | 'updated' | 'cancelled' | 'finished';

export interface WyomingTimer {
  id: string;
  name: string;
  isActive: boolean;
  totalSeconds: number;
  startHours: number | null;
  startMinutes: number | null;
  startSeconds: number | null;
  commandText: string;
  commandLanguage: string;
  status: TimerEventType;
  updatedAt: number;
}

export interface TimerSnapshot {
  active: boolean;
  count: number;
  primary: WyomingTimer | null;
  timers: WyomingTimer[];
  lastEvent: TimerEventType | 'none';
  updatedAt: string | null;
}

type TimerListener = (snapshot: TimerSnapshot) => void;

// Keep finished/cancelled timers briefly so the last event is visible, then
// drop them so the map does not grow forever.
const TERMINAL_TTL_MS = 30000;

function asText(value: any, fallback = ''): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value === null || value === undefined) {
    return fallback;
  }
  return String(value);
}

function asNonNegativeInt(value: any, fallback = 0): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(0, Math.round(parsed));
}

function asOptionalInt(value: any): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : null;
}

function commandFields(data: Record<string, any>): {
  text: string;
  language: string;
} {
  const command =
    data.command && typeof data.command === 'object' ? data.command : {};
  return {
    text: asText(command.text ?? data.command_text),
    language: asText(command.language ?? data.command_language),
  };
}

function emptySnapshot(): TimerSnapshot {
  return {
    active: false,
    count: 0,
    primary: null,
    timers: [],
    lastEvent: 'none',
    updatedAt: null,
  };
}

/** Format a compact timer line for the Quick Menu status area. */
export function formatTimerStatus(snapshot: TimerSnapshot): string {
  if (!snapshot.primary) {
    if (snapshot.lastEvent === 'finished') {
      return 'Finished';
    }
    if (snapshot.lastEvent === 'cancelled') {
      return 'Cancelled';
    }
    return 'none';
  }

  const seconds = snapshot.primary.totalSeconds;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  let duration: string;
  if (hours > 0) {
    duration = `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    duration = `${minutes}m ${rest}s`;
  } else {
    duration = `${rest}s`;
  }
  const name = snapshot.primary.name ? ` · ${snapshot.primary.name}` : '';
  const paused = snapshot.primary.isActive ? '' : ' · paused';
  return `${duration}${paused}${name}`;
}

class TimerState_ {
  private timers = new Map<string, WyomingTimer>();
  private lastEvent: TimerEventType | 'none' = 'none';
  private lastUpdatedAt: number | null = null;
  private listeners = new Set<TimerListener>();
  private subscriptions: EmitterSubscription[] = [];
  private started = false;

  start = (): void => {
    if (this.started) {
      return;
    }
    this.started = true;
    this.subscriptions.push(
      DeviceEventEmitter.addListener(EVENT_TIMER_STARTED, data =>
        this.onEvent('started', data),
      ),
      DeviceEventEmitter.addListener(EVENT_TIMER_UPDATED, data =>
        this.onEvent('updated', data),
      ),
      DeviceEventEmitter.addListener(EVENT_TIMER_CANCELLED, data =>
        this.onEvent('cancelled', data),
      ),
      DeviceEventEmitter.addListener(EVENT_TIMER_FINISHED, data =>
        this.onEvent('finished', data),
      ),
    );
    Logger.info('Listening for Wyoming timer events');
  };

  stop = (): void => {
    this.subscriptions.forEach(subscription => subscription.remove());
    this.subscriptions = [];
    this.started = false;
  };

  subscribe = (listener: TimerListener): (() => void) => {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): TimerSnapshot => {
    const now = Date.now();
    this.timers.forEach((timer, id) => {
      if (
        timer.status !== 'started' &&
        timer.status !== 'updated' &&
        now - timer.updatedAt > TERMINAL_TTL_MS
      ) {
        this.timers.delete(id);
      }
    });

    const timers = Array.from(this.timers.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt,
    );
    const active = timers.filter(timer => timer.isActive);
    // A paused timer is not active, but it is still the timer the user cares
    // about. Keep it as the primary snapshot until it is cancelled/finished.
    const primary =
      active.length > 0
        ? active[0]
        : timers.find(timer => timer.status === 'updated') ?? null;
    return {
      active: active.length > 0,
      count: active.length,
      primary,
      timers,
      lastEvent: this.lastEvent,
      updatedAt:
        this.lastUpdatedAt === null
          ? null
          : new Date(this.lastUpdatedAt).toISOString(),
    };
  };

  /** Mirror the latest timer state into hass_display. Safe to call often. */
  pushState = async (): Promise<void> => {
    const snapshot = this.getSnapshot();
    const timer = snapshot.primary;
    const values: Record<string, any> = {
      timer_active: snapshot.active,
      timer_count: snapshot.count,
      timer_last_event: snapshot.lastEvent,
      timer_updated_at: snapshot.updatedAt,
      timer_snapshot: JSON.stringify({
        active: snapshot.active,
        count: snapshot.count,
        lastEvent: snapshot.lastEvent,
        timers: snapshot.timers,
      }),
      timer_id: timer ? timer.id : '',
      timer_name: timer ? timer.name : '',
      timer_is_active: timer ? timer.isActive : false,
      timer_total_seconds: timer ? timer.totalSeconds : 0,
      timer_start_hours: timer ? timer.startHours : null,
      timer_start_minutes: timer ? timer.startMinutes : null,
      timer_start_seconds: timer ? timer.startSeconds : null,
      timer_command_text: timer ? timer.commandText : '',
      timer_command_language: timer ? timer.commandLanguage : '',
    };

    await Promise.all(
      Object.entries(values).map(([key, value]) =>
        HAClient.updateHassDisplayState(key, value).catch(() => {}),
      ),
    );
  };

  private notify = (): void => {
    const snapshot = this.getSnapshot();
    this.listeners.forEach(listener => {
      try {
        listener(snapshot);
      } catch (e) {
        Logger.error(`Timer listener failed: ${e}`);
      }
    });
  };

  private onEvent = (status: TimerEventType, raw: any): void => {
    const data = raw && typeof raw === 'object' ? raw : {};
    const id = asText(data.id);
    if (!id) {
      Logger.warning('Ignoring timer event without an id');
      return;
    }

    const now = Date.now();
    const existing = this.timers.get(id);
    const command = commandFields(data);
    let timer: WyomingTimer;

    if (status === 'started') {
      timer = {
        id,
        name: asText(data.name),
        isActive: true,
        totalSeconds: asNonNegativeInt(data.total_seconds),
        startHours: asOptionalInt(data.start_hours),
        startMinutes: asOptionalInt(data.start_minutes),
        startSeconds: asOptionalInt(data.start_seconds),
        commandText: command.text,
        commandLanguage: command.language,
        status,
        updatedAt: now,
      };
    } else if (status === 'updated') {
      timer = {
        id,
        name: existing ? existing.name : asText(data.name),
        isActive:
          typeof data.is_active === 'boolean' ? data.is_active : true,
        totalSeconds: asNonNegativeInt(
          data.total_seconds,
          existing ? existing.totalSeconds : 0,
        ),
        startHours: existing ? existing.startHours : null,
        startMinutes: existing ? existing.startMinutes : null,
        startSeconds: existing ? existing.startSeconds : null,
        commandText: existing ? existing.commandText : command.text,
        commandLanguage: existing ? existing.commandLanguage : command.language,
        status,
        updatedAt: now,
      };
    } else {
      timer = {
        id,
        name: existing ? existing.name : asText(data.name),
        isActive: false,
        totalSeconds: 0,
        startHours: existing ? existing.startHours : null,
        startMinutes: existing ? existing.startMinutes : null,
        startSeconds: existing ? existing.startSeconds : null,
        commandText: existing ? existing.commandText : '',
        commandLanguage: existing ? existing.commandLanguage : '',
        status,
        updatedAt: now,
      };
    }

    this.timers.set(id, timer);
    this.lastEvent = status;
    this.lastUpdatedAt = now;
    Logger.info(`Timer ${status}: ${id}`);
    this.notify();
    this.pushState().catch(() => {});
  };
}

export const TimerState = new TimerState_();
