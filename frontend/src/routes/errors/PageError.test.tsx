import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '~/mocks/render';
import { routes } from '~/routes';

const UNKNOWN_PAGE = '/join/room-1/error/unknown';

const renderHistory = (entries: string[]) =>
  renderWithProviders(
    <RouterProvider
      router={createMemoryRouter(routes, {
        initialEntries: entries,
        initialIndex: entries.length - 1,
      })}
    />,
  );

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PageError', () => {
  test('logs the error of the route', async () => {
    renderHistory([UNKNOWN_PAGE]);

    expect(await screen.findByTestId('page-error')).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith(
      expect.objectContaining({ status: 404 }),
    );
  });

  test('goes back to the previous page', async () => {
    const user = userEvent.setup();
    vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
    renderHistory(['/join/room-1/waiting', UNKNOWN_PAGE]);

    await user.click(await screen.findByTestId('page-error-back'));

    expect(
      await screen.findByRole('heading', {
        name: "La salle n'est pas encore ouverte",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('page-error')).not.toBeInTheDocument();
  });

  test('goes to the rooms in a window without previous page', async () => {
    const user = userEvent.setup();
    renderHistory([UNKNOWN_PAGE]);

    await user.click(await screen.findByTestId('page-error-back'));

    expect(
      await screen.findByRole('list', { name: /^Mes salles/ }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('page-error')).not.toBeInTheDocument();
  });
});
