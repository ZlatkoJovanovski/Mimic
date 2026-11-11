import { useEffect, useRef } from 'react';

/**
 * Save `value` shortly after it stops changing (default 500 ms). A change that is still waiting when
 * the screen closes is saved straight away. Nothing is saved for the value the screen started with.
 */
export function useAutosave<T>(value: T, onSave: (value: T) => void, delayMs = 500): void {
  const save = useRef(onSave);
  const latest = useRef(value);
  const saved = useRef(JSON.stringify(value));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    save.current = onSave;
  });

  useEffect(() => {
    latest.current = value;
    const key = JSON.stringify(value);
    // A change that was undone before saving needs no save at all.
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (key === saved.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      saved.current = key;
      save.current(value);
    }, delayMs);
  }, [value, delayMs]);

  useEffect(
    () => () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      timer.current = null;
      if (JSON.stringify(latest.current) !== saved.current) save.current(latest.current);
    },
    [],
  );
}
