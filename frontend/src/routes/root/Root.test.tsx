import { screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '~/mocks/render';
import { routes } from '~/routes';

describe('Root route', () => {
  test('shows the application header once the client is initialised', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });

    renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByRole('heading', { name: 'Visioconférence' }),
    ).toBeInTheDocument();
  });
});
