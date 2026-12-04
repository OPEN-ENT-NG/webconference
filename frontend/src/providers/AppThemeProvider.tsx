import { EdificeThemeProvider } from '@edifice.io/react';
import { ReactNode } from 'react';

// The redesign follows the edifice2d mockups, whatever theme the platform configures.
export const AppThemeProvider = ({ children }: { children: ReactNode }) => (
  <EdificeThemeProvider defaultTheme="edifice2d">
    {children}
  </EdificeThemeProvider>
);
