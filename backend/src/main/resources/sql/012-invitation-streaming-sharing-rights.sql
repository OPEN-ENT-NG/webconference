INSERT INTO webconference.room_shares (
    SELECT member_id, resource_id, 'fr-openent-webConference-controller-RoomController|sendInvitation'
    FROM webconference.room_shares
    WHERE action = 'fr-openent-webConference-controller-RoomController|initManagerSharingRight'
);

INSERT INTO webconference.room_shares (
    SELECT member_id, resource_id, 'fr-openent-webConference-controller-RoomController|startStream'
    FROM webconference.room_shares
    WHERE action = 'fr-openent-webConference-controller-RoomController|initContribSharingRight'
);

INSERT INTO webconference.room_shares (
    SELECT member_id, resource_id, 'fr-openent-webConference-controller-RoomController|stopStream'
    FROM webconference.room_shares
    WHERE action = 'fr-openent-webConference-controller-RoomController|initContribSharingRight'
);
