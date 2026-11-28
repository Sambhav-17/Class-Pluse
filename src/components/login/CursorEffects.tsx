import { useEffect, useState } from "react";

export function CursorEffects() {
  const [trail, setTrail] = useState<{ x: number; y: number; key: string }[]>([]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    if (reduced || !finePointer) return undefined;

    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setTrail((current) => [
          ...current.slice(-7),
          { x: event.clientX, y: event.clientY, key: `${event.timeStamp}-${event.clientX}` },
        ]);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  if (!trail.length) return null;
  const position = trail[trail.length - 1];
  return (
    <>
      {trail.slice(0, -1).map((point, index) => (
        <span
          className="cursor-trail"
          key={point.key}
          style={{
            left: point.x,
            top: point.y,
            opacity: 0.06 + (index / Math.max(trail.length - 1, 1)) * 0.18,
            transform: `scale(${0.3 + (index / Math.max(trail.length - 1, 1)) * 0.55})`,
          }}
          aria-hidden="true"
        />
      ))}
      <div
        className="custom-cursor"
        style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
        aria-hidden="true"
      >
        <span className="cursor-core" />
        <span className="cursor-ring" />
      </div>
    </>
  );
}
