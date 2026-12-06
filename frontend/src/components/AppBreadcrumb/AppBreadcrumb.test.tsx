import { screen } from '@testing-library/react';
import { renderWithProviders } from '~/mocks/render';
import { AppBreadcrumb } from './AppBreadcrumb';

const findAppIcon = async () =>
  (await screen.findByRole('link', { name: 'Visioconférence' }))
    .firstElementChild;

describe('AppBreadcrumb', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('links the app icon to the home of the app, next to its name', async () => {
    renderWithProviders(<AppBreadcrumb />);

    expect(
      await screen.findByRole('link', { name: 'Visioconférence' }),
    ).toHaveAttribute('href', '/webconference');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Visioconférence' }),
    ).toHaveClass('h3');
    expect(await findAppIcon()).toHaveStyle({ width: '40px' });
  });

  test('keeps the app name next to a smaller icon on small screens', async () => {
    vi.stubGlobal('innerWidth', 375);
    renderWithProviders(<AppBreadcrumb />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Visioconférence' }),
    ).toHaveClass('h4');
    expect(await findAppIcon()).toHaveStyle({ width: '32px' });
  });
});
