"""WebSocket API used by the HassDisplay Android client."""

from __future__ import annotations

import logging

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import voluptuous as vol

from .const import DOMAIN, EVENT_COMMAND
from .coordinator import HassDisplayCoordinator

_LOGGER = logging.getLogger(__name__)

VALUE_SCHEMA = vol.Any(None, bool, int, float, str, dict, list)

WS_SET_STATE = {
    vol.Required("type"): f"{DOMAIN}/set_state",
    vol.Required("key"): str,
    vol.Required("value"): VALUE_SCHEMA,
    vol.Optional("device_id"): str,
}

WS_SEND_COMMAND = {
    vol.Required("type"): f"{DOMAIN}/send_command",
    vol.Required("command"): str,
    vol.Optional("data", default={}): dict,
    vol.Optional("device_id"): str,
}

WS_SUBSCRIBE_COMMANDS = {
    vol.Required("type"): f"{DOMAIN}/subscribe_commands",
    vol.Optional("device_id"): str,
}


def _coordinator_for_device(
    hass: HomeAssistant, device_id: str | None
) -> HassDisplayCoordinator:
    """Find a coordinator by device id, falling back to the first entry."""
    entries = hass.config_entries.async_entries(DOMAIN)
    if device_id:
        for entry in entries:
            coordinator = hass.data.get(DOMAIN, {}).get(entry.entry_id)
            if coordinator is not None and coordinator.device_id == device_id:
                return coordinator

    for entry in entries:
        coordinator = hass.data.get(DOMAIN, {}).get(entry.entry_id)
        if coordinator is not None:
            return coordinator

    raise vol.Invalid("No hass_display integration is configured")


@websocket_api.async_response
@websocket_api.websocket_command(WS_SET_STATE)
async def websocket_set_state(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict,
) -> None:
    """Accept a state value from the tablet."""
    coordinator = _coordinator_for_device(hass, msg.get("device_id"))
    coordinator.async_set_state(msg["key"], msg["value"])
    _LOGGER.debug(
        "hass_display state %s=%s from %s",
        msg["key"],
        msg["value"],
        msg.get("device_id"),
    )
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.async_response
@websocket_api.websocket_command(WS_SEND_COMMAND)
async def websocket_send_command(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict,
) -> None:
    """Send a command to the tablet as a hass_display_command event."""
    coordinator = _coordinator_for_device(hass, msg.get("device_id"))
    coordinator.async_send_command(msg["command"], **msg.get("data", {}))
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.async_response
@websocket_api.websocket_command(WS_SUBSCRIBE_COMMANDS)
async def websocket_subscribe_commands(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict,
) -> None:
    """Stream hass_display commands to the tablet.

    A dedicated command avoids HA's admin-only subscribe_events allowlist for
    custom event types, so the tablet works with an ordinary user token.
    """
    # The Android client subscribes with its own stable UUID, while a manually
    # added integration may use an IP-derived device ID. Do not filter on that
    # value: the common case is one tablet, and filtering would drop commands.
    @callback
    def forward(event) -> None:
        connection.send_message(
            websocket_api.event_message(msg["id"], dict(event.data))
        )

    connection.subscriptions[msg["id"]] = hass.bus.async_listen(
        EVENT_COMMAND, forward
    )
    connection.send_result(msg["id"])


def async_register(hass: HomeAssistant) -> None:
    """Register commands once per HA instance."""
    data = hass.data.setdefault(DOMAIN, {})
    if data.get("websocket_registered"):
        return
    websocket_api.async_register_command(hass, websocket_set_state)
    websocket_api.async_register_command(hass, websocket_send_command)
    websocket_api.async_register_command(hass, websocket_subscribe_commands)
    data["websocket_registered"] = True
