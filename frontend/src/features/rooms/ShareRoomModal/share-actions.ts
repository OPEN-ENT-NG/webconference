import {
  ShareRightAction,
  ShareRightActionDisplayName,
} from '@edifice.io/client';

export const ROOM_SHARE_ACTIONS: ShareRightActionDisplayName[] = [
  'contrib',
  'manager',
];

// Checked for a new recipient when the platform configures nothing, like the module behaviours did.
const FALLBACK_DEFAULT_ACTIONS = ['webconference.contrib'];

const isRoomShareAction = (id: string): id is ShareRightActionDisplayName =>
  ROOM_SHARE_ACTIONS.some((action) => action === id);

// The platform names the actions after the module rights ("webconference.contrib").
export const toDefaultShareActions = (
  overrideDefaultActions = FALLBACK_DEFAULT_ACTIONS,
): ShareRightAction[] =>
  overrideDefaultActions
    .map((name) => name.slice(name.lastIndexOf('.') + 1))
    .filter(isRoomShareAction)
    .map((id) => ({ id, displayName: id }));
