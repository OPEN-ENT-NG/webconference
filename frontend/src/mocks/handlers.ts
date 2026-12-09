import { http, HttpResponse } from 'msw';
import { workflows } from '~/config/workflows';
import { baseURL } from '~/services/api/rooms.service';
import {
  mockJoinUrl,
  mockMeetingInfo,
  mockOpenedRooms,
  mockRights,
  mockRoomRecord,
  mockRooms,
} from './rooms';
import {
  mockBookmark,
  mockBookmarks,
  mockShareJson,
  mockShareMapping,
  mockSharingRights,
} from './share';

export const mockUserInfo = {
  classNames: null,
  level: '',
  login: 'fake.admin',
  lastName: 'Admin',
  firstName: 'Fake',
  externalId: 'abcd1234-5678-90ef-ghij-klmn1234opqr',
  federated: null,
  birthDate: '1980-01-01',
  forceChangePassword: null,
  needRevalidateTerms: false,
  deletePending: false,
  username: 'fake.user',
  type: 'ADMIN',
  hasPw: true,
  functions: {
    SUPER_ADMIN: {
      code: 'SUPER_ADMIN',
      scope: null,
    },
  },
  groupsIds: ['group1-1234567890', 'group2-0987654321'],
  federatedIDP: null,
  optionEnabled: [],
  userId: 'a1b2c3d4',
  structures: ['d4c3b2a1'],
  structureNames: ['Fake School'],
  uai: [],
  hasApp: false,
  ignoreMFA: true,
  classes: [],
  authorizedActions: [
    {
      name: 'org.entcore.fake.controllers.FoldersController|add',
      displayName: 'fake.createFolder',
      type: 'SECURED_ACTION_WORKFLOW',
    },
    {
      name: 'org.entcore.fake.controllers.FoldersController|list',
      displayName: 'fake.listFolders',
      type: 'SECURED_ACTION_WORKFLOW',
    },
    {
      name: 'org.entcore.fake.controllers.FakeController|print',
      displayName: 'fake.print',
      type: 'SECURED_ACTION_WORKFLOW',
    },
    {
      name: workflows.create,
      displayName: 'webconference.create',
      type: 'SECURED_ACTION_WORKFLOW',
    },
    {
      name: workflows.streaming,
      displayName: 'webconference.streaming',
      type: 'SECURED_ACTION_WORKFLOW',
    },
    {
      name: workflows.guestLink,
      displayName: 'webconference.guest-link',
      type: 'SECURED_ACTION_WORKFLOW',
    },
    {
      name: workflows.conversation,
      displayName: 'conversation.view',
      type: 'SECURED_ACTION_WORKFLOW',
    },
  ],
  apps: [
    {
      name: 'FakeApp',
      address: '/fake',
      icon: 'fake-large',
      target: '',
      displayName: 'fake',
      display: true,
      prefix: '/fake',
      casType: null,
      scope: [''],
      isExternal: false,
    },
  ],
  childrenIds: [],
  children: {},
  widgets: [],
  sessionMetadata: {},
};

const defaultHandlers = [
  http.get('/userbook/preference/apps', () => {
    return HttpResponse.json({
      preference: '{"bookmarks":[],"applications":["FakeApp"]}',
    });
  }),

  http.get('/i18n', () => {
    return HttpResponse.json({ status: 200 });
  }),

  http.get('/userbook/api/person', () => {
    return HttpResponse.json({
      status: 'ok',
      result: [
        {
          id: 'a1b2c3d4',
          login: 'fake.user',
          displayName: 'Fake User',
          type: ['Personnel'],
          visibleInfos: [],
          schools: [
            {
              exports: null,
              classes: [],
              name: 'Fake School',
              id: 'd4c3b2a1',
              UAI: null,
            },
          ],
          relatedName: null,
          relatedId: null,
          relatedType: null,
          userId: 'a1b2c3d4',
          motto: 'Always Learning',
          photo: '/userbook/avatar/a1b2c3d4',
          mood: 'happy',
          health: 'good',
          address: '123 Fake Street',
          email: 'fake.user@example.com',
          tel: '1234567890',
          mobile: '0987654321',
          birthdate: '1990-01-01',
          hobbies: ['reading', 'coding'],
        },
      ],
    });
  }),

  http.get('/theme', () => {
    return HttpResponse.json({
      template: '/public/template/portal.html',
      logoutCallback: '',
      skin: '/assets/themes/fake/skins/default/',
      themeName: 'fake-theme',
      skinName: 'default',
    });
  }),

  http.get('/locale', () => {
    return HttpResponse.json({ locale: 'fr' });
  }),

  http.get('/directory/userbook/a1b2c3d4', () => {
    return HttpResponse.json({
      mood: 'happy',
      health: 'good',
      alertSize: false,
      storage: 12345678,
      type: 'USERBOOK',
      userid: 'a1b2c3d4',
      picture: '/userbook/avatar/a1b2c3d4',
      quota: 104857600,
      motto: 'Always Learning',
      theme: 'default',
      hobbies: ['reading', 'coding'],
    });
  }),

  http.get('/userbook/preference/language', () => {
    return HttpResponse.json({
      preference: '{"default-domain":"fr"}',
    });
  }),

  http.get('/workspace/quota/user/a1b2c3d4', () => {
    return HttpResponse.json({ quota: 104857600, storage: 12345678 });
  }),

  http.get('/auth/oauth2/userinfo', () => HttpResponse.json(mockUserInfo)),

  http.get('/userbook/preference/rgpdCookies', () => {
    return HttpResponse.json({ preference: '{"showInfoTip":true}' });
  }),

  http.get('/applications-list', () => {
    return HttpResponse.json({
      apps: [
        {
          name: 'FakeApp',
          address: '/fake',
          icon: 'fake-large',
          target: '',
          displayName: 'fake',
          display: true,
          prefix: '/fake',
          casType: null,
          scope: [''],
          isExternal: false,
        },
      ],
    });
  }),

  http.get('/assets/theme-conf.js', () => {
    return HttpResponse.json({
      overriding: [
        {
          parent: 'theme-open-ent',
          child: 'fake-theme',
          skins: ['default', 'colorful'],
          help: '/help-fake',
          bootstrapVersion: 'ode-bootstrap-fake',
          edumedia: {
            uri: 'https://www.fake-edumedia.com',
            pattern: 'uai-token-hash-[[uai]]',
            ignoreSubjects: ['fake-92', 'fake-93'],
          },
        },
        {
          parent: 'panda',
          child: 'fake-panda',
          skins: [
            'circus',
            'desert',
            'neutre',
            'ocean',
            'fake-food',
            'sparkly',
            'default',
            'monthly',
          ],
          help: '/help-fake-panda',
          bootstrapVersion: 'ode-bootstrap-fake',
          edumedia: {
            uri: 'https://junior.fake-edumedia.com',
            pattern: 'uai-token-hash-[[uai]]',
          },
        },
      ],
    });
  }),
];

