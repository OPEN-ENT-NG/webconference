import { useToast } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { ERROR_TOAST_OPTIONS } from '~/config/toast';
import { Invitation } from '~/models/room';
import { useSendInvitation } from '~/services/queries/rooms.queries';
import { getInvitationError } from './invitation';

export const useInvitationSubmit = (roomId: string, onDone: () => void) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const sendInvitation = useSendInvitation();

  const submitInvitation = (invitation: Invitation) => {
    const error = getInvitationError(invitation);
    if (error) {
      toast.error(t(error), ERROR_TOAST_OPTIONS);
      return;
    }

    sendInvitation.mutate(
      { roomId, invitation },
      {
        onSuccess: () => {
          toast.success(t('webconference.invitation.success'));
          onDone();
        },
        onError: () =>
          toast.error(
            t('webconference.invitation.send.error'),
            ERROR_TOAST_OPTIONS,
          ),
      },
    );
  };

  return { submitInvitation, isSending: sendInvitation.isPending };
};
