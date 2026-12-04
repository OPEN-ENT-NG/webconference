import { RefObject, useEffect, useRef } from 'react';

// ModalBeta leaves the focus where it is when it closes, often on a button it has just removed.
export const useReturnFocus = (
  isOpen: boolean,
  returnFocusRef?: RefObject<HTMLElement>,
) => {
  const wasOpenRef = useRef(isOpen);

  useEffect(() => {
    if (wasOpenRef.current && !isOpen) returnFocusRef?.current?.focus();
    wasOpenRef.current = isOpen;
  }, [isOpen, returnFocusRef]);
};
