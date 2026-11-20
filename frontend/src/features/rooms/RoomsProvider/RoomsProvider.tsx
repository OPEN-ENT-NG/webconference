import { ReactNode, createContext, useContext, useMemo, useState } from 'react';

export type RoomModal = 'create' | 'edit' | 'share' | 'invite' | 'delete';

type RoomsContextValue = {
  selectedRoomId: string | null;
  selectRoom: (roomId: string) => void;
  openedModal: RoomModal | null;
  openModal: (modal: RoomModal) => void;
  closeModal: () => void;
};

const RoomsContext = createContext<RoomsContextValue | null>(null);

export const RoomsProvider = ({ children }: { children: ReactNode }) => {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [openedModal, setOpenedModal] = useState<RoomModal | null>(null);

  const value = useMemo(
    () => ({
      selectedRoomId,
      selectRoom: setSelectedRoomId,
      openedModal,
      openModal: setOpenedModal,
      closeModal: () => setOpenedModal(null),
    }),
    [selectedRoomId, openedModal],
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
  const { openedModal, openModal, closeModal } = useRoomsContext();
  return { openedModal, openModal, closeModal };
};

export const useRoomSelection = () => {
  const { selectedRoomId, selectRoom } = useRoomsContext();
  return { selectedRoomId, selectRoom };
};
