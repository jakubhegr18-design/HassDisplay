"""Switch controls for hass_display."""

from __future__ import annotations

from homeassistant.components.switch import SwitchEntity, SwitchEntityDescription
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import (
    CMD_SET_SWITCH,
    STATE_CHARGING_LIMIT_ENABLED,
    STATE_SCREEN_ON,
)
from .coordinator import HassDisplayCoordinator, get_coordinator
from .entity import HassDisplayEntity

SWITCHES: tuple[SwitchEntityDescription, ...] = (
    SwitchEntityDescription(
        key=STATE_SCREEN_ON,
        translation_key="screen_on",
    ),
    SwitchEntityDescription(
        key=STATE_CHARGING_LIMIT_ENABLED,
        translation_key="charging_limit_enabled",
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up switch entities."""
    coordinator = get_coordinator(hass, entry)
    async_add_entities(
        HassDisplaySwitch(coordinator, description) for description in SWITCHES
    )


class HassDisplaySwitch(HassDisplayEntity, SwitchEntity):
    """A boolean that sends changes to the tablet."""

    entity_description: SwitchEntityDescription

    def __init__(
        self, coordinator: HassDisplayCoordinator, description: SwitchEntityDescription
    ) -> None:
        """Initialize the switch."""
        super().__init__(coordinator, description.key, description.translation_key or "")
        self.entity_description = description

    @property
    def is_on(self) -> bool:
        """Return the current value."""
        return self.coordinator.async_bool(self._key)

    async def _async_set(self, value: bool) -> None:
        self.coordinator.async_set_state(self._key, value)
        self.coordinator.async_send_command(CMD_SET_SWITCH, key=self._key, value=value)

    async def async_turn_on(self, **kwargs) -> None:
        """Turn the switch on."""
        await self._async_set(True)

    async def async_turn_off(self, **kwargs) -> None:
        """Turn the switch off."""
        await self._async_set(False)
