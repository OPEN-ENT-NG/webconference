import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithRooms } from '~/mocks/render';
import { CopyLinkField } from './CopyLinkField';

const LINK = 'https://ent.example/webconference/rooms/room-1/join';

describe('CopyLinkField', () => {
  test('shows the link in a read-only field', () => {
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );

    const field = screen.getByLabelText("Lien via l'ENT");
    expect(field).toHaveValue(LINK);
    expect(field).toHaveAttribute('readonly');
  });

  test('copies the link and confirms it', async () => {
    const user = userEvent.setup();
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );

    await user.click(screen.getByRole('button', { name: 'Copier le lien' }));

    await expect(navigator.clipboard.readText()).resolves.toBe(LINK);
    expect(
      await screen.findByText('Le lien est copié dans le presse-papier.'),
    ).toBeInTheDocument();
  });

  test('keeps a named copy button when only its icon fits', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('innerWidth', 375);
    renderWithRooms(
      <CopyLinkField
        id="ent-link"
        label="Lien via l'ENT"
        link={LINK}
        helperText="Valable pour la séance en cours."
      />,
    );

    const button = screen.getByRole('button', { name: 'Copier le lien' });
    expect(button).not.toHaveTextContent('Copier le lien');
    expect(
      screen.getByText('Valable pour la séance en cours.'),
    ).toBeInTheDocument();

    await user.click(button);
    await expect(navigator.clipboard.readText()).resolves.toBe(LINK);
    vi.unstubAllGlobals();
  });

  test('reports a failed copy', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('denied'),
    );
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );

    await user.click(screen.getByRole('button', { name: 'Copier le lien' }));

    expect(
      await screen.findByText(
        'Une erreur est survenue lors de la copie du lien.',
      ),
    ).toBeInTheDocument();
  });
});
