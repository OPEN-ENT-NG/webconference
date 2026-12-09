export const workflows = {
  create: 'fr.openent.webConference.controller.RoomController|create',
  streaming:
    'fr.openent.webConference.controller.StreamController|createStreaming',
  guestLink:
    'fr.openent.webConference.controller.RoomController|initGuestLinkRight',
  conversation:
    'org.entcore.conversation.controllers.ConversationController|view',
};

export const rights = {
  contrib: {
    right:
      'fr-openent-webConference-controller-RoomController|initContribSharingRight',
  },
  manager: {
    right:
      'fr-openent-webConference-controller-RoomController|initManagerSharingRight',
  },
};
