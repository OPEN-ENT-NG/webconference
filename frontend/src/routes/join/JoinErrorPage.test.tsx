import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { mockUserInfo } from '~/mocks/handlers';
import { renderWithProviders } from '~/mocks/render';
import { server } from '~/mocks/server';
import { routes } from '~/routes';
import { baseURL } from '~/services/api/rooms.service';

const renderErrorPage = (code: string) =>
  renderWithProviders(
    <RouterProvider
      router={createMemoryRouter(routes, {
        initialEntries: [`/join/room-1/error/${code}`],
      })}
    />,
  );

describe('JoinErrorPage', () => {
  test('explains that the school cannot host more users', async () => {
    renderErrorPage('tooManyUsers');

    expect(
      await screen.findByRole('heading', {
        name: "Oups ! Votre établissement ne peut accueillir plus d'utilisateurs.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Il semblerait que trop d'utilisateurs soient connectés en simultané. Essayez de revenir plus tard.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('explains that the school cannot host more sessions', async () => {
    renderErrorPage('tooManySessions');

    expect(
      await screen.findByRole('heading', {
        name: 'Oups ! Votre établissement ne peut accueillir plus de salles.',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('lists the open rooms of the school with a link to write to their owners', async () => {
    let requestedRoomId: string | undefined;
    server.use(
      http.get(`${baseURL}/rooms/:id/structure/opened-rooms`, ({ params }) => {
        requestedRoomId = params.id as string;
        return HttpResponse.json([
          {
            id: 'e5f6g7h8',
            displayName: 'Marie Durand',
            roomName: 'Cours de maths',
          },
        ]);
      }),
    );
    renderErrorPage('tooManySessionsPerStructure');

    expect(
      await screen.findByRole('heading', {
        name: 'Oups ! Votre établissement a atteint son nombre maximum de salles.',
      }),
    ).toBeInTheDocument();
    const section = await screen.findByRole('region', {
      name: 'Salle(s) ouverte(s)',
    });
    const [, row] = within(section).getAllByRole('row');
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Marie Durand', 'Cours de maths', 'Envoyer un message']);
    expect(
      within(row).getByRole('link', {
        name: 'Envoyer un message à Marie Durand',
      }),
    ).toHaveAttribute(
      'href',
      '/conversation/conversation#/write-mail/e5f6g7h8/User',
    );
    expect(requestedRoomId).toBe('room-1');
  });

  test('lists the open rooms without links for users without the messaging app', async () => {
    server.use(
      http.get('/auth/oauth2/userinfo', () =>
        HttpResponse.json({ ...mockUserInfo, authorizedActions: [] }),
      ),
    );
    renderErrorPage('tooManySessionsPerStructure');

    const section = await screen.findByRole('region', {
      name: 'Salle(s) ouverte(s)',
    });
    expect(within(section).getByText('Paul Martin')).toBeInTheDocument();
    expect(within(section).queryByRole('link')).not.toBeInTheDocument();
  });

  test('keeps the explanation when the open rooms cannot be loaded', async () => {
    server.use(
      http.get(
        `${baseURL}/rooms/:id/structure/opened-rooms`,
        () => new HttpResponse(null, { status: 403 }),
      ),
    );
    renderErrorPage('tooManySessionsPerStructure');

    expect(
      await screen.findByText(
        "Les salles ouvertes de votre établissement n'ont pas pu être chargées.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Oups ! Votre établissement a atteint son nombre maximum de salles.',
      }),
    ).toBeInTheDocument();
  });

  test('shows the error page for an unknown code', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    renderErrorPage('unknown');

    expect(
      await screen.findByRole('heading', { name: 'oops' }),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
