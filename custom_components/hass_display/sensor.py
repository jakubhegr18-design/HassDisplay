"""Sensors for hass_display."""

from __future__ import annotations

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import PERCENTAGE, UnitOfTemperature
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import (
    STATE_BATTERY_CHARGING,
    STATE_BATTERY_HEALTH,
    STATE_BATTERY_LEVEL,
    STATE_BATTERY_TEMPERATURE,
    STATE_CHARGE_LIMIT_MODE,
    STATE_LISTENING,
    STATE_SCREEN_ON,
    STATE_WAKE_WORD,
)
from .coordinator import get_coordinator
from .entity import HassDisplayEntity

SENSORS: tuple[SensorEntityDescription, ...] = (
    SensorEntityDescription(
        key=STATE_BATTERY_LEVEL,
        translation_key="battery_level",
        native_unit_of_measurement=PERCENTAGE,
        device_class=SensorDeviceClass.BATTERY,
        state_class=SensorStateClass.MEASUREMENT,
    ),
    SensorEntityDescription(
        key=STATE_BATTERY_TEMPERATURE,
        translation_key="battery_temperature",
        native_unit_of_measurement=UnitOfTemperature.CELSIUS,
        device_class=SensorDeviceClass.TEMPERATURE,
        state_class=SensorStateClass.MEASUREMENT,
    ),
    SensorEntityDescription(
        key=STATE_BATTERY_HEALTH,
        translation_key="battery_health",
    ),
    SensorEntityDescription(
        key=STATE_BATTERY_CHARGING,
        translation_key="battery_charging",
        # The binary_sensor platform provides the user-facing charging state.
        entity_registry_enabled_default=False,
    ),
    SensorEntityDescription(
        key=STATE_CHARGE_LIMIT_MODE,
        translation_key="charge_limit_mode",
    ),
    SensorEntityDescription(
        key=STATE_SCREEN_ON,
        translation_key="screen_on",
    ),
    SensorEntityDescription(
        key=STATE_WAKE_WORD,
        translation_key="wake_word",
    ),
    SensorEntityDescription(
        key=STATE_LISTENING,
        translation_key="listening",
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up sensors."""
    coordinator = get_coordinator(hass, entry)
    async_add_entities(
        HassDisplaySensor(coordinator, description) for description in SENSORS
    )


class HassDisplaySensor(HassDisplayEntity, SensorEntity):
    """A state value pushed by the tablet."""

    entity_description: SensorEntityDescription

    def __init__(self, coordinator, description: SensorEntityDescription) -> None:
        """Initialize the sensor."""
        super().__init__(coordinator, description.key, description.translation_key or "")
        self.entity_description = description

    @property
    def native_value(self):
        """Return the current value."""
        return self.coordinator.async_value(self._key)
