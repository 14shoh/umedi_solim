import { useLayoutEffect, useRef } from 'react';

/** Cards glide to their new place when the queue moves, instead of jumping. */
export function useFlip<T extends HTMLElement>(order: string) {
  const container = useRef<T>(null);
  const positions = useRef(new Map<string, { left: number; top: number }>());

  useLayoutEffect(() => {
    const next = new Map<string, { left: number; top: number }>();
    container.current?.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => {
      const id = el.dataset.flip!;
      // offsetLeft/Top ignore transforms, so running animations don't distort them.
      const now = { left: el.offsetLeft, top: el.offsetTop };
      next.set(id, now);
      const before = positions.current.get(id);
      if (!before || !el.animate) return;
      const dx = before.left - now.left;
      const dy = before.top - now.top;
      if (dx || dy) {
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
          { duration: 800, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
      }
    });
    positions.current = next;
  }, [order]);

  return container;
}
