import {
  Alert,
  ButtonBeta,
  FormControl,
  Input,
  Label,
  ModalBeta,
} from '@edifice.io/react';
import { Editor, EditorInstance } from '@edifice.io/react/editor';
import { IconSend } from '@edifice.io/react/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalSize } from '~/hooks/useModalSize';
import { Room } from '~/models/room';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import { getRoomJoinUrl } from '~/utils/room';
import { InvitationRecipient, escapeHtml, getInviteeIds } from './invitation';
import { InvitationRecipients } from './InvitationRecipients';
import { useInvitationSubmit } from './useInvitationSubmit';

const MESSAGE_LABEL_ID = 'invitation-message-label';

type InviteRoomModalProps = {
  room: Room;
  onClose: () => void;
};

export const InviteRoomModal = ({ room, onClose }: InviteRoomModalProps) => {
  const { t } = useTranslation('webconference');
  const link = getRoomJoinUrl(room.id);
  const defaultBody = fillIndexedPlaceholders(
    t('webconference.invitation.default.body'),
    [escapeHtml(room.name), link, link],
  );
  const [recipients, setRecipients] = useState<InvitationRecipient[]>([]);
  const [subject, setSubject] = useState(() =>
    t('webconference.invitation.default.subject', { name: room.name }),
  );
  const [body, setBody] = useState(defaultBody);
  const { submitInvitation, isSending } = useInvitationSubmit(room.id, onClose);
  const size = useModalSize('l');

  const handleSend = () =>
    submitInvitation({
      link,
      subject,
      body,
      invitees: getInviteeIds(recipients),
    });

  return (
    <ModalBeta
      id="invite-room-modal"
      data-testid="invite-room-modal"
      size={size}
      isOpen
      onModalClose={onClose}
    >
      <ModalBeta.Header onModalClose={onClose}>
        {t('webconference.invitation.title')}
      </ModalBeta.Header>
      <ModalBeta.Body>
        <div className="d-flex flex-column gap-12">
          <InvitationRecipients
            roomId={room.id}
            recipients={recipients}
            onChange={setRecipients}
          />
          <FormControl id="invitation-subject">
            <Label>{t('webconference.invitation.subject.label')}</Label>
            <Input
              data-testid="invite-room-modal-subject"
              type="text"
              size="lg"
              value={subject}
              placeholder={t('webconference.invitation.subject.placeholder')}
              onChange={(event) => setSubject(event.target.value)}
            />
          </FormControl>
          <p id={MESSAGE_LABEL_ID} className="small mb-0">
            {t('webconference.invitation.message.label')}
          </p>
          {/* The editor takes no label of its own: the group around it carries the name. */}
          <div
            data-testid="invite-room-modal-message"
            role="group"
            aria-labelledby={MESSAGE_LABEL_ID}
          >
            <Editor
              content={defaultBody}
              mode="edit"
              variant="outline"
              focus={false}
              onContentChange={({ editor }: { editor: EditorInstance }) =>
                setBody(editor.getHTML())
              }
            />
          </div>
          <Alert type="warning">
            {t('webconference.invitation.link.warning')}
          </Alert>
        </div>
      </ModalBeta.Body>
      <ModalBeta.Footer>
        <ButtonBeta
          data-testid="invite-room-modal-cancel"
          variant="ghost"
          color="tertiary"
          onClick={onClose}
        >
          {t('webconference.cancel')}
        </ButtonBeta>
        <ButtonBeta
          data-testid="invite-room-modal-send"
          leftIcon={<IconSend />}
          isLoading={isSending}
          disabled={isSending}
          onClick={handleSend}
        >
          {t('webconference.send')}
        </ButtonBeta>
      </ModalBeta.Footer>
    </ModalBeta>
  );
};
