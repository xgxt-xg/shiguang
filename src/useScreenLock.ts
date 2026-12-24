import { useEffect, useState } from "react";
export function useScreenLock(enabled: boolean) {
  const [lit, set] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let lock: WakeLockSentinel | undefined,
      request = 0;
    const release = () => {
      request++;
      const prior = lock;
      lock = undefined;
      set(false);
      if (prior)
        void Promise.resolve()
          .then(() => prior.release())
          .catch(() => {});
    };
    async function acquire() {
      if (document.visibilityState !== "visible") {
        release();
        return;
      }
      if (lock && !lock.released) return;
      const id = ++request;
      try {
        const ticket = await navigator.wakeLock?.request("screen");
        if (!ticket) return;
        if (id !== request) {
          await ticket.release();
          return;
        }
        lock = ticket;
        ticket.addEventListener?.(
          "release",
          () => {
            if (lock === ticket) {
              lock = undefined;
              set(false);
            }
          },
          { once: true },
        );
        set(!ticket.released);
      } catch {
        /* Optional on battery saver and unsupported browsers. */
      }
    }
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      document.removeEventListener("visibilitychange", acquire);
      release();
    };
  }, [enabled]);
  return lit;
}
