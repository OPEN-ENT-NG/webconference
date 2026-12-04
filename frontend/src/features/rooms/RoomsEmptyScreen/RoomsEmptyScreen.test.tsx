import { screen, within } from '@testing-library/react';
import { renderWithRooms } from '~/mocks/render';
import { RoomsEmptyScreen } from './RoomsEmptyScreen';

const getIllustration = () =>
  within(screen.getByTestId('rooms-empty-screen')).getByRole('presentation');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RoomsEmptyScreen', () => {
  test('shows its illustration at full size from the medium breakpoint', () => {
    renderWithRooms(<RoomsEmptyScreen />);

    const illustration = getIllustration();
    expect(illustration).toHaveAttribute('width', '250');
    expect(illustration).toHaveAttribute('height', '178');
  });

  test('shrinks its illustration on a small screen', () => {
    vi.stubGlobal('innerWidth', 375);
    renderWithRooms(<RoomsEmptyScreen />);

    const illustration = getIllustration();
    expect(illustration).toHaveAttribute('width', '200');
    expect(illustration).toHaveAttribute('height', '142');
  });
});
