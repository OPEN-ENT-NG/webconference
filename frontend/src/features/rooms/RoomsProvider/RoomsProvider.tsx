import {
  ReactNode,
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useReturnFocus } from '~/hooks/useReturnFocus';

export type RoomModal = 'create' | 'edit' | 'share' | 'invite' | 'delete';

type RoomsContextValue = {
  selectedRoomId: string | null;
  selectRoom: (roomId: string) => void;
  openedModal: RoomModal | null;
  openModal: (modal: RoomModal, trigger: HTMLElement | null) => void;
  closeModal: () => void;
  closeModalOnDeletedRoom: (roomId: string) => void;
  deletedRoomId: string | null;
  clearDeletedRoom: () => void;
};

const RoomsContext = createContext<RoomsContextValue | null>(null);

export const RoomsProvider = ({ children }: { children: ReactNode }) => {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [openedModal, setOpenedModal] = useState<RoomModal | null>(null);
  const [deletedRoomId, setDeletedRoomId] = useState<string | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  useReturnFocus(openedModal !== null, returnFocusRef);

  const value = useMemo(
    () => ({
      selectedRoomId,
      selectRoom: setSelectedRoomId,
      openedModal,
      openModal: (modal: RoomModal, trigger: HTMLElement | null) => {
        returnFocusRef.current = trigger;
        setOpenedModal(modal);
      },
      closeModal: () => setOpenedModal(null),
      // The actions menu now acts on another room, or is gone: the rooms page moves the focus
      // once its list no longer shows the deleted room.
      closeModalOnDeletedRoom: (roomId: string) => {
        returnFocusRef.current = null;
        setDeletedRoomId(roomId);
        setOpenedModal(null);
      },
      deletedRoomId,
      clearDeletedRoom: () => setDeletedRoomId(null),
    }),
    [selectedRoomId, openedModal, deletedRoomId],
  );

  return (
    <RoomsContext.Provider value={value}>{children}</RoomsContext.Provider>
  );
};

const useRoomsContext = () => {
  const context = useContext(RoomsContext);
  if (!context) {
    throw new Error('Rooms hooks must be used within a RoomsProvider');
  }
  return context;
};

export const useRoomModals = () => {
  const { openedModal, openModal, closeModal, closeModalOnDeletedRoom } =
    useRoomsContext();
  return { openedModal, openModal, closeModal, closeModalOnDeletedRoom };
};

export const useRoomSelection = () => {
  const { selectedRoomId, selectRoom } = useRoomsContext();
  return { selectedRoomId, selectRoom };
};

export const useDeletedRoom = () => {
  const { deletedRoomId, clearDeletedRoom } = useRoomsContext();
  return { deletedRoomId, clearDeletedRoom };
};
