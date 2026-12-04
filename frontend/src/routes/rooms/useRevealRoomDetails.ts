import { useBreakpoint } from '@edifice.io/react';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { ROOM_DETAILS_TITLE_ID } from '~/features/rooms/RoomDetails/RoomDetails';

const getScrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';

// Below the list on small screens, the details of the chosen room would stay out of sight and out of reach.
export const useRevealRoomDetails = (selectRoom: (roomId: string) => void) => {
  const { lg } = useBreakpoint();
  const detailsRef = useRef<HTMLDivElement>(null);

  const selectAndReveal = (roomId: string) => {
    if (lg) {
      selectRoom(roomId);
      return;
    }
    // The heading must name the chosen room before it gets the focus.
    flushSync(() => selectRoom(roomId));
    // nearest keeps the room cards above in sight when the details are already on screen.
    detailsRef.current?.scrollIntoView({
      behavior: getScrollBehavior(),
      block: 'nearest',
    });
    document
      .getElementById(ROOM_DETAILS_TITLE_ID)
      ?.focus({ preventScroll: true });
  };

  return { detailsRef, selectAndReveal };
};
