"""The hass_display integration."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr

from . import websocket
from .const import (
    CONF_DEVICE_ID,
    CONF_NAME,
    DOMAIN,
    MANUFACTURER,
    MODEL,
    NAME,
    PLATFORMS,
)
from .coordinator import HassDisplayCoordinator

_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register WebSocket commands even before a device entry is created."""
    websocket.async_register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up hass_display from a config entry."""
    device_id = entry.data.get(CONF_DEVICE_ID) or entry.entry_id
    name = entry.data.get(CONF_NAME) or NAME

    device_registry = dr.async_get(hass)
    device = device_registry.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={(DOMAIN, device_id)},
        name=name,
        manufacturer=MANUFACTURER,
        model=MODEL,
    )

    coordinator = HassDisplayCoordinator(
        hass=hass,
        entry_id=entry.entry_id,
        device_id=device_id,
        device_info={
            "identifiers": {(DOMAIN, device_id)},
            "name": name,
            "manufacturer": MANUFACTURER,
            "model": MODEL,
        },
    )

    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    # Home Assistant 2024.6+ supports typed runtime_data.
    try:
        entry.runtime_data = coordinator
    except AttributeError:  # pragma: no cover - older HA versions
        pass

    websocket.async_register(hass)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    entry.async_on_unload(entry.add_update_listener(config_entry_update_listener))
    _LOGGER.debug("Set up %s device %s", name, device.id)
    return True


async def config_entry_update_listener(
    hass: HomeAssistant, entry: ConfigEntry
) -> None:
    """Reload when options change."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    hass.data.get(DOMAIN, {}).pop(entry.entry_id, None)
    try:
        entry.runtime_data = None
    except AttributeError:  # pragma: no cover - older HA versions
        pass
    return ok
