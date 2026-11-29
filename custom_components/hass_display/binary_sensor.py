"""Binary sensors for hass_display."""

from __future__ import annotations

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
    BinarySensorEntityDescription,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import STATE_BATTERY_CHARGING, STATE_TIMER_ACTIVE
from .coordinator import get_coordinator
from .entity import HassDisplayEntity

BINARY_SENSORS: tuple[BinarySensorEntityDescription, ...] = (
    BinarySensorEntityDescription(
        key=STATE_BATTERY_CHARGING,
        translation_key="battery_charging",
        device_class=BinarySensorDeviceClass.BATTERY_CHARGING,
    ),
    BinarySensorEntityDescription(
        key=STATE_TIMER_ACTIVE,
        translation_key="timer_active",
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up binary sensors."""
    coordinator = get_coordinator(hass, entry)
    async_add_entities(
        HassDisplayBinarySensor(coordinator, description)
        for description in BINARY_SENSORS
    )


class HassDisplayBinarySensor(HassDisplayEntity, BinarySensorEntity):
    """A boolean state pushed by the tablet."""

    entity_description: BinarySensorEntityDescription

    def __init__(
        self,
        coordinator,
        description: BinarySensorEntityDescription,
    ) -> None:
        """Initialize the binary sensor."""
        super().__init__(coordinator, description.key, description.translation_key or "")
        self.entity_description = description

    @property
    def is_on(self) -> bool:
        """Return the current charging state."""
        return self.coordinator.async_bool(self._key)
