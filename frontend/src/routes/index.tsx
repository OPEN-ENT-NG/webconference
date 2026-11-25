import { RouteObject, createBrowserRouter } from 'react-router-dom';
import { PageError } from './errors/PageError';
import { JoinErrorPage, joinErrorLoader } from './join/JoinErrorPage';
import { WaitingPage } from './join/WaitingPage';
import { RoomsPage } from './rooms/RoomsPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    async lazy() {
      const { Root } = await import('./root/Root');
      return { Component: Root };
    },
    errorElement: <PageError />,
    children: [
      {
        index: true,
        element: <RoomsPage />,
      },
    ],
  },
  // The join route redirects there, in the window opened to join the room.
  {
    path: '/join/:id',
    async lazy() {
      const { JoinRoot } = await import('./join/JoinRoot');
      return { Component: JoinRoot };
    },
    errorElement: <PageError />,
    children: [
      {
        path: 'waiting',
        element: <WaitingPage />,
      },
      {
        path: 'error/:code',
        loader: joinErrorLoader,
        element: <JoinErrorPage />,
      },
    ],
  },
];

export const basename = import.meta.env.PROD ? '/webconference' : '/';

export const router = (): ReturnType<typeof createBrowserRouter> =>
  createBrowserRouter(routes, {
    basename,
  });
