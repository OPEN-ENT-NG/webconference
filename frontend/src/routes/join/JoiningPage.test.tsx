import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { holdRequest } from '~/mocks/hold';
import { mockJoinUrl } from '~/mocks/rooms';
import { renderWithProviders } from '~/mocks/render';
import { server } from '~/mocks/server';
import { routes } from '~/routes';
import { baseURL, roomsService } from '~/services/api/rooms.service';

const openJoinTarget = vi.spyOn(roomsService, 'openJoinTarget');

const renderJoiningPage = () =>
  renderWithProviders(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/join/room-1'] })}
    />,
  );

const recordJoins = () => {
  const joins: string[] = [];
  const onRequest = ({ request }: { request: Request }) => {
    const { pathname } = new URL(request.url);
    if (request.method === 'POST' && pathname.endsWith('/join')) {
      joins.push(pathname);
    }
  };
  server.events.on('request:start', onRequest);
  onTestFinished(() => {
    server.events.removeListener('request:start', onRequest);
  });
  return joins;
};

beforeEach(() => {
  openJoinTarget.mockReset().mockReturnValue(undefined);
});

afterAll(() => {
  openJoinTarget.mockRestore();
});

describe('JoiningPage', () => {
  test('joins the room once and opens the address the server answers', async () => {
    const joins = recordJoins();
    renderJoiningPage();

    await vi.waitFor(() => expect(openJoinTarget).toHaveBeenCalledTimes(1));
    expect(openJoinTarget.mock.calls[0][0]).toStrictEqual({ url: mockJoinUrl });
    expect(joins).toEqual(['/webconference/rooms/room-1/join']);
    expect(screen.queryByTestId('joining-page')).not.toBeInTheDocument();
  });

  test('stands a skeleton in for the page while the room is joined', async () => {
    const release = holdRequest('post', `${baseURL}/rooms/:id/join`);
    renderJoiningPage();

    const skeleton = await screen.findByRole('status');
    expect(skeleton).toHaveAttribute('aria-busy', 'true');
    expect(skeleton).toHaveTextContent('Chargement en cours…');
    expect(openJoinTarget).not.toHaveBeenCalled();

    release();
    await vi.waitFor(() => expect(openJoinTarget).toHaveBeenCalledTimes(1));
  });

  test('offers to try again when the room cannot be joined', async () => {
    const user = userEvent.setup();
    let joinCalls = 0;
    server.use(
      http.post(`${baseURL}/rooms/:id/join`, () => {
        joinCalls += 1;
        return joinCalls === 1
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({ url: mockJoinUrl });
      }),
    );
    renderJoiningPage();

    expect(
      await screen.findByText(
        "La salle n'a pas pu être rejointe. Veuillez réessayer.",
      ),
    ).toBeInTheDocument();
    expect(openJoinTarget).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    await vi.waitFor(() => expect(openJoinTarget).toHaveBeenCalledTimes(1));
    expect(joinCalls).toBe(2);
  });
});
