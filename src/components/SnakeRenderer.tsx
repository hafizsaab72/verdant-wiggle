/**
 * SnakeRenderer v10 — "Real snake" design
 *
 * Core anatomy changes from v9 (blob style) → v10 (tube style):
 *
 *  BODY:  One seamless rectangle spanning all segments (no individual blobs).
 *         Width = BH (narrow ~46% of cell). Pill-shape ends.
 *
 *  HEAD:  Wider elongated oval overlaid at the head cell, extending in headDir.
 *         Narrower at the back (blends into body), rounded at the snout.
 *         Two oval eyes near the front, dark slit pupils, tiny nostril dots.
 *
 *  TAIL:  Body rectangle has a natural small rounded end.
 *         An additional tapered "tail tip" piece narrows the very end.
 *
 *  TONGUE: Forked, extends from snout tip — active snake only.
 *
 *  COLORS: Each snake keeps its own distinct palette color.
 *          Active → full color, scale 1.05, coral glow on head.
 *          Inactive → same color, opacity 0.65, scale 1.0.
 */

import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, {
  SharedValue, useAnimatedStyle,
  useSharedValue, withRepeat, withTiming, withSequence, withSpring,
  Easing,
} from 'react-native-reanimated';
import { GameSnake, Direction, Cell } from '../types';

// ─── Design constants (all relative to cellSize cs) ──────────────────────────
const BH_RATIO      = 0.44;   // body height as fraction of cell (narrower = more snake-like)
const HEAD_H_RATIO  = 1.38;   // head height relative to BH (wider than body)
const HEAD_FRONT    = 0.50;   // head extent in front of center (fraction of cs)
const HEAD_BACK     = 0.30;   // head extent behind center (overlaps body)
const TAIL_TIP_RATIO = 0.55;  // tail tip height as fraction of BH (for taper)

// Spring config: bouncy on selection (cubic-bezier-like overshoot)
const SPRING_CFG = { damping: 11, stiffness: 190 };

export interface SlideOffset {
  x: SharedValue<number>;
  y: SharedValue<number>;
}

interface Props {
  snake:          GameSnake;
  cellSize:       number;
  isHighlighted?: boolean;
  isDizzy?:       boolean;
  slideOffset?:   SlideOffset;
}

// ─── Top-highlight + bottom-shadow gradient overlay ───────────────────────────
// Parent MUST have overflow: 'hidden' for this to be clipped correctly.
const Overlay = () => (
  <>
    <View style={{
      position: 'absolute', top: 0, left: 0, right: 0, height: '52%',
      backgroundColor: 'rgba(255,255,255,0.20)',
    }} />
    <View style={{
      position: 'absolute', bottom: 0, left: 0, right: 0, height: '28%',
      backgroundColor: 'rgba(0,0,0,0.12)',
    }} />
  </>
);

// ─── Eye with slit pupil ──────────────────────────────────────────────────────
// isHoriz: true → snake moves left/right → slit is vertical (taller than wide)
//          false → snake moves up/down   → slit is horizontal (wider than tall)
const Eye: React.FC<{
  x: number; y: number; d: number;
  darkColor: string; dizzy: boolean; isHoriz: boolean;
}> = ({ x, y, d, darkColor, dizzy, isHoriz }) => {
  const r  = d / 2;
  const pw = isHoriz ? d * 0.34 : d * 0.60;  // pupil width
  const ph = isHoriz ? d * 0.60 : d * 0.34;  // pupil height
  return (
    <View style={{
      position: 'absolute',
      left: x - r, top: y - r,
      width: d, height: d, borderRadius: r,
      backgroundColor: '#FFFFFF',
      alignItems: 'center', justifyContent: 'center',
    }}>
      {dizzy
        ? <Text style={{ fontSize: d * 1.1, lineHeight: d * 1.3, color: darkColor, fontWeight: '900' }}>✕</Text>
        : <View style={{ width: pw, height: ph, borderRadius: Math.min(pw, ph) / 2, backgroundColor: darkColor }} />
      }
    </View>
  );
};

