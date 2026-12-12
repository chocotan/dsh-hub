import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { renderLayout } from './layout.js';

export function renderSubmitPage(params: {
  locale: UiLocale;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);

  const copy =
    locale === 'zh'
      ? {
          targetLabel: 'GitHub 仓库链接或 npm 包名',
          targetPlaceholder: '例如：dshmarket 或 https://github.com/dsh-market/dsh-market',
          hintLabel: '来源类型（可选）',
          auto: '自动识别',
          guideTitle: 'GitHub Actions 自动收录流程',
          guideItems: [
            '点击提交后将自动打开预填好的 GitHub Issue（带 plugin-submission 标签），无需后端服务器。',
            'GitHub Actions 自动校验 package.json 中的 dsh.bundle 字段，并同步最新版本、Stars 与 README。',
            '校验通过后自动生成 5 段式 AI 项目深度介绍并重新发布 GitHub Pages，同时在 Issue 回复上线链接。',
          ],
        }
      : locale === 'ja'
        ? {
            targetLabel: 'GitHub リポジトリ URL または npm パッケージ名',
            targetPlaceholder: '例: dshmarket または https://github.com/dsh-market/dsh-market',
            hintLabel: 'ソース種別（任意）',
            auto: '自動判定',
            guideTitle: 'GitHub Actions 自動登録フロー',
            guideItems: [
              '送信ボタンから事前入力済みの GitHub Issue を開きます。',
              'GitHub Actions が dsh.bundle を検証し、メタデータと README を自動取得します。',
              'AI 解説の生成後、GitHub Pages が自動更新され Issue に公開 URL が返信されます。',
            ],
          }
        : {
            targetLabel: 'GitHub Repository URL or npm Package Name',
            targetPlaceholder: 'e.g. dshmarket or https://github.com/dsh-market/dsh-market',
            hintLabel: 'Source Hint (optional)',
            auto: 'Auto-detect',
            guideTitle: 'Automated GitHub Actions Intake',
            guideItems: [
              'Submitting opens a pre-filled GitHub Issue tagged `plugin-submission` — zero backend required.',
              'GitHub Actions automatically verifies `dsh.bundle`, pulls npm/GitHub metadata, and grabs READMEs.',
              'DeepSeek synthesizes a bilingual 5-section editorial overview, deploys GitHub Pages, and replies with the live URL.',
            ],
          };

  const bodyHtml = `
<nav class="page-breadcrumb mono">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(dict.submitPlugin)}</span>
</nav>

<div class="page-header">
  <div>
    <h1>${escHtml(dict.submitTitle)}</h1>
    <p>${escHtml(dict.submitDesc)}</p>
  </div>
</div>

<div class="submit-grid">
  <div class="panel submit-card">
    <form id="submit-plugin-form" data-github-repo="${escHtml(config.githubRepo)}">
      <div class="form-row">
        <label for="target" class="form-label">${escHtml(copy.targetLabel)}</label>
        <input id="target" name="target" type="text" required placeholder="${escHtml(copy.targetPlaceholder)}" class="form-input mono" />
        <div class="examples">
          <button type="button" class="pill ex-btn" data-fill="dshmarket">npm: dshmarket</button>
          <button type="button" class="pill ex-btn" data-fill="https://github.com/dsh-market/dsh-market">GitHub Repo</button>
          <button type="button" class="pill ex-btn" data-fill="dsh-pet">npm: dsh-pet</button>
        </div>
      </div>

      <div class="form-row">
        <label for="source_hint" class="form-label">${escHtml(copy.hintLabel)}</label>
        <select id="source_hint" name="source_hint" class="form-input">
          <option value="">${escHtml(copy.auto)}</option>
          <option value="npm">npm</option>
          <option value="github">GitHub</option>
        </select>
      </div>

      <button type="submit" class="btn-submit-main">${escHtml(dict.submitBtn)} ↗</button>
    </form>

    <div id="submit-result" style="margin-top:16px;font-size:13.5px;"></div>
  </div>

  <aside class="panel guide-card">
    <div class="guide-title">${escHtml(copy.guideTitle)}</div>
    <ul class="guide-list">
      ${copy.guideItems.map((item) => `<li>${escHtml(item)}</li>`).join('')}
    </ul>
  </aside>
</div>`;

  return renderLayout({
    locale,
    title: dict.submitTitle,
    description: dict.submitDesc,
    pathWithoutLocale: '/submit/',
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
