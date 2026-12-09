import { useEdificeClient } from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppPageHeader } from '~/components/AppPageHeader/AppPageHeader';
import { AppPageLayout } from '~/components/AppPageLayout/AppPageLayout';
import { AppPageSkeleton } from '~/components/AppPageLayout/AppPageSkeleton';
import { JoinStatusSkeleton } from '~/features/join/JoinStatusSkeleton/JoinStatusSkeleton';

// Layout of the window opened to join a room: no room management there.
export const JoinRoot = () => {
  const { init } = useEdificeClient();

  if (!init) {
    return (
      <AppPageSkeleton>
        <JoinStatusSkeleton />
      </AppPageSkeleton>
    );
  }

  return (
    <AppPageLayout
      data-testid="join-root"
      appHeader={<AppPageHeader data-testid="join-root-header" />}
    >
      <Outlet />
    </AppPageLayout>
  );
};
