import { Bookmark, ShareSubject } from '@edifice.io/client';
import { Visible, VisibleType } from '@edifice.io/react';
import { Invitation } from '~/models/room';

export type InvitationRecipient = {
  id: string;
  displayName: string;
  isBookmark: boolean;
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

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// The room name is typed by its owner and lands in the HTML body of the message.
export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);

export type InvitationField = 'recipients' | 'subject' | 'message';
export type InvitationErrors = Partial<Record<InvitationField, string>>;

// In the order of the form: the focus goes to the first field to fix.
export const INVITATION_FIELDS: InvitationField[] = [
  'recipients',
  'subject',
  'message',
];

export const INVITATION_TOAST_ID = 'invitation';

export const getInvitationErrors = ({
  invitees,
  subject,
  body,
  link,
}: Invitation) => {
  const errors: InvitationErrors = {};
  if (invitees.length === 0) {
    errors.recipients = 'webconference.invitation.recipients.required';
  }
  if (!subject.trim()) {
    errors.subject = 'webconference.invitation.subject.required';
  }
  if (!body.includes(link)) {
    errors.message = 'webconference.invitation.link.required';
  }
  return errors;
};
