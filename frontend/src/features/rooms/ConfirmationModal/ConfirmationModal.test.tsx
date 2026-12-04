import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { ConfirmationModal } from './ConfirmationModal';

const renderModal = (isConfirming = false) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmationModal
      id="confirmation-modal"
      isOpen
      title="Supprimer la salle ?"
      confirmLabel="Supprimer"
      confirmIcon={null}
      isDestructive
      isConfirming={isConfirming}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      La salle sera supprimée.
    </ConfirmationModal>,
  );
  return {
    user: userEvent.setup(),
    onConfirm,
    onCancel,
    dialog: screen.getByRole('dialog', { name: 'Supprimer la salle ?' }),
  };
};

const ModalOpener = () => {
  const [isOpen, setIsOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={openerRef} type="button" onClick={() => setIsOpen(true)}>
        Ouvrir
      </button>
      <ConfirmationModal
        id="confirmation-modal"
        isOpen={isOpen}
        title="Supprimer la salle ?"
        confirmLabel="Supprimer"
        confirmIcon={null}
        returnFocusRef={openerRef}
        onConfirm={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      >
        La salle sera supprimée.
      </ConfirmationModal>
    </>
  );
};

describe('ConfirmationModal', () => {
  test('cancels without confirming', async () => {
    const { user, dialog, onConfirm, onCancel } = renderModal();

    expect(dialog).toHaveAccessibleDescription('La salle sera supprimée.');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('cancels on Escape', async () => {
    const { user, onConfirm, onCancel } = renderModal();

    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('blocks a second confirmation while the first one runs', async () => {
    const { dialog } = renderModal(true);

    expect(
      within(dialog).getByRole('button', { name: /Supprimer/ }),
    ).toBeDisabled();
  });

  test('ignores its confirm button while it fades out', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const modal = (isOpen: boolean) => (
      <ConfirmationModal
        id="confirmation-modal"
        isOpen={isOpen}
        title="Supprimer la salle ?"
        confirmLabel="Supprimer"
        confirmIcon={null}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      >
        La salle sera supprimée.
      </ConfirmationModal>
    );
    const { rerender } = render(modal(true));

    rerender(modal(false));
    await user.click(screen.getByTestId('confirmation-modal-confirm'));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('gives the focus back to the element that opened it', async () => {
    const user = userEvent.setup();
    render(<ModalOpener />);
    const opener = screen.getByRole('button', { name: 'Ouvrir' });

    await user.click(opener);
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Annuler',
      }),
    );

    expect(opener).toHaveFocus();
  });
});
