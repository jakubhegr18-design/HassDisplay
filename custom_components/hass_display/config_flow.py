"""Config flow for hass_display.

Pairing is intentionally simple: Home Assistant can discover the tablet over
zeroconf, or the user can enter just its IP address. A device ID is generated
automatically and is only shown as an optional advanced field.
"""

from __future__ import annotations

import logging
import re
import uuid
from typing import Any

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector

try:
    from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo
except ImportError:  # pragma: no cover - older Home Assistant versions
    from homeassistant.components.zeroconf import (  # type: ignore[no-redef]
        ZeroconfServiceInfo,
    )

from .const import CONF_DEVICE_ID, CONF_HOST, CONF_NAME, CONF_PORT, DOMAIN, NAME
from .const import HASSMIC_PORT

_LOGGER = logging.getLogger(__name__)

DATA_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME, default=NAME): selector.TextSelector(),
        vol.Optional(CONF_HOST): selector.TextSelector(),
        vol.Optional(CONF_DEVICE_ID): selector.TextSelector(),
    }
)

CONFIRM_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME, default=NAME): selector.TextSelector(),
    }
)


def _host_device_id(host: str) -> str:
    """Build a stable device id from an IP address or hostname."""
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", host.strip()).strip("-").lower()
    return f"ip-{slug}" if slug else str(uuid.uuid4())


def _instance_name(name: str | None) -> str:
    """Strip zeroconf suffixes from a discovered instance name."""
    if not name:
        return ""
    return name.split(".", 1)[0].strip()


class HassDisplayConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle a hass_display config flow."""

    VERSION = 1

    def __init__(self) -> None:
        """Initialise discovery state."""
        self._discovery: dict[str, Any] = {}

    async def async_step_user(
        self, user_input: dict | None = None
    ) -> FlowResult:
        """Handle manual setup by IP address or hostname."""
        errors: dict[str, str] = {}
        if user_input is not None:
            name = str(user_input.get(CONF_NAME, "")).strip()
            if not name:
                errors[CONF_NAME] = "invalid_name"
            else:
                host = str(user_input.get(CONF_HOST, "") or "").strip()
                device_id = str(user_input.get(CONF_DEVICE_ID, "") or "").strip()
                if not device_id:
                    device_id = _host_device_id(host) if host else str(uuid.uuid4())

                await self.async_set_unique_id(device_id, raise_on_progress=False)
                self._abort_if_unique_id_configured()

                data: dict[str, Any] = {
                    CONF_NAME: name,
                    CONF_DEVICE_ID: device_id,
                }
                if host:
                    data[CONF_HOST] = host
                return self.async_create_entry(title=name, data=data)

        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(DATA_SCHEMA, user_input),
            errors=errors,
        )

    async def async_step_zeroconf(
        self, discovery_info: ZeroconfServiceInfo
    ) -> FlowResult:
        """Handle a HassDisplay tablet discovered on the local network."""
        host = str(discovery_info.host or "")
        port = int(discovery_info.port or HASSMIC_PORT)
        instance = _instance_name(discovery_info.name)
        device_id = instance or _host_device_id(host)
        if not device_id:
            return self.async_abort(reason="invalid_host")

        # A tablet added manually by IP is the same device as a discovered one.
        for entry in self._async_current_entries():
            if entry.data.get(CONF_HOST) == host:
                self.hass.config_entries.async_update_entry(
                    entry,
                    data={**entry.data, CONF_HOST: host, CONF_PORT: port},
                )
                return self.async_abort(reason="already_configured")

        await self.async_set_unique_id(device_id, raise_on_progress=False)
        self._abort_if_unique_id_configured(
            updates={CONF_HOST: host, CONF_PORT: port}
        )

        suggested_name = f"HassDisplay ({instance[:8]})" if instance else NAME
        self._discovery = {
            CONF_NAME: suggested_name,
            CONF_DEVICE_ID: device_id,
            CONF_HOST: host,
            CONF_PORT: port,
        }
        self.context["title_placeholders"] = {"name": suggested_name}
        _LOGGER.debug("Discovered HassDisplay at %s:%s", host, port)
        return await self.async_step_confirm()

    async def async_step_confirm(
        self, user_input: dict | None = None
    ) -> FlowResult:
        """Confirm a discovered tablet."""
        discovery = self._discovery
        if user_input is not None:
            name = str(user_input.get(CONF_NAME, "")).strip() or NAME
            return self.async_create_entry(
                title=name,
                data={
                    CONF_NAME: name,
                    CONF_DEVICE_ID: discovery[CONF_DEVICE_ID],
                    CONF_HOST: discovery[CONF_HOST],
                    CONF_PORT: int(discovery.get(CONF_PORT, HASSMIC_PORT)),
                },
            )

        return self.async_show_form(
            step_id="confirm",
            data_schema=self.add_suggested_values_to_schema(
                CONFIRM_SCHEMA, {CONF_NAME: discovery.get(CONF_NAME, NAME)}
            ),
            description_placeholders={
                "host": discovery.get(CONF_HOST, "unknown"),
                "port": str(discovery.get(CONF_PORT, HASSMIC_PORT)),
            },
        )

    @staticmethod
    @callback
    def async_get_options_flow(
        config_entry: config_entries.ConfigEntry,
    ) -> HassDisplayOptionsFlow:
        """Return the options flow."""
        return HassDisplayOptionsFlow(config_entry)


class HassDisplayOptionsFlow(config_entries.OptionsFlow):
    """Options for an existing hass_display entry."""

    def __init__(self, entry: config_entries.ConfigEntry) -> None:
        """Store the entry without overwriting HA-managed properties."""
        self._entry = entry

    async def async_step_init(self, user_input: dict | None = None) -> FlowResult:
        """Manage options."""
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)

        options_schema = vol.Schema(
            {
                vol.Required(CONF_NAME, default=NAME): selector.TextSelector(),
            }
        )
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                options_schema,
                {CONF_NAME: self._entry.data.get(CONF_NAME, NAME)},
            ),
        )
