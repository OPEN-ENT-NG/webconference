import { VisuallyHidden } from '@edifice.io/react';
import { IconSend } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';

// The conversation app still routes the AngularJS compose URL to its new editor.
const getWriteMessageUrl = (userId: string) =>
  `/conversation/conversation#/write-mail/${userId}/User`;

type WriteMessageLinkProps = {
  userId: string;
  displayName: string;
};

export const WriteMessageLink = ({
  userId,
  displayName,
}: WriteMessageLinkProps) => {
  const { t } = useTranslation('webconference');

  return (
    // Button cannot render a link: this <a> borrows its ghost button classes.
    <a
      data-testid="write-message-link"
      href={getWriteMessageUrl(userId)}
      className="btn btn-ghost-primary btn-md"
    >
      <span>
        <IconSend />
        {t('webconference.opened.rooms.write')}{' '}
        <VisuallyHidden>
          {t('webconference.write-message.recipient', { name: displayName })}
        </VisuallyHidden>
      </span>
    </a>
  );
};
