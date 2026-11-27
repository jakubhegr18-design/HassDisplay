"""Media player bridge for HassDisplay voice prompts."""

from __future__ import annotations

from homeassistant.components.media_player import (
    MediaPlayerEntity,
    MediaPlayerEntityFeature,
    MediaPlayerState,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import (
    CMD_PLAY_CHIME,
    CMD_SET_VOLUME,
    CMD_STOP_CHIME,
    STATE_ANNOUNCE_VOLUME,
    STATE_SCREEN_ON,
)
from .coordinator import HassDisplayCoordinator, get_coordinator
from .entity import HassDisplayEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up the voice media player."""
    coordinator = get_coordinator(hass, entry)
    async_add_entities([HassDisplayMediaPlayer(coordinator)])


class HassDisplayMediaPlayer(HassDisplayEntity, MediaPlayerEntity):
    """Control chime playback and announcement volume on the tablet."""

    _attr_supported_features = (
        MediaPlayerEntityFeature.VOLUME_SET
        | MediaPlayerEntityFeature.VOLUME_STEP
        | MediaPlayerEntityFeature.TURN_ON
        | MediaPlayerEntityFeature.TURN_OFF
    )

    def __init__(self, coordinator: HassDisplayCoordinator) -> None:
        """Initialize the media player."""
        super().__init__(coordinator, STATE_ANNOUNCE_VOLUME, "voice")

    @property
    def state(self) -> MediaPlayerState:
        """Return the player state."""
        if self.coordinator.async_bool(STATE_SCREEN_ON, True) is False:
            return MediaPlayerState.OFF
        return MediaPlayerState.IDLE

    @property
    def volume_level(self) -> float | None:
        """Return the announcement volume."""
        volume = self.coordinator.async_number(STATE_ANNOUNCE_VOLUME)
        if volume is None:
            return None
        return min(1.0, max(0.0, volume))

    async def async_set_volume_level(self, volume: float) -> None:
        """Set announcement volume on the tablet."""
        volume = min(1.0, max(0.0, volume))
        self.coordinator.async_set_state(STATE_ANNOUNCE_VOLUME, volume)
        self.coordinator.async_send_command(CMD_SET_VOLUME, volume=volume)

    async def async_turn_on(self, **kwargs) -> None:
        """Play the listening chime."""
        self.coordinator.async_send_command(CMD_PLAY_CHIME)

    async def async_turn_off(self, **kwargs) -> None:
        """Stop any chime."""
        self.coordinator.async_send_command(CMD_STOP_CHIME)
