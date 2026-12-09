import { AppHeader } from '@edifice.io/react';
import { ComponentPropsWithoutRef, ReactNode } from 'react';
import { AppBreadcrumb } from '~/components/AppBreadcrumb/AppBreadcrumb';
import styles from './AppPageHeader.module.css';

type AppPageHeaderProps = ComponentPropsWithoutRef<'div'> & {
  actions?: ReactNode;
};

// AppHeader spreads its props after its own classes: the class given here replaces them.
export const AppPageHeader = ({ actions, ...props }: AppPageHeaderProps) => (
  <AppHeader
    className={styles.header}
    render={actions ? () => <>{actions}</> : undefined}
    {...props}
  >
    <AppBreadcrumb />
  </AppHeader>
);
