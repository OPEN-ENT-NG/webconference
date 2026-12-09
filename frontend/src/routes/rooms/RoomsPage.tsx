import { Alert, Grid, LoadingScreen } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { RoomDetails } from '~/features/rooms/RoomDetails/RoomDetails';
import {
  ROOM_LIST_TITLE_ID,
  RoomList,
} from '~/features/rooms/RoomList/RoomList';
import { RoomModals } from '~/features/rooms/RoomModals/RoomModals';
import { RoomsEmptyScreen } from '~/features/rooms/RoomsEmptyScreen/RoomsEmptyScreen';
import { useSelectedRoom } from '~/hooks/useSelectedRoom';
import { useSortedRooms } from '~/hooks/useSortedRooms';
import { Room } from '~/models/room';
import { useGetRoomRights } from '~/services/queries/rooms.queries';
import styles from './RoomsPage.module.css';
import { useFocusRoomsHeadingAfterDeletion } from './useFocusRoomsHeadingAfterDeletion';
import { useRevealRoomDetails } from './useRevealRoomDetails';

const RoomsLayout = ({ rooms }: { rooms: Room[] }) => {
  const { selectedRoom, selectRoom } = useSelectedRoom(rooms);
  const { detailsRef, selectAndReveal } = useRevealRoomDetails(selectRoom);

  return (
    <>
      <Grid data-testid="rooms-layout" className={styles.layout}>
        <Grid.Col
          sm="4"
          md="8"
          lg="3"
          xl="4"
          as="aside"
          data-testid="rooms-layout-list"
          aria-labelledby={ROOM_LIST_TITLE_ID}
          className={styles.list}
        >
          <RoomList
            rooms={rooms}
            selectedRoomId={selectedRoom.id}
            onSelect={selectAndReveal}
          />
        </Grid.Col>
        <Grid.Col
          sm="4"
          md="8"
          lg="5"
          xl="8"
          data-testid="rooms-layout-details"
        >
          <div ref={detailsRef}>
            <RoomDetails key={selectedRoom.id} room={selectedRoom} />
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
  useFocusRoomsHeadingAfterDeletion(rooms);
  // The room actions depend on the rights: shown before them, they would appear late or never.
  const { data: rights, isPending: isRightsPending } = useGetRoomRights();

  if (isPending || isRightsPending) return <LoadingScreen position={false} />;

  // Only a failed first load of the rooms or the rights gets here: a failed refetch keeps the data on screen.
  if (!rooms || !rights) {
    return (
      <Alert type="danger" className={styles.error}>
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
