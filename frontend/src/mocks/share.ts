import { rights } from '~/config/workflows';

export const mockSharingRights = {
  read: { priority: 0, default: true, requires: [] },
  contrib: { priority: 1, default: false, requires: ['read'] },
  publish: { priority: 2, default: false, requires: ['read', 'contrib'] },
  manager: {
    priority: 3,
    default: false,
    requires: ['read', 'contrib', 'publish'],
  },
  comment: { priority: 4, default: true, requires: ['read'] },
};

const ROOM_CONTROLLER = 'fr-openent-webConference-controller-RoomController';

export const mockShareMapping = {
  'webconference.contrib': [rights.contrib.right, `${ROOM_CONTROLLER}|get`],
  'webconference.manager': [rights.manager.right, `${ROOM_CONTROLLER}|update`],
};

export const mockShareJson = {
  actions: [],
  groups: {
    visibles: [
      {
        id: 'group-1',
        name: 'Enseignants',
        groupDisplayName: 'Enseignants',
        structureName: 'Fake School',
      },
    ],
    checked: {},
  },
  users: {
    visibles: [
      {
        id: 'user-2',
        username: 'Marie Dupont',
        firstName: 'Marie',
        lastName: 'Dupont',
        login: 'marie.dupont',
        profile: 'Teacher',
      },
      {
        id: 'user-3',
        username: 'Paul Martin',
        firstName: 'Paul',
        lastName: 'Martin',
        login: 'paul.martin',
        profile: 'Teacher',
      },
    ],
    checked: { 'user-3': [rights.contrib.right, rights.manager.right] },
  },
};

export const mockBookmarks = [{ id: 'bookmark-1', name: 'Équipe pédagogique' }];

export const mockBookmark = {
  id: 'bookmark-1',
  name: 'Équipe pédagogique',
  notVisibleCount: 0,
  users: [{ id: 'user-3', displayName: 'Paul Martin', profile: 'Teacher' }],
  groups: [{ id: 'group-2', name: 'Parents', nbUsers: 12 }],
};
