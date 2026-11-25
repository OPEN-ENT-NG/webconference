import {
  Button,
  FormControl,
  FormText,
  Input,
  Label,
  Modal,
} from '@edifice.io/react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';
import {
  ROOM_NAME_MAX_LENGTH,
  RoomFormValues,
  getRoomFormDefaultValues,
} from './room-form';
import { RoomFormOptions } from './RoomFormOptions';
import { RoomStructureField } from './RoomStructureField';
import { useRoomFormSubmit } from './useRoomFormSubmit';

type RoomFormModalProps = {
  room?: Room;
  onClose: () => void;
};

const FORM_ID = 'room-form';
const NAME_ERROR_ID = 'room-name-error';

export const RoomFormModal = ({ room, onClose }: RoomFormModalProps) => {
  const { t } = useTranslation('webconference');
  const { structures, hasSeveralStructures } = useUserStructures();
  const { submitRoom, isSubmitting } = useRoomFormSubmit(room, onClose);
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RoomFormValues>({
    defaultValues: getRoomFormDefaultValues(room, structures[0]?.id ?? ''),
  });

  return (
    <Modal id="room-form-modal" isOpen onModalClose={onClose}>
      <Modal.Header onModalClose={onClose}>
        {room ? t('webconference.room.edit') : t('webconference.room.create')}
      </Modal.Header>
      <Modal.Body>
        {/* Errors show under their field rather than in the browser's own bubbles. */}
        <form
          id={FORM_ID}
          noValidate
          className="d-flex flex-column gap-24"
          onSubmit={handleSubmit(submitRoom)}
        >
          {hasSeveralStructures && (
            <RoomStructureField control={control} structures={structures} />
          )}
          <FormControl
            id="room-name"
            isRequired
            status={errors.name ? 'invalid' : undefined}
          >
            <Label>{t('webconference.room.name')}</Label>
            <Input
              type="text"
              size="md"
              maxLength={ROOM_NAME_MAX_LENGTH}
              showCounter
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? NAME_ERROR_ID : undefined}
              {...register('name', {
                validate: (name) =>
                  name.trim() !== '' || t('webconference.room.name.required'),
              })}
            />
            {errors.name && (
              <div id={NAME_ERROR_ID}>
                <FormText>{errors.name.message}</FormText>
              </div>
            )}
          </FormControl>
          <RoomFormOptions
            control={control}
            register={register}
            errors={errors}
            allowStreaming={watch('allow_streaming')}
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
          disabled={isSubmitting}
        >
          {room ? t('webconference.update') : t('webconference.create')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
