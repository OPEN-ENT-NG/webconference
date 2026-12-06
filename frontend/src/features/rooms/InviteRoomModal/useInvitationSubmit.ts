import { useTranslation } from 'react-i18next';
import { useActionToast } from '~/hooks/useActionToast';
import { Invitation } from '~/models/room';
import { useSendInvitation } from '~/services/queries/rooms.queries';
import { INVITATION_TOAST_ID } from './invitation';

export const useInvitationSubmit = (roomId: string, onDone: () => void) => {
  const { t } = useTranslation('webconference');
  const toast = useActionToast(INVITATION_TOAST_ID);
  const sendInvitation = useSendInvitation();

  const submitInvitation = (invitation: Invitation) =>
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

  return {
    submitInvitation,
    clearError: toast.clearError,
    isSending: sendInvitation.isPending,
  };
};
