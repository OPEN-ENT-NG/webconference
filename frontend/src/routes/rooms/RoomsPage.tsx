import { Alert, Grid, LoadingScreen, useBreakpoint } from '@edifice.io/react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { RoomDetails } from '~/features/rooms/RoomDetails/RoomDetails';
import { RoomList } from '~/features/rooms/RoomList/RoomList';
import { RoomModals } from '~/features/rooms/RoomModals/RoomModals';
import { RoomsEmptyScreen } from '~/features/rooms/RoomsEmptyScreen/RoomsEmptyScreen';
import { useSelectedRoom } from '~/hooks/useSelectedRoom';
import { useSortedRooms } from '~/hooks/useSortedRooms';
import { Room } from '~/models/room';
import { useGetRoomRights } from '~/services/queries/rooms.queries';

const RoomsLayout = ({ rooms }: { rooms: Room[] }) => {
  const { lg } = useBreakpoint();
  const { selectedRoom, selectRoom } = useSelectedRoom(rooms);
  const detailsRef = useRef<HTMLDivElement>(null);

  // Below the list on small screens, the details of the chosen room would stay out of sight.
  const handleSelect = (roomId: string) => {
    selectRoom(roomId);
    if (!lg) {
      detailsRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <>
      {/* Stacked, the list's row would take the free height and leave a gap above the details. */}
      <Grid className={lg ? 'flex-grow-1' : undefined}>
        <Grid.Col
          sm="4"
          md="8"
          lg="3"
          xl="4"
          as="aside"
          className={lg ? 'border-end py-24 pe-24' : 'pt-24'}
        >
          <RoomList
            rooms={rooms}
            selectedRoomId={selectedRoom.id}
            onSelect={handleSelect}
          />
        </Grid.Col>
        <Grid.Col
          sm="4"
          md="8"
          lg="5"
          xl="8"
          className={lg ? undefined : 'border-top'}
        >
          <div ref={detailsRef}>
            <RoomDetails room={selectedRoom} />
          </div>
        </Grid.Col>
      </Grid>
      <RoomModals selectedRoom={selectedRoom} />
    </>
  );
};

export const RoomsPage = () => {
  const { t } = useTranslation('webconference');
  const { data: rooms, isPending } = useSortedRooms();
  // The room actions depend on the rights: shown before them, they would appear late or never.
  const { data: rights, isPending: isRightsPending } = useGetRoomRights();

  if (isPending || isRightsPending) return <LoadingScreen position={false} />;

  // A failed refetch keeps the rooms already loaded on screen.
  if (!rooms || !rights) {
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
