import { Card, Skeleton } from '@edifice.io/react';
import styles from './RoomCard.module.css';

export const RoomCardSkeleton = ({ nameWidth }: { nameWidth: string }) => (
  <Card isSelectable={false} isClickable={false}>
    <Card.Body space="8">
      <Skeleton variant="block" className={styles.iconSkeleton} />
      <div className={styles.content}>
        <Skeleton className={styles.nameSkeleton} width={nameWidth} />
      </div>
    </Card.Body>
  </Card>
);
