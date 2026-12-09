import { ShareSubject } from '@edifice.io/client';
import { VisibleType } from '@edifice.io/react';
import {
  escapeHtml,
  getInvitationErrors,
  subjectToVisible,
} from './invitation';

describe('invitation', () => {
  test('offers the users and groups found by the search as such', () => {
    const user: ShareSubject = {
      id: 'user-2',
      displayName: 'Marie Dupont',
      type: 'user',
      profile: 'Teacher',
      avatarUrl: '/userbook/avatar/user-2',
      directoryUrl: '/userbook/annuaire#/user-2',
    };
    const group: ShareSubject = {
      id: 'group-1',
      displayName: 'Enseignants',
      type: 'group',
      structureName: 'Fake School',
      avatarUrl: '',
      directoryUrl: '/userbook/annuaire#/group-1',
    };

    expect(subjectToVisible(user)).toEqual({
      id: 'user-2',
      displayName: 'Marie Dupont',
      profile: 'Teacher',
      structureName: undefined,
      type: VisibleType.User,
    });
    expect(subjectToVisible(group)).toEqual({
      id: 'group-1',
      displayName: 'Enseignants',
      profile: undefined,
      structureName: 'Fake School',
      type: VisibleType.Group,
    });
  });

  test('escapes the HTML characters of a text', () => {
    expect(escapeHtml(`<b>Réunion "A" & l'équipe</b>`)).toBe(
      '&lt;b&gt;Réunion &quot;A&quot; &amp; l&#39;équipe&lt;/b&gt;',
    );
  });

  test('requires invitees, a subject and the room link in the body', () => {
    const invitation = {
      link: 'https://ent.example/join',
      subject: 'Invitation',
      body: '<a href="https://ent.example/join">lien</a>',
      invitees: ['user-1'],
    };

    expect(getInvitationErrors(invitation)).toEqual({});
    expect(
      getInvitationErrors({
        link: invitation.link,
        subject: ' ',
        body: '<p>Bonjour</p>',
        invitees: [],
      }),
    ).toEqual({
      recipients: 'webconference.invitation.recipients.required',
      subject: 'webconference.invitation.subject.required',
      message: 'webconference.invitation.link.required',
    });
  });

  test('requires the room link as the target of a link, not as text only', () => {
    const invitation = {
      link: 'https://ent.example/join',
      subject: 'Invitation',
      invitees: ['user-1'],
    };
    const linkError = { message: 'webconference.invitation.link.required' };

    expect(
      getInvitationErrors({
        ...invitation,
        body: "<a href='Conseil de classe'>https://ent.example/join</a>",
      }),
    ).toEqual(linkError);
    expect(
      getInvitationErrors({
        ...invitation,
        body: '<p>Rejoignez https://ent.example/join</p>',
      }),
    ).toEqual(linkError);
    expect(
      getInvitationErrors({
        ...invitation,
        body: "<p>Rejoignez <a href='https://ent.example/join'>la salle</a></p>",
      }),
    ).toEqual({});
  });
});
