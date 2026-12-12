-- Migration 0006: Standalone AI News Articles (10-20/day) + Standalone Daily AI Digest Issues

CREATE TABLE IF NOT EXISTS ai_news_articles (
  id TEXT PRIMARY KEY,
  digest_date TEXT NOT NULL,
  slug TEXT NOT NULL,
  rank INTEGER NOT NULL,
  category TEXT NOT NULL,
  title_zh TEXT NOT NULL,
  title_en TEXT NOT NULL,
  excerpt_zh TEXT NOT NULL,
  excerpt_en TEXT NOT NULL,
  takeaway_zh TEXT NOT NULL,
  takeaway_en TEXT NOT NULL,
  content_zh_md TEXT NOT NULL,
  content_en_md TEXT NOT NULL,
  tags_json TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  related_sources_json TEXT NOT NULL,
  heat_score INTEGER NOT NULL DEFAULT 50,
  published_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(digest_date, slug)
);

CREATE INDEX IF NOT EXISTS idx_ai_news_articles_date_rank
  ON ai_news_articles(digest_date DESC, rank ASC);
CREATE INDEX IF NOT EXISTS idx_ai_news_articles_source_url
  ON ai_news_articles(source_url);
CREATE INDEX IF NOT EXISTS idx_ai_news_articles_cat
  ON ai_news_articles(category, digest_date DESC);

CREATE TABLE IF NOT EXISTS ai_news_digests (
  digest_date TEXT PRIMARY KEY,
  issue_number INTEGER NOT NULL UNIQUE,
  title_zh TEXT NOT NULL,
  title_en TEXT NOT NULL,
  intro_zh TEXT NOT NULL,
  intro_en TEXT NOT NULL,
  trends_zh_json TEXT NOT NULL,
  trends_en_json TEXT NOT NULL,
  article_ids_json TEXT NOT NULL,
  article_count INTEGER NOT NULL,
  model_used TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
