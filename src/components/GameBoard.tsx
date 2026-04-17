/**
 * GameBoard — Clean Minimalist Tactile redesign
 *
 * Grid changes:
 *  • No visible grid lines — alternating cell tints (checkerboard at ~2% contrast)
 *  • 16 px inner padding so cells sit inside the board frame
 *  • Cells have border-radius 12 px and a subtle recessed inset feel
 *  • Board container: border-radius 24 px, #E1EEF3 bg, ambient slate shadow
 *  • Walls rendered as dark slate blocks (#2A4365) matching text-primary tone
 */

import React, { useCallback, useMemo, useRef, useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { GameSnake, Cell } from '../types';
import { SnakeRenderer, SlideOffset } from './SnakeRenderer';
import { Colors, Radius } from '../theme';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const MAX_BY_HEIGHT = SCREEN_H - 160 - 80;
export const BOARD_SIZE  = Math.min(SCREEN_W - 24, MAX_BY_HEIGHT);
export const GRID_PADDING = 16;   // inner padding inside the board container

export interface SnakeSlideMap {
  [snakeId: string]: SlideOffset;
}

interface Props {
  gridSize:       number;
  snakes:         GameSnake[];
  walls?:         Cell[];
  inactiveCells?: Cell[];
  highlightedId:  string | null;
  dizzyId?:       string | null;
  onTapSnake:     (snakeId: string) => void;
  shakeSignal:    number;
  slideOffsets?:  SnakeSlideMap;
}

// ─── Grid background ──────────────────────────────────────────────────────────
const GridBg: React.FC<{
  gridSize: number; cellSize: number;
  walls: Cell[]; inactiveCells: Cell[];
}> = ({ gridSize, cellSize, walls, inactiveCells }) => {
  const cells: React.ReactNode[] = [];
  const wallSet     = new Set(walls.map(w => `${w.row},${w.col}`));
  const inactiveSet = new Set(inactiveCells.map(c => `${c.row},${c.col}`));

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (inactiveSet.has(`${r},${c}`)) continue;

      const isWall = wallSet.has(`${r},${c}`);
      const gap    = 4;                    // 4 px gap between cells
      const isEven = (r + c) % 2 === 0;   // checkerboard

      cells.push(
        <View
          key={`${r}-${c}`}
          style={{
            position:        'absolute',
            left:             c * cellSize + gap / 2,
            top:              r * cellSize + gap / 2,
            width:            cellSize - gap,
            height:           cellSize - gap,
            borderRadius:     isWall ? 10 : 12,
            backgroundColor:  isWall
              ? Colors.wallBg
              : (isEven ? Colors.cellOdd : Colors.cellEven),
            // Subtle inset shadow suggestion for recessed tray feel
            borderWidth:      isWall ? 1.5 : 0,
            borderColor:      isWall ? Colors.wallBorder : 'transparent',
            // Subtle inner highlight on wall top edge
            overflow:         'hidden',
          }}
        >
          {isWall && (
            <View style={{
              position:  'absolute',
              top: 2, left: 2, right: 2,
              height:    2,
              borderRadius: 1,
              backgroundColor: Colors.wallInset,
            }} />
          )}
          {/* Subtle bottom shadow line for non-wall cells (recessed feel) */}
          {!isWall && (
            <View style={{
              position:        'absolute',
              bottom: 0, left: 2, right: 2,
              height:          1.5,
              backgroundColor: 'rgba(42, 67, 101, 0.05)',
              borderBottomLeftRadius:  12,
              borderBottomRightRadius: 12,
            }} />
          )}
        </View>
      );
    }
  }
  return <>{cells}</>;
};

// ─── GameBoard ────────────────────────────────────────────────────────────────
export const GameBoard: React.FC<Props> = ({
  gridSize, snakes, walls = [], inactiveCells = [],
  highlightedId, dizzyId = null, onTapSnake,
  shakeSignal, slideOffsets = {},
}) => {
  const innerSize = BOARD_SIZE - GRID_PADDING * 2;
  const cellSize  = innerSize / gridSize;

  // Shake animation
  const shakeX  = useSharedValue(0);
  const prevSig = useRef(0);

  useEffect(() => {
    if (shakeSignal !== prevSig.current) {
      prevSig.current = shakeSignal;
      shakeX.value = withSequence(
        withTiming(-9, { duration: 50 }),
        withTiming( 9, { duration: 50 }),
        withTiming(-6, { duration: 45 }),
        withTiming( 6, { duration: 45 }),
        withTiming(-3, { duration: 35 }),
        withTiming( 0, { duration: 35 }),
      );
    }
  }, [shakeSignal]);

  const boardAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const stateRef = useRef({ snakes, cellSize, gridSize, onTapSnake });
  useEffect(() => {
    stateRef.current = { snakes, cellSize, gridSize, onTapSnake };
  });

  const handleTap = useCallback((x: number, y: number) => {
    const { snakes: s, cellSize: cs, gridSize: gs, onTapSnake: cb } = stateRef.current;
    // Subtract inner padding to get grid-relative coordinates
    const col = Math.floor((x - GRID_PADDING) / cs);
    const row = Math.floor((y - GRID_PADDING) / cs);
    if (col < 0 || col >= gs || row < 0 || row >= gs) return;
    for (const snake of s) {
      if (snake.segments.some(seg => seg.row === row && seg.col === col)) {
        cb(snake.id);
        return;
      }
    }
  }, []);

  const tapGesture = useMemo(
    () => Gesture.Tap().onStart(e => { runOnJS(handleTap)(e.x, e.y); }),
    [handleTap],
  );

  return (
    <GestureDetector gesture={tapGesture}>
      <Animated.View
        style={[
          boardAnim,
          { alignSelf: 'center', width: BOARD_SIZE, height: BOARD_SIZE },
        ]}
      >
        <View style={[styles.board, { width: BOARD_SIZE, height: BOARD_SIZE }]}>
          {/* Inner grid area — offset by GRID_PADDING from board edges */}
          <View style={{
            position: 'absolute',
            top:    GRID_PADDING,
            left:   GRID_PADDING,
            width:  innerSize,
            height: innerSize,
          }}>
            <GridBg
              gridSize={gridSize}
              cellSize={cellSize}
              walls={walls}
              inactiveCells={inactiveCells}
            />

            {snakes.map(snake => (
              <SnakeRenderer
                key={snake.id}
                snake={snake}
                cellSize={cellSize}
                isHighlighted={snake.id === highlightedId}
                isDizzy={snake.id === dizzyId}
                slideOffset={slideOffsets[snake.id]}
              />
            ))}
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  board: {
    borderRadius:    24,
    backgroundColor: Colors.bgBoard,
    overflow:        'hidden',
    // Ambient dual-layer slate shadow
    shadowColor:     '#2A4365',
    shadowOffset:    { width: 0, height: 8 },
    shadowOpacity:   0.08,
    shadowRadius:    32,
    elevation:       6,
  },
});
