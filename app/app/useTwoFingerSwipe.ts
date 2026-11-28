// Detects a two-finger swipe up from the bottom edge of the screen.
// Uses only React Native's PanResponder so no extra native dependency is needed.
import {useMemo, useRef} from 'react';
import {
  PanResponder,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';

interface Options {
  onOpen: () => void;
  edgeHeight?: number;
  minDistance?: number;
}

function touchCount(evt: GestureResponderEvent): number {
  const touches = (evt.nativeEvent as any).touches;
  return Array.isArray(touches) ? touches.length : 0;
}

function averageY(evt: GestureResponderEvent): number {
  const touches = (evt.nativeEvent as any).touches as Array<{pageY: number}>;
  if (!Array.isArray(touches) || touches.length === 0) {
    return 0;
  }
  return touches.reduce((sum, touch) => sum + touch.pageY, 0) / touches.length;
}

export function useTwoFingerSwipe({
  onOpen,
  edgeHeight = 120,
  minDistance = 100,
}: Options) {
  const {height} = useWindowDimensions();
  const fired = useRef(false);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const fromBottomEdge = (evt: GestureResponderEvent): boolean =>
    touchCount(evt) >= 2 && averageY(evt) >= height - edgeHeight;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: (evt: GestureResponderEvent) =>
          fromBottomEdge(evt),
        onStartShouldSetPanResponderCapture: (evt: GestureResponderEvent) =>
          fromBottomEdge(evt),
        onMoveShouldSetPanResponder: (evt: GestureResponderEvent) =>
          !fired.current && fromBottomEdge(evt),
        onMoveShouldSetPanResponderCapture: (evt: GestureResponderEvent) =>
          !fired.current && fromBottomEdge(evt),
        onPanResponderGrant: () => {
          fired.current = false;
        },
        onPanResponderMove: (
          _evt: GestureResponderEvent,
          gestureState: any,
        ) => {
          const dy = gestureState.dy ?? 0;
          const dx = gestureState.dx ?? 0;
          if (
            !fired.current &&
            dy <= -minDistance &&
            Math.abs(dy) > Math.abs(dx) * 1.5
          ) {
            fired.current = true;
            onOpenRef.current();
          }
        },
        onPanResponderRelease: () => {
          fired.current = false;
        },
        onPanResponderTerminate: () => {
          fired.current = false;
        },
        onShouldBlockNativeResponder: () => false,
      }),
    [height, edgeHeight, minDistance],
  );

  return {panHandlers: panResponder.panHandlers};
}
