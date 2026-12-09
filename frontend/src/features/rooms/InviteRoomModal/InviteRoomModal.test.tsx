import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import i18n from '~/i18n';
import { holdRequest } from '~/mocks/hold';
import { renderWithRooms } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import { RoomsPage } from '~/routes/rooms/RoomsPage';
import { baseURL } from '~/services/api/rooms.service';

type EditorStubProps = {
  content: string;
  onContentChange: (props: { editor: { getHTML: () => string } }) => void;
};

// ProseMirror needs layout APIs that jsdom lacks: a textarea stands for the editor, with the
// textbox role of the editable area ProseMirror renders.
vi.mock('@edifice.io/react/editor', () => ({
  Editor: forwardRef(function EditorStub(
    { content, onContentChange }: EditorStubProps,
    ref,
  ) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => ({
      setFocus: () => textareaRef.current?.focus(),
    }));
    return (
      <textarea
        ref={textareaRef}
        role="textbox"
        defaultValue={content}
        onChange={({ target }) =>
          onContentChange({ editor: { getHTML: () => target.value } })
        }
      />
    );
  }),
}));

const LINK = `${window.location.origin}/webconference/rooms/room-1/join`;
const DEFAULT_BODY = fillIndexedPlaceholders(
  i18n.t('webconference.invitation.message.default', { ns: 'webconference' }),
  ['Conseil de classe', LINK],
);
const SEARCH_TIMEOUT = { timeout: 3000 };

const recordInvitations = () => {
  const invitations: Array<{ roomId: unknown; body: unknown }> = [];
  server.use(
    http.post(
      `${baseURL}/rooms/:id/invitation`,
      async ({ request, params }) => {
        invitations.push({ roomId: params.id, body: await request.json() });
        return new HttpResponse(null, { status: 200 });
      },
    ),
  );
  return invitations;
};

const openInvitationModal = async (roomName?: string) => {
  const user = userEvent.setup();
  if (roomName) {
    server.use(
      http.get(`${baseURL}/rooms`, () =>
        HttpResponse.json([{ ...mockRooms[0], name: roomName }]),
      ),
    );
  }
  renderWithRooms(<RoomsPage />);

  await user.click(
    await screen.findByRole('button', { name: 'Actions sur la salle' }),
  );
  await user.click(
    screen.getByRole('menuitem', { name: 'Envoyer une invitation' }),
  );
  const dialog = await screen.findByRole('dialog', {
    name: 'Inviter des participants',
  });
  const search = await within(dialog).findByRole('combobox');

  const chooseRecipient = async (query: string, name: RegExp) => {
    await user.type(search, query);
    await user.click(
      await screen.findByRole('menuitem', { name }, SEARCH_TIMEOUT),
    );
  };

  return {
    user,
    dialog,
    search,
    chooseRecipient,
    subjectInput: within(dialog).getByLabelText('Objet'),
    editor: await within(dialog).findByRole<HTMLTextAreaElement>('textbox', {
      name: 'Message',
    }),
    sendButton: within(dialog).getByRole('button', { name: 'Envoyer' }),
  };
};

