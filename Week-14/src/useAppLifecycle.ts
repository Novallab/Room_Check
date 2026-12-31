import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

/**
 * APP LIFECYCLE (Task 03) — pola: subscribe → receive → respond → cleanup.
 *
 * - Subscribe : AppState.addEventListener('change', handler)
 * - Receive   : handler menerima `nextState` ('active' | 'inactive' | 'background')
 * - Respond   : onForeground / onBackground (dipakai App untuk refresh data & menjeda sensor)
 * - Cleanup   : subscription.remove() pada return useEffect → tidak ada listener ganda
 */
export type LifecycleEvent = { id: number; from: AppStateStatus; to: AppStateStatus; at: string };

let activeListeners = 0; // dipakai monitor di Pengaturan untuk membuktikan cleanup berjalan
const currentAppState = (): AppStateStatus => (AppState.currentState ?? 'active') as AppStateStatus;

export const getActiveListenerCount = () => activeListeners;

export function useAppLifecycle(opts: {
  onForeground?: (info: { awayMs: number }) => void;
  onBackground?: () => void;
}) {
  const [appState, setAppState] = useState<AppStateStatus>(currentAppState);
  const [log, setLog] = useState<LifecycleEvent[]>([]);
  const prev = useRef<AppStateStatus>(currentAppState());
  const backgroundAt = useRef<number | null>(null);
  const seq = useRef(0);
  const cb = useRef(opts);
  cb.current = opts; // selalu pakai callback terbaru tanpa memasang ulang listener

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const from = prev.current;
      if (next === from) return;
      prev.current = next;
      setAppState(next);
      setLog((l) => [{ id: ++seq.current, from, to: next, at: new Date().toLocaleTimeString('id-ID') }, ...l].slice(0, 15));

      if (next === 'background') {
        backgroundAt.current = Date.now();
        cb.current.onBackground?.();
      } else if (next === 'active' && from !== 'active') {
        const awayMs = backgroundAt.current ? Date.now() - backgroundAt.current : 0;
        backgroundAt.current = null;
        cb.current.onForeground?.({ awayMs });
      }
    });
    activeListeners += 1;

    return () => {
      subscription.remove(); // cleanup: lepas listener saat komponen unmount
      activeListeners -= 1;
    };
  }, []);

  return { appState, log, isActive: appState === 'active' };
}
