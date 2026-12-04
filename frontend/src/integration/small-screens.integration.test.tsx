import { screen, within } from '@testing-library/react';
import { stubSmallScreen } from './browser';
import {
  findRoomButton,
  findRoomDetails,
  findRoomList,
  renderApp,
} from './renderApp';
import { mockRoomsApi } from './roomsApi';

describe('On a small screen', () => {
  test('lays the room cards out in a row above the details', async () => {
    stubSmallScreen();
    mockRoomsApi();
    renderApp();

    const list = await findRoomList();
    expect(list).toHaveClass('overflow-x-auto');
    expect(list).not.toHaveClass('flex-column');
    within(list)
      .getAllByRole('listitem')
      .forEach((item) => expect(item).toHaveClass('flex-shrink-0'));
    const details = await findRoomDetails('Conseil de classe');
    // The list comes first in the page, so above the stacked details.
    expect(
      list.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test('brings the details of the chosen room into view and focus', async () => {
    const { scrollIntoView } = stubSmallScreen();
    mockRoomsApi();
    const { user } = renderApp();

    await user.click(await findRoomButton('Réunion parents-professeurs'));

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Réunion parents-professeurs',
      }),
    ).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'nearest',
    });
  });

  test('shows the text of the copy buttons', async () => {
    stubSmallScreen();
    mockRoomsApi();
    renderApp();

    const details = await findRoomDetails('Conseil de classe');
    // The guest link shows once the platform allows public links.
    await within(details).findByLabelText('Lien invité (sans compte ENT)');
    const copyButtons = within(details).getAllByRole('button', {
      name: /^Copier le lien – /,
    });
    expect(copyButtons).toHaveLength(2);
    copyButtons.forEach((button) =>
      expect(button).toHaveTextContent('Copier le lien'),
    );
  });

  test('opens the room form with the small modal size', async () => {
    stubSmallScreen();
    mockRoomsApi();
    const { user } = renderApp();

    await user.click(
      await within(await screen.findByTestId('root-header')).findByRole(
        'button',
        { name: 'Créer une salle' },
      ),
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Créer une salle',
    });
    expect(dialog.closest('.modal-beta')).toHaveClass('modal-beta--s');
  });
});
