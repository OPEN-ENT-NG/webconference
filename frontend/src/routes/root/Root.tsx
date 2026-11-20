import {
  AppHeader,
  Layout,
  LoadingScreen,
  useEdificeClient,
} from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppBreadcrumb } from '~/components/AppBreadcrumb/AppBreadcrumb';
import { CreateRoomButton } from '~/features/rooms/CreateRoomButton/CreateRoomButton';
import { RoomsProvider } from '~/features/rooms/RoomsProvider/RoomsProvider';

export const Root = () => {
  const { init } = useEdificeClient();

  if (!init) return <LoadingScreen position={false} />;

  return (
    <Layout>
      <RoomsProvider>
        <AppHeader render={() => <CreateRoomButton />}>
          <AppBreadcrumb />
        </AppHeader>
        <Outlet />
      </RoomsProvider>
    </Layout>
  );
};
