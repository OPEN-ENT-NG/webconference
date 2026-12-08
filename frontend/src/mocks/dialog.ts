import { screen } from '@testing-library/react';
import { expect, vi } from 'vitest';

// A dialog leaves through a react-spring transition run on animation frames, which slow down when
// the whole suite runs at once: the default one-second wait is not always enough.
export const waitForDialogToClose = () =>
  vi.waitFor(
    () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    { timeout: 3000 },
  );
