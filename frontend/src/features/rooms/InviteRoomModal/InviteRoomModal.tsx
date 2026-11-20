import { Button, FormControl, Input, Label, Modal } from '@edifice.io/react';
import { Editor, EditorInstance } from '@edifice.io/react/editor';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Room } from '~/models/room';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import { getRoomJoinUrl } from '~/utils/room';
import { InvitationRecipient, getInviteeIds } from './invitation';
import { InvitationRecipients } from './InvitationRecipients';
import { useInvitationSubmit } from './useInvitationSubmit';

type InviteRoomModalProps = {
  room: Room;
  onClose: () => void;
};

export const InviteRoomModal = ({ room, onClose }: InviteRoomModalProps) => {
  const { t } = useTranslation('webconference');
  const link = getRoomJoinUrl(room.id);
  const defaultBody = fillIndexedPlaceholders(
    t('webconference.invitation.default.body'),
    [link, link],
  );
  const [recipients, setRecipients] = useState<InvitationRecipient[]>([]);
  const [subject, setSubject] = useState(() =>
    t('webconference.invitation.default.subject'),
  );
  const [body, setBody] = useState(defaultBody);
  const { submitInvitation, isSending } = useInvitationSubmit(room.id, onClose);

  const handleSend = () =>
    submitInvitation({
      link,
      subject,
      body,
      invitees: getInviteeIds(recipients),
    });

  return (
    <Modal id="invite-room-modal" size="lg" isOpen onModalClose={onClose}>
      <Modal.Header onModalClose={onClose}>
        {t('webconference.invitation.title')}
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex flex-column gap-24">
          <InvitationRecipients
            roomId={room.id}
            recipients={recipients}
            onChange={setRecipients}
          />
          <FormControl id="invitation-subject">
            <Label>{t('webconference.invitation.subject.label')}</Label>
            <Input
              type="text"
              size="md"
              value={subject}
              placeholder={t('webconference.invitation.subject.placeholder')}
              onChange={(event) => setSubject(event.target.value)}
            />
          </FormControl>
          <div>
            <Editor
              content={defaultBody}
              mode="edit"
              focus={false}
              onContentChange={({ editor }: { editor: EditorInstance }) =>
                setBody(editor.getHTML())
              }
            />
            <p className="small text-break mt-8 mb-0">
              {t('webconference.invitation.link.label')}
              <a href={link} target="_blank" rel="noopener noreferrer">
                {link}
              </a>
            </p>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button color="tertiary" variant="ghost" onClick={onClose}>
          {t('webconference.cancel')}
        </Button>
        <Button isLoading={isSending} disabled={isSending} onClick={handleSend}>
          {t('webconference.send')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
