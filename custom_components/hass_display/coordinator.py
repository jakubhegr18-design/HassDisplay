"""Runtime state store for hass_display."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity import DeviceInfo
import homeassistant.util.dt as dt_util

from .const import DOMAIN, EVENT_COMMAND


@dataclass
class DisplayState:
    """One value pushed by the Android client."""

    key: str
    value: Any
    updated_at: str


@dataclass
class HassDisplayCoordinator:
    """Keeps tablet state and fans commands out to the tablet."""

    hass: HomeAssistant
    entry_id: str
    device_id: str
    device_info: DeviceInfo
    states: dict[str, DisplayState] = field(default_factory=dict)
    _listeners: set[Callable[[], None]] = field(default_factory=set, repr=False)

    @callback
    def async_set_state(self, key: str, value: Any) -> None:
        """Store a state pushed by the tablet."""
        self.states[key] = DisplayState(
            key=key, value=value, updated_at=dt_util.utcnow().isoformat()
        )
        self.async_update_listeners()

    @callback
    def async_value(self, key: str, default: Any = None) -> Any:
        """Return a stored value."""
        state = self.states.get(key)
        return default if state is None else state.value

    @callback
    def async_bool(self, key: str, default: bool = False) -> bool:
        """Return a stored value coerced to bool."""
        value = self.async_value(key, default)
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            return value.lower() in {"1", "true", "yes", "on"}
        return bool(value)

    @callback
    def async_number(self, key: str, default: float | None = None) -> float | None:
        """Return a stored value coerced to float."""
        value = self.async_value(key, default)
        try:
            return float(value)
        except (TypeError, ValueError):
            return default

    @callback
    def async_subscribe(self, callback_fn: Callable[[], None]) -> Callable[[], None]:
        """Subscribe to state changes; returns an unsubscribe callback."""
        self._listeners.add(callback_fn)

        @callback
        def unsubscribe() -> None:
            self._listeners.discard(callback_fn)

        return unsubscribe

    @callback
    def async_update_listeners(self) -> None:
        """Tell entities to refresh."""
        for callback_fn in self._listeners:
            callback_fn()

    @callback
    def async_send_command(self, command: str, **data: Any) -> None:
        """Fire an event that the Android client subscribes to."""
        self.hass.bus.async_fire(
            EVENT_COMMAND,
            {"device_id": self.device_id, "command": command, **data},
        )


def get_coordinator(hass: HomeAssistant, entry: Any) -> HassDisplayCoordinator:
    """Return the coordinator for a config entry."""
    coordinator = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if coordinator is None:
        coordinator = entry.runtime_data
    return coordinator
