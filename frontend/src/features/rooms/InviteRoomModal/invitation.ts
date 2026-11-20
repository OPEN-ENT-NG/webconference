import { Bookmark, ShareSubject } from '@edifice.io/client';
import { Visible, VisibleType } from '@edifice.io/react';
import { Invitation } from '~/models/room';

export type InvitationRecipient = {
  id: string;
  displayName: string;
  // A bookmark invites its users and groups.
  inviteeIds: string[];
};

export const subjectToVisible = ({
  id,
  displayName,
  type,
  profile,
  structureName,
}: ShareSubject): Visible => ({
  id,
  displayName,
  profile,
  structureName,
  type: type === 'group' ? VisibleType.Group : VisibleType.User,
});

export const bookmarkToVisible = ({ id, displayName }: Bookmark): Visible => ({
  id,
  displayName,
  type: VisibleType.ShareBookmark,
});

export const getInviteeIds = (recipients: InvitationRecipient[]) => [
  ...new Set(recipients.flatMap(({ inviteeIds }) => inviteeIds)),
];

export const getInvitationError = ({
  invitees,
  subject,
  body,
  link,
}: Invitation) => {
  if (invitees.length === 0) return 'webconference.invitation.error.invitees';
  if (!subject.trim()) return 'webconference.invitation.error.subject';
  if (!body.includes(link)) return 'webconference.invitation.error.link';
  return null;
};
