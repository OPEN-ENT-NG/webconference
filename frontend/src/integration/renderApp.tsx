import { configure, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { mockUserInfo } from '~/mocks/handlers';
import { wrapper } from '~/mocks/render';
import { server } from '~/mocks/server';
import { routes } from '~/routes';

export type User = ReturnType<typeof userEvent.setup>;

// Every test loads the whole application, session and lazy routes included: on a loaded
// machine the first screens take longer than the defaults allow. Set for the files that
// import this module only.
export const ASYNC_TIMEOUT = 5_000;
configure({ asyncUtilTimeout: ASYNC_TIMEOUT });
vi.setConfig({ testTimeout: 20_000 });

// Renders the whole application, route tree included, as the browser would at this URL.
export const renderApp = (url = '/') => {
  const user = userEvent.setup();
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  const view = render(<RouterProvider router={router} />, { wrapper });
  return { user, router, ...view };
};

export const mockUserInfoResponse = (overrides: object) =>
  server.use(
    http.get('/auth/oauth2/userinfo', () =>
      HttpResponse.json({ ...mockUserInfo, ...overrides }),
    ),
  );

export const findRoomList = () =>
  screen.findByRole('list', { name: /^Mes salles/ });

export const findRoomButton = async (roomName: string) =>
  within(await findRoomList()).getByRole('button', { name: roomName });

export const findRoomDetails = (roomName: string) =>
  screen.findByRole('region', { name: roomName });

export const getRoomNames = async () =>
  within(await findRoomList())
    .getAllByRole('button')
    .map((button) => button.textContent);

// Toasts are alerts, like the notices of the page: their message tells them apart.
export const findAlert = async (message: string) =>
  (await screen.findByText(message)).closest<HTMLElement>('[role="alert"]')!;

export const openRoomAction = async (user: User, action: string) => {
  await user.click(
    await screen.findByRole('button', { name: 'Actions sur la salle' }),
  );
  await user.click(screen.getByRole('menuitem', { name: action }));
};
