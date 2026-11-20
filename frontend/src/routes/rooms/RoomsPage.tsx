import { Alert, Grid, LoadingScreen, useBreakpoint } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomDetails } from '~/features/rooms/RoomDetails/RoomDetails';
import { RoomList } from '~/features/rooms/RoomList/RoomList';
import { RoomModals } from '~/features/rooms/RoomModals/RoomModals';
import { RoomsEmptyScreen } from '~/features/rooms/RoomsEmptyScreen/RoomsEmptyScreen';
import { useSelectedRoom } from '~/hooks/useSelectedRoom';
import { useSortedRooms } from '~/hooks/useSortedRooms';
import { Room } from '~/models/room';

const RoomsLayout = ({ rooms }: { rooms: Room[] }) => {
  const { lg } = useBreakpoint();
  const { selectedRoom, selectRoom } = useSelectedRoom(rooms);

  return (
    <>
      <Grid className="flex-grow-1">
        <Grid.Col
          sm="4"
          md="8"
          lg="3"
          xl="4"
          as="aside"
          className={lg ? 'border-end py-24 pe-24' : 'border-top py-24'}
        >
          <RoomList
            rooms={rooms}
            selectedRoomId={selectedRoom.id}
            onSelect={selectRoom}
          />
        </Grid.Col>
        {/* On small screens the selected room comes first, above the list. */}
        <Grid.Col
          sm="4"
          md="8"
          lg="5"
          xl="8"
          className="order-first order-lg-0"
        >
          <RoomDetails room={selectedRoom} />
        </Grid.Col>
      </Grid>
      <RoomModals selectedRoom={selectedRoom} />
    </>
  );
};

export const RoomsPage = () => {
  const { t } = useTranslation('webconference');
  const { data: rooms, isPending, isError } = useSortedRooms();

  if (isPending) return <LoadingScreen position={false} />;

  if (isError) {
    return (
      <Alert type="danger" className="my-24">
        {t('webconference.rooms.error')}
      </Alert>
    );
  }

  if (rooms.length === 0) {
    return (
      <>
        <RoomsEmptyScreen />
        <RoomModals />
      </>
    );
  }

  return <RoomsLayout rooms={rooms} />;
};
