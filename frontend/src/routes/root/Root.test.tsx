import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { mockUserInfo } from '~/mocks/handlers';
import { holdRequest } from '~/mocks/hold';
import { renderWithProviders } from '~/mocks/render';
import { server } from '~/mocks/server';
import { routes } from '~/routes';
import { baseURL } from '~/services/api/rooms.service';

const renderRoot = () =>
  renderWithProviders(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/'] })}
    />,
  );

describe('Root route', () => {
  test('shows the app header over a skeleton of the rooms until the session loads', async () => {
    const release = holdRequest('get', '/auth/oauth2/userinfo');
    renderRoot();

    expect(
      await screen.findByRole('heading', { name: 'Visioconférence' }),
    ).toBeInTheDocument();
    const skeleton = screen.getByRole('status');
    expect(skeleton).toHaveTextContent('Chargement en cours…');

    release();
    expect(
      await screen.findByRole('region', { name: 'Conseil de classe' }),
    ).toBeInTheDocument();
    expect(skeleton).not.toBeInTheDocument();
  });

  test('shows the application header in the page once the client is initialised', async () => {
    renderRoot();

    const header = await screen.findByTestId('root-header');
    expect(
      within(header).getByRole('heading', { name: 'Visioconférence' }),
    ).toBeInTheDocument();
  });

  test('offers to create a room from the header next to the rooms', async () => {
    renderRoot();

    expect(
      await screen.findByRole('region', { name: 'Conseil de classe' }),
    ).toBeInTheDocument();
    const createButtons = screen.getAllByRole('button', {
      name: 'Créer une salle',
    });
    expect(createButtons).toHaveLength(1);
    expect(createButtons[0]).toHaveClass('btn-beta--outline');
  });

  test('offers no room creation without the create right', async () => {
    server.use(
      http.get('/auth/oauth2/userinfo', () =>
        HttpResponse.json({ ...mockUserInfo, authorizedActions: [] }),
      ),
    );
    renderRoot();

    // The session actions show that the user is known.
    const details = await screen.findByRole('region', {
      name: 'Conseil de classe',
    });
    expect(
      await within(details).findByRole('button', { name: 'Rejoindre' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
  });

  test('leaves the room creation to the empty screen', async () => {
    server.use(http.get(`${baseURL}/rooms`, () => HttpResponse.json([])));
    renderRoot();

    const emptyState = (
      await screen.findByRole('heading', {
        name: 'Aucune salle pour le moment',
      })
    ).parentElement!;
    const createButton = await within(emptyState).findByRole('button', {
      name: 'Créer une salle',
    });
    expect(createButton).not.toHaveClass('btn-beta--outline');
    expect(createButton).not.toHaveClass('btn-beta--ghost');
    expect(
      screen.getAllByRole('button', { name: 'Créer une salle' }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole('list', { name: /Mes salles/ }),
    ).not.toBeInTheDocument();
  });
});
