SET search_path TO "studio";

ALTER TABLE "studio"."DmLog" DROP CONSTRAINT IF EXISTS "DmLog_valid_kind";
ALTER TABLE "studio"."DmLog" ADD CONSTRAINT "DmLog_valid_kind" CHECK ("kind" IN ('AVAILABILITY', 'TASKS', 'PUBLISH_REVIEW', 'PUBLISH_DUE', 'CUSTOM', 'TEST', 'CONDUCTOR_VALIDATED'));
