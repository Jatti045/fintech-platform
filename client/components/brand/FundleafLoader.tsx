import React, { useEffect } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const leaf = "M5 17C4.5 10 9.5 5 20 4C20 12 16 18 9 18C7.5 18 6 17.7 5 17Z";
const vein = "M4 21C7 16 10.5 13 15 10";

type LoaderGraphicProps = { color: string; dimension: number };

function useLoaderProgress(duration: number) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, {
        duration,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.System,
      }),
      0,
      false,
      undefined,
      ReduceMotion.System,
    );
    return () => cancelAnimation(progress);
  }, [duration, progress, reduced]);
  return { progress, reduced };
}

function LeafTrace({ color, dimension }: LoaderGraphicProps) {
  const { progress } = useLoaderProgress(1200);

  const trace = useAnimatedProps(() => ({
    strokeDashoffset: 7 - progress.value * 31,
    opacity: Math.min(progress.value * 8, (1 - progress.value) * 5, 1),
  }));

  return (
    <Svg width={dimension} height={dimension} viewBox="0 0 24 24" aria-hidden>
      <Path d={leaf} fill="none" stroke={color} strokeWidth={1.6} opacity={0.65} />
      <Path d={vein} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <AnimatedPath
        d={leaf}
        animatedProps={trace}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeDasharray={[11, 38]}
        strokeLinecap="round"
        opacity={0}
      />
    </Svg>
  );
}

function ScalingCircle({ color, diameter, index, progress, reduced }: {
  color: string;
  diameter: number;
  index: number;
  progress: ReturnType<typeof useLoaderProgress>["progress"];
  reduced: boolean;
}) {
  const pulse = useAnimatedStyle(() => {
    if (reduced) return { opacity: 0.85, transform: [{ scale: 0.9 }] };
    const phase = (progress.value + 1 - index * 0.16) % 1;
    const amplitude = Math.sin(Math.PI * Math.min(phase * 2, 1)) ** 2;
    return {
      opacity: 0.46 + amplitude * 0.54,
      transform: [{ scale: 0.6 + amplitude * 0.4 }],
    };
  });

  const circle = { width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: color };
  return <Animated.View style={[circle, pulse]} />;
}

function ScalingCircles({ color, dimension }: LoaderGraphicProps) {
  const motion = useLoaderProgress(960);
  const diameter = dimension / 4;

  return (
    <View aria-hidden style={[styles.circles, { width: dimension, height: dimension, gap: diameter / 2 }]}>
      {[0, 1, 2].map(index => (
        <ScalingCircle key={index} color={color} diameter={diameter} index={index} {...motion} />
      ))}
    </View>
  );
}

const LOADER_GRAPHICS = { scalingCircles: ScalingCircles, leafTrace: LeafTrace };
export type LoaderVariant = keyof typeof LOADER_GRAPHICS;

// Change this value to update every loading state that uses the shared default.
const DEFAULT_LOADER: LoaderVariant = "scalingCircles";

export default function FundleafLoader({
  color,
  size = "small",
  accessibilityLabel = "Loading",
  style,
  variant = DEFAULT_LOADER,
}: {
  color: string;
  size?: "small" | "large";
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  variant?: LoaderVariant;
}) {
  const Graphic = LOADER_GRAPHICS[variant];
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: true }} style={[styles.center, style]}>
      <Graphic color={color} dimension={size === "large" ? 44 : 20} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  circles: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
