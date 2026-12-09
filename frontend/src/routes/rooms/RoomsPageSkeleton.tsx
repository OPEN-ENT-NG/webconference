import { Grid } from '@edifice.io/react';
import { LoadingLabel } from '~/components/LoadingLabel/LoadingLabel';
import { RoomDetailsSkeleton } from '~/features/rooms/RoomDetails/RoomDetailsSkeleton';
import { RoomListSkeleton } from '~/features/rooms/RoomList/RoomListSkeleton';
import { DETAILS_COLUMN, LIST_COLUMN } from './roomsColumns';
import styles from './RoomsPage.module.css';

export const RoomsPageSkeleton = () => (
  <Grid
    data-testid="rooms-page-skeleton"
    role="status"
    aria-busy="true"
    className={styles.layout}
  >
    <LoadingLabel />
    <Grid.Col {...LIST_COLUMN} className={styles.list}>
      <RoomListSkeleton />
    </Grid.Col>
    <Grid.Col {...DETAILS_COLUMN}>
      <RoomDetailsSkeleton />
    </Grid.Col>
  </Grid>
);
