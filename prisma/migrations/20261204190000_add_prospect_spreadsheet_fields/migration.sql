CREATE TYPE "prospect_audit_status" AS ENUM ('Auditado', 'No Auditado');
CREATE TYPE "prospect_channel" AS ENUM ('Instagram', 'Facebook', 'Cell Phone', 'LinkedIn', 'Email');
CREATE TYPE "prospect_state" AS ENUM (
  'Rejected',
  'Accepted',
  'Feedback',
  'Non responce',
  'Contacted_1',
  'Contacted_2',
  'Contacted_3'
);
CREATE TYPE "prospect_classification" AS ENUM ('Target', 'Alternative', 'Reference', 'Sin clasificar');

ALTER TABLE "clients"
  ADD COLUMN "contact" TEXT,
  ADD COLUMN "industry" TEXT,
  ADD COLUMN "audited" "prospect_audit_status",
  ADD COLUMN "detected_problem" TEXT,
  ADD COLUMN "possible_service" TEXT,
  ADD COLUMN "allowed_channel" "prospect_channel",
  ADD COLUMN "prospect_state" "prospect_state",
  ADD COLUMN "next_action" TEXT,
  ADD COLUMN "classification" "prospect_classification";

UPDATE "clients"
SET
  "contact" = COALESCE("metadata"->>'contact', "email", "phone"),
  "industry" = NULLIF("metadata"->>'industry', ''),
  "audited" = CASE
    WHEN "metadata"->>'audited' = 'true' THEN 'Auditado'::"prospect_audit_status"
    WHEN "metadata"->>'audited' = 'false' THEN 'No Auditado'::"prospect_audit_status"
    ELSE NULL
  END,
  "detected_problem" = NULLIF("metadata"->>'detectedProblem', ''),
  "possible_service" = NULLIF("metadata"->>'possibleService', ''),
  "allowed_channel" = CASE
    WHEN lower("metadata"->>'allowedChannel') = 'instagram' THEN 'Instagram'::"prospect_channel"
    WHEN lower("metadata"->>'allowedChannel') = 'facebook' THEN 'Facebook'::"prospect_channel"
    WHEN lower("metadata"->>'allowedChannel') = 'cell phone' THEN 'Cell Phone'::"prospect_channel"
    WHEN lower("metadata"->>'allowedChannel') IN ('linkedin', 'likedIn') THEN 'LinkedIn'::"prospect_channel"
    WHEN lower("metadata"->>'allowedChannel') = 'email' THEN 'Email'::"prospect_channel"
    ELSE NULL
  END,
  "prospect_state" = CASE
    WHEN "metadata"->>'prospectState' IN ('Rejected', 'Accepted', 'Feedback', 'Non responce', 'Contacted_1', 'Contacted_2', 'Contacted_3')
      THEN ("metadata"->>'prospectState')::"prospect_state"
    ELSE NULL
  END,
  "next_action" = NULLIF("metadata"->>'nextAction', ''),
  "classification" = CASE
    WHEN lower("metadata"->>'leadCategory') = 'target' OR "metadata"->>'highlightColor' = 'yellow'
      THEN 'Target'::"prospect_classification"
    WHEN lower("metadata"->>'leadCategory') = 'alternative' OR "metadata"->>'highlightColor' = 'blue'
      THEN 'Alternative'::"prospect_classification"
    WHEN lower("metadata"->>'leadCategory') = 'reference' OR "metadata"->>'highlightColor' = 'green'
      THEN 'Reference'::"prospect_classification"
    ELSE NULL
  END;