// ─── Forked tongue — emerges from the snout tip ───────────────────────────────
// `ox, oy` = snout tip position (in local board coordinates)
const Tongue: React.FC<{ ox: number; oy: number; headDir: Direction; cs: number }> = ({
  ox, oy, headDir, cs,
}) => {
  const SW  = Math.max(2, cs * 0.040);
  const SL  = cs * 0.11;   // stem length
  const TR  = SW * 1.05;
  const FRK = SW * 2.1;
  const COL = '#FF5757';
  const td  = TR * 2;

  let sL: number, sT: number, sW: number, sH: number;
  let t1L: number, t1T: number, t2L: number, t2T: number;

  if (headDir === 'right') {
    sL = ox;      sT = oy - SW/2;  sW = SL;  sH = SW;
    const tx = ox + SL - TR;
    t1L = tx; t1T = oy - FRK - TR;
    t2L = tx; t2T = oy + FRK - TR;
  } else if (headDir === 'left') {
    sL = ox - SL; sT = oy - SW/2;  sW = SL;  sH = SW;
    const tx = ox - SL - TR;
    t1L = tx; t1T = oy - FRK - TR;
    t2L = tx; t2T = oy + FRK - TR;
  } else if (headDir === 'up') {
    sL = ox - SW/2; sT = oy - SL;  sW = SW;  sH = SL;
    const ty = oy - SL - TR;
    t1L = ox - FRK - TR; t1T = ty;
    t2L = ox + FRK - TR; t2T = ty;
  } else {
    sL = ox - SW/2; sT = oy;       sW = SW;  sH = SL;
    const ty = oy + SL - TR;
    t1L = ox - FRK - TR; t1T = ty;
    t2L = ox + FRK - TR; t2T = ty;
  }

  return (
    <>
      <View style={{ position: 'absolute', left: sL, top: sT, width: sW, height: sH,
        backgroundColor: COL, borderRadius: SW / 2 }} />
      <View style={{ position: 'absolute', left: t1L, top: t1T, width: td, height: td,
        borderRadius: TR, backgroundColor: COL }} />
      <View style={{ position: 'absolute', left: t2L, top: t2T, width: td, height: td,
        borderRadius: TR, backgroundColor: COL }} />
    </>
  );
};

// ─── Dizzy 💫 badge ───────────────────────────────────────────────────────────
const DizzyBadge: React.FC<{ seg: Cell; cs: number }> = ({ seg, cs }) => {
  const spin = useSharedValue(0);
  const bob  = useSharedValue(0);
  useEffect(() => {
    spin.value = withRepeat(withTiming(360, { duration: 500 }), -1, false);
    bob.value  = withRepeat(
      withSequence(withTiming(-cs * 0.18, { duration: 260 }), withTiming(0, { duration: 260 })),
      -1, true,
    );
    return () => { spin.value = 0; bob.value = 0; };
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }, { translateY: bob.value }],
  }));
  const SIZE = Math.max(12, cs * 0.42);
  return (
    <Animated.View style={[{
      position: 'absolute',
      left: seg.col * cs + cs / 2 - SIZE / 2,
      top:  seg.row * cs - SIZE * 0.6,
    }, style]}>
      <Text style={{ fontSize: SIZE, lineHeight: SIZE * 1.1 }}>💫</Text>
    </Animated.View>
  );
};

