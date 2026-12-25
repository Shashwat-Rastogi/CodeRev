ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Submission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserRating" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RevisionCard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContestParticipant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RoomParticipant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomRoom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailVerification" ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_self_isolation ON "User"
  USING ("id" = current_setting('app.current_user_id', true))
  WITH CHECK ("id" = current_setting('app.current_user_id', true));

CREATE POLICY submission_owner_isolation ON "Submission"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

CREATE POLICY progress_owner_isolation ON "UserProgress"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

CREATE POLICY rating_owner_isolation ON "UserRating"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

CREATE POLICY revision_owner_isolation ON "RevisionCard"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

CREATE POLICY contest_participant_isolation ON "ContestParticipant"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

CREATE POLICY room_participant_isolation ON "RoomParticipant"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

CREATE POLICY custom_room_member_isolation ON "CustomRoom"
  USING (
    EXISTS (
      SELECT 1 FROM "RoomParticipant" rp
      WHERE rp."roomId" = "CustomRoom"."id"
        AND rp."userId" = current_setting('app.current_user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "RoomParticipant" rp
      WHERE rp."roomId" = "CustomRoom"."id"
        AND rp."userId" = current_setting('app.current_user_id', true)
    )
  );
