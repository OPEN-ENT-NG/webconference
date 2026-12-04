import { useToast } from '@edifice.io/react';
import { IconRefresh } from '@edifice.io/react/icons';
import { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ERROR_TOAST_OPTIONS } from '~/config/toast';
import { ConfirmationModal } from '~/features/rooms/ConfirmationModal/ConfirmationModal';
import { useRegenerateGuestLink } from '~/services/queries/rooms.queries';

type RegenerateGuestLinkModalProps = {
  roomId: string;
  isOpen: boolean;
  returnFocusRef: RefObject<HTMLElement>;
  onClose: () => void;
};

export const RegenerateGuestLinkModal = ({
  roomId,
  isOpen,
  returnFocusRef,
  onClose,
}: RegenerateGuestLinkModalProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const regenerateGuestLink = useRegenerateGuestLink();

  const handleConfirm = () =>
    regenerateGuestLink.mutate(roomId, {
      onSuccess: () =>
        toast.success(t('webconference.guest.link.regenerate.success')),
      onError: () =>
        toast.error(
          t('webconference.guest.link.regenerate.error'),
          ERROR_TOAST_OPTIONS,
        ),
      onSettled: onClose,
    });

  return (
    <ConfirmationModal
      id="regenerate-guest-link-modal"
      data-testid="regenerate-guest-link-modal"
      isOpen={isOpen}
      title={t('webconference.guest.link.regenerate.title')}
      confirmLabel={t('webconference.guest.link.regenerate')}
      confirmIcon={<IconRefresh />}
      isConfirming={regenerateGuestLink.isPending}
      returnFocusRef={returnFocusRef}
      onConfirm={handleConfirm}
      onCancel={onClose}
    >
      {t('webconference.guest.link.regenerate.confirmation')}
    </ConfirmationModal>
  );
};
