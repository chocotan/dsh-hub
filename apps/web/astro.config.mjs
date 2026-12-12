import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    imageService: 'passthrough',
    sessionKVBindingName: 'CACHE_KV',
  }),
  security: {
    checkOrigin: false,
  },
});
