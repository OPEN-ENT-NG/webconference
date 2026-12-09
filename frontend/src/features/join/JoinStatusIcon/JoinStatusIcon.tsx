import { Flex } from '@edifice.io/react';
import { ComponentType, SVGProps } from 'react';
import styles from './JoinStatusIcon.module.css';

const ICON_SIZE = 40;

type JoinStatusIconProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

// The framework has no round icon badge.
export const JoinStatusIcon = ({ icon: Icon }: JoinStatusIconProps) => (
  <Flex
    data-testid="join-status-icon"
    align="center"
    justify="center"
    className={styles.badge}
  >
    <Icon width={ICON_SIZE} height={ICON_SIZE} className={styles.icon} />
  </Flex>
);
