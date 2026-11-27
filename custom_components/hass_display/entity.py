"""Shared entity base for hass_display."""

from __future__ import annotations

from homeassistant.helpers.entity import DeviceInfo, Entity

from .coordinator import HassDisplayCoordinator


class HassDisplayEntity(Entity):
    """Base entity that follows tablet state updates."""

    _attr_has_entity_name = True

    def __init__(
        self, coordinator: HassDisplayCoordinator, key: str, translation_key: str
    ) -> None:
        """Initialize the entity."""
        self.coordinator = coordinator
        self._key = key
        self._attr_unique_id = f"{coordinator.device_id}_{key}"
        self._attr_translation_key = translation_key

    @property
    def device_info(self) -> DeviceInfo:
        """Return the parent device."""
        return self.coordinator.device_info

    @property
    def available(self) -> bool:
        """Entities are always available; HA connection state is separate."""
        return True

    async def async_added_to_hass(self) -> None:
        """Subscribe to coordinator updates."""
        self.async_on_remove(
            self.coordinator.async_subscribe(self.async_write_ha_state)
        )
