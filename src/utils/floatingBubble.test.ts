import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUBBLE_SIZE,
  EDGE_MARGIN,
  clampBubblePosition,
  didDragExceedThreshold,
  getDefaultBubblePosition,
  snapBubbleToNearestEdge,
} from './floatingBubble';

test('getDefaultBubblePosition anchors bubble cleanly inside top-right safe area', () => {
  const pos = getDefaultBubblePosition(1440, 900);
  assert.equal(pos.x, 1440 - BUBBLE_SIZE - EDGE_MARGIN);
  assert.equal(pos.y, Math.round(900 * 0.14));
});

test('clampBubblePosition keeps bubble inside viewport bounds', () => {
  assert.deepEqual(clampBubblePosition(-100, -50, 844, 390), {
    x: EDGE_MARGIN,
    y: EDGE_MARGIN,
  });
  assert.deepEqual(clampBubblePosition(5000, 5000, 844, 390), {
    x: 844 - BUBBLE_SIZE - EDGE_MARGIN,
    y: 390 - BUBBLE_SIZE - EDGE_MARGIN,
  });
});

test('snapBubbleToNearestEdge snaps to left or right edge while keeping Y clamped', () => {
  const left = snapBubbleToNearestEdge(120, 200, 1000, 600);
  assert.equal(left.x, EDGE_MARGIN);
  assert.equal(left.y, 200);

  const right = snapBubbleToNearestEdge(700, 200, 1000, 600);
  assert.equal(right.x, 1000 - BUBBLE_SIZE - EDGE_MARGIN);
  assert.equal(right.y, 200);
});

test('didDragExceedThreshold separates taps from drags accurately', () => {
  assert.equal(didDragExceedThreshold(100, 100, 102, 103), false);
  assert.equal(didDragExceedThreshold(100, 100, 110, 100), true);
  assert.equal(didDragExceedThreshold(100, 100, 105, 105), true);
});
