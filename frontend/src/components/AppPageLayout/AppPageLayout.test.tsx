import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '~/mocks/render';
import { AppPageLayout } from './AppPageLayout';

describe('AppPageLayout', () => {
  test('shows the platform header, the app header and the page', async () => {
    renderWithProviders(
      <AppPageLayout data-testid="page" appHeader={<p>En-tête de l'app</p>}>
        <p>Contenu de la page</p>
      </AppPageLayout>,
    );

    expect(
      await within(screen.getByTestId('app-page-layout-header')).findByTestId(
        'header-notifications-button',
      ),
    ).toBeInTheDocument();
    const content = screen.getByTestId('app-page-layout-content');
    expect(within(content).getByText("En-tête de l'app")).toBeInTheDocument();
    expect(within(content).getByText('Contenu de la page')).toBeInTheDocument();
    expect(screen.getByTestId('page')).toContainElement(content);
  });

  test('lays the background of the page over the whole window, not only the main area', async () => {
    renderWithProviders(
      <AppPageLayout data-testid="page">
        <p>Contenu de la page</p>
      </AppPageLayout>,
    );

    const content = await screen.findByTestId('app-page-layout-content');
    expect(content).toHaveAttribute('data-background', 'default');
    expect(screen.getByTestId('page')).toHaveAttribute(
      'data-background',
      'default',
    );
  });

  test('opens the notifications from the header and closes them from the list', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AppPageLayout>
        <p>Contenu de la page</p>
      </AppPageLayout>,
    );
    const notifications = screen.getByTestId('app-page-layout-notifications');
    expect(notifications).not.toHaveClass('pagelayout-overlay-open');

    await user.click(await screen.findByTestId('header-notifications-button'));

    expect(notifications).toHaveClass('pagelayout-overlay-open');
    await user.click(
      await within(notifications).findByTestId(
        'notification-list-close-button',
      ),
    );
    expect(notifications).not.toHaveClass('pagelayout-overlay-open');
    expect(
      within(notifications).queryByTestId('notification-list-close-button'),
    ).not.toBeInTheDocument();
  });
});
