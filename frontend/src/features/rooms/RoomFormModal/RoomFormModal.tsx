import {
  Button,
  FormControl,
  Input,
  Label,
  Modal,
  Select,
} from '@edifice.io/react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';
import {
  ROOM_NAME_MAX_LENGTH,
  RoomFormValues,
  getRoomFormDefaultValues,
  isRoomFormComplete,
} from './room-form';
import { RoomFormOptions } from './RoomFormOptions';
import { useRoomFormSubmit } from './useRoomFormSubmit';

type RoomFormModalProps = {
  // Edits this room, or creates a new one when absent.
  room?: Room;
  onClose: () => void;
};

const FORM_ID = 'room-form';

export const RoomFormModal = ({ room, onClose }: RoomFormModalProps) => {
  const { t } = useTranslation('webconference');
  const { structures, hasSeveralStructures } = useUserStructures();
  const { submitRoom, isSubmitting } = useRoomFormSubmit(room, onClose);
  const { register, control, handleSubmit, watch } = useForm<RoomFormValues>({
    defaultValues: getRoomFormDefaultValues(room, structures[0]?.id ?? ''),
  });

  const values = watch();
  const structureOptions = structures.map(({ id, name }) => ({
    value: id,
    label: name,
  }));

  return (
    <Modal id="room-form-modal" isOpen onModalClose={onClose}>
      <Modal.Header onModalClose={onClose}>
        {room ? t('webconference.room.edit') : t('webconference.room.create')}
      </Modal.Header>
      <Modal.Body>
        <form
          id={FORM_ID}
          className="d-flex flex-column gap-24"
          onSubmit={handleSubmit(submitRoom)}
        >
          {hasSeveralStructures && (
            <FormControl id="room-structure">
              <Label>{t('webconference.structure')}</Label>
              <Controller
                name="structure"
                control={control}
                render={({ field }) => (
                  <Select
                    block
                    options={structureOptions}
                    selectedValue={structureOptions.find(
                      ({ value }) => value === field.value,
                    )}
                    placeholderOption={t('webconference.structure')}
                    onValueChange={(option) =>
                      field.onChange(
                        typeof option === 'string' ? option : option.value,
                      )
                    }
                  />
                )}
              />
            </FormControl>
          )}
          <FormControl id="room-name" isRequired>
            <Label>{t('webconference.room.name')}</Label>
            <Input
              type="text"
              size="md"
              maxLength={ROOM_NAME_MAX_LENGTH}
              showCounter
              {...register('name', {
                required: true,
                maxLength: ROOM_NAME_MAX_LENGTH,
              })}
            />
          </FormControl>
          <RoomFormOptions
            control={control}
            register={register}
            allowStreaming={values.allow_streaming}
          />
        </form>
      </Modal.Body>
      <Modal.Footer>
        <Button color="tertiary" variant="ghost" onClick={onClose}>
          {t('webconference.cancel')}
        </Button>
        <Button
          type="submit"
          form={FORM_ID}
          isLoading={isSubmitting}
          disabled={!isRoomFormComplete(values) || isSubmitting}
        >
          {room ? t('webconference.update') : t('webconference.create')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
