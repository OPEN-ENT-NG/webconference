import {
  Badge,
  ButtonBeta,
  Flex,
  FormControl,
  FormText,
  Skeleton,
  UserSearch,
  UserSearchRef,
  Visible,
  VisibleType,
  useIsAdmlcOrAdmc,
} from '@edifice.io/react';
import { IconClose } from '@edifice.io/react/icons';
import { Dispatch, SetStateAction, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingLabel } from '~/components/LoadingLabel/LoadingLabel';
import { useActionToast } from '~/hooks/useActionToast';
import { useInnerFieldAttributes } from '~/hooks/useInnerFieldAttributes';
import { roomsService } from '~/services/api/rooms.service';
import { useGetBookmarks } from '~/services/queries/rooms.queries';
import { fillIndexedPlaceholders } from '~/utils/placeholders';
import {
  INVITATION_TOAST_ID,
  InvitationRecipient,
  bookmarkToVisible,
  subjectToVisible,
} from './invitation';
import styles from './InviteRoomModal.module.css';

type InvitationRecipientsProps = {
  roomId: string;
  recipients: InvitationRecipient[];
  onChange: Dispatch<SetStateAction<InvitationRecipient[]>>;
  error?: string;
};

const LABEL_ID = 'invitation-recipients-label';
const ERROR_ID = 'invitation-recipients-error';
const SEARCH_SELECTOR = '[role="combobox"]';

export const InvitationRecipients = ({
  roomId,
  recipients,
  onChange,
  error,
}: InvitationRecipientsProps) => {
  const { t } = useTranslation('webconference');
  const toast = useActionToast(INVITATION_TOAST_ID);
  const { isAdmlcOrAdmc } = useIsAdmlcOrAdmc();
  const { data: bookmarks = [], isPending } = useGetBookmarks();
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<UserSearchRef>(null);
  useInnerFieldAttributes(containerRef, SEARCH_SELECTOR, {
    'aria-labelledby': LABEL_ID,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': error ? ERROR_ID : undefined,
  });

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
      toast.error(t('webconference.invitation.error.bookmark'));
    }
  };

  const removeRecipient = (recipientId: string, item: HTMLElement | null) => {
    // The chip leaves with the focus: it goes to the next chip, else the previous one, else the search.
    const nextFocus =
      (item?.nextElementSibling ?? item?.previousElementSibling)?.querySelector(
        'button',
      ) ?? containerRef.current?.querySelector<HTMLElement>(SEARCH_SELECTOR);
    onChange((current) => current.filter(({ id }) => id !== recipientId));
    searchRef.current?.removeSharing(recipientId);
    nextFocus?.focus();
  };

  return (
    <Flex
      ref={containerRef}
      data-testid="invitation-recipients"
      direction="column"
      gap="12"
    >
      <FormControl
        id="invitation-recipients"
        status={error ? 'invalid' : undefined}
        className={styles.field}
      >
        <p id={LABEL_ID} className={styles.label}>
          {t('webconference.invitation.cc.label')}
        </p>
        {/* UserSearch only reads its bookmarks when mounted. */}
        {isPending ? (
          <div
            data-testid="invitation-recipients-skeleton"
            role="status"
            aria-busy="true"
          >
            <LoadingLabel />
            <Skeleton variant="block" className={styles.searchSkeleton} />
          </div>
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
        {error && (
          <div id={ERROR_ID} data-testid="invitation-recipients-error">
            <FormText>{error}</FormText>
          </div>
        )}
      </FormControl>
      {recipients.length > 0 && (
        <Flex
          as="ul"
          data-testid="invitation-recipients-list"
          aria-labelledby={LABEL_ID}
          wrap="wrap"
          gap="8"
          className={styles.recipients}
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
                  variant="ghost"
                  color="tertiary"
                  size="sm"
                  leftIcon={<IconClose />}
                  aria-label={fillIndexedPlaceholders(
                    t('webconference.invitation.recipient.remove'),
                    [displayName],
                  )}
                  onClick={(event) =>
                    removeRecipient(id, event.currentTarget.closest('li'))
                  }
                />
              </Badge>
            </li>
          ))}
        </Flex>
      )}
    </Flex>
  );
};
