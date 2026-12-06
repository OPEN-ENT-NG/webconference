import { AppHeader, LoadingScreen, useEdificeClient } from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppBreadcrumb } from '~/components/AppBreadcrumb/AppBreadcrumb';
import { AppPageLayout } from '~/components/AppPageLayout/AppPageLayout';

// Layout of the window opened to join a room: no room management there.
export const JoinRoot = () => {
  const { init } = useEdificeClient();

  if (!init) return <LoadingScreen position={false} />;

  return (
    <AppPageLayout
      data-testid="join-root"
      appHeader={
        <AppHeader data-testid="join-root-header">
          <AppBreadcrumb />
        </AppHeader>
      }
    >
      <Outlet />
    </AppPageLayout>
  );
};
