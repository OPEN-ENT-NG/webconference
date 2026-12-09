import { Card, Skeleton } from '@edifice.io/react';
import styles from './RoomCard.module.css';

type RoomCardSkeletonProps = {
  nameWidth: string;
  structureWidth?: string;
};

export const RoomCardSkeleton = ({
  nameWidth,
  structureWidth,
}: RoomCardSkeletonProps) => (
  <Card isSelectable={false} isClickable={false}>
    <Card.Body space="8">
      <Skeleton variant="block" className={styles.iconSkeleton} />
      <div className={styles.content}>
        <Skeleton className={styles.nameSkeleton} width={nameWidth} />
        {structureWidth && (
          <Skeleton
            data-testid="room-card-skeleton-structure"
            className={styles.subtitleSkeleton}
            width={structureWidth}
          />
        )}
      </div>
    </Card.Body>
  </Card>
);
