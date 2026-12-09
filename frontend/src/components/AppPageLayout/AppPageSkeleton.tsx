import { Flex } from '@edifice.io/react';
import { ReactNode } from 'react';
import { AppPageHeader } from '~/components/AppPageHeader/AppPageHeader';
import styles from './AppPageLayout.module.css';

// The page before the session loads. PageLayout waits for it: its header would count the unread
// messages of a user it does not know yet, from the wrong messaging. The app header needs no
// session and shows already.
export const AppPageSkeleton = ({ children }: { children: ReactNode }) => (
  <Flex direction="column" className={styles.skeleton}>
    <Flex direction="column" fill className={styles.sheet}>
      <AppPageHeader />
      {children}
    </Flex>
  </Flex>
);
