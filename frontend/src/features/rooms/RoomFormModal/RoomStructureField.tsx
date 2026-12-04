import { FormControl, Label, Select } from '@edifice.io/react';
import { Control, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Structure } from '~/hooks/useUserStructures';
import { getSelectValue } from '~/utils/select';
import { RoomFormValues } from './room-form';

type RoomStructureFieldProps = {
  control: Control<RoomFormValues>;
  structures: Structure[];
};

const LABEL_ID = 'room-structure-label';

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
    <FormControl id="room-structure" data-testid="room-structure-field">
      {/* Select ignores the FormControl id, which leaves the label pointing at nothing:
          the group around it carries the name instead. */}
      <div id={LABEL_ID}>
        <Label>{t('webconference.structure')}</Label>
      </div>
      <div
        data-testid="room-structure-field-select"
        role="group"
        aria-labelledby={LABEL_ID}
      >
        <Controller
          name="structure"
          control={control}
          render={({ field }) => (
            <Select
              block
              options={options}
              selectedValue={options.find(({ value }) => value === field.value)}
              placeholderOption={t('webconference.structure')}
              onValueChange={(option) => field.onChange(getSelectValue(option))}
            />
          )}
        />
      </div>
    </FormControl>
  );
};
