import { ConfirmModal, useToast } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { useRegenerateGuestLink } from '~/services/queries/rooms.queries';

type RegenerateGuestLinkModalProps = {
  roomId: string;
  isOpen: boolean;
  onClose: () => void;
};

export const RegenerateGuestLinkModal = ({
  roomId,
  isOpen,
  onClose,
}: RegenerateGuestLinkModalProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const regenerateGuestLink = useRegenerateGuestLink();

  const handleConfirm = () => {
    if (regenerateGuestLink.isPending) return;
    regenerateGuestLink.mutate(roomId, {
      onSuccess: () =>
        toast.success(t('webconference.guest.link.regenerate.success')),
      onError: () =>
        toast.error(t('webconference.guest.link.regenerate.error')),
      onSettled: onClose,
    });
  };

  return (
    <ConfirmModal
      id="regenerate-guest-link-modal"
      isOpen={isOpen}
      header={t('webconference.guest.link.regenerate')}
      body={t('webconference.guest.link.regenerate.confirmation')}
      okText={t('webconference.guest.link.regenerate')}
      koText={t('webconference.cancel')}
      onSuccess={handleConfirm}
      onCancel={onClose}
    />
  );
};
