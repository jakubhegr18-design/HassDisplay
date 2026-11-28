// Full-screen clock with a gallery photo slideshow. Tap anywhere to exit.
import {useEffect, useRef, useState} from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
  useWindowDimensions,
} from 'react-native';

interface ScreensaverViewProps {
  photos: string[];
  slideSeconds: number;
  onExit: () => void;
}

const TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
});

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export default function ScreensaverView({
  photos,
  slideSeconds,
  onExit,
}: ScreensaverViewProps) {
  const {width, height} = useWindowDimensions();
  const [now, setNow] = useState(new Date());
  const [index, setIndex] = useState(0);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (photosRef.current.length < 2) {
      return;
    }
    const timer = setInterval(() => {
      setIndex(current => (current + 1) % photosRef.current.length);
    }, Math.max(3, slideSeconds) * 1000);
    return () => clearInterval(timer);
  }, [slideSeconds, photos.length]);

  const photo = photos.length > 0 ? photos[index % photos.length] : null;

  return (
    <TouchableWithoutFeedback onPress={onExit}>
      <View style={[styles.container, {width, height}]}>
        {photo ? (
          <Image
            key={photo}
            source={{uri: photo}}
            style={styles.photo}
            resizeMode="cover"
          />
        ) : null}
        <View style={styles.scrim} />
        <View style={styles.clock}>
          <Text style={styles.time}>{TIME_FORMAT.format(now)}</Text>
          <Text style={styles.date}>{DATE_FORMAT.format(now)}</Text>
          <Text style={styles.hint}>Tap to return</Text>
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#00000055',
  },
  clock: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  time: {
    color: '#ffffff',
    fontSize: 96,
    fontWeight: '200',
    letterSpacing: 2,
    textShadowColor: '#000000aa',
    textShadowRadius: 12,
  },
  date: {
    color: '#f2f2f2',
    fontSize: 26,
    marginTop: 4,
    textShadowColor: '#000000aa',
    textShadowRadius: 8,
  },
  hint: {
    color: '#cccccc',
    fontSize: 13,
    marginTop: 40,
    opacity: 0.7,
  },
});
