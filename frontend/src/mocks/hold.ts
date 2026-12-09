import { http } from 'msw';
import { server } from './server';

// Keeps a request waiting until the test releases it, so the page can be checked while it loads.
// Released, the request goes on to the default handlers.
export const holdRequest = (method: 'get' | 'post', path: string) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(http[method](path, () => released));
  return release;
};
