import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithRooms } from '~/mocks/render';
import { CopyLinkField } from './CopyLinkField';

const LINK = 'https://ent.example/webconference/rooms/room-1/join';
const COPY_ENT_LINK = "Copier le lien – Lien via l'ENT";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CopyLinkField', () => {
  test('shows the link in a read-only field without description', () => {
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );

    const field = screen.getByLabelText("Lien via l'ENT");
    expect(field).toHaveValue(LINK);
    expect(field).toHaveAttribute('readonly');
    expect(field).not.toHaveAttribute('aria-describedby');
  });

  test('selects the whole link when the user clicks in the field', async () => {
    const user = userEvent.setup();
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );
    const field = screen.getByLabelText<HTMLInputElement>("Lien via l'ENT");

    // A click alone would only place the caret.
    await user.click(field);

    expect(field).toHaveFocus();
    expect([field.selectionStart, field.selectionEnd]).toEqual([
      0,
      LINK.length,
    ]);
  });

  test('copies the link and confirms it', async () => {
    const user = userEvent.setup();
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );

    const button = screen.getByRole('button', { name: COPY_ENT_LINK });
    expect(button).toHaveTextContent('Copier le lien');
    await user.click(button);

    await expect(navigator.clipboard.readText()).resolves.toBe(LINK);
    expect(
      await screen.findByText('Le lien est copié dans le presse-papier.'),
    ).toBeInTheDocument();
  });

  test('tells the copy buttons of several links apart', () => {
    renderWithRooms(
      <>
        <CopyLinkField id="ent-link" label="Lien ENT" link={LINK} />
        <CopyLinkField id="guest-link" label="Lien invité" link={LINK} />
      </>,
    );

    expect(
      screen.getByRole('button', { name: 'Copier le lien – Lien ENT' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copier le lien – Lien invité' }),
    ).toBeInTheDocument();
  });

  test('shows its notice as an info alert that describes the link', () => {
    renderWithRooms(
      <CopyLinkField
        id="guest-link"
        label="Lien invité"
        link={LINK}
        notice="Valable pour la séance en cours."
      />,
    );

    expect(screen.getByRole('alert')).toHaveClass('alert-info');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Valable pour la séance en cours.',
    );
    expect(screen.getByLabelText('Lien invité')).toHaveAccessibleDescription(
      'Valable pour la séance en cours.',
    );
  });

  test('reports a failed copy until the user closes it', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('denied'),
    );
    renderWithRooms(
      <CopyLinkField id="ent-link" label="Lien via l'ENT" link={LINK} />,
    );

    await user.click(screen.getByRole('button', { name: COPY_ENT_LINK }));

    const toast = await screen.findByRole('alert');
    expect(toast).toHaveTextContent(
      'Une erreur est survenue lors de la copie du lien.',
    );
    // Its close button replaces the auto-close.
    expect(within(toast).getByRole('button')).toBeInTheDocument();
    expect(toast).toHaveClass('is-dismissible');
  });
});
