export const HASSMIC_PORT = 11700;
export const WYOMING_PORT = 10700;
export const STORAGE_KEY_UUID = 'zeroconfuuid';
export const STORAGE_KEY_RUN_BACKGROUND_TASK = 'bgtaskshouldrun';
export const STORAGE_KEY_SAVED_SETTINGS_PROTO = 'savedsettingsproto';
export const APP_VERSION = "0.1.7-hassdisplay";
export const CLIENT_EVENT_KEY = 'HassMic.ProtoValuedEvent';
export const STORAGE_KEY_HA_URL = 'hassdisplay.ha.url';
export const STORAGE_KEY_HA_TOKEN = 'hassdisplay.ha.token';
export const MANAGEMENT_PORT = 8088;
export const STORAGE_KEY_MGMT_ENABLED = 'hassdisplay.management.enabled';
export const STORAGE_KEY_MGMT_PIN_SALT = 'hassdisplay.management.pin.salt';
export const STORAGE_KEY_MGMT_PIN_HASH = 'hassdisplay.management.pin.hash';
export const STORAGE_KEY_GROUP_ENABLED = 'hassdisplay.group.enabled';
export const STORAGE_KEY_GROUP_MEMBERS = 'hassdisplay.group.members';
export const STORAGE_KEY_GROUP_INVITES = 'hassdisplay.group.invites';
export const STORAGE_KEY_GROUP_JOINED = 'hassdisplay.group.joined';
export const GROUP_SERVICE_TYPE = 'hassdisplay';
export const STORAGE_KEY_DASHBOARD_ENTITIES = 'hassdisplay.dashboard.entities';
export const STORAGE_KEY_DASHBOARD_MODE = 'hassdisplay.dashboard.mode';
export const STORAGE_KEY_WAKE_SOURCE = 'hassdisplay.wake.source';
export const STORAGE_KEY_WAKE_MODEL = 'hassdisplay.wake.model';
export const STORAGE_KEY_VOICE_INDICATOR = 'hassdisplay.voice.indicator';
export const STORAGE_KEY_VOICE_CHIME = 'hassdisplay.voice.chime';
export const STORAGE_KEY_BATTERY_BADGE = 'hassdisplay.ui.batteryBadge';
export const STORAGE_KEY_ASSIST_OVERLAY = 'hassdisplay.ui.assistOverlay';
export const STORAGE_KEY_CHARGE_LIMIT_MODE = 'hassdisplay.charge.mode';
export const STORAGE_KEY_CHARGE_LIMIT_PERCENT = 'hassdisplay.charge.limitPercent';
export const STORAGE_KEY_RESUME_CHARGE_PERCENT = 'hassdisplay.charge.resumePercent';
export const STORAGE_KEY_CHARGING_LIMIT_ENABLED = 'hassdisplay.charge.enabled';
export const STORAGE_KEY_SCREENSAVER_ENABLED = 'hassdisplay.screensaver.enabled';
export const STORAGE_KEY_SCREENSAVER_IDLE_MINUTES =
  'hassdisplay.screensaver.idleMinutes';
export const STORAGE_KEY_SCREENSAVER_SOURCE = 'hassdisplay.screensaver.source';
export const STORAGE_KEY_SCREENSAVER_FOLDER = 'hassdisplay.screensaver.folder';
export const STORAGE_KEY_SCREENSAVER_SLIDE_SECONDS =
  'hassdisplay.screensaver.slideSeconds';

// Emitted when either HA's wake engine or the on-device model detects a phrase.
export const EVENT_WAKE_DETECTION = 'hassdisplay-wake-detection';
export const EVENT_VOICE_STOPPED = 'hassdisplay-voice-stopped';
export const EVENT_VOICE_TRANSCRIPT = 'hassdisplay-voice-transcript';
export const EVENT_VOICE_RESPONSE = 'hassdisplay-voice-response';
export const EVENT_ASSIST_OVERLAY_DISMISS = 'hassdisplay-assist-overlay-dismiss';
export const EVENT_TIMER_STARTED = 'hassdisplay-timer-started';
export const EVENT_TIMER_UPDATED = 'hassdisplay-timer-updated';
export const EVENT_TIMER_CANCELLED = 'hassdisplay-timer-cancelled';
export const EVENT_TIMER_FINISHED = 'hassdisplay-timer-finished';
export const EVENT_ON_DEVICE_WAKE = 'hassdisplay-on-device-wake';
export const NO_SPEECH_TRANSCRIPT = 'Nic nebylo řečeno';
export const AUDIO_INFO = {
  // samples per second
  rate: 16000,
  // number of channels
  channels: 1,
  // bytes per channel
  width: 2,
  // audio source
  source: 6,
};
