import { ModalBetaSize, useBreakpoint } from '@edifice.io/react';

// On phones every modal of the mockup keeps the 16px padding of the s size, whatever its desktop size.
export const useModalSize = (size: ModalBetaSize): ModalBetaSize => {
  const { md } = useBreakpoint();
  return md ? size : 's';
};
