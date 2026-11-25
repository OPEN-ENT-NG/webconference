import {
  Checkbox,
  FormControl,
  FormText,
  Input,
  Label,
} from '@edifice.io/react';
import {
  Control,
  Controller,
  FieldErrors,
  UseFormRegister,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { useGetAllowsPublic } from '~/services/queries/rooms.queries';
import { isAllowedStreamingLink } from '~/utils/streaming';
import { RoomFormValues } from './room-form';

type CheckboxName = Extract<
  keyof RoomFormValues,
  'guest_link_enabled' | 'allow_waiting_room' | 'allow_streaming'
>;

type StreamingFieldName = Extract<
  keyof RoomFormValues,
  'streaming_link' | 'streaming_key'
>;

type RoomFormOptionsProps = {
  control: Control<RoomFormValues>;
  register: UseFormRegister<RoomFormValues>;
  errors: FieldErrors<RoomFormValues>;
  allowStreaming: boolean;
};

export const RoomFormOptions = ({
  control,
  register,
  errors,
  allowStreaming,
}: RoomFormOptionsProps) => {
  const { t } = useTranslation('webconference');
  const { canStream } = useWorkflowRights();
  const { data: allowPublicLink } = useGetAllowsPublic();

  const validateStreamingLink = (link: string) => {
    if (!link.trim()) return t('webconference.room.streaming.link.required');
    return (
      isAllowedStreamingLink(link) ||
      t('webconference.room.streaming.allowed.error')
    );
  };

  const validateStreamingKey = (key: string) =>
    key.trim() !== '' || t('webconference.room.streaming.key.required');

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

  // Rendered only with the streaming right: without it the room keeps its stream settings untouched.
  const renderStreamingField = (
    name: StreamingFieldName,
    label: string,
    validate: (value: string) => string | true,
  ) => {
    const errorId = `room-${name}-error`;
    const error = errors[name];
    return (
      <FormControl
        id={`room-${name}`}
        isRequired
        status={error ? 'invalid' : undefined}
      >
        <Label>{label}</Label>
        <Input
          type="text"
          size="md"
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          {...register(name, { validate })}
        />
        {error && (
          <div id={errorId}>
            <FormText>{error.message}</FormText>
          </div>
        )}
      </FormControl>
    );
  };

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
          {renderStreamingField(
            'streaming_link',
            t('webconference.room.generate.streaming.link'),
            validateStreamingLink,
          )}
          {renderStreamingField(
            'streaming_key',
            t('webconference.room.generate.streaming.key'),
            validateStreamingKey,
          )}
        </div>
      )}
    </fieldset>
  );
};
