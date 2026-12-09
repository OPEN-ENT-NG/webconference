import {
  Alert,
  ButtonBeta,
  Flex,
  FormControl,
  FormText,
  Input,
  Label,
  ModalBeta,
} from '@edifice.io/react';
import { EditorRef } from '@edifice.io/react/editor';
import { IconSend } from '@edifice.io/react/icons';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalSize } from '~/hooks/useModalSize';
import { Room } from '~/models/room';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import { getRoomJoinUrl } from '~/utils/room';
import {
  INVITATION_FIELDS,
  InvitationField,
  InvitationRecipient,
  escapeHtml,
  getInvitationErrors,
  getInviteeIds,
} from './invitation';
import { InvitationMessageField } from './InvitationMessageField';
import { InvitationRecipients } from './InvitationRecipients';
import { useInvitationSubmit } from './useInvitationSubmit';

const SUBJECT_ID = 'invitation-subject';
const SUBJECT_ERROR_ID = 'invitation-subject-error';

type InviteRoomModalProps = {
  room: Room;
  onClose: () => void;
};

export const InviteRoomModal = ({ room, onClose }: InviteRoomModalProps) => {
  const { t } = useTranslation('webconference');
  const link = getRoomJoinUrl(room.id);
  // Not the former "default.body" key: platforms may still override it with the text of the former
  // module, whose {0} was the link, and the room name would end up in the href. The values are not
  // given to t: i18next would read a "[[link]]" typed in the room name as a placeholder.
  const defaultBody = fillIndexedPlaceholders(
    t('webconference.invitation.message.default'),
    [escapeHtml(room.name), link],
  );
  const [recipients, setRecipients] = useState<InvitationRecipient[]>([]);
  const [subject, setSubject] = useState(() =>
    t('webconference.invitation.default.subject', { name: room.name }),
  );
  const [body, setBody] = useState(defaultBody);
  const [hasTriedSending, setHasTriedSending] = useState(false);
  const { submitInvitation, clearError, isSending } = useInvitationSubmit(
    room.id,
    onClose,
  );
  const size = useModalSize('l');
  const recipientsRef = useRef<HTMLDivElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<EditorRef>(null);

  const invitation = {
    link,
    subject,
    body,
    invitees: getInviteeIds(recipients),
  };
  // Once a send is tried, each field shows its error until it is fixed.
  const errors = hasTriedSending ? getInvitationErrors(invitation) : {};
  const getError = (field: InvitationField) => {
    const error = errors[field];
    return error && t(error);
  };

  const focusField: Record<InvitationField, () => void> = {
    recipients: () =>
      recipientsRef.current
        ?.querySelector<HTMLElement>('[role="combobox"]')
        ?.focus(),
    subject: () => subjectRef.current?.focus(),
    message: () => editorRef.current?.setFocus('end'),
  };

  const handleSend = () => {
    const sendErrors = getInvitationErrors(invitation);
    const firstInvalidField = INVITATION_FIELDS.find(
      (field) => sendErrors[field],
    );
    setHasTriedSending(true);
    if (firstInvalidField) {
      focusField[firstInvalidField]();
      return;
    }
    submitInvitation(invitation);
  };

  const handleClose = () => {
    clearError();
    onClose();
  };

  const subjectError = getError('subject');

  return (
    <ModalBeta
      id="invite-room-modal"
      data-testid="invite-room-modal"
      size={size}
      isOpen
      onModalClose={handleClose}
    >
      <ModalBeta.Header onModalClose={handleClose}>
        {t('webconference.invitation.title')}
      </ModalBeta.Header>
      <ModalBeta.Body>
        <Flex direction="column" gap="12">
          <div ref={recipientsRef}>
            <InvitationRecipients
              roomId={room.id}
              recipients={recipients}
              error={getError('recipients')}
              onChange={setRecipients}
            />
          </div>
          <FormControl
            id={SUBJECT_ID}
            status={subjectError ? 'invalid' : undefined}
          >
            <Label>{t('webconference.invitation.subject.label')}</Label>
            <Input
              ref={subjectRef}
              data-testid="invite-room-modal-subject"
              type="text"
              size="lg"
              value={subject}
              placeholder={t('webconference.invitation.subject.placeholder')}
              aria-invalid={!!subjectError}
              aria-describedby={subjectError ? SUBJECT_ERROR_ID : undefined}
              onChange={(event) => setSubject(event.target.value)}
            />
            {subjectError && (
              <div
                id={SUBJECT_ERROR_ID}
                data-testid="invite-room-modal-subject-error"
              >
                <FormText>{subjectError}</FormText>
              </div>
            )}
          </FormControl>
          <InvitationMessageField
            defaultBody={defaultBody}
            editorRef={editorRef}
            error={getError('message')}
            onChange={setBody}
          />
          <Alert type="warning">
            {t('webconference.invitation.link.warning')}
          </Alert>
        </Flex>
      </ModalBeta.Body>
      <ModalBeta.Footer>
        <ButtonBeta
          data-testid="invite-room-modal-cancel"
          variant="ghost"
          color="tertiary"
          onClick={handleClose}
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
