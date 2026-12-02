import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import vuetify from 'vite-plugin-vuetify';
import { defineConfig, postcssIsolateStyles } from 'vitepress';
import { crosslinksConfig } from 'vitepress-plugin-crosslinks';

// every vuetify/components/<Name> entry point
const vuetifyComponentsDir = join(dirname(createRequire(import.meta.url).resolve('vuetify')), 'components');
const vuetifyComponentEntries = readdirSync(vuetifyComponentsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => `vuetify/components/${entry.name}`);

// VitePress's page stylesheets, the ones postcssIsolateStyles scopes
const pageStyles = [/vp-doc\.css/, /base\.css/];

// joins each selector list of the page stylesheets without whitespace: postcssIsolateStyles inserts its prefix after
// the whitespace that starts a selector on its own line, so `*,\n::before` would become `:not(...) ::before`, which
// matches the pseudo-elements inside the demos as well
const joinSelectorLists = {
  postcssPlugin: 'join-selector-lists',
  Once(root: { source?: { input: { file?: string } }; walkRules: (cb: (rule: any) => void) => void }) {
    const file = root.source?.input.file;
    if (!file || !pageStyles.some((re) => re.test(file))) return;
    root.walkRules((rule) => {
      if (rule.selector) rule.selector = rule.selectors.join(',');
    });
  },
};

export default defineConfig({
  title: 'DynamicForms Vuetify modal form kit',
  description:
    'Vuetify 4 dialogs opened from code or a template, stacked one on screen with Enter/Esc shortcuts, ' +
    'plus responsive form layouts defined in TypeScript.',
  srcExclude: ['readme.md'],
  transformHead({ pageData, siteConfig }) {
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html');
    return [['link', { rel: 'canonical', href: `https://docs.velis.si${siteConfig.site.base}${path}` }]];
  },
  markdown: {
    config: crosslinksConfig({
      projects: {
        'vue-forms': 'https://docs.velis.si/dynamicforms/vue-forms',
        'vuetify-inputs': 'https://docs.velis.si/dynamicforms/vuetify-inputs',
      },
    }),
  },
  themeConfig: {
    logo: '/logo.png',
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'API', link: '/api/' },
      { text: 'Examples', link: '/examples/' },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Getting Started',
          items: [
            { text: 'Installation', link: '/guide/getting-started#installation' },
            { text: 'Basic Usage', link: '/guide/getting-started#basic-usage' },
            {
              text: "Translating the library's strings",
              link: '/guide/getting-started#translating-the-library-s-strings',
            },
            { text: 'Translating errors', link: '/guide/getting-started#translating-errors' },
            { text: 'Server-side rendering', link: '/guide/ssr' },
          ],
        },
        {
          text: 'Migration',
          items: [
            { text: 'Changelog', link: '/guide/changelog' },
            { text: 'Migration guide', link: '/guide/migration' },
          ],
        },
      ],
      '/api/': [
        {
          text: 'API Reference',
          items: [
            { text: 'Overview', link: '/api/' },
            { text: 'modal-view', link: '/api/modal-view' },
            { text: 'df-modal', link: '/api/df-modal' },
            { text: 'modal service', link: '/api/modal-service' },
            { text: 'FormBuilder', link: '/api/form-builder' },
            { text: 'form-render', link: '/api/form-render' },
            { text: 'component-render', link: '/api/component-render' },
          ],
        },
      ],
      '/examples/': [
        {
          text: 'Examples',
          items: [
            { text: 'form builder - simple', link: '/examples/form-builder' },
            { text: 'form builder - responsive', link: '/examples/form-builder-responsive' },
            { text: 'modal', link: '/examples/dialog-basic' },
            { text: 'modal - template dialog', link: '/examples/dialog-template' },
            { text: 'modal - Escape and overlays', link: '/examples/dialog-keyboard' },
            { text: 'modal - focus', link: '/examples/dialog-focus' },
            { text: 'modal - title bar actions', link: '/examples/dialog-title-bar' },
            { text: 'modal - saving to a server', link: '/examples/dialog-server' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/dynamicforms/vuetify-modal-form-kit' }],
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2025 Jure Erznožnik',
    },
  },
  vite: {
    plugins: [vuetify()],
    css: {
      postcss: {
        // a demo renders as in an application: the page's styles (.vp-doc, not layered, and the base reset) do not
        // reach inside it or the overlays it opens
        plugins: [
          joinSelectorLists,
          postcssIsolateStyles({
            prefix: ':not(:where(.demo-container, .demo-container *, .v-overlay-container, .v-overlay-container *))',
          }),
        ],
      },
    },
    optimizeDeps: {
      // all of Vuetify in one pre-bundle: a module served outside it has its own overlay stack in dev, and a menu
      // opened in a dialog then renders behind the dialog
      include: ['vuetify', 'vuetify/components', 'vuetify/directives', ...vuetifyComponentEntries],
    },
    ssr: {
      noExternal: [/vuetify/],
    },
  },
});
