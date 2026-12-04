import { act, renderHook } from '@testing-library/react';
import { ReactNode } from 'react';
import { ROOMS_EMPTY_TITLE_ID } from '~/config/headings';
import { ROOM_LIST_TITLE_ID } from '~/features/rooms/RoomList/RoomList';
import {
  RoomsProvider,
  useRoomModals,
} from '~/features/rooms/RoomsProvider/RoomsProvider';
import { mockRooms } from '~/mocks/rooms';
import { Room } from '~/models/room';
import { useFocusRoomsHeadingAfterDeletion } from './useFocusRoomsHeadingAfterDeletion';

const [firstRoom, secondRoom] = mockRooms;

const wrapper = ({ children }: { children: ReactNode }) => (
  <RoomsProvider>{children}</RoomsProvider>
);

const renderFocusHook = (rooms: Room[] | undefined) =>
  renderHook(
    (props: { rooms: Room[] | undefined }) => {
      useFocusRoomsHeadingAfterDeletion(props.rooms);
      return useRoomModals();
    },
    { wrapper, initialProps: { rooms } },
  );

const headings: HTMLElement[] = [];
const addHeading = (id: string) => {
  const heading = document.createElement('h2');
  heading.id = id;
  heading.tabIndex = -1;
  document.body.append(heading);
  headings.push(heading);
  return heading;
};

afterEach(() => {
  headings.splice(0).forEach((heading) => heading.remove());
});

describe('useFocusRoomsHeadingAfterDeletion', () => {
  test('waits for the deleted room to leave the list, then focuses its heading', () => {
    const listTitle = addHeading(ROOM_LIST_TITLE_ID);
    const { result, rerender } = renderFocusHook([firstRoom, secondRoom]);

    act(() => result.current.closeModalOnDeletedRoom(firstRoom.id));
    expect(listTitle).not.toHaveFocus();

    rerender({ rooms: [secondRoom] });
    expect(listTitle).toHaveFocus();
  });

  test('focuses the empty screen heading once the last room is gone', () => {
    const emptyTitle = addHeading(ROOMS_EMPTY_TITLE_ID);
    const { result, rerender } = renderFocusHook([firstRoom]);

    act(() => result.current.closeModalOnDeletedRoom(firstRoom.id));
    rerender({ rooms: [] });

    expect(emptyTitle).toHaveFocus();
  });

  test('waits while the rooms are not loaded', () => {
    const listTitle = addHeading(ROOM_LIST_TITLE_ID);
    const { result, rerender } = renderFocusHook([firstRoom, secondRoom]);

    act(() => result.current.closeModalOnDeletedRoom(firstRoom.id));
    rerender({ rooms: undefined });

    expect(listTitle).not.toHaveFocus();
  });

  test('moves the focus once only', () => {
    const listTitle = addHeading(ROOM_LIST_TITLE_ID);
    const { result, rerender } = renderFocusHook([firstRoom, secondRoom]);
    act(() => result.current.closeModalOnDeletedRoom(firstRoom.id));
    rerender({ rooms: [secondRoom] });

    listTitle.blur();
    rerender({ rooms: [{ ...secondRoom }] });

    expect(listTitle).not.toHaveFocus();
  });

  test('leaves the focus alone without any rooms heading on screen', () => {
    const { result, rerender } = renderFocusHook([firstRoom]);

    act(() => result.current.closeModalOnDeletedRoom(firstRoom.id));
    rerender({ rooms: [] });

    expect(document.body).toHaveFocus();
  });
});
