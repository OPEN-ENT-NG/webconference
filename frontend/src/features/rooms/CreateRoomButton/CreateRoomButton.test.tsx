import { useEdificeClient } from '@edifice.io/react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ReactNode } from 'react';
import { useSortedRooms } from '~/hooks/useSortedRooms';
import { mockUserInfo } from '~/mocks/handlers';
import { renderWithRooms } from '~/mocks/render';
import { mockRoomRecord, mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { RoomsPage } from '~/routes/rooms/RoomsPage';
import { baseURL } from '~/services/api/rooms.service';
import { CreateRoomButton } from './CreateRoomButton';

const WhenLoaded = ({ children }: { children: ReactNode }) => {
  const { init } = useEdificeClient();
  const { isSuccess } = useSortedRooms();
  if (!init || !isSuccess) return null;
  return (
    <>
      <span>loaded</span>
      {children}
    </>
  );
};

describe('CreateRoomButton', () => {
  test('is offered to users who can create rooms and have some', async () => {
    renderWithRooms(<CreateRoomButton />);

    expect(
      await screen.findByRole('button', { name: 'Créer une salle' }),
    ).toBeInTheDocument();
  });

  test.each([
    ['without any room', [], mockUserInfo.authorizedActions],
    ['without the create right', mockRooms, []],
  ])('is hidden %s', async (_, rooms, authorizedActions) => {
    server.use(
      http.get(`${baseURL}/rooms`, () => HttpResponse.json(rooms)),
      http.get('/auth/oauth2/userinfo', () =>
        HttpResponse.json({ ...mockUserInfo, authorizedActions }),
      ),
    );
    renderWithRooms(
      <WhenLoaded>
        <CreateRoomButton />
      </WhenLoaded>,
    );

    expect(await screen.findByText('loaded')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Créer une salle' }),
    ).not.toBeInTheDocument();
  });

  test('selects the created room', async () => {
    const user = userEvent.setup();
    const createdRoom = { ...mockRooms[1], id: 'room-3', name: 'Zoom' };
    let created = false;
    server.use(
      http.post(`${baseURL}/rooms/:isPublic`, () => {
        created = true;
        return HttpResponse.json({ ...mockRoomRecord, id: 'room-3' });
      }),
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json(created ? [...mockRooms, createdRoom] : mockRooms),
      ),
    );
    renderWithRooms(
      <>
        <CreateRoomButton />
        <RoomsPage />
      </>,
    );

    await user.click(
      await screen.findByRole('button', { name: 'Créer une salle' }),
    );
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Nom de la salle/), 'Zoom');
    await user.click(within(dialog).getByRole('button', { name: 'Créer' }));

    expect(
      await screen.findByRole('region', { name: 'Zoom' }),
    ).toBeInTheDocument();
  });
});
