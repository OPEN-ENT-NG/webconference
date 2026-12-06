import { LoadingScreen, useEdificeClient } from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppPageHeader } from '~/components/AppPageHeader/AppPageHeader';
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
          <AppPageHeader
            data-testid="root-header"
            actions={<HeaderActions />}
          />
        }
      >
        <Outlet />
      </AppPageLayout>
    </RoomsProvider>
  );
};
