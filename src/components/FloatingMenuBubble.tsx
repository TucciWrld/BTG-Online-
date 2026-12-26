import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BUBBLE_SIZE,
  clampBubblePosition,
  didDragExceedThreshold,
  getDefaultBubblePosition,
  snapBubbleToNearestEdge,
  type BubblePosition,
} from '../utils/floatingBubble';

const STORAGE_KEY = 'btg-online-bubble-pos-v1';

interface FloatingMenuBubbleProps {
  onOpen: () => void;
}

function loadSavedPosition(): BubblePosition {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultBubblePosition(vw, vh);
    const parsed = JSON.parse(raw) as Partial<BubblePosition>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return clampBubblePosition(parsed.x, parsed.y, vw, vh);
    }
  } catch {
    // Ignore storage read errors
  }
  return getDefaultBubblePosition(vw, vh);
}

export const FloatingMenuBubble: React.FC<FloatingMenuBubbleProps> = ({
  onOpen,
}) => {
  const [position, setPosition] = useState<BubblePosition>(loadSavedPosition);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startPointerX: number;
    startPointerY: number;
    startPosX: number;
    startPosY: number;
    moved: boolean;
  } | null>(null);

  const positionRef = useRef(position);
  positionRef.current = position;

  const savePosition = useCallback((pos: BubblePosition) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Re-clamp inside viewport on orientation change or window resize
  useEffect(() => {
    const handleViewportChange = () => {
      setPosition((prev) => {
        const clamped = snapBubbleToNearestEdge(
          prev.x,
          prev.y,
          window.innerWidth,
          window.innerHeight
        );
        savePosition(clamped);
        return clamped;
      });
    };

    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, [savePosition]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startPosX: positionRef.current.x,
      startPosY: positionRef.current.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const moved =
      drag.moved ||
      didDragExceedThreshold(
        drag.startPointerX,
        drag.startPointerY,
        e.clientX,
        e.clientY
      );
    drag.moved = moved;

    const next = clampBubblePosition(
      drag.startPosX + (e.clientX - drag.startPointerX),
      drag.startPosY + (e.clientY - drag.startPointerY),
      window.innerWidth,
      window.innerHeight
    );
    setPosition(next);
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer capture may already be released
    }

    const wasTap = !cancelled && !drag.moved;
    dragRef.current = null;
    setIsDragging(false);

    if (wasTap) {
      onOpen();
      return;
    }

    const snapped = snapBubbleToNearestEdge(
      positionRef.current.x,
      positionRef.current.y,
      window.innerWidth,
      window.innerHeight
    );
    setPosition(snapped);
    savePosition(snapped);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen();
    }
  };

  return (
    <button
      type="button"
      data-testid="floating-menu-bubble"
      aria-label="Open BTG Online menu (drag to move)"
      title="Tap to open menu · Drag to move"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onKeyDown={handleKeyDown}
      style={{
        width: `${BUBBLE_SIZE}px`,
        height: `${BUBBLE_SIZE}px`,
        transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${
          isDragging ? 1.06 : 1
        })`,
        transition: isDragging
          ? 'none'
          : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease',
        touchAction: 'none',
      }}
      className={`fixed left-0 top-0 z-30 flex items-center justify-center rounded-full border border-white/25 bg-[#131818]/80 shadow-2xl backdrop-blur-md select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e85d2a] ${
        isDragging
          ? 'cursor-grabbing opacity-100 ring-2 ring-[#e85d2a]/60'
          : 'cursor-grab opacity-85 hover:opacity-100'
      }`}
    >
      <img
        src="/pwa-192x192.png"
        alt=""
        draggable={false}
        aria-hidden="true"
        className="pointer-events-none h-9 w-9 rounded-full object-cover"
      />
    </button>
  );
};
