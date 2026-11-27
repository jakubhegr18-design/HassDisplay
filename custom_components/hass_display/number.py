"""Number controls for hass_display."""

from __future__ import annotations

from homeassistant.components.number import NumberEntity, NumberEntityDescription, NumberMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import PERCENTAGE
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import (
    CMD_SET_NUMBER,
    STATE_CHARGE_LIMIT_PERCENT,
    STATE_RESUME_CHARGE_PERCENT,
    STATE_SCREEN_BRIGHTNESS,
)
from .coordinator import HassDisplayCoordinator, get_coordinator
from .entity import HassDisplayEntity

NUMBERS: tuple[NumberEntityDescription, ...] = (
    NumberEntityDescription(
        key=STATE_CHARGE_LIMIT_PERCENT,
        translation_key="charge_limit_percent",
        native_min_value=50,
        native_max_value=100,
        native_step=1,
        native_unit_of_measurement=PERCENTAGE,
        mode=NumberMode.BOX,
    ),
    NumberEntityDescription(
        key=STATE_RESUME_CHARGE_PERCENT,
        translation_key="resume_charge_percent",
        native_min_value=10,
        native_max_value=90,
        native_step=1,
        native_unit_of_measurement=PERCENTAGE,
        mode=NumberMode.BOX,
    ),
    NumberEntityDescription(
        key=STATE_SCREEN_BRIGHTNESS,
        translation_key="screen_brightness",
        native_min_value=0,
        native_max_value=100,
        native_step=1,
        native_unit_of_measurement=PERCENTAGE,
        mode=NumberMode.SLIDER,
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up number entities."""
    coordinator = get_coordinator(hass, entry)
    async_add_entities(
        HassDisplayNumber(coordinator, description) for description in NUMBERS
    )


class HassDisplayNumber(HassDisplayEntity, NumberEntity):
    """A number that sends changes to the tablet."""

    entity_description: NumberEntityDescription

    def __init__(
        self, coordinator: HassDisplayCoordinator, description: NumberEntityDescription
    ) -> None:
        """Initialize the number."""
        super().__init__(coordinator, description.key, description.translation_key or "")
        self.entity_description = description

    @property
    def native_value(self) -> float | None:
        """Return the current value."""
        return self.coordinator.async_number(self._key)

    async def async_set_native_value(self, value: float) -> None:
        """Send a new value to the tablet."""
        self.coordinator.async_set_state(self._key, value)
        self.coordinator.async_send_command(CMD_SET_NUMBER, key=self._key, value=value)
