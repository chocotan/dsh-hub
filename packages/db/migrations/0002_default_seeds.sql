-- Default discovery seeds aligned with real DeepSeek Harness (dsh) ecosystem
INSERT OR IGNORE INTO discovery_seeds (id, source_type, target, enabled, created_at) VALUES
  ('seed-npm-dsh-plugin', 'npm-keyword', 'dsh-plugin', 1, 1770000000),
  ('seed-npm-dsh-harness', 'npm-keyword', 'deepseek-harness', 1, 1770000000),
  ('seed-npm-dsh', 'npm-keyword', 'dsh', 1, 1770000000),
  ('seed-gh-topic-dsh-plugin', 'github-topic', 'dsh-plugin', 1, 1770000000),
  ('seed-gh-topic-dsh-harness', 'github-topic', 'deepseek-harness', 1, 1770000000),
  ('seed-gh-kw-dsh-plugin', 'github-keyword', 'dsh-plugin in:name,description', 1, 1770000000),
  ('seed-aw-dsh-plugin', 'awesome-list', 'awesome-dsh-plugin/awesome-dsh-plugin', 1, 1770000000);
