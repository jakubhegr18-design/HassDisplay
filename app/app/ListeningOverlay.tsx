// Small non-blocking indicator shown when HA's micro_wake_word fires.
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
  onDismiss: () => void;
}

export default function ListeningOverlay({
  visible,
  wakeWord,
  onDismiss,
}: ListeningOverlayProps) {
  const {width} = useWindowDimensions();

  useEffect(() => {
    if (!visible) {
      return;
    }
    // HA normally sends voice-stopped; this is a safety net for pipelines
    // that end without one.
    const timer = setTimeout(onDismiss, 15000);
    return () => clearTimeout(timer);
  }, [visible, onDismiss]);

  if (!visible) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.wrapper, {width}]}
      onPress={onDismiss}
      accessibilityLabel="Dismiss listening indicator">
      <View style={styles.pill}>
        <View style={styles.dot} />
        <Text style={styles.text}>Listening…</Text>
        {wakeWord && wakeWord !== 'none' ? (
          <Text style={styles.wakeWord}>{wakeWord}</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10243ddd',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#66e0a3',
    marginRight: 8,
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
});
