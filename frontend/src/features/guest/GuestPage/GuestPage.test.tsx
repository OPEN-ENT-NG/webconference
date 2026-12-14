import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '~/mocks/server';
import { GuestPageData } from '../guestPageData';
import { GuestPage } from './GuestPage';

const STATUS_URL = '/webconference/pub/:token/status';
const POLL_DELAY_MS = 10_000;

const page = (data: Partial<GuestPageData> = {}) =>
  render(
    <GuestPage
      token="tok"
      roomName="Conseil de classe"
      isExpired={false}
      isWaiting={false}
      hasInvalidName={false}
      isUnavailable={false}
      {...data}
    />,
  );

const answerStatuses = (...states: Array<string | number>) => {
  const requests: string[] = [];
  server.use(
    http.get(STATUS_URL, ({ params }) => {
      requests.push(params.token as string);
      const next = states.length > 1 ? states.shift()! : states[0];
      return typeof next === 'number'
        ? new HttpResponse(null, { status: next })
        : HttpResponse.json({ state: next });
    }),
  );
  return requests;
};

const waitingMessage =
  "La séance n'a pas encore commencé. Gardez cette page ouverte : vous entrerez automatiquement dès son ouverture.";

const askToJoin = async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.type(screen.getByLabelText('Votre nom'), 'Marie');
  await user.click(screen.getByRole('button', { name: 'Rejoindre' }));
};

describe('GuestPage', () => {
  test('asks the name of the guest for the room', () => {
    page();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Rejoindre la visioconférence',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Conseil de classe')).toBeInTheDocument();
    const name = screen.getByLabelText('Votre nom');
    expect(name).toBeRequired();
    expect(name).toHaveAttribute('name', 'name');
    expect(name).toHaveAttribute('maxlength', '64');
    expect(name).toHaveAttribute('autocomplete', 'name');
    expect(name).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('guest-form')).toHaveAttribute(
      'action',
      '/webconference/pub/tok/join',
    );
    expect(screen.queryByText(waitingMessage)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Vous passerez par une salle d'attente : un modérateur vous fera entrer.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Il n'est pas conservé par l'ENT\.$/),
    ).toBeInTheDocument();
  });

  test('says the link no longer works once it expired', () => {
    page({ isExpired: true });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: "Ce lien n'est plus valable",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Demandez un nouveau lien à l'organisateur de la séance.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('guest-form')).not.toBeInTheDocument();
  });

  test('tells the guest the session has not started yet', () => {
    page({ isWaiting: true });

    expect(screen.getByText(waitingMessage)).toBeInTheDocument();
  });

  test('points the name field to its error when the server refused the name', () => {
    page({ hasInvalidName: true });

    const name = screen.getByLabelText('Votre nom');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription(
      'Saisissez votre nom, en 64 caractères au plus.',
    );
  });

  test('warns that the service cannot be reached', () => {
    page({ isUnavailable: true });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Le service est momentanément indisponible. Réessayez dans quelques instants.',
    );
  });

  describe('once the guest asks to join', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    test('waits for the session to open, then sends the form', async () => {
      const submit = vi
        .spyOn(HTMLFormElement.prototype, 'submit')
        .mockImplementation(() => undefined);
      onTestFinished(() => submit.mockRestore());
      const requests = answerStatuses('waiting', 'open');
      page();

      await askToJoin();

      expect(await screen.findByText(waitingMessage)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeDisabled();
      expect(submit).not.toHaveBeenCalled();

      await act(() => vi.advanceTimersByTimeAsync(POLL_DELAY_MS));
      await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
      expect(requests).toEqual(['tok', 'tok']);
    });

    test('checks again after a failed check', async () => {
      const requests = answerStatuses(500, 'waiting');
      page();

      await askToJoin();
      await vi.waitFor(() => expect(requests).toHaveLength(1));
      expect(screen.queryByText(waitingMessage)).not.toBeInTheDocument();

      await act(() => vi.advanceTimersByTimeAsync(POLL_DELAY_MS));
      expect(await screen.findByText(waitingMessage)).toBeInTheDocument();
      expect(requests).toHaveLength(2);
    });

    test('reloads the page when the link expired meanwhile', async () => {
      const reload = vi.fn();
      // jsdom's location cannot be spied on; MSW resolves the handlers against its href.
      const { href, origin, protocol, host, hostname, port, pathname } =
        window.location;
      vi.stubGlobal('location', {
        href,
        origin,
        protocol,
        host,
        hostname,
        port,
        pathname,
        search: '',
        hash: '',
        reload,
      });
      answerStatuses('expired');
      page();

      await askToJoin();

      await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    });
  });
});
