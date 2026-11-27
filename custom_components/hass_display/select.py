"""Select controls for hass_display."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity, SelectEntityDescription
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import (
    CHARGE_LIMIT_MODES,
    CMD_SELECT_OPTION,
    STATE_CHARGE_LIMIT_MODE,
    STATE_WAKE_WORD,
    WAKE_WORDS,
)
from .coordinator import HassDisplayCoordinator, get_coordinator
from .entity import HassDisplayEntity

OPTIONS: dict[str, list[str]] = {
    STATE_CHARGE_LIMIT_MODE: CHARGE_LIMIT_MODES,
    STATE_WAKE_WORD: WAKE_WORDS,
}

SELECTS: tuple[SelectEntityDescription, ...] = (
    SelectEntityDescription(
        key=STATE_CHARGE_LIMIT_MODE,
        translation_key="charge_limit_mode",
    ),
    SelectEntityDescription(
        key=STATE_WAKE_WORD,
        translation_key="wake_word",
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up select entities."""
    coordinator = get_coordinator(hass, entry)
    async_add_entities(
        HassDisplaySelect(coordinator, description) for description in SELECTS
    )


class HassDisplaySelect(HassDisplayEntity, SelectEntity):
    """A select that sends changes to the tablet."""

    entity_description: SelectEntityDescription

    def __init__(
        self,
        coordinator: HassDisplayCoordinator,
        description: SelectEntityDescription,
    ) -> None:
        """Initialize the select."""
        super().__init__(coordinator, description.key, description.translation_key or "")
        self.entity_description = description

    @property
    def options(self) -> list[str]:
        """Return valid options."""
        return OPTIONS[self._key]

    @property
    def current_option(self) -> str | None:
        """Return the current option."""
        value = self.coordinator.async_value(self._key)
        return value if value in self.options else None

    async def async_select_option(self, option: str) -> None:
        """Send a new option to the tablet."""
        self.coordinator.async_set_state(self._key, option)
        self.coordinator.async_send_command(
            CMD_SELECT_OPTION, key=self._key, option=option
        )
