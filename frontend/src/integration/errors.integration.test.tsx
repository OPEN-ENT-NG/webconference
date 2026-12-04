import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { stubJoinWindow, stubLocationReplace } from './browser';
import {
  findAlert,
  findRoomButton,
  findRoomDetails,
  renderApp,
} from './renderApp';
import { mockRoomsApi } from './roomsApi';

const ROOMS_ERROR =
  "Les salles n'ont pas pu être chargées. Veuillez rafraîchir la page.";

const failWith = (status: number) => () => new HttpResponse(null, { status });

// The platform redirects a request without session to its login page, which the
// browser follows: the session request gets that HTML page instead of the user.
const answerWithLoginPage = () =>
  server.use(
    http.get('/auth/oauth2/userinfo', () =>
      HttpResponse.html('<!DOCTYPE html><html><body>Connexion</body></html>'),
    ),
  );

describe('Errors', () => {
  test('explains that the rooms could not be loaded', async () => {
    mockRoomsApi();
    server.use(http.get(`${baseURL}/rooms`, failWith(500)));
    renderApp();

    expect(await findAlert(ROOMS_ERROR)).toHaveClass('alert-danger');
    expect(
      screen.queryByRole('list', { name: /^Mes salles/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
  });

  test('explains that the rooms could not be loaded without their rights', async () => {
    mockRoomsApi();
    server.use(http.get(`${baseURL}/rooms/rights/all`, failWith(500)));
    renderApp();

    expect(await screen.findByText(ROOMS_ERROR)).toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: /^Mes salles/ }),
    ).not.toBeInTheDocument();
  });

  test('closes the session window when the session cannot be started', async () => {
    const { joinWindow } = stubJoinWindow();
    mockRoomsApi();
    server.use(http.get(`${baseURL}/rooms/:id/running`, failWith(500)));
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));
    const details = await findRoomDetails('Réunion parents-professeurs');
    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    const toast = await findAlert(
      "La séance n'a pas pu être démarrée. Veuillez réessayer.",
    );
    expect(toast).toHaveClass('alert-danger');
    expect(toast).toHaveClass('is-dismissible');
    expect(joinWindow.close).toHaveBeenCalled();
    expect(joinWindow.location.href).toBe('');
    expect(within(details).getByText('Séance non lancée')).toBeInTheDocument();
    expect(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    ).toBeEnabled();
  });

  test('explains that the browser blocked the session window', async () => {
    const { open } = stubJoinWindow();
    open.mockReturnValue(null);
    const api = mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));
    const details = await findRoomDetails('Réunion parents-professeurs');
    await user.click(
      within(details).getByRole('button', { name: 'Démarrer la séance' }),
    );

    expect(
      await findAlert(
        'Le navigateur a bloqué la fenêtre de la séance. Autorisez les fenêtres pour ce site, puis réessayez.',
      ),
    ).toHaveClass('alert-danger');
    expect(within(details).getByText('Séance non lancée')).toBeInTheDocument();
    expect(api.requests.map(({ path }) => path)).not.toContain(
      '/webconference/rooms/room-2/running',
    );
  });

  test('reports a session that cannot be ended and keeps it running', async () => {
    mockRoomsApi();
    server.use(http.post(`${baseURL}/rooms/:id/end`, failWith(500)));
    const { user } = renderApp();

    const details = await findRoomDetails('Conseil de classe');
    await user.click(
      within(details).getByRole('button', { name: 'Terminer la séance' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Terminer la séance ?',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Terminer la séance' }),
    );

    expect(
      await findAlert(
        'Une erreur est survenue lors de la fermeture de la salle. Veuillez rafraichir la page et réessayer.',
      ),
    ).toHaveClass('alert-danger');
    expect(within(details).getByText('Séance en cours')).toBeInTheDocument();
  });

  test('sends a logged-out user to the login page', async () => {
    const replace = stubLocationReplace();
    mockRoomsApi();
    answerWithLoginPage();
    renderApp();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/auth/login'));
    expect(
      screen.queryByRole('list', { name: /^Mes salles/ }),
    ).not.toBeInTheDocument();
  });

  test('sends the user to the login page when the session expires on the join window', async () => {
    const replace = stubLocationReplace();
    answerWithLoginPage();
    renderApp('/join/room-1/waiting');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/auth/login'));
    expect(
      screen.queryByRole('heading', {
        name: "La salle n'est pas encore ouverte",
      }),
    ).not.toBeInTheDocument();
  });
});
