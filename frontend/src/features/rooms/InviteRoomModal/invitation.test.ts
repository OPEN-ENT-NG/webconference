import { ShareSubject } from '@edifice.io/client';
import { VisibleType } from '@edifice.io/react';
import { escapeHtml, getInvitationError, subjectToVisible } from './invitation';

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

    expect(getInvitationError(invitation)).toBeNull();
    expect(getInvitationError({ ...invitation, invitees: [] })).toBe(
      'webconference.invitation.error.invitees',
    );
    expect(getInvitationError({ ...invitation, subject: ' ' })).toBe(
      'webconference.invitation.error.subject',
    );
    expect(getInvitationError({ ...invitation, body: '<p>Bonjour</p>' })).toBe(
      'webconference.invitation.error.link',
    );
  });
});
