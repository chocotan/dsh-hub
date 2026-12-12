-- Add extracted source cover image & inline article figures to AI News articles
ALTER TABLE ai_news_articles ADD COLUMN cover_image_url TEXT;
ALTER TABLE ai_news_articles ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]';
