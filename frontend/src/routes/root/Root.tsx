import { AppHeader, LoadingScreen, useEdificeClient } from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppBreadcrumb } from '~/components/AppBreadcrumb/AppBreadcrumb';
import { AppPageLayout } from '~/components/AppPageLayout/AppPageLayout';
import { RoomsProvider } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { HeaderActions } from './HeaderActions';

export const Root = () => {
  const { init } = useEdificeClient();

  if (!init) return <LoadingScreen position={false} />;

  return (
    <RoomsProvider>
      <AppPageLayout
        data-testid="root"
        appHeader={
          <AppHeader data-testid="root-header" render={() => <HeaderActions />}>
            <AppBreadcrumb />
          </AppHeader>
        }
      >
        <Outlet />
      </AppPageLayout>
    </RoomsProvider>
  );
};
