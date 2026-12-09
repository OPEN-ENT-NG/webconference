import {
  ButtonBeta,
  Checkbox,
  Flex,
  FormControl,
  FormText,
  Input,
  Label,
} from '@edifice.io/react';
import { IconHide, IconSee } from '@edifice.io/react/icons';
import { ReactNode, useState } from 'react';
import {
  Control,
  Controller,
  FieldErrors,
  UseFormRegister,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { useGetAllowsPublic } from '~/services/queries/rooms.queries';
import { isAllowedStreamingLink, isValidStreamingKey } from '~/utils/streaming';
import { RoomFormValues } from './room-form';
import styles from './RoomFormOptions.module.css';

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
  const { canStream, canCreateGuestLink } = useWorkflowRights();
  const { data: allowPublicLink } = useGetAllowsPublic();
  const [isKeyVisible, setIsKeyVisible] = useState(false);

  const validateStreamingLink = (link: string) => {
    if (!link.trim()) return t('webconference.room.streaming.link.required');
    return (
      isAllowedStreamingLink(link) ||
      t('webconference.room.streaming.allowed.error')
    );
  };

  const validateStreamingKey = (key: string) => {
    if (!key.trim()) return t('webconference.room.streaming.key.required');
    return (
      isValidStreamingKey(key.trim()) ||
      t('webconference.room.streaming.key.invalid')
    );
  };

  const renderCheckbox = (name: CheckboxName, label: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Checkbox
          data-testid={`room-form-options-${name.replace(/_/g, '-')}`}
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
    type = 'text',
    action?: ReactNode,
  ) => {
    const errorId = `room-${name}-error`;
    const testId = `room-form-options-${name.replace(/_/g, '-')}`;
    const error = errors[name];
    return (
      <FormControl
        id={`room-${name}`}
        isRequired
        status={error ? 'invalid' : undefined}
      >
        <Label>{label}</Label>
        <Flex align="center" gap="8">
          <Input
            data-testid={testId}
            type={type}
            size="lg"
            // Browsers ignore "off" on password fields and would fill in the user's saved password.
            autoComplete={type === 'password' ? 'new-password' : undefined}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            {...register(name, { validate })}
          />
          {action}
        </Flex>
        {error && (
          <div id={errorId} data-testid={`${testId}-error`}>
            <FormText>{error.message}</FormText>
          </div>
        )}
      </FormControl>
    );
  };

  return (
    <Flex
      as="fieldset"
      data-testid="room-form-options"
      direction="column"
      gap="12"
    >
      <legend className={styles.legend}>
        {t('webconference.room.options')}
      </legend>
      {renderCheckbox(
        'allow_waiting_room',
        t('webconference.room.generate.waiting.room'),
      )}
      {allowPublicLink &&
        canCreateGuestLink &&
        renderCheckbox(
          'guest_link_enabled',
          t('webconference.room.guest.link.enable'),
        )}
      {canStream &&
        renderCheckbox(
          'allow_streaming',
          t('webconference.room.generate.streaming'),
        )}
      {canStream &&
        allowStreaming &&
        renderStreamingField(
          'streaming_link',
          t('webconference.room.generate.streaming.link'),
          validateStreamingLink,
        )}
      {canStream &&
        allowStreaming &&
        renderStreamingField(
          'streaming_key',
          t('webconference.room.generate.streaming.key'),
          validateStreamingKey,
          isKeyVisible ? 'text' : 'password',
          <ButtonBeta
            data-testid="room-form-options-streaming-key-toggle"
            variant="ghost"
            color="tertiary"
            leftIcon={isKeyVisible ? <IconHide /> : <IconSee />}
            aria-label={t('webconference.room.streaming.key.show')}
            aria-pressed={isKeyVisible}
            aria-controls="room-streaming_key"
            className={styles.toggle}
            onClick={() => setIsKeyVisible((isVisible) => !isVisible)}
          />,
        )}
    </Flex>
  );
};
