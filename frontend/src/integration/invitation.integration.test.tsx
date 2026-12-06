import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import i18n from '~/i18n';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import {
  User,
  findAlert,
  mockUserInfoResponse,
  openRoomAction,
  renderApp,
} from './renderApp';
import { ApiRequest, mockRoomsApi } from './roomsApi';

type EditorStubProps = {
  content: string;
  onContentChange: (props: { editor: { getHTML: () => string } }) => void;
};

// ProseMirror needs layout APIs that jsdom lacks (elementFromPoint, getClientRects):
// a textarea stands for the message editor, with the textbox role of its editable area.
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
const DEFAULT_SUBJECT = 'Invitation à la visioconférence « Conseil de classe »';
const DEFAULT_BODY = fillIndexedPlaceholders(
  i18n.t('webconference.invitation.default.body', { ns: 'webconference' }),
  ['Conseil de classe', LINK, LINK],
);

const invitationRequests = (requests: ApiRequest[]) =>
  requests.filter(({ path }) => path.endsWith('/invitation'));

const openInvitation = async (user: User) => {
  await openRoomAction(user, 'Envoyer une invitation');
  const dialog = await screen.findByRole('dialog', {
    name: 'Inviter des participants',
  });
  const search = await within(dialog).findByRole('combobox');
  return {
    dialog,
    search,
    subjectInput: within(dialog).getByLabelText('Objet'),
    editor: await within(dialog).findByRole<HTMLTextAreaElement>('textbox', {
      name: 'Message',
    }),
    sendButton: within(dialog).getByRole('button', { name: 'Envoyer' }),
    findRecipients: () =>
      within(dialog).findByRole('list', { name: 'Destinataires' }),
    searchFor: async (query: string, name: string) => {
      await user.clear(search);
      await user.type(search, query);
      await user.click(await screen.findByRole('menuitem', { name }));
    },
    chooseBookmark: async (name: string) => {
      await user.click(search);
      await user.click(await screen.findByRole('menuitem', { name }));
    },
  };
};

const getRecipientNames = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('Sending an invitation', () => {
  test('prefills the subject and the message with the room link', async () => {
    mockRoomsApi();
    const { user } = renderApp();

    const { dialog, subjectInput, editor } = await openInvitation(user);

    expect(subjectInput).toHaveValue(DEFAULT_SUBJECT);
    expect(editor).toHaveValue(DEFAULT_BODY);
    expect(DEFAULT_BODY).toContain(`<a href='${LINK}'>${LINK}</a>`);
    expect(
      within(dialog).getByText(
        'Veillez à bien laisser le lien de la salle dans le message.',
      ),
    ).toBeInTheDocument();
  });

  test('adds users, groups and bookmarks found by the search', async () => {
    // Administrators search from the third letter on: see the next test.
    mockUserInfoResponse({ functions: {} });
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { searchFor, chooseBookmark, findRecipients } =
      await openInvitation(user);

    await searchFor('Marie', 'Marie Dupont');
    await searchFor('Ensei', 'Enseignants');
    await chooseBookmark('Équipe pédagogique');

    const recipients = await findRecipients();
    await waitFor(() =>
      expect(getRecipientNames(recipients)).toEqual([
        'Marie Dupont',
        'Enseignants',
        'Favori : Équipe pédagogique',
      ]),
    );
    expect(api.requests.map(({ path }) => path)).toEqual(
      expect.arrayContaining([
        '/webconference/share/json/room-1?search=Marie',
        '/webconference/share/json/room-1?search=Ensei',
      ]),
    );
  });

  // Bug in the Combobox of @edifice.io/react, under UserSearch: for an ADMC or ADML the
  // search opens from 3 letters, so the first letter typed closes the menu the click
  // opened, and closing the menu empties the field. "Marie" is searched as "arie".
  test.fails(
    'keeps the first letter an administrator types in the search',
    async () => {
      const api = mockRoomsApi();
      const { user } = renderApp();
      const { search } = await openInvitation(user);

      await user.type(search, 'Marie');
      await screen.findByRole('menuitem', { name: 'Marie Dupont' });

      expect(search).toHaveValue('Marie');
      expect(api.requests.map(({ path }) => path)).toContain(
        '/webconference/share/json/room-1?search=Marie',
      );
    },
  );

  test('removes a recipient from the list', async () => {
    mockRoomsApi();
    const { user } = renderApp();
    const { dialog, searchFor, findRecipients } = await openInvitation(user);

    await searchFor('Marie', 'Marie Dupont');
    await searchFor('Paul', 'Paul Martin');
    await user.click(
      await within(dialog).findByRole('button', {
        name: 'Retirer Marie Dupont',
      }),
    );

    expect(getRecipientNames(await findRecipients())).toEqual(['Paul Martin']);
  });

  test('asks for a recipient, a subject and the room link before sending', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { search, searchFor, subjectInput, editor, sendButton } =
      await openInvitation(user);

    await user.click(sendButton);
    await waitFor(() => expect(search).toHaveFocus());
    expect(search).toHaveAccessibleDescription(
      'Ajoutez au moins un destinataire.',
    );

    await searchFor('Marie', 'Marie Dupont');
    await user.clear(subjectInput);
    await user.type(subjectInput, '   ');
    await user.click(sendButton);
    expect(subjectInput).toHaveFocus();
    expect(subjectInput).toHaveAccessibleDescription(
      "Saisissez l'objet de l'invitation.",
    );

    await user.type(subjectInput, 'Conseil de classe');
    await user.clear(editor);
    await user.type(editor, 'Rendez-vous dans la salle.');
    await user.click(sendButton);
    expect(editor).toHaveFocus();
    expect(editor).toHaveAccessibleDescription(
      'Laissez le lien de la salle dans le message.',
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(invitationRequests(api.requests)).toEqual([]);
  });

  test('sends the invitation to every remaining recipient and closes', async () => {
    const api = mockRoomsApi();
    const { user } = renderApp();
    const { dialog, searchFor, chooseBookmark, subjectInput, sendButton } =
      await openInvitation(user);

    await searchFor('Marie', 'Marie Dupont');
    await searchFor('Ensei', 'Enseignants');
    await chooseBookmark('Équipe pédagogique');
    await user.click(
      await within(dialog).findByRole('button', {
        name: 'Retirer Marie Dupont',
      }),
    );
    await user.clear(subjectInput);
    await user.type(subjectInput, 'Conseil de classe du 3e trimestre');
    await user.click(sendButton);

    expect(
      await findAlert('Votre invitation a bien été envoyée !'),
    ).toHaveClass('alert-success');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(invitationRequests(api.requests)).toEqual([
        {
          method: 'POST',
          path: '/webconference/rooms/room-1/invitation',
          body: {
            link: LINK,
            subject: 'Conseil de classe du 3e trimestre',
            body: DEFAULT_BODY,
            // The bookmark invites its own users and groups.
            invitees: ['group-1', 'user-3', 'group-2'],
          },
        },
      ]),
    );
    expect(
      screen.getByRole('button', { name: 'Actions sur la salle' }),
    ).toHaveFocus();
  });

  test('keeps the invitation open when it cannot be sent', async () => {
    mockRoomsApi();
    server.use(
      http.post(
        `${baseURL}/rooms/:id/invitation`,
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { user } = renderApp();
    const { searchFor, sendButton } = await openInvitation(user);

    await searchFor('Marie', 'Marie Dupont');
    await user.click(sendButton);

    expect(
      await findAlert("L'invitation n'a pas pu être envoyée."),
    ).toHaveClass('alert-danger');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
