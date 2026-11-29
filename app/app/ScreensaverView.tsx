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
  const [photoError, setPhotoError] = useState(false);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (photosRef.current.length < 2 || photoError) {
      return;
    }
    const timer = setInterval(() => {
      setIndex(current => (current + 1) % photosRef.current.length);
    }, Math.max(3, slideSeconds) * 1000);
    return () => clearInterval(timer);
  }, [slideSeconds, photos.length, photoError]);

  const photo = photos.length > 0 && !photoError ? photos[index % photos.length] : null;

  return (
    <TouchableWithoutFeedback onPress={onExit}>
      <View style={[styles.container, {width, height}]}>
        {photo ? (
          <Image
            key={photo}
            source={{uri: photo}}
            style={styles.photo}
            resizeMode="cover"
            onError={() => setPhotoError(true)}
          />
        ) : null}
        <View style={[styles.scrim, photoError && styles.scrimFull]} />
        <View style={styles.clock}>
          <Text style={styles.time}>{TIME_FORMAT.format(now)}</Text>
          <Text style={styles.date}>{DATE_FORMAT.format(now)}</Text>
          {photoError ? (
            <Text style={styles.hint}>No photos available — clock only</Text>
          ) : null}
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
    backgroundColor: '#00000088',
  },
  scrimFull: {
    backgroundColor: '#000000cc',
  },
  clock: {
    alignItems: 'center',
    paddingHorizontal: 32,
    zIndex: 1,
  },
  time: {
    color: '#ffffff',
    fontSize: 110,
    fontWeight: '200',
    letterSpacing: 2,
    textShadowColor: '#000000cc',
    textShadowRadius: 16,
    textShadowOffset: {width: 0, height: 2},
  },
  date: {
    color: '#f2f2f2',
    fontSize: 30,
    marginTop: 6,
    textShadowColor: '#000000cc',
    textShadowRadius: 12,
    textShadowOffset: {width: 0, height: 2},
  },
  hint: {
    color: '#cccccc',
    fontSize: 14,
    marginTop: 44,
    opacity: 0.8,
    textShadowColor: '#000000cc',
    textShadowRadius: 6,
  },
});
