import { useEdificeClient } from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppPageHeader } from '~/components/AppPageHeader/AppPageHeader';
import { AppPageLayout } from '~/components/AppPageLayout/AppPageLayout';
import { AppPageSkeleton } from '~/components/AppPageLayout/AppPageSkeleton';
import { RoomsProvider } from '~/features/rooms/RoomsProvider/RoomsProvider';
import { RoomsPageSkeleton } from '~/routes/rooms/RoomsPageSkeleton';
import { HeaderActions } from './HeaderActions';

export const Root = () => {
  const { init } = useEdificeClient();

  if (!init) {
    return (
      <AppPageSkeleton>
        <RoomsPageSkeleton />
      </AppPageSkeleton>
    );
  }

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
