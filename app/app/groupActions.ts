// Local handlers for actions received from another HassDisplay device in a
// setup group. The app registers these once on mount; the management server
// invokes them only after the caller proves possession of the invite secret.
import {HMLogger} from './logger';

const Logger = new HMLogger('groupActions.ts');

export type GroupAction =
  | 'start_screensaver'
  | 'stop_screensaver'
  | 'open_dashboard'
  | 'set_volume'
  | 'set_wake_source'
  | 'set_wake_word'
  | 'reconnect_ha'
  | 'toggle_background';

export type GroupActionParams = Record<string, any>;
type GroupActionHandler = (params: GroupActionParams) => Promise<void>;

const handlers = new Map<GroupAction, GroupActionHandler>();

export const GroupActions = {
  register(next: Partial<Record<GroupAction, GroupActionHandler>>): void {
    handlers.clear();
    Object.entries(next).forEach(([action, handler]) => {
      if (handler) {
        handlers.set(action as GroupAction, handler);
      }
    });
  },

  isSupported(action: string): action is GroupAction {
    return handlers.has(action as GroupAction);
  },

  async run(action: string, params: GroupActionParams): Promise<void> {
    const handler = handlers.get(action as GroupAction);
    if (!handler) {
      throw new Error(`Unsupported group action: ${action}`);
    }
    try {
      await handler(params ?? {});
    } catch (e) {
      Logger.error(`Group action ${action} failed: ${e}`);
      throw e;
    }
  },
};
