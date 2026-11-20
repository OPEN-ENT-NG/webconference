import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import i18n from '~/i18n';
import { renderWithRooms } from '~/mocks/render';
import { server } from '~/mocks/server';
import { RoomsPage } from '~/routes/rooms/RoomsPage';
import { baseURL } from '~/services/api/rooms.service';
import { fillIndexedPlaceholders } from '~/utils/placeholders';

type EditorStubProps = {
  content: string;
  onContentChange: (props: { editor: { getHTML: () => string } }) => void;
};

// ProseMirror needs layout APIs that jsdom lacks: a textarea stands for the editor.
vi.mock('@edifice.io/react/editor', () => ({
  Editor: ({ content, onContentChange }: EditorStubProps) => (
    <textarea
      aria-label="editor"
      defaultValue={content}
      onChange={({ target }) =>
        onContentChange({ editor: { getHTML: () => target.value } })
      }
    />
  ),
}));

const LINK = `${window.location.origin}/webconference/rooms/room-1/join`;
const DEFAULT_BODY = fillIndexedPlaceholders(
  i18n.t('webconference.invitation.default.body', { ns: 'webconference' }),
  [LINK, LINK],
);
const SEARCH_TIMEOUT = { timeout: 2000 };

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

const openInvitationModal = async () => {
  const user = userEvent.setup();
  renderWithRooms(<RoomsPage />);

  await user.click(
    await screen.findByRole('button', { name: 'Actions sur la salle' }),
  );
  await user.click(
    screen.getByRole('menuitem', { name: 'Inviter par la messagerie' }),
  );
  const dialog = await screen.findByRole('dialog');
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
    subjectInput: within(dialog).getByLabelText(/Objet de l'invitation/),
    editor: within(dialog).getByRole('textbox', { name: 'editor' }),
    sendButton: within(dialog).getByRole('button', { name: 'Envoyer' }),
  };
};

describe('InviteRoomModal', () => {
  test('prefills the invitation with the link of the room', async () => {
    const { dialog, subjectInput, editor } = await openInvitationModal();

    expect(subjectInput).toHaveValue(
      'Invitation à une salle de visio-conférence',
    );
    expect(DEFAULT_BODY).toContain(`<a href='${LINK}'>${LINK}</a>`);
    expect(editor).toHaveValue(DEFAULT_BODY);
    expect(within(dialog).getByRole('link', { name: LINK })).toHaveAttribute(
      'href',
      LINK,
    );
  });

  test('requires recipients, a subject and the room link', async () => {
    const invitations = recordInvitations();
    const { user, chooseRecipient, subjectInput, editor, sendButton } =
      await openInvitationModal();

    await user.click(sendButton);
    expect(
      await screen.findByText(
        "Il semble que vous n'ayez sélectionné aucun destinaire !",
      ),
    ).toBeInTheDocument();

    await chooseRecipient('Marie', /Marie Dupont/);
    await user.clear(subjectInput);
    await user.type(subjectInput, '   ');
    await user.click(sendButton);
    expect(
      await screen.findByText(
        "Il semble que votre invitation n'est pas d'objet !",
      ),
    ).toBeInTheDocument();

    await user.type(subjectInput, 'Conseil de classe');
    await user.clear(editor);
    await user.type(editor, 'Rendez-vous dans la salle.');
    await user.click(sendButton);
    expect(
      await screen.findByText(
        'Il semble que votre invitation ne contienne pas le lien de la salle !',
      ),
    ).toBeInTheDocument();
    expect(invitations).toEqual([]);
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
      within(recipients).getByText('Équipe pédagogique'),
    ).toBeInTheDocument();
    await user.click(sendButton);

    await vi.waitFor(() => expect(invitations).toHaveLength(1));
    expect(invitations[0].body).toMatchObject({
      invitees: ['user-3', 'group-2'],
    });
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
          subject: 'Invitation à une salle de visio-conférence',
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
});
