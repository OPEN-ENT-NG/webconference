import { Flex, Skeleton } from '@edifice.io/react';
import { ButtonBetaSkeleton } from '~/components/ButtonBetaSkeleton/ButtonBetaSkeleton';
import styles from './CopyLinkField.module.css';

export const CopyLinkFieldSkeleton = () => (
  <Flex direction="column" gap="4">
    <Skeleton className={styles.labelSkeleton} />
    <div className={styles.row}>
      <Skeleton variant="block" className={styles.inputSkeleton} />
      <ButtonBetaSkeleton className={styles.copySkeleton} />
    </div>
  </Flex>
);
