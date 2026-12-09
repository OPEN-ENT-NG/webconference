import { ButtonBeta, ModalBeta } from '@edifice.io/react';
import { ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalSize } from '~/hooks/useModalSize';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import styles from './ConfirmationModal.module.css';

type ConfirmationModalProps = {
  id: string;
  isOpen: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  confirmIcon: ReactNode;
  isDestructive?: boolean;
  isConfirming?: boolean;
  // Left out when the modal is unmounted on close by a parent that returns the focus itself.
  returnFocusRef?: RefObject<HTMLElement>;
  onConfirm: () => void;
  onCancel: () => void;
  ['data-testid']?: string;
};

export const ConfirmationModal = ({
  id,
  isOpen,
  title,
  children,
  confirmLabel,
  confirmIcon,
  isDestructive = false,
  isConfirming = false,
  returnFocusRef,
  onConfirm,
  onCancel,
  'data-testid': testId = 'confirmation-modal',
}: ConfirmationModalProps) => {
  const { t } = useTranslation('webconference');
  const size = useModalSize('m');
  useReturnFocus(isOpen, returnFocusRef);

  return (
    <ModalBeta
      id={id}
      data-testid={testId}
      size={size}
      isOpen={isOpen}
      onModalClose={onCancel}
    >
      <ModalBeta.Header onModalClose={onCancel}>{title}</ModalBeta.Header>
      <ModalBeta.Body>
        <p data-testid="confirmation-modal-message" className={styles.message}>
          {children}
        </p>
      </ModalBeta.Body>
      <ModalBeta.Footer>
        <ButtonBeta
          data-testid="confirmation-modal-cancel"
          variant="ghost"
          color="tertiary"
          onClick={onCancel}
        >
          {t('webconference.cancel')}
        </ButtonBeta>
        <ButtonBeta
          data-testid="confirmation-modal-confirm"
          color={isDestructive ? 'destructive' : 'default'}
          leftIcon={confirmIcon}
          isLoading={isConfirming}
          disabled={isConfirming}
          // The modal stays on screen while it fades out: a confirmation then would act after a cancel.
          onClick={isOpen ? onConfirm : undefined}
        >
          {confirmLabel}
        </ButtonBeta>
      </ModalBeta.Footer>
    </ModalBeta>
  );
};
