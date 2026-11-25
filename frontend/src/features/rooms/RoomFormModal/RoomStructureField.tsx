import { FormControl, Label, Select } from '@edifice.io/react';
import { Control, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Structure } from '~/hooks/useUserStructures';
import { RoomFormValues } from './room-form';

type RoomStructureFieldProps = {
  control: Control<RoomFormValues>;
  structures: Structure[];
};

export const RoomStructureField = ({
  control,
  structures,
}: RoomStructureFieldProps) => {
  const { t } = useTranslation('webconference');
  const options = structures.map(({ id, name }) => ({
    value: id,
    label: name,
  }));

  return (
    <FormControl id="room-structure">
      <Label>{t('webconference.structure')}</Label>
      <Controller
        name="structure"
        control={control}
        render={({ field }) => (
          <Select
            block
            options={options}
            selectedValue={options.find(({ value }) => value === field.value)}
            placeholderOption={t('webconference.structure')}
            onValueChange={(option) =>
              field.onChange(typeof option === 'string' ? option : option.value)
            }
          />
        )}
      />
    </FormControl>
  );
};
