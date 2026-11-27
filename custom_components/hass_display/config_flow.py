"""Config flow for hass_display."""

from __future__ import annotations

import logging
import uuid

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector

from .const import CONF_DEVICE_ID, CONF_NAME, DOMAIN, NAME

_LOGGER = logging.getLogger(__name__)

DATA_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME, default=NAME): selector.TextSelector(),
        vol.Optional(CONF_DEVICE_ID): selector.TextSelector(),
    }
)


class HassDisplayConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle a hass_display config flow."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict | None = None
    ) -> FlowResult:
        """Handle the initial user step."""
        errors: dict[str, str] = {}
        if user_input is not None:
            name = str(user_input.get(CONF_NAME, "")).strip()
            if not name:
                errors[CONF_NAME] = "invalid_name"
            else:
                device_id = str(
                    user_input.get(CONF_DEVICE_ID) or uuid.uuid4()
                ).strip()
                await self.async_set_unique_id(device_id, raise_on_progress=False)
                self._abort_if_unique_id_configured()
                return self.async_create_entry(
                    title=name,
                    data={CONF_NAME: name, CONF_DEVICE_ID: device_id},
                )

        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(DATA_SCHEMA, user_input),
            errors=errors,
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

        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                DATA_SCHEMA,
                {
                    CONF_NAME: self._entry.data.get(CONF_NAME, NAME),
                    CONF_DEVICE_ID: self._entry.data.get(CONF_DEVICE_ID, ""),
                },
            ),
        )
