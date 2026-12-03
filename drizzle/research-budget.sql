-- Additive, repeatable preparation for live public research only.
-- No operational records, synthetic tenants, memberships or patient data.
CREATE TABLE IF NOT EXISTS careops_research_budgets (
  bucketId VARCHAR(96) NOT NULL PRIMARY KEY,
  attempts INT NOT NULL DEFAULT 0,
  leases JSON NOT NULL,
  updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
