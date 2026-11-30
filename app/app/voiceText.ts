/**
 * Helpers for interpreting STT output before it reaches the overlay.
 *
 * Kept free of React Native imports so the silence rules can be unit-tested.
 */
export function isNoSpeechText(text: string): boolean {
  return !text || /^[\s.,!?;:…\-–—]*$/u.test(text);
}
