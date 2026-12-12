-- Autonomous new-plugin discovery seeds:
-- 1) npm recency-weighted search (catches newly published DSH bundles immediately)
-- 2) GitHub Code Search for cordis.patch.yml & dsh.bundle (catches untagged wild plugins)
-- 3) Community catalog ETag incremental feed
INSERT OR IGNORE INTO discovery_seeds (id, source_type, target, enabled, created_at) VALUES
  ('seed-npm-recent-dsh', 'npm-search', 'dsh', 1, 1770000000),
  ('seed-npm-recent-deepseek', 'npm-search', 'deepseek-harness', 1, 1770000000),
  ('seed-gh-code-cordis-patch', 'github-code', 'filename:cordis.patch.yml', 1, 1770000000),
  ('seed-gh-code-dsh-bundle', 'github-code', 'filename:package.json "\"dsh\"" "\"bundle\""', 1, 1770000000),
  ('seed-dsh-catalog-awesome', 'dsh-catalog', 'https://awesome-dsh-plugin.com/plugins.json', 1, 1770000000);
