import {
  AppHeader,
  Layout,
  LoadingScreen,
  useEdificeClient,
} from '@edifice.io/react';
import { Outlet } from 'react-router-dom';
import { AppBreadcrumb } from '~/components/AppBreadcrumb/AppBreadcrumb';

// Layout of the window opened to join a room: no room management there.
export const JoinRoot = () => {
  const { init } = useEdificeClient();

  if (!init) return <LoadingScreen position={false} />;

  return (
    <Layout data-testid="join-root">
      <AppHeader data-testid="join-root-header">
        <AppBreadcrumb />
      </AppHeader>
      <Outlet />
    </Layout>
  );
};
