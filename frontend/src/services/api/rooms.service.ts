import { ShareUrls, odeServices } from '@edifice.io/client';
import {
  Invitation,
  MeetingInfo,
  OpenedRoom,
  Right,
  Room,
  RoomPayload,
  RoomRecord,
  ShareConfig,
} from '~/models/room';

// Status endpoints answer 204 with an empty body when the room has no active session.
type NoContent = '';

// The meeting, or the waiting or error page of the join window.
type JoinTarget = { url: string };

const createRoomsService = (baseURL: string) => ({
  getRooms() {
    return odeServices.http().get<Room[]>(`${baseURL}/rooms`);
  },

  getRoom(roomId: string) {
    return odeServices.http().get<RoomRecord>(`${baseURL}/rooms/${roomId}`);
  },

  createRoom(room: RoomPayload) {
    return odeServices
      .http()
      .post<RoomRecord>(`${baseURL}/rooms/${room.guest_link_enabled}`, room);
  },

  updateRoom(roomId: string, room: RoomPayload) {
    return odeServices
      .http()
      .put<RoomRecord>(
        `${baseURL}/rooms/${roomId}/${room.guest_link_enabled}`,
        room,
      );
  },

  deleteRoom(roomId: string) {
    return odeServices.http().delete<void>(`${baseURL}/rooms/${roomId}`);
  },

  endRoom(roomId: string) {
    return odeServices.http().post<void>(`${baseURL}/rooms/${roomId}/end`, {});
  },

  async isRunning(roomId: string): Promise<boolean> {
    const status = await odeServices
      .http()
      .get<
        { running: boolean } | NoContent
      >(`${baseURL}/rooms/${roomId}/running`);
    return status ? status.running : false;
  },

  async getMeetingInfo(roomId: string): Promise<MeetingInfo | null> {
    const info = await odeServices
      .http()
      .get<MeetingInfo | NoContent>(`${baseURL}/rooms/${roomId}/meetingInfo`);
    return info || null;
  },

  startStream(roomId: string) {
    return odeServices
      .http()
      .post<void>(`${baseURL}/rooms/${roomId}/stream/start`, {});
  },

  stopStream(roomId: string) {
    return odeServices
      .http()
      .post<void>(`${baseURL}/rooms/${roomId}/stream/stop`, {});
  },

  sendInvitation(roomId: string, invitation: Invitation) {
    return odeServices
      .http()
      .post<void>(`${baseURL}/rooms/${roomId}/invitation`, invitation);
  },

  getRights() {
    return odeServices.http().get<Right[]>(`${baseURL}/rooms/rights/all`);
  },

  regenerateGuestLink(roomId: string) {
    return odeServices
      .http()
      .post<RoomRecord>(`${baseURL}/rooms/${roomId}/guest-link`, {});
  },

  async getAllowsPublic(): Promise<boolean> {
    // The module configuration may hold the flag as a string.
    const { allow_public_link } = await odeServices
      .http()
      .get<{ allow_public_link: boolean | string }>(`${baseURL}/allowsPublic`);
    return allow_public_link === true || allow_public_link === 'true';
  },

  getShareConfig() {
    return odeServices.http().get<ShareConfig>(`${baseURL}/config/share`);
  },

  // Opened right in the click handler: browsers block a window opened after an await.
  openJoinWindow() {
    const joinWindow = window.open('', '_blank');
    // The meeting page must not be able to navigate the room list.
    if (joinWindow) joinWindow.opener = null;
    return joinWindow;
  },

  // The page of the join window that joins the room, then opens the meeting.
  getJoinUrl(roomId: string) {
    return `${baseURL}/join/${roomId}`;
  },

  // A POST, so that the platform checks its XSRF token: joining may open a session.
  join(roomId: string) {
    return odeServices
      .http()
      .post<JoinTarget>(`${baseURL}/rooms/${roomId}/join`, {});
  },

  // The join window moves on without keeping the join page in its history:
  // the back button of the meeting must not land on a page that would join again.
  openJoinTarget({ url }: JoinTarget) {
    window.location.replace(url);
  },

  retryJoin(roomId: string) {
    window.location.replace(roomsService.getJoinUrl(roomId));
  },

  async isJoinable(roomId: string): Promise<boolean> {
    const { opened } = await odeServices
      .http()
      .get<{ opened: boolean }>(`${baseURL}/rooms/${roomId}/join/status`);
    return opened;
  },

  getStructureOpenedRooms(roomId: string) {
    return odeServices
      .http()
      .get<OpenedRoom[]>(`${baseURL}/rooms/${roomId}/structure/opened-rooms`);
  },

  getShareUrls(roomId: string): ShareUrls {
    return {
      getResourceRights: `${baseURL}/share/json/${roomId}?search=`,
      saveResourceRights: `${baseURL}/share/resource/${roomId}`,
      getShareMapping: `${baseURL}/rights/sharing`,
    };
  },

  async searchInvitees(roomId: string, query: string) {
    const subjects = await odeServices
      .share()
      .searchShareSubjects(APP_CODE, roomId, query);
    // UserSearch already lists the bookmarks (from getBookmarks): kept here, they would show twice.
    return subjects.filter(({ type }) => type !== 'sharebookmark');
  },

  getBookmarks() {
    return odeServices.directory().getBookMarks();
  },

  getBookmark(bookmarkId: string) {
    return odeServices.directory().getBookMarkById(bookmarkId);
  },
});

const APP_CODE = 'webconference';
export const baseURL = `/${APP_CODE}`;
export const roomsService = createRoomsService(baseURL);
