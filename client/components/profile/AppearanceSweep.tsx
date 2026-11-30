import React, { useImperativeHandle, useRef, type Ref } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { MOTION } from "@/constants/Motion";
import type { AppearanceOrigin } from "@/types/profile/types";

export interface AppearanceSweepHandle {
  play: (origin: AppearanceOrigin) => void;
}

const SIZE = 112;
const HALF_SIZE = SIZE / 2;

/** Draws a single translucent leaf over the live screen without intercepting touches. */
export default function AppearanceSweep({
  color,
  ref,
}: {
  color: string;
  ref: Ref<AppearanceSweepHandle>;
}) {
  const canvas = useRef<View>(null);
  const generation = useRef(0);
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(1);
  const origin = useSharedValue({ x: 0, y: 0, reach: 1 });

  useImperativeHandle(
    ref,
    () => ({
      play({ pageX, pageY }) {
        if (reducedMotion) return;
        const request = ++generation.current;
        canvas.current?.measure((_x, _y, width, height, left, top) => {
          if (request !== generation.current || !canvas.current) return;
          const x = pageX - left;
          const y = pageY - top;
          if (!(x >= 0 && x < width && y >= 0 && y < height)) return;

          const farthest = Math.hypot(
            Math.max(x, width - x),
            Math.max(y, height - y),
          );
          cancelAnimation(progress);
          origin.value = { x, y, reach: Math.max(1, farthest / (SIZE * 0.4)) };
          progress.value = 0;
          progress.value = withTiming(1, MOTION.appearance);
        });
      },
    }),
    [origin, progress, reducedMotion],
  );

  const leaf = useAnimatedStyle(() => {
    const { x, y, reach } = origin.value;
    const t = progress.value;
    return {
      opacity: 0.21 * (1 - t),
      transform: [
        { translateX: x - HALF_SIZE },
        { translateY: y - HALF_SIZE },
        { scale: 0.92 + (reach - 0.92) * t },
      ],
    };
  });

  return (
    <View
      ref={canvas}
      collapsable={false}
      testID="appearance-sweep"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.canvas}
    >
      <Animated.View style={[styles.leaf, leaf]}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 112 112">
          <Path
            d="M22 90C12 54 44 21 94 17C99 64 73 98 22 90Z"
            fill={color}
            fillOpacity={0.32}
            stroke={color}
            strokeWidth={1.5}
          />
          <Path
            d="M17 97Q42 62 79 37"
            fill="none"
            stroke={color}
            strokeWidth={1.25}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { ...StyleSheet.absoluteFillObject, overflow: "hidden" },
  leaf: { position: "absolute", top: 0, left: 0, width: SIZE, height: SIZE },
});
