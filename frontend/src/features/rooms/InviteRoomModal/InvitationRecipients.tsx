import {
  Badge,
  ButtonBeta,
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
import { ERROR_TOAST_OPTIONS } from '~/config/toast';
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
      const { id, displayName, type } = visible;
      const isBookmark = type === VisibleType.ShareBookmark;
      onChange((current) => [
        ...current,
        { id, displayName, isBookmark, inviteeIds },
      ]);
    } catch {
      searchRef.current?.removeSharing(visible.id);
      toast.error(
        t('webconference.invitation.error.bookmark'),
        ERROR_TOAST_OPTIONS,
      );
    }
  };

  const removeRecipient = (recipientId: string) => {
    onChange((current) => current.filter(({ id }) => id !== recipientId));
    searchRef.current?.removeSharing(recipientId);
  };

  return (
    <div
      data-testid="invitation-recipients"
      className="d-flex flex-column gap-12"
    >
      <div className="d-flex flex-column gap-8">
        <p id={LABEL_ID} className="small mb-0">
          {t('webconference.invitation.cc.label')}
        </p>
        {/* UserSearch only reads its bookmarks when mounted. */}
        {isPending ? (
          <LoadingScreen position={false} />
        ) : (
          // UserSearch takes no label of its own: the group around it carries the name.
          <div
            data-testid="invitation-recipients-search"
            role="group"
            aria-labelledby={LABEL_ID}
          >
            <UserSearch
              ref={searchRef}
              placeholder={t('webconference.invitation.search.placeholder')}
              isAdmlcOrAdmc={isAdmlcOrAdmc}
              bookmarks={bookmarks.map(bookmarkToVisible)}
              getSearchResults={getSearchResults}
              onSearchResultsChange={addRecipient}
            />
          </div>
        )}
      </div>
      {recipients.length > 0 && (
        <ul
          data-testid="invitation-recipients-list"
          aria-labelledby={LABEL_ID}
          className="list-unstyled d-flex flex-wrap gap-8 p-8 mb-0 bg-yellow-200 rounded-4"
        >
          {recipients.map(({ id, displayName, isBookmark }) => (
            <li key={id} data-testid="invitation-recipients-item">
              <Badge variant={{ type: 'chip' }}>
                {isBookmark
                  ? t('webconference.invitation.recipient.bookmark', {
                      name: displayName,
                    })
                  : displayName}
                <ButtonBeta
                  data-testid="invitation-recipients-remove"
                  type="button"
                  variant="ghost"
                  color="tertiary"
                  size="sm"
                  leftIcon={<IconClose />}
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
