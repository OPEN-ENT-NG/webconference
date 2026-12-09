import { Alert, AlertProps, Flex } from '@edifice.io/react';
import { ComponentPropsWithoutRef } from 'react';
import styles from './StatusScreen.module.css';

// A page that only tells where things stand (waiting, failure, no rooms): its content is centered,
// its texts and alerts take the full width of small screens and half of large ones.
export const StatusScreen = (props: ComponentPropsWithoutRef<'div'>) => (
  <Flex
    direction="column"
    align="center"
    gap="24"
    fill
    className={styles.screen}
    {...props}
  />
);

const StatusScreenText = (props: ComponentPropsWithoutRef<'p'>) => (
  <p className={styles.text} {...props} />
);

const StatusScreenAlert = (props: Omit<AlertProps, 'ref'>) => (
  <Alert className={styles.alert} {...props} />
);

StatusScreen.Text = StatusScreenText;
StatusScreen.Alert = StatusScreenAlert;