const roomsHandlers = [
  http.get(`${baseURL}/rooms`, () => HttpResponse.json(mockRooms)),
  http.get(`${baseURL}/rooms/rights/all`, () => HttpResponse.json(mockRights)),
  http.get(`${baseURL}/rooms/:id`, () => HttpResponse.json(mockRoomRecord)),
  http.post(`${baseURL}/rooms/:isPublic`, async ({ request }) =>
    HttpResponse.json({
      ...mockRoomRecord,
      ...((await request.json()) as object),
    }),
  ),
  http.put(`${baseURL}/rooms/:id/:isPublic`, async ({ request }) =>
    HttpResponse.json({
      ...mockRoomRecord,
      ...((await request.json()) as object),
    }),
  ),
  http.delete(`${baseURL}/rooms/:id`, () => HttpResponse.json({})),
  http.post(
    `${baseURL}/rooms/:id/end`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get(`${baseURL}/rooms/:id/running`, () =>
    HttpResponse.json({ running: true }),
  ),
  http.get(`${baseURL}/rooms/:id/meetingInfo`, () =>
    HttpResponse.json(mockMeetingInfo),
  ),
  http.post(`${baseURL}/rooms/:id/join`, () =>
    HttpResponse.json({ url: mockJoinUrl }),
  ),
  http.get(`${baseURL}/rooms/:id/join/status`, () =>
    HttpResponse.json({ opened: false }),
  ),
  http.get(`${baseURL}/rooms/:id/structure/opened-rooms`, () =>
    HttpResponse.json(mockOpenedRooms),
  ),
  http.post(`${baseURL}/rooms/:id/stream/start`, () => HttpResponse.json({})),
  http.post(`${baseURL}/rooms/:id/stream/stop`, () => HttpResponse.json({})),
  http.post(
    `${baseURL}/rooms/:id/invitation`,
    () => new HttpResponse(null, { status: 200 }),
  ),
  http.post(`${baseURL}/rooms/:id/guest-link`, () =>
    HttpResponse.json({ ...mockRoomRecord, guest_link_state: 'next' }),
  ),
  http.get(`${baseURL}/allowsPublic`, () =>
    HttpResponse.json({ allow_public_link: true }),
  ),
  http.get(`${baseURL}/config/share`, () =>
    HttpResponse.json({ overrideDefaultActions: ['webconference.contrib'] }),
  ),
];

const shareHandlers = [
  http.get('/infra/public/json/sharing-rights.json', () =>
    HttpResponse.json(mockSharingRights),
  ),
  http.get(`${baseURL}/rights/sharing`, () =>
    HttpResponse.json(mockShareMapping),
  ),
  http.get(`${baseURL}/share/json/:id`, () => HttpResponse.json(mockShareJson)),
  http.put(`${baseURL}/share/resource/:id`, () => HttpResponse.json({})),
  http.get('/directory/sharebookmark/all', () =>
    HttpResponse.json(mockBookmarks),
  ),
  http.get('/directory/sharebookmark/:id', () =>
    HttpResponse.json(mockBookmark),
  ),
];

// Platform services the header and the client library call on their own: answered as
// missing so that no request leaves the tests.
const missingPlatformHandlers = [
  `${baseURL}/conf/public`,
  '/workspace/conf/public',
  '/userbook/api/preferences',
  '/userbook/preference/zimbra',
  '/conversation/api/count/inbox',
  '/zendeskGuide/config',
].map((path) => http.get(path, () => new HttpResponse(null, { status: 404 })));

export const handlers = [
  ...defaultHandlers,
  ...roomsHandlers,
  ...shareHandlers,
  ...missingPlatformHandlers,
];
