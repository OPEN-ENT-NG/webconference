import illuVideoRecorder from '@images/emptyscreen/illu-videorecorder-neo.svg';
import { Heading, Image, useBreakpoint } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { StatusScreen } from '~/components/StatusScreen/StatusScreen';
import { ROOMS_EMPTY_TITLE_ID } from '~/config/headings';
import { CreateRoomButton } from '~/features/rooms/CreateRoomButton/CreateRoomButton';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';

// EmptyScreen sizes its image as a square: this landscape illustration would get
// blank bands above and below it, pushing the texts away from the mockup.
const ILLUSTRATION_SIZE = { width: 250, height: 178 };
const SMALL_ILLUSTRATION_SIZE = { width: 200, height: 142 };

export const RoomsEmptyScreen = () => {
  const { t } = useTranslation('webconference');
  const { md } = useBreakpoint();
  const { canCreate } = useWorkflowRights();

  return (
    <StatusScreen data-testid="rooms-empty-screen">
      <Image
        src={illuVideoRecorder}
        alt=""
        {...(md ? ILLUSTRATION_SIZE : SMALL_ILLUSTRATION_SIZE)}
      />
      {/* Focusable so the focus can land here once the last room is deleted. */}
      <Heading
        id={ROOMS_EMPTY_TITLE_ID}
        data-testid="rooms-empty-screen-title"
        level="h2"
        headingStyle="h3"
        tabIndex={-1}
      >
        {t('webconference.rooms.title.empty')}
      </Heading>
      <StatusScreen.Text data-testid="rooms-empty-screen-description">
        {/* Without the create right, the list only fills with rooms shared with the user. */}
        {canCreate
          ? t('webconference.rooms.empty')
          : t('webconference.rooms.empty.no.rights')}
      </StatusScreen.Text>
      <CreateRoomButton />
    </StatusScreen>
  );
};
