"""Constants for the hass_display integration."""

from __future__ import annotations

from homeassistant.const import Platform

DOMAIN = "hass_display"
NAME = "HassDisplay"
MANUFACTURER = "HassDisplay"
MODEL = "Android display client"

CONF_NAME = "name"
CONF_HOST = "host"
CONF_PORT = "port"
CONF_DEVICE_ID = "device_id"

# Legacy Cheyenne port advertised by the Android app over zeroconf.
HASSMIC_PORT = 11700

PLATFORMS = [
    Platform.BINARY_SENSOR,
    Platform.SENSOR,
    Platform.NUMBER,
    Platform.SWITCH,
    Platform.SELECT,
    Platform.MEDIA_PLAYER,
]

# Event fired into HA when the tablet should do something.
EVENT_COMMAND = "hass_display_command"

CMD_SET_NUMBER = "set_number"
CMD_SET_SWITCH = "set_switch"
CMD_SELECT_OPTION = "select_option"
CMD_SET_VOLUME = "set_volume"
CMD_PLAY_CHIME = "play_chime"
CMD_STOP_CHIME = "stop_chime"
CMD_OPEN_DASHBOARD = "open_dashboard"
CMD_START_SCREENSAVER = "start_screensaver"
CMD_STOP_SCREENSAVER = "stop_screensaver"

# State keys pushed by the Android app via hass_display/set_state.
STATE_BATTERY_LEVEL = "battery_level"
STATE_BATTERY_CHARGING = "battery_charging"
STATE_BATTERY_TEMPERATURE = "battery_temperature"
STATE_BATTERY_HEALTH = "battery_health"
STATE_CHARGE_LIMIT_MODE = "charge_limit_mode"
STATE_CHARGE_LIMIT_PERCENT = "charge_limit_percent"
STATE_RESUME_CHARGE_PERCENT = "resume_charge_percent"
STATE_CHARGING_LIMIT_ENABLED = "charging_limit_enabled"
STATE_SCREEN_ON = "screen_on"
STATE_SCREEN_BRIGHTNESS = "screen_brightness"
STATE_WAKE_WORD = "wake_word"
STATE_LISTENING = "listening"
STATE_ANNOUNCE_VOLUME = "announce_volume"

# Voice timer events received by the tablet over Wyoming and mirrored back here.
STATE_TIMER_ACTIVE = "timer_active"
STATE_TIMER_COUNT = "timer_count"
STATE_TIMER_ID = "timer_id"
STATE_TIMER_NAME = "timer_name"
STATE_TIMER_IS_ACTIVE = "timer_is_active"
STATE_TIMER_TOTAL_SECONDS = "timer_total_seconds"
STATE_TIMER_START_HOURS = "timer_start_hours"
STATE_TIMER_START_MINUTES = "timer_start_minutes"
STATE_TIMER_START_SECONDS = "timer_start_seconds"
STATE_TIMER_COMMAND_TEXT = "timer_command_text"
STATE_TIMER_COMMAND_LANGUAGE = "timer_command_language"
STATE_TIMER_LAST_EVENT = "timer_last_event"
STATE_TIMER_UPDATED_AT = "timer_updated_at"
STATE_TIMER_SNAPSHOT = "timer_snapshot"

CHARGE_LIMIT_MODES = ["native", "plug", "monitor"]
WAKE_WORDS = ["none", "okay_nabu", "hey_jarvis", "hey_mycroft"]
