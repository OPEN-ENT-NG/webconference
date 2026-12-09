// Before the components: their CSS modules come after the framework styles and win at equal
// specificity.
import '@edifice.io/bootstrap/dist/index.css';
import './styles/edifice2d/index.css';

import React from 'react';

import { createRoot } from 'react-dom/client';

import { RouterProvider } from 'react-router-dom';
import './i18n';
import { Providers } from './providers';
import { AppThemeProvider } from './providers/AppThemeProvider';
import { router } from './routes';

const rootElement = document.getElementById('root');
const root = createRoot(rootElement!);

if (import.meta.env.DEV) {
  import('@axe-core/react').then((axe) => {
    axe.default(React, root, 1000);
  });
}

root.render(
  <Providers>
    <AppThemeProvider>
      <RouterProvider router={router()} />
    </AppThemeProvider>
  </Providers>,
);
