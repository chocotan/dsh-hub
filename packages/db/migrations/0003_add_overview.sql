-- Add original AI project overview fields (multi-paragraph structured encyclopedia descriptions)
ALTER TABLE plugin_insights ADD COLUMN overview_zh TEXT;
ALTER TABLE plugin_insights ADD COLUMN overview_en TEXT;
ALTER TABLE plugin_insights ADD COLUMN overview_ja TEXT;
