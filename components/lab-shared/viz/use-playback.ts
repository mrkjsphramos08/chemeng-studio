'use client';

import { useEffect, useRef } from 'react';

/** Advance the display cursor only. The solver owns the sample times and dynamics. */
export function usePlayback(
  playing: boolean,
  cursor: number,
  end: number,
  rate: number,
  setCursor: (time: number) => void,
  setPlaying: (playing: boolean) => void
) {
  const position = useRef(cursor);
  useEffect(() => {
    position.current = cursor;
  }, [cursor]);

  useEffect(() => {
    if (!playing || end <= 0) return;
    let frame: number;
    let last = performance.now();
    let time = position.current;
    const tick = (now: number) => {
      // Limit expensive chart refreshes and avoid jumps after a background tab resumes.
      if (now - last >= 1000 / 30) {
        time = Math.min(end, time + Math.min(100, now - last) * rate / 1000);
        last = now;
        setCursor(time);
        if (time >= end) {
          setPlaying(false);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, end, rate, setCursor, setPlaying]);
}