// ─── Main SnakeRenderer ───────────────────────────────────────────────────────
export const SnakeRenderer: React.FC<Props> = ({
  snake, cellSize: cs, isHighlighted: hi = false,
  isDizzy = false, slideOffset,
}) => {
  // ── Animation setup ────────────────────────────────────────────────────
  const fallbackX = useSharedValue(0);
  const fallbackY = useSharedValue(0);
  const ox = slideOffset?.x ?? fallbackX;
  const oy = slideOffset?.y ?? fallbackY;

  const scaleVal   = useSharedValue(1.0);
  const opacityVal = useSharedValue(hi ? 1.0 : 0.65);

  useEffect(() => {
    scaleVal.value = hi
      ? withSpring(1.05, SPRING_CFG)
      : withTiming(1.0, { duration: 280, easing: Easing.out(Easing.cubic) });
    opacityVal.value = withTiming(hi ? 1.0 : 0.65, { duration: 240 });
  }, [hi]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: ox.value },
      { translateY: oy.value },
      { scale: scaleVal.value },
    ],
    opacity: opacityVal.value,
  }));

  // ── Early out ──────────────────────────────────────────────────────────
  const { segments, headDir, color, darkColor } = snake;
  const n = segments.length;
  if (n === 0) return null;

  const head = segments[n - 1];
  const tail = segments[0];

  // ── Computed sizes ─────────────────────────────────────────────────────
  const BH     = cs * BH_RATIO;         // body height (perpendicular to motion)
  const BH2    = BH / 2;
  const HEAD_H = BH * HEAD_H_RATIO;     // head height (wider than body)
  const HEAD_H2 = HEAD_H / 2;
  const HF     = cs * HEAD_FRONT;       // head front length
  const HB     = cs * HEAD_BACK;        // head back length
  const TAIL_H = BH * TAIL_TIP_RATIO;   // tail tip height (smaller for taper)
  const TAIL_H2 = TAIL_H / 2;

  // Eye metrics
  const EYE_D  = Math.max(5, BH * 0.46);
  const NOS_D  = Math.max(2, BH * 0.16);

  const bodyColor = isDizzy ? '#EF5350' : color;
  const isHoriz   = headDir === 'left' || headDir === 'right';

  // ── Layout computation (per direction) ────────────────────────────────
  let bodyLeft: number, bodyTop: number, bodyW: number, bodyH: number;
  let tailCapLeft: number, tailCapTop: number, tailCapW: number, tailCapH: number;
  let tailCapBR: object;
  let headLeft: number, headTop: number, headW: number, headH: number;
  let headBR: object;
  let e1x: number, e1y: number, e2x: number, e2y: number;
  let nos1x: number, nos1y: number, nos2x: number, nos2y: number;
  let tongueOX: number, tongueOY: number;

  if (headDir === 'right') {
    // ── Horizontal, head on RIGHT ────────────────────────────────────────
    const row   = head.row;
    const minCol = Math.min(head.col, tail.col);
    const maxCol = Math.max(head.col, tail.col);
    const cY    = row * cs + cs / 2;
    const headCX = head.col * cs + cs / 2;

    // Full body pill
    bodyLeft = minCol * cs;
    bodyTop  = cY - BH2;
    bodyW    = (maxCol - minCol + 1) * cs;
    bodyH    = BH;

    // Tail tip (narrows the pill end further)
    tailCapLeft = tail.col * cs;
    tailCapTop  = cY - TAIL_H2;
    tailCapW    = cs * 0.28;
    tailCapH    = TAIL_H;
    tailCapBR   = { borderTopLeftRadius: TAIL_H2, borderBottomLeftRadius: TAIL_H2,
                    borderTopRightRadius: 0,       borderBottomRightRadius: 0 };

    // Head oval
    headLeft = headCX - HB;
    headTop  = cY - HEAD_H2;
    headW    = HB + HF;
    headH    = HEAD_H;
    headBR   = { borderTopLeftRadius: HEAD_H2 * 0.25, borderBottomLeftRadius: HEAD_H2 * 0.25,
                 borderTopRightRadius: HEAD_H2,        borderBottomRightRadius: HEAD_H2 };

    // Eyes (top and bottom, toward snout)
    const eyeFWD = HF * 0.38;
    e1x = headCX + eyeFWD;  e1y = cY - HEAD_H * 0.26;
    e2x = headCX + eyeFWD;  e2y = cY + HEAD_H * 0.26;

    // Nostrils (near snout tip)
    nos1x = headCX + HF * 0.84; nos1y = cY - BH * 0.20;
    nos2x = headCX + HF * 0.84; nos2y = cY + BH * 0.20;

    // Tongue origin (snout tip)
    tongueOX = headCX + HF;
    tongueOY = cY;

  } else if (headDir === 'left') {
    // ── Horizontal, head on LEFT ─────────────────────────────────────────
    const row   = head.row;
    const minCol = Math.min(head.col, tail.col);
    const maxCol = Math.max(head.col, tail.col);
    const cY    = row * cs + cs / 2;
    const headCX = head.col * cs + cs / 2;

    bodyLeft = minCol * cs;
    bodyTop  = cY - BH2;
    bodyW    = (maxCol - minCol + 1) * cs;
    bodyH    = BH;

    tailCapLeft = (tail.col + 1) * cs - cs * 0.28;
    tailCapTop  = cY - TAIL_H2;
    tailCapW    = cs * 0.28;
    tailCapH    = TAIL_H;
    tailCapBR   = { borderTopLeftRadius: 0,       borderBottomLeftRadius: 0,
                    borderTopRightRadius: TAIL_H2, borderBottomRightRadius: TAIL_H2 };

    headLeft = headCX - HF;
    headTop  = cY - HEAD_H2;
    headW    = HF + HB;
    headH    = HEAD_H;
    headBR   = { borderTopLeftRadius: HEAD_H2,         borderBottomLeftRadius: HEAD_H2,
                 borderTopRightRadius: HEAD_H2 * 0.25, borderBottomRightRadius: HEAD_H2 * 0.25 };

    const eyeFWD = HF * 0.38;
    e1x = headCX - eyeFWD;  e1y = cY - HEAD_H * 0.26;
    e2x = headCX - eyeFWD;  e2y = cY + HEAD_H * 0.26;

    nos1x = headCX - HF * 0.84; nos1y = cY - BH * 0.20;
    nos2x = headCX - HF * 0.84; nos2y = cY + BH * 0.20;

    tongueOX = headCX - HF;
    tongueOY = cY;

  } else if (headDir === 'up') {
    // ── Vertical, head on TOP ────────────────────────────────────────────
    const col   = head.col;
    const minRow = Math.min(head.row, tail.row);
    const maxRow = Math.max(head.row, tail.row);
    const cX    = col * cs + cs / 2;
    const headCY = head.row * cs + cs / 2;

    bodyLeft = cX - BH2;
    bodyTop  = minRow * cs;
    bodyW    = BH;
    bodyH    = (maxRow - minRow + 1) * cs;

    tailCapLeft = cX - TAIL_H2;
    tailCapTop  = (tail.row + 1) * cs - cs * 0.28;
    tailCapW    = TAIL_H;
    tailCapH    = cs * 0.28;
    tailCapBR   = { borderTopLeftRadius: 0,       borderTopRightRadius: 0,
                    borderBottomLeftRadius: TAIL_H2, borderBottomRightRadius: TAIL_H2 };

    headLeft = cX - HEAD_H2;
    headTop  = headCY - HF;
    headW    = HEAD_H;
    headH    = HF + HB;
    headBR   = { borderTopLeftRadius: HEAD_H2,         borderBottomLeftRadius: HEAD_H2 * 0.25,
                 borderTopRightRadius: HEAD_H2,        borderBottomRightRadius: HEAD_H2 * 0.25 };

    const eyeFWD = HF * 0.38;
    e1x = cX - HEAD_H * 0.26;  e1y = headCY - eyeFWD;
    e2x = cX + HEAD_H * 0.26;  e2y = headCY - eyeFWD;

    nos1x = cX - BH * 0.20; nos1y = headCY - HF * 0.84;
    nos2x = cX + BH * 0.20; nos2y = headCY - HF * 0.84;

    tongueOX = cX;
    tongueOY = headCY - HF;

  } else {
    // headDir === 'down'
    // ── Vertical, head on BOTTOM ─────────────────────────────────────────
    const col   = head.col;
    const minRow = Math.min(head.row, tail.row);
    const maxRow = Math.max(head.row, tail.row);
    const cX    = col * cs + cs / 2;
    const headCY = head.row * cs + cs / 2;

    bodyLeft = cX - BH2;
    bodyTop  = minRow * cs;
    bodyW    = BH;
    bodyH    = (maxRow - minRow + 1) * cs;

    tailCapLeft = cX - TAIL_H2;
    tailCapTop  = tail.row * cs;
    tailCapW    = TAIL_H;
    tailCapH    = cs * 0.28;
    tailCapBR   = { borderTopLeftRadius: TAIL_H2, borderTopRightRadius: TAIL_H2,
                    borderBottomLeftRadius: 0,     borderBottomRightRadius: 0 };

    headLeft = cX - HEAD_H2;
    headTop  = headCY - HB;
    headW    = HEAD_H;
    headH    = HB + HF;
    headBR   = { borderTopLeftRadius: HEAD_H2 * 0.25, borderTopRightRadius: HEAD_H2 * 0.25,
                 borderTopRightRadius: HEAD_H2 * 0.25, borderBottomLeftRadius: HEAD_H2,
                 borderBottomRightRadius: HEAD_H2 };

    const eyeFWD = HF * 0.38;
    e1x = cX - HEAD_H * 0.26;  e1y = headCY + eyeFWD;
    e2x = cX + HEAD_H * 0.26;  e2y = headCY + eyeFWD;

    nos1x = cX - BH * 0.20; nos1y = headCY + HF * 0.84;
    nos2x = cX + BH * 0.20; nos2y = headCY + HF * 0.84;

    tongueOX = cX;
    tongueOY = headCY + HF;
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <Animated.View style={[
      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
      slideStyle,
    ]}>

      {/* ── Body tube (seamless rectangle) ──────────────────────────── */}
      {n >= 2 && (
        <View style={{
          position: 'absolute',
          left: bodyLeft, top: bodyTop,
          width: bodyW, height: bodyH,
          borderRadius: BH2,
          backgroundColor: bodyColor,
          overflow: 'hidden',
        }}>
          <Overlay />
        </View>
      )}

      {/* ── Tail tip (taper / point the tail end) ───────────────────── */}
      {n >= 2 && (
        <View style={{
          position: 'absolute',
          left: tailCapLeft, top: tailCapTop,
          width: tailCapW, height: tailCapH,
          ...(tailCapBR as object),
          backgroundColor: bodyColor,
          overflow: 'hidden',
        }}>
          <Overlay />
        </View>
      )}

      {/* ── Head oval (wider than body, elongated in headDir) ───────── */}
      <View style={{
        position: 'absolute',
        left: headLeft, top: headTop,
        width: headW, height: headH,
        ...(headBR as object),
        backgroundColor: bodyColor,
        overflow: 'hidden',
        // Coral glow on active snake head (iOS)
        ...(hi && !isDizzy ? {
          shadowColor:   '#FF5757',
          shadowOffset:  { width: 0, height: 4 },
          shadowOpacity: 0.32,
          shadowRadius:  10,
        } : {}),
      }}>
        <Overlay />
      </View>

      {/* ── Tongue (active snake only) ──────────────────────────────── */}
      {hi && !isDizzy && (
        <Tongue ox={tongueOX} oy={tongueOY} headDir={headDir} cs={cs} />
      )}

      {/* ── Eyes ────────────────────────────────────────────────────── */}
      <Eye x={e1x} y={e1y} d={EYE_D} darkColor={darkColor} dizzy={isDizzy} isHoriz={isHoriz} />
      <Eye x={e2x} y={e2y} d={EYE_D} darkColor={darkColor} dizzy={isDizzy} isHoriz={isHoriz} />

      {/* ── Nostril dots ────────────────────────────────────────────── */}
      {!isDizzy && (
        <>
          <View style={{
            position: 'absolute',
            left: nos1x - NOS_D / 2, top: nos1y - NOS_D / 2,
            width: NOS_D, height: NOS_D, borderRadius: NOS_D / 2,
            backgroundColor: 'rgba(0,0,0,0.28)',
          }} />
          <View style={{
            position: 'absolute',
            left: nos2x - NOS_D / 2, top: nos2y - NOS_D / 2,
            width: NOS_D, height: NOS_D, borderRadius: NOS_D / 2,
            backgroundColor: 'rgba(0,0,0,0.28)',
          }} />
        </>
      )}

      {/* ── Dizzy badge ─────────────────────────────────────────────── */}
      {isDizzy && <DizzyBadge seg={head} cs={cs} />}
    </Animated.View>
  );
};
