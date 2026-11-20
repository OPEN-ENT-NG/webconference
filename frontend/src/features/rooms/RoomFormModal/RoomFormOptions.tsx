import { Checkbox, FormControl, Input, Label } from '@edifice.io/react';
import { Control, Controller, UseFormRegister } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { useGetAllowsPublic } from '~/services/queries/rooms.queries';
import { RoomFormValues } from './room-form';

type CheckboxName = Extract<
  keyof RoomFormValues,
  'guest_link_enabled' | 'allow_waiting_room' | 'allow_streaming'
>;

type RoomFormOptionsProps = {
  control: Control<RoomFormValues>;
  register: UseFormRegister<RoomFormValues>;
  allowStreaming: boolean;
};

export const RoomFormOptions = ({
  control,
  register,
  allowStreaming,
}: RoomFormOptionsProps) => {
  const { t } = useTranslation('webconference');
  const { canStream } = useWorkflowRights();
  const { data: allowPublicLink } = useGetAllowsPublic();

  const renderCheckbox = (name: CheckboxName, label: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Checkbox
          name={field.name}
          label={label}
          checked={field.value}
          onChange={(event) => field.onChange(event.target.checked)}
        />
      )}
    />
  );

  return (
    <fieldset className="d-flex flex-column gap-12">
      <legend className="body fw-bold mb-0">
        {t('webconference.room.options')}
      </legend>
      {allowPublicLink &&
        renderCheckbox(
          'guest_link_enabled',
          t('webconference.room.guest.link.enable'),
        )}
      {renderCheckbox(
        'allow_waiting_room',
        t('webconference.room.generate.waiting.room'),
      )}
      {canStream &&
        renderCheckbox(
          'allow_streaming',
          t('webconference.room.generate.streaming'),
        )}
      {canStream && allowStreaming && (
        <div className="d-flex flex-column gap-12 ps-32">
          <FormControl id="room-streaming-link" isRequired>
            <Label>{t('webconference.room.generate.streaming.link')}</Label>
            <Input type="text" size="md" {...register('streaming_link')} />
          </FormControl>
          <FormControl id="room-streaming-key" isRequired>
            <Label>{t('webconference.room.generate.streaming.key')}</Label>
            <Input type="text" size="md" {...register('streaming_key')} />
          </FormControl>
        </div>
      )}
    </fieldset>
  );
};
