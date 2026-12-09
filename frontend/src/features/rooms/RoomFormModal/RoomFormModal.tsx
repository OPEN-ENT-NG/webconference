import {
  ButtonBeta,
  FormControl,
  FormText,
  Input,
  Label,
  ModalBeta,
} from '@edifice.io/react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useModalSize } from '~/hooks/useModalSize';
import { useUserStructures } from '~/hooks/useUserStructures';
import { Room } from '~/models/room';
import {
  ROOM_NAME_MAX_LENGTH,
  RoomFormValues,
  getRoomFormDefaultValues,
} from './room-form';
import styles from './RoomFormModal.module.css';
import { RoomFormOptions } from './RoomFormOptions';
import { RoomStructureField } from './RoomStructureField';
import { useRoomFormSubmit } from './useRoomFormSubmit';

type RoomFormModalProps = {
  room?: Room;
  onClose: () => void;
};

const FORM_ID = 'room-form';
const NAME_ID = 'room-name';
const NAME_ERROR_ID = 'room-name-error';

export const RoomFormModal = ({ room, onClose }: RoomFormModalProps) => {
  const { t } = useTranslation('webconference');
  const { structures, hasSeveralStructures } = useUserStructures();
  const { submitRoom, clearError, isSubmitting } = useRoomFormSubmit(
    room,
    onClose,
  );
  const size = useModalSize('l');
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RoomFormValues>({
    defaultValues: getRoomFormDefaultValues(room, structures[0]?.id ?? ''),
  });

  const handleClose = () => {
    clearError();
    onClose();
  };

  return (
    <ModalBeta
      id="room-form-modal"
      data-testid="room-form-modal"
      size={size}
      isOpen
      focusId={NAME_ID}
      onModalClose={handleClose}
    >
      <ModalBeta.Header onModalClose={handleClose}>
        {room ? t('webconference.room.edit') : t('webconference.room.create')}
      </ModalBeta.Header>
      <ModalBeta.Body>
        {/* Errors show under their field rather than in the browser's own bubbles. */}
        <form
          id={FORM_ID}
          data-testid="room-form-modal-form"
          noValidate
          className={styles.form}
          onSubmit={handleSubmit(submitRoom)}
        >
          {hasSeveralStructures && (
            <RoomStructureField control={control} structures={structures} />
          )}
          <FormControl
            id={NAME_ID}
            isRequired
            status={errors.name ? 'invalid' : undefined}
          >
            <Label>{t('webconference.room.name')}</Label>
            <Input
              data-testid="room-form-modal-name"
              type="text"
              size="lg"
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
              <div id={NAME_ERROR_ID} data-testid="room-form-modal-name-error">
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
      </ModalBeta.Body>
      <ModalBeta.Footer>
        <ButtonBeta
          data-testid="room-form-modal-cancel"
          variant="ghost"
          color="tertiary"
          onClick={handleClose}
        >
          {t('webconference.cancel')}
        </ButtonBeta>
        <ButtonBeta
          type="submit"
          form={FORM_ID}
          data-testid="room-form-modal-submit"
          isLoading={isSubmitting}
          disabled={isSubmitting}
        >
          {room ? t('webconference.update') : t('webconference.room.submit')}
        </ButtonBeta>
      </ModalBeta.Footer>
    </ModalBeta>
  );
};
