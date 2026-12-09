import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { mockUserInfo } from '~/mocks/handlers';
import { holdRequest } from '~/mocks/hold';
import { renderWithProviders } from '~/mocks/render';
import { server } from '~/mocks/server';
import { routes } from '~/routes';
import { baseURL } from '~/services/api/rooms.service';
import { joinErrorLoader } from './JoinErrorPage';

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
        name: 'Trop de séances ouvertes dans votre établissement',
      }),
    ).toBeInTheDocument();
    const section = await screen.findByRole('region', {
      name: 'Salle(s) ouverte(s)',
      busy: false,
    });
    const [header, row] = within(section).getAllByRole('row');
    expect(
      within(header)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Organisateur', 'Salle', 'Envoyer un message']);
    const [organizer, room] = within(row).getAllByRole('cell');
    expect(organizer).toHaveTextContent('Marie Durand');
    expect(room).toHaveTextContent('Cours de maths');
    // The name starts with the visible "Écrire" and adds the hidden recipient.
    const link = within(row).getByRole('link', {
      name: 'Écrire à Marie Durand',
    });
    expect(link).toHaveAttribute(
      'href',
      '/conversation/conversation#/write-mail/e5f6g7h8/User',
    );
    expect(link).not.toHaveAttribute('aria-label');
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
      busy: false,
    });
    expect(within(section).getByText('Paul Martin')).toBeInTheDocument();
    expect(within(section).queryByRole('link')).not.toBeInTheDocument();
  });

  test('stands skeleton rows in for the open rooms while they load', async () => {
    const release = holdRequest(
      'get',
      `${baseURL}/rooms/:id/structure/opened-rooms`,
    );
    renderErrorPage('tooManySessionsPerStructure');

    const section = await screen.findByRole('region', {
      name: 'Salle(s) ouverte(s)',
      busy: true,
    });
    expect(within(section).getByRole('status')).toHaveTextContent(
      'Chargement en cours…',
    );
    expect(within(section).getAllByRole('columnheader')).toHaveLength(3);

    release();
    expect(await within(section).findByText('Paul Martin')).toBeInTheDocument();
    expect(section).toHaveAttribute('aria-busy', 'false');
    expect(within(section).queryByRole('status')).not.toBeInTheDocument();
  });

  test('lists no open room when the school has none left', async () => {
    let isListRequested = false;
    server.use(
      http.get(`${baseURL}/rooms/:id/structure/opened-rooms`, () => {
        isListRequested = true;
        return HttpResponse.json([]);
      }),
    );
    renderErrorPage('tooManySessionsPerStructure');

    expect(
      await screen.findByRole('heading', {
        name: 'Trop de séances ouvertes dans votre établissement',
      }),
    ).toBeInTheDocument();
    await vi.waitFor(() => expect(isListRequested).toBe(true));
    await vi.waitFor(() =>
      expect(
        screen.queryByRole('region', { name: 'Salle(s) ouverte(s)' }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByText(
        "Les salles ouvertes de votre établissement n'ont pas pu être chargées.",
      ),
    ).not.toBeInTheDocument();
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
        name: 'Trop de séances ouvertes dans votre établissement',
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

describe('joinErrorLoader', () => {
  test('answers a not found page without an error code', () => {
    let thrown: unknown;
    try {
      joinErrorLoader({
        params: { id: 'room-1' },
        request: new Request('http://localhost/join/room-1/error'),
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(404);
  });
});
