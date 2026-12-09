import { FormControl, FormText } from '@edifice.io/react';
import { Editor, EditorInstance, EditorRef } from '@edifice.io/react/editor';
import { RefObject, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useInnerFieldAttributes } from '~/hooks/useInnerFieldAttributes';
import styles from './InviteRoomModal.module.css';

type InvitationMessageFieldProps = {
  defaultBody: string;
  editorRef: RefObject<EditorRef>;
  error?: string;
  onChange: (body: string) => void;
};

const LABEL_ID = 'invitation-message-label';
const ERROR_ID = 'invitation-message-error';

export const InvitationMessageField = ({
  defaultBody,
  editorRef,
  error,
  onChange,
}: InvitationMessageFieldProps) => {
  const { t } = useTranslation('webconference');
  const containerRef = useRef<HTMLDivElement>(null);
  useInnerFieldAttributes(containerRef, '[role="textbox"]', {
    'aria-labelledby': LABEL_ID,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': error ? ERROR_ID : undefined,
  });

  return (
    <FormControl
      id="invitation-message"
      status={error ? 'invalid' : undefined}
      className={styles.field}
    >
      <p id={LABEL_ID} className={styles.label}>
        {t('webconference.invitation.message.label')}
      </p>
      <div ref={containerRef} data-testid="invite-room-modal-message">
        <Editor
          ref={editorRef}
          content={defaultBody}
          mode="edit"
          variant="outline"
          focus={false}
          onContentChange={({ editor }: { editor: EditorInstance }) =>
            onChange(editor.getHTML())
          }
        />
      </div>
      {error && (
        <div id={ERROR_ID} data-testid="invite-room-modal-message-error">
          <FormText>{error}</FormText>
        </div>
      )}
    </FormControl>
  );
};
