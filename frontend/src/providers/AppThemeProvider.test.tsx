import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '~/mocks/render';
import { AppThemeProvider } from './AppThemeProvider';

describe('AppThemeProvider', () => {
  beforeEach(() => {
    // EdificeThemeProvider points the favicon of index.html to the theme.
    const favicon = document.createElement('link');
    favicon.id = 'favicon';
    document.head.append(favicon);
  });

  afterEach(() => {
    document.getElementById('favicon')?.remove();
    document.documentElement.removeAttribute('data-product');
  });

  test('forces the edifice2d product theme', async () => {
    renderWithProviders(
      <AppThemeProvider>
        <p>Salles</p>
      </AppThemeProvider>,
    );

    expect(screen.getByText('Salles')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        'data-product',
        'edifice2d',
      ),
    );
  });
});
