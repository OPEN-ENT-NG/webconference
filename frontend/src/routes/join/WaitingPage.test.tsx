import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '~/mocks/render';
import { server } from '~/mocks/server';
import { routes } from '~/routes';
import { baseURL, roomsService } from '~/services/api/rooms.service';
import { JOIN_POLL_DELAY_MS } from '~/services/queries/rooms.queries';

const retryJoin = vi.spyOn(roomsService, 'retryJoin');

const renderWaitingPage = () =>
  renderWithProviders(
    <RouterProvider
      router={createMemoryRouter(routes, {
        initialEntries: ['/join/room-1/waiting'],
      })}
    />,
  );

beforeEach(() => {
  retryJoin.mockReset().mockReturnValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(() => {
  retryJoin.mockRestore();
});

describe('WaitingPage', () => {
  test('explains that the room is not open and joins it again on demand', async () => {
    const user = userEvent.setup();
    renderWaitingPage();

    expect(
      await screen.findByRole('heading', {
        name: "La salle n'est pas encore ouverte",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      "L'organisateur n'a pas encore démarré la séance. Gardez cette page ouverte : vous rejoindrez la séance dès son ouverture.",
    );
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Actualiser' }));

    expect(retryJoin).toHaveBeenCalledWith('room-1');
  });

  test('stops polling and offers to retry when the room cannot be checked', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let statusCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms/:id/join/status`, () => {
        statusCalls += 1;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    renderWaitingPage();

    expect(
      await screen.findByText(
        "L'ouverture de la salle n'a pas pu être vérifiée. Cliquez sur Actualiser pour réessayer.",
      ),
    ).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS * 2);

    expect(statusCalls).toBe(1);
    expect(retryJoin).not.toHaveBeenCalled();
  });

  test('joins again on demand after a failed check without polling again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let statusCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms/:id/join/status`, () => {
        statusCalls += 1;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    renderWaitingPage();

    await screen.findByText(
      "L'ouverture de la salle n'a pas pu être vérifiée. Cliquez sur Actualiser pour réessayer.",
    );
    await user.click(screen.getByRole('button', { name: 'Actualiser' }));
    await vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS * 2);

    expect(retryJoin).toHaveBeenCalledTimes(1);
    expect(retryJoin).toHaveBeenCalledWith('room-1');
    expect(statusCalls).toBe(1);
  });

  test('keeps polling a room that is not open yet without joining it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let statusCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms/:id/join/status`, () => {
        statusCalls += 1;
        return HttpResponse.json({ opened: false });
      }),
    );
    renderWaitingPage();

    await screen.findByRole('button', { name: 'Actualiser' });
    await vi.waitFor(() => expect(statusCalls).toBe(1));
    await vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS * 2);

    await vi.waitFor(() => expect(statusCalls).toBe(3));
    expect(retryJoin).not.toHaveBeenCalled();
  });

  test('joins the room as soon as its session opens', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let statusCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms/:id/join/status`, () => {
        statusCalls += 1;
        return HttpResponse.json({ opened: statusCalls > 1 });
      }),
    );
    renderWaitingPage();

    await screen.findByRole('button', { name: 'Actualiser' });
    await vi.waitFor(() => expect(statusCalls).toBe(1));
    expect(retryJoin).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(JOIN_POLL_DELAY_MS);

    await vi.waitFor(() => expect(retryJoin).toHaveBeenCalledWith('room-1'));
    expect(statusCalls).toBe(2);
  });
});
