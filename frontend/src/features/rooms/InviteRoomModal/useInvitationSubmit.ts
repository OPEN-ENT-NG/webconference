import { useToast } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { Invitation } from '~/models/room';
import { useSendInvitation } from '~/services/queries/rooms.queries';
import { getInvitationError } from './invitation';

export const useInvitationSubmit = (roomId: string, onDone: () => void) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const sendInvitation = useSendInvitation();

  const submitInvitation = (invitation: Invitation) => {
    if (sendInvitation.isPending) return;

    const error = getInvitationError(invitation);
    if (error) {
      toast.error(t(error));
      return;
    }

    sendInvitation.mutate(
      { roomId, invitation },
      {
        onSuccess: () => {
          toast.success(t('webconference.invitation.success'));
          onDone();
        },
        onError: () => toast.error(t('webconference.invitation.send.error')),
      },
    );
  };

  return { submitInvitation, isSending: sendInvitation.isPending };
};
