import { FormEvent, useEffect, useRef, useState } from 'react';

const POLL_DELAY_MS = 10_000;

type GuestLinkStatus = { state: 'waiting' | 'open' | 'expired' };

// The form only goes to the server once the session is open: until then, the guest waits here and
// the link status is checked again every few seconds.
export const useGuestJoin = (token: string, initiallyWaiting: boolean) => {
  const formRef = useRef<HTMLFormElement>(null);
  const pollTimer = useRef<number>();
  const [isWaiting, setIsWaiting] = useState(initiallyWaiting);
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => () => window.clearTimeout(pollTimer.current), []);

  const joinWhenOpen = async () => {
    try {
      const response = await fetch(
        new URL(`/webconference/pub/${token}/status`, window.location.origin),
        { cache: 'no-store' },
      );
      if (!response.ok) throw new Error(`Guest link status ${response.status}`);
      const { state } = (await response.json()) as GuestLinkStatus;
      if (state === 'open') {
        formRef.current?.submit();
        return;
      }
      if (state === 'expired') {
        window.location.reload();
        return;
      }
      setIsWaiting(true);
    } catch {
      // A failed check is tried again at the next poll.
    }
    pollTimer.current = window.setTimeout(joinWhenOpen, POLL_DELAY_MS);
  };

  // The browser validates the name before this event fires.
  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsJoining(true);
    joinWhenOpen();
  };

  return { formRef, isWaiting, isJoining, join };
};
