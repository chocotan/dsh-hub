-- Composite sort indexes so downloads and A-Z sorting avoid scanning all 15k+ rows
CREATE INDEX IF NOT EXISTS idx_plugins_status_downloads
    ON plugins(status, weekly_downloads DESC);

CREATE INDEX IF NOT EXISTS idx_plugins_status_name
    ON plugins(status, display_name COLLATE NOCASE ASC);
