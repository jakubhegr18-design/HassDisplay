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
      activeOpacity={0.95}
      accessibilityLabel="Dismiss listening indicator">
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>HD</Text>
          </View>
          <View style={styles.headerText}>
            <View style={styles.titleRow}>
              <View style={[styles.dot, (hasTranscript || hasResponse) && styles.dotDone]} />
              <Text style={styles.title}>
                {hasResponse ? 'Assistant' : hasTranscript ? 'You said' : 'Listening…'}
              </Text>
            </View>
            {!hasTranscript && !hasResponse && wakeWord && wakeWord !== 'none' ? (
              <Text style={styles.wakeWord}>{wakeWord}</Text>
            ) : null}
          </View>
        </View>

        {hasTranscript ? (
          <View style={styles.block}>
            <Text style={styles.label}>YOU SAID</Text>
            <Text style={styles.transcript}>{transcript}</Text>
          </View>
        ) : null}

        {hasResponse ? (
          <View style={styles.block}>
            <Text style={styles.label}>ASSISTANT</Text>
            <Text style={styles.response}>{response}</Text>
          </View>
        ) : null}

        <Text style={styles.hint}>Tap to dismiss</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 52,
    left: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  card: {
    maxWidth: '90%',
    minWidth: '58%',
    backgroundColor: '#0f2135f2',
    borderColor: '#2b4a6b',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#2f81f7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  headerText: {
    flex: 1,
  },
  titleRow: {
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
  title: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  wakeWord: {
    color: '#9fc7e8',
    fontSize: 11,
    marginTop: 2,
  },
  block: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#29425f',
  },
  label: {
    color: '#78a8d8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  transcript: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  response: {
    color: '#d7ecff',
    fontSize: 15,
  },
  hint: {
    color: '#66809e',
    fontSize: 10,
    marginTop: 10,
    textAlign: 'right',
  },
});
