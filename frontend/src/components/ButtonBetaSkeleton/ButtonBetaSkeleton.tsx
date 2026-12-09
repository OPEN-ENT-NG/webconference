import { Skeleton } from '@edifice.io/react';
import styles from './ButtonBetaSkeleton.module.css';

// Stands in for a ButtonBeta of the default size: its width, the length of its label, comes from
// the class of the caller.
export const ButtonBetaSkeleton = ({ className }: { className: string }) => (
  <Skeleton variant="pill" className={`${styles.button} ${className}`} />
);
