import { useEdificeClient } from '@edifice.io/react';
import { useMemo } from 'react';

export type Structure = {
  id: string;
  name: string;
};

export const useUserStructures = () => {
  const { user } = useEdificeClient();

  return useMemo(() => {
    const structures: Structure[] = (user?.structures ?? []).map(
      (id, index) => ({ id, name: user?.structureNames[index] ?? '' }),
    );
    return {
      structures,
      hasSeveralStructures: structures.length > 1,
      getStructureName: (structureId: string | null) =>
        structures.find(({ id }) => id === structureId)?.name,
    };
  }, [user]);
};
