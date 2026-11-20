import { EdificeThemeContext, useToast } from '@edifice.io/react';
import { RenderOptions, render } from '@testing-library/react';
import { ReactElement, ReactNode } from 'react';
import { RoomsProvider } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { Providers } from '~/providers';

// EdificeThemeProvider needs the #favicon element of index.html, absent from jsdom.
const themeContextValue = { theme: undefined };

// Layout renders the toaster in the application.
const Toaster = () => useToast().renderToaster();

export const wrapper = ({ children }: { children: ReactNode }) => (
  <Providers>
    <EdificeThemeContext.Provider value={themeContextValue}>
      {children}
    </EdificeThemeContext.Provider>
  </Providers>
);

export const renderWithProviders = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) => render(ui, { wrapper, ...options });

export const renderWithRooms = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) =>
  renderWithProviders(
    <RoomsProvider>
      {ui}
      <Toaster />
    </RoomsProvider>,
    options,
  );
