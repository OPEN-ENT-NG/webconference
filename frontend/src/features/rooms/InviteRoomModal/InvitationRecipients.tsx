import {
  Badge,
  IconButton,
  LoadingScreen,
  UserSearch,
  UserSearchRef,
  Visible,
  VisibleType,
  useIsAdmlcOrAdmc,
  useToast,
} from '@edifice.io/react';
import { IconClose } from '@edifice.io/react/icons';
import { Dispatch, SetStateAction, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { roomsService } from '~/services/api/rooms.service';
import { useGetBookmarks } from '~/services/queries/rooms.queries';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import {
  InvitationRecipient,
  bookmarkToVisible,
  subjectToVisible,
} from './invitation';

type InvitationRecipientsProps = {
  roomId: string;
  recipients: InvitationRecipient[];
  onChange: Dispatch<SetStateAction<InvitationRecipient[]>>;
};

const LABEL_ID = 'invitation-recipients-label';

export const InvitationRecipients = ({
  roomId,
  recipients,
  onChange,
}: InvitationRecipientsProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const { isAdmlcOrAdmc } = useIsAdmlcOrAdmc();
  const { data: bookmarks = [], isPending } = useGetBookmarks();
  const searchRef = useRef<UserSearchRef>(null);

  const getSearchResults = async (query: string) => {
    const subjects = await roomsService.searchInvitees(roomId, query);
    return { results: subjects.map(subjectToVisible) };
  };

  const getInviteeIds = async ({ id, type }: Visible) => {
    if (type !== VisibleType.ShareBookmark) return [id];
    const { users, groups } = await roomsService.getBookmark(id);
    return [...users, ...groups].map((member) => member.id);
  };

  const addRecipient = async (visible: Visible) => {
    try {
      const inviteeIds = await getInviteeIds(visible);
      const { id, displayName } = visible;
      onChange((current) => [...current, { id, displayName, inviteeIds }]);
    } catch {
      searchRef.current?.removeSharing(visible.id);
      toast.error(t('webconference.invitation.error.bookmark'));
    }
  };

  const removeRecipient = (recipientId: string) => {
    onChange((current) => current.filter(({ id }) => id !== recipientId));
    searchRef.current?.removeSharing(recipientId);
  };

  return (
    <div className="d-flex flex-column gap-8">
      <p id={LABEL_ID} className="form-label mb-0">
        {t('webconference.invitation.cc.label')}
      </p>
      {/* UserSearch only reads its bookmarks when mounted. */}
      {isPending ? (
        <LoadingScreen position={false} />
      ) : (
        <UserSearch
          ref={searchRef}
          placeholder={t('webconference.invitation.search.placeholder')}
          isAdmlcOrAdmc={isAdmlcOrAdmc}
          bookmarks={bookmarks.map(bookmarkToVisible)}
          getSearchResults={getSearchResults}
          onSearchResultsChange={addRecipient}
        />
      )}
      {recipients.length > 0 && (
        <ul
          aria-labelledby={LABEL_ID}
          className="list-unstyled d-flex flex-wrap gap-8 mb-0"
        >
          {recipients.map(({ id, displayName }) => (
            <li key={id}>
              <Badge variant={{ type: 'chip' }}>
                {displayName}
                <IconButton
                  type="button"
                  icon={<IconClose />}
                  variant="ghost"
                  color="tertiary"
                  size="sm"
                  aria-label={fillIndexedPlaceholders(
                    t('webconference.invitation.recipient.remove'),
                    [displayName],
                  )}
                  onClick={() => removeRecipient(id)}
                />
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
