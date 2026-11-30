import {isNoSpeechText} from '../voiceText';

describe('isNoSpeechText', () => {
  test('treats empty and whitespace-only text as silence', () => {
    expect(isNoSpeechText('')).toBe(true);
    expect(isNoSpeechText('   \n\t ')).toBe(true);
  });

  test('treats punctuation-only text as silence', () => {
    expect(isNoSpeechText('.')).toBe(true);
    expect(isNoSpeechText('?! …—')).toBe(true);
  });

  test('keeps real Czech transcripts', () => {
    expect(isNoSpeechText('Vypni časovat')).toBe(false);
    expect(isNoSpeechText('Nic nebylo řečeno')).toBe(false);
  });
});