describe('InviteRoomModal', () => {
  test('prefills the invitation with the link of the room', async () => {
    const { dialog, subjectInput, editor } = await openInvitationModal();

    expect(subjectInput).toHaveValue(
      'Invitation à la visioconférence « Conseil de classe »',
    );
    expect(DEFAULT_BODY).toContain('« Conseil de classe »');
    expect(DEFAULT_BODY).toContain(`<a href='${LINK}'>${LINK}</a>`);
    expect(editor).toHaveValue(DEFAULT_BODY);
    expect(
      within(dialog).getByText(
        'Veillez à bien laisser le lien de la salle dans le message.',
      ),
    ).toBeInTheDocument();
  });

  test('stands a skeleton in for the recipients search while the bookmarks load', async () => {
    const user = userEvent.setup();
    const release = holdRequest('get', '/directory/sharebookmark/all');
    renderWithRooms(<RoomsPage />);
    await user.click(
      await screen.findByRole('button', { name: 'Actions sur la salle' }),
    );
    await user.click(
      screen.getByRole('menuitem', { name: 'Envoyer une invitation' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Inviter des participants',
    });

    const skeleton = within(dialog).getByRole('status');
    expect(skeleton).toHaveAttribute('aria-busy', 'true');
    expect(skeleton).toHaveTextContent('Chargement en cours…');
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();

    release();
    expect(
      await within(dialog).findByRole('combobox', { name: 'Destinataires' }),
    ).toBeInTheDocument();
    expect(skeleton).not.toBeInTheDocument();
  });

  test('names the recipients search and the message editor', async () => {
    const { dialog, search, editor } = await openInvitationModal();

    expect(
      await within(dialog).findByRole('combobox', { name: 'Destinataires' }),
    ).toBe(search);
    expect(editor).toHaveAccessibleName('Message');
  });

  test('escapes the room name in the message but not in the subject', async () => {
    const roomName = 'A <b>&"x"';
    const { subjectInput, editor } = await openInvitationModal(roomName);

    expect(subjectInput).toHaveValue(
      `Invitation à la visioconférence « ${roomName} »`,
    );
    const body = editor.value;
    expect(body).toContain('« A &lt;b&gt;&amp;&quot;x&quot; »');
    expect(body).not.toContain('<b>');
    expect(body).toContain(`<a href='${LINK}'>${LINK}</a>`);
  });

  test('keeps a placeholder typed in the room name as it is', async () => {
    const { editor } = await openInvitationModal('Salle [[link]] {1}');

    const body = editor.value;
    expect(body).toContain('« Salle [[link]] {1} »');
    expect(body).toContain(`<a href='${LINK}'>${LINK}</a>`);
  });

  test('links the message to the room whatever a platform overrides the former body with', async () => {
    // The text of the former module: its indexed values would now put the room name in the href.
    // Merged as a bundle: addResource would read the dots of the key as a path.
    const bundle = { ...i18n.getResourceBundle('fr', 'webconference') };
    i18n.addResourceBundle('fr', 'webconference', {
      'webconference.invitation.default.body':
        "<div>Voici le lien d'accès à la salle : <a href='{0}'>{1}</a></div>",
    });
    onTestFinished(() => {
      i18n.removeResourceBundle('fr', 'webconference');
      i18n.addResourceBundle('fr', 'webconference', bundle);
    });
    const { editor } = await openInvitationModal();

    expect(editor).toHaveValue(DEFAULT_BODY);
  });

  test('shows each missing part under its field and focuses the first one', async () => {
    const invitations = recordInvitations();
    const {
      user,
      dialog,
      chooseRecipient,
      search,
      subjectInput,
      editor,
      sendButton,
    } = await openInvitationModal();

    await user.click(sendButton);
    const recipientsError = within(dialog).getByText(
      'Ajoutez au moins un destinataire.',
    );
    await vi.waitFor(() => expect(search).toHaveFocus());
    expect(search).toHaveAttribute('aria-invalid', 'true');
    expect(search).toHaveAccessibleDescription(
      'Ajoutez au moins un destinataire.',
    );

    await chooseRecipient('Marie', /Marie Dupont/);
    expect(recipientsError).not.toBeInTheDocument();
    await vi.waitFor(() => expect(search).not.toHaveAttribute('aria-invalid'));

    await user.clear(subjectInput);
    await user.type(subjectInput, '   ');
    expect(subjectInput).toHaveAccessibleDescription(
      "Saisissez l'objet de l'invitation.",
    );
    await user.clear(editor);
    await user.type(editor, 'Rendez-vous dans la salle.');
    expect(editor).toHaveAttribute('aria-invalid', 'true');
    expect(editor).toHaveAccessibleDescription(
      'Laissez le lien de la salle dans le message.',
    );

    await user.click(sendButton);
    expect(subjectInput).toHaveFocus();
    await user.type(subjectInput, 'Conseil de classe');
    await user.click(sendButton);
    expect(editor).toHaveFocus();
    expect(invitations).toEqual([]);
  });

  test('keeps the focus among the recipients when one is removed', async () => {
    const { user, dialog, search, chooseRecipient } =
      await openInvitationModal();

    await chooseRecipient('Marie', /Marie Dupont/);
    await user.click(
      screen.getByRole('menuitem', { name: 'Équipe pédagogique' }),
    );
    await user.click(
      await within(dialog).findByRole('button', {
        name: 'Retirer Marie Dupont',
      }),
    );
    expect(
      within(dialog).getByRole('button', {
        name: 'Retirer Équipe pédagogique',
      }),
    ).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(search).toHaveFocus();
  });

  test('invites the users and groups of a chosen bookmark', async () => {
    const invitations = recordInvitations();
    const { user, dialog, search, sendButton } = await openInvitationModal();

    await user.click(search);
    await user.click(
      await screen.findByRole('menuitem', { name: 'Équipe pédagogique' }),
    );
    const recipients = await within(dialog).findByRole('list', {
      name: /Destinataires/,
    });
    expect(
      within(recipients).getByText('Favori : Équipe pédagogique'),
    ).toBeInTheDocument();
    await user.click(sendButton);

    await vi.waitFor(() => expect(invitations).toHaveLength(1));
    expect(invitations[0].body).toMatchObject({
      invitees: ['user-3', 'group-2'],
    });
  });

  test('leaves out a bookmark whose members cannot be loaded', async () => {
    server.use(
      http.get(
        '/directory/sharebookmark/bookmark-1',
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, dialog, search } = await openInvitationModal();

    await user.click(search);
    await user.click(
      await screen.findByRole('menuitem', { name: 'Équipe pédagogique' }),
    );

    expect(
      await screen.findByText(
        "Les membres de ce favori n'ont pas pu être récupérés.",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('list', { name: /Destinataires/ }),
    ).not.toBeInTheDocument();
    // The search offers the bookmark again, to retry.
    await user.click(search);
    expect(
      await screen.findByRole('menuitem', { name: 'Équipe pédagogique' }),
    ).toBeInTheDocument();
  });

  test('sends the invitation to the remaining recipients and closes', async () => {
    const invitations = recordInvitations();
    const { user, dialog, chooseRecipient, sendButton } =
      await openInvitationModal();

    await chooseRecipient('Marie', /Marie Dupont/);
    // Bookmarks stay offered next to the search results.
    await user.click(
      screen.getByRole('menuitem', { name: 'Équipe pédagogique' }),
    );
    await user.click(
      await within(dialog).findByRole('button', {
        name: 'Retirer Équipe pédagogique',
      }),
    );
    await user.click(sendButton);

    expect(
      await screen.findByText('Votre invitation a bien été envoyée !'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(invitations).toEqual([
      {
        roomId: 'room-1',
        body: {
          link: LINK,
          subject: 'Invitation à la visioconférence « Conseil de classe »',
          body: DEFAULT_BODY,
          invitees: ['user-2'],
        },
      },
    ]);
  });

  test('keeps the invitation open when sending fails', async () => {
    server.use(
      http.post(
        `${baseURL}/rooms/:id/invitation`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, chooseRecipient, sendButton } = await openInvitationModal();

    await chooseRecipient('Marie', /Marie Dupont/);
    await user.click(sendButton);

    expect(
      await screen.findByText("L'invitation n'a pas pu être envoyée."),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('takes a sending error away with the closed invitation', async () => {
    server.use(
      http.post(
        `${baseURL}/rooms/:id/invitation`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user, dialog, chooseRecipient, sendButton } =
      await openInvitationModal();

    await chooseRecipient('Marie', /Marie Dupont/);
    await user.click(sendButton);
    await screen.findByText("L'invitation n'a pas pu être envoyée.");
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    await vi.waitFor(
      () =>
        expect(
          screen.queryByText("L'invitation n'a pas pu être envoyée."),
        ).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
  });
});
