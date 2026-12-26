export const BUBBLE_SIZE = 52;
export const EDGE_MARGIN = 12;
export const DRAG_THRESHOLD_PX = 6;

export interface BubblePosition {
  x: number;
  y: number;
}

export function getDefaultBubblePosition(
  viewportWidth: number,
  viewportHeight: number,
  size = BUBBLE_SIZE,
  margin = EDGE_MARGIN
): BubblePosition {
  return clampBubblePosition(
    viewportWidth - size - margin,
    Math.round(viewportHeight * 0.14),
    viewportWidth,
    viewportHeight,
    size,
    margin
  );
}

export function clampBubblePosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  size = BUBBLE_SIZE,
  margin = EDGE_MARGIN
): BubblePosition {
  const maxX = Math.max(margin, viewportWidth - size - margin);
  const maxY = Math.max(margin, viewportHeight - size - margin);
  const clampedX = Number.isFinite(x) ? Math.min(maxX, Math.max(margin, x)) : maxX;
  const clampedY = Number.isFinite(y) ? Math.min(maxY, Math.max(margin, y)) : margin;
  return {
    x: Math.round(clampedX),
    y: Math.round(clampedY),
  };
}

export function snapBubbleToNearestEdge(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  size = BUBBLE_SIZE,
  margin = EDGE_MARGIN
): BubblePosition {
  const clamped = clampBubblePosition(x, y, viewportWidth, viewportHeight, size, margin);
  const centerX = clamped.x + size / 2;
  const snapLeft = centerX < viewportWidth / 2;
  const targetX = snapLeft ? margin : Math.max(margin, viewportWidth - size - margin);
  return {
    x: Math.round(targetX),
    y: clamped.y,
  };
}

export function didDragExceedThreshold(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  threshold = DRAG_THRESHOLD_PX
): boolean {
  const dx = endX - startX;
  const dy = endY - startY;
  return Math.hypot(dx, dy) >= threshold;
}
