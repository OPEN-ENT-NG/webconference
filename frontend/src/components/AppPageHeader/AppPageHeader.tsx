import { AppHeader } from '@edifice.io/react';
import { ComponentPropsWithoutRef, ReactNode } from 'react';
import { AppBreadcrumb } from '~/components/AppBreadcrumb/AppBreadcrumb';

type AppPageHeaderProps = ComponentPropsWithoutRef<'div'> & {
  actions?: ReactNode;
};

// AppHeader spreads its props after its own classes: the className given here replaces
// them, to keep their layout with the spacing of the mockups (8px high on small screens,
// 12px between the app name and the actions sent to a second row).
const HEADER_CLASSES =
  'd-flex flex-wrap justify-content-between gap-12 px-16 py-8 py-md-16 mx-n16 border-bottom bg-white';

export const AppPageHeader = ({ actions, ...props }: AppPageHeaderProps) => (
  <AppHeader
    className={HEADER_CLASSES}
    render={actions ? () => <>{actions}</> : undefined}
    {...props}
  >
    <AppBreadcrumb />
  </AppHeader>
);
