import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { MOTION } from "@/constants/Motion";
import type { ITheme } from "@/types/theme/types";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

type Ripple = { from: string; edge: string };
type PlayRipple = (from: ITheme, to: ITheme) => void;
const RippleContext = createContext<PlayRipple>(() => undefined);

export function useAppearanceRipple() {
  return useContext(RippleContext);
}

function RippleOverlay({ ripple, width, height }: { ripple: Ripple; width: number; height: number }) {
  const progress = useSharedValue(1);
  const reach = Math.hypot(width, height) + 24;

  useLayoutEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    progress.value = withTiming(1, MOTION.appearance);
    return () => cancelAnimation(progress);
  }, [progress, ripple]);

  const veil = useAnimatedProps(() => {
    const t = progress.value;
    const r = 1 + t * reach;
    // The even-odd fill leaves the growing circle clear over the incoming theme.
    return {
      d: `M0 0H${width}V${height}H0Z M${width - r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`,
      opacity: 0.52 * (1 - t * t),
    };
  });
  const edge = useAnimatedProps(() => ({
    r: 1 + progress.value * reach,
    opacity: 0.62 * Math.min(progress.value * 12, 1 - progress.value),
  }));
  const echo = useAnimatedProps(() => ({
    r: 1 + Math.max(0, progress.value * reach - 16),
    opacity: 0.25 * Math.min(progress.value * 8, 1 - progress.value),
  }));

  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" style={styles.overlay}>
      <Svg width={width} height={height}>
        <AnimatedPath fill={ripple.from} fillRule="evenodd" animatedProps={veil} />
        <AnimatedCircle cx={width} cy={0} stroke={ripple.edge} strokeWidth={2}
          fill="none" animatedProps={edge} />
        <AnimatedCircle cx={width} cy={0} stroke={ripple.edge} strokeWidth={1}
          fill="none" animatedProps={echo} />
      </Svg>
    </View>
  );
}

export default function AppearanceRipple({ children }: { children: ReactNode }) {
  const [ripple, setRipple] = useState<Ripple>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const reduceMotion = useReducedMotion();

  const play = useCallback<PlayRipple>((from, to) => {
    if (reduceMotion || from === to) return;
    setRipple({ from: from.background, edge: to.primary });
  }, [reduceMotion]);

  useEffect(() => {
    if (!ripple) return;
    const finish = setTimeout(() => setRipple(current => current === ripple ? undefined : current), MOTION.appearance.duration + 48);
    return () => clearTimeout(finish);
  }, [ripple]);

  return (
    <RippleContext.Provider value={play}>
      <View style={styles.fill} onLayout={({ nativeEvent: { layout: { width, height } } }) => {
        setSize(previous => width === previous.width && height === previous.height ? previous : { width, height });
      }}>
        {children}
        {ripple && size.width > 0 && size.height > 0 && <RippleOverlay ripple={ripple} {...size} />}
      </View>
    </RippleContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, overflow: "hidden" },
});
