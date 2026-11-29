// Listening/transcript indicator shown during voice interactions.
import {useEffect} from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

interface ListeningOverlayProps {
  visible: boolean;
  wakeWord: string;
  transcript: string;
  response: string;
  onDismiss: () => void;
}

export default function ListeningOverlay({
  visible,
  wakeWord,
  transcript,
  response,
  onDismiss,
}: ListeningOverlayProps) {
  const {width} = useWindowDimensions();

  const hasTranscript = transcript.trim().length > 0;
  const hasResponse = response.trim().length > 0;

  useEffect(() => {
    if (!visible) {
      return;
    }
    // Safety net for pipelines that never send voice-stopped.
    const timer = setTimeout(
      onDismiss,
      hasTranscript || hasResponse ? 15000 : 20000,
    );
    return () => clearTimeout(timer);
  }, [visible, hasTranscript, hasResponse, onDismiss]);

  if (!visible) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.wrapper, {width}]}
      onPress={onDismiss}
      accessibilityLabel="Dismiss listening indicator">
      <View style={styles.pill}>
        <View style={styles.row}>
          <View style={[styles.dot, (hasTranscript || hasResponse) && styles.dotDone]} />
          <Text style={styles.text}>
            {hasResponse ? 'Assistant' : hasTranscript ? 'You said' : 'Listening…'}
          </Text>
          {!hasTranscript && !hasResponse && wakeWord && wakeWord !== 'none' ? (
            <Text style={styles.wakeWord}>{wakeWord}</Text>
          ) : null}
        </View>
        {hasTranscript ? (
          <View style={styles.block}>
            <Text style={styles.label}>You said</Text>
            <Text style={styles.transcript}>{transcript}</Text>
          </View>
        ) : null}
        {hasResponse ? (
          <View style={styles.block}>
            <Text style={styles.label}>Assistant</Text>
            <Text style={styles.response}>{response}</Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 48,
    left: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  pill: {
    maxWidth: '88%',
    backgroundColor: '#10243ddd',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#66e0a3',
    marginRight: 8,
  },
  dotDone: {
    backgroundColor: '#4fc3f7',
  },
  text: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  wakeWord: {
    color: '#9fc7e8',
    fontSize: 12,
    marginLeft: 8,
  },
  block: {
    marginTop: 8,
  },
  label: {
    color: '#9fc7e8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  transcript: {
    color: '#ffffff',
    fontSize: 16,
  },
  response: {
    color: '#d7ecff',
    fontSize: 15,
  },
});
