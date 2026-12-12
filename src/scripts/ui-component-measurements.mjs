const surfaces = {
  create: ['UI-47', '.tm-create-popover, dialog.tm-create-sheet[open]', { choice: 'a[href="/community?create=post"]' }],
  community: ['01', '.tm-community', { feed: '.tm-feed', post: '.tm-post', attachment: '.tm-post-guide', context: '.tm-community-rail' }],
  today: ['02', '.tm-today-content', { hero: '.tm-today-hero', context: '.tm-today-rail', dock: '.tm-today-dock', row: '.tm-today-timeline li' }],
  explore: ['03', '.tm-discovery-content', { hero: '.tm-guide-featured', destination: '.tm-place-card', tabs: '.tm-explore-filters' }],
  place: ['04', '.tm-place-content', { hero: '.tm-place-hero', post: '.tm-post', practical: '.tm-place-information' }],
  planner: ['05', '.tm-trip-workspace, dialog.tm-plan-inspector-sheet[open]', { workspace: '.tm-trip-content', tabs: '.tm-trip-tabs', timeline: '.tm-plan-timeline',
    row: '.tm-plan-timeline .tm-plan-row', secondaryActivity: '.tm-plan-timeline .tm-plan-row:not([data-current=true])',
    idea: '.tm-plan-row[data-idea=true]', node: '.tm-plan-node', selectedActivity: '.tm-plan-row[data-current=true]', inspector: '.tm-planner-inspector', day: '.tm-plan-day-list [aria-current]' }],
  expenses: ['06', '.tm-trip-workspace', { workspace: '.tm-trip-content', tabs: '.tm-trip-tabs', summary: '.tm-expense-metrics > section', amount: '.tm-expense-metrics .tm-amount',
    row: '.tm-expense-row', settlement: '.tm-expense-layout > section:nth-child(2)', budgetProgress: '.tm-expense-progress' }],
  'saved-select': ['07', '.tm-saved-body', { card: '.tm-saved-image-card', collection: '.tm-saved-collection-card', footer: '.tm-selection-bar' }],
  'saved-browse': ['07B', '.tm-saved-body', { card: '.tm-saved-image-card', collection: '.tm-saved-collection-card' }],
  inbox: ['08', '.tm-inbox', { context: '.tm-inbox-person', conversation: '.tm-thread-link[aria-current]', bubble: '.tm-chat-bubble[data-mine=false]', attachment: '.tm-chat-bubble .tm-chat-attachment:has(img)',
    thread: '.tm-chat-list', chatComposer: '.tm-chat-composer' }],
  profile: ['09P', '.tm-profile-content', { identity: '.tm-profile-heading', tabs: '.tm-profile-tabs', post: '.tm-post' }],
  'profile-memories': ['09', '.tm-profile-content', { identity: '.tm-profile-heading', tabs: '.tm-profile-tabs', album: '.tm-trip-album', footprint: '.tm-footprint-summary' }],
  'auth-otp': ['10', '.tm-auth-form', { otp: '.tm-otp', otpCell: '.tm-otp input' }],
  privacy: ['11', '.tm-settings-content', { row: '.tm-privacy-defaults > div', tabs: '.tm-theme-options', deletion: '.tm-deletion-steps' }],
  viewer: ['12', '.tm-trip-workspace', { timeline: '.tm-plan-timeline', row: '.tm-plan-row', notice: '.tm-viewer-notice' }],
  composer: ['13', 'dialog.tm-dialog-composer[open]', { tabs: '.tm-theme-options', author: '.tm-composer-author', composer: '.tm-composer-form', attachment: '.tm-composer-attachment' }],
  'post-detail': ['14', 'dialog.tm-dialog-post-detail[open]', { media: '.tm-detail-photo', discussion: '.tm-detail-discussion' }],
  'post-detail-portrait': ['14P', 'dialog.tm-dialog-post-detail[open]', { media: '.tm-detail-photo', discussion: '.tm-detail-discussion' }],
  notifications: ['15', 'dialog.tm-dialog-drawer[open], #main-content .tm-screen:has(.tm-notice-mode)', { tabs: '.tm-notice-mode', row: '.tm-notice-row' }],
  'share-preview': ['16', 'dialog.tm-dialog-publish[open]', { preview: '.tm-publish-guide', allowlist: '.tm-publish-allowlist', tabs: '.tm-theme-options' }],
  conflict: ['17', 'dialog.tm-dialog-conflict[open]', { comparison: '.tm-conflict-columns', row: '.tm-conflict-version [data-changed=true]' }],
  'expense-sheet': ['23', 'dialog.tm-dialog-expense[open]', { amount: '.tm-expense-amount-entry, input[name=amount]:not([type=hidden])',
    amountControl: '.tm-expense-amount-entry input:not([type=hidden])', categories: '.tm-expense-categories', summary: '.tm-expense-sheet summary' }],
};

export async function measureComponents(page, name, variant) {
  const [screenId, rootSelector, landmarks] = surfaces[name] ?? [name, '#main-content', {}];
  const screen = variant.theme === 'light' ? ({ community: '18', planner: '19' }[name] ?? screenId)
    : variant.width < 500 ? ({ community: '20', today: '21', explore: '22' }[name] ?? screenId) : screenId;
  return page.evaluate(({ screen, rootSelector, landmarks }) => {
    const geometry = {};
    const measuredNodes = new Map();
    const visible = node => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden';
    };
    const find = (scope, selector) => [...scope.querySelectorAll(selector)].find(visible);
    const activeDialog = [...document.querySelectorAll('dialog[open]')].filter(visible).at(-1);
    const root = activeDialog?.matches(rootSelector) ? activeDialog : find(document, rootSelector);
    if (activeDialog && root !== activeDialog) throw new Error('Active dialog not matched by screen root: ' + rootSelector);
    if (!root) throw new Error('Screen root missing: ' + rootSelector);
    function record(id, scope, scopeSelector, selector = ':scope') {
      if (!scope) return;
      const node = selector === ':scope' ? scope : find(scope, selector);
      if (!node) return;
      const { x, y, width, height } = node.getBoundingClientRect();
      const css = getComputedStyle(node);
      measuredNodes.set(id, node);
      geometry[id] = { screenId: screen, componentId: id, selector, rootSelector: scopeSelector,
        x, y, width, height, padding: css.padding, gap: css.gap, radius: css.borderRadius,
        align: css.textAlign, font: css.fontFamily, size: css.fontSize, weight: css.fontWeight, line: css.lineHeight,
        letterSpacing: css.letterSpacing, border: css.borderWidth, borderColor: css.borderColor, objectFit: css.objectFit,
        surface: { color: css.backgroundColor, gradient: css.backgroundImage, shadow: css.boxShadow, backdrop: css.backdropFilter },
        state: { current: node.getAttribute('aria-current') ?? node.getAttribute('data-current'), pressed: node.getAttribute('aria-pressed'),
          unread: node.getAttribute('data-unread'), disabled: node.matches(':disabled, [aria-disabled=true]'),
          focusVisible: node.matches(':focus-visible'), hovered: node.matches(':hover'), open: node.hasAttribute('open') } };
    }
    record(activeDialog ? 'modal' : 'content', root, rootSelector);
    if (!activeDialog) {
      // The shell deliberately stays outside the route content. Never use it for dialog landmarks.
      for (const [id, selector] of Object.entries({ sidebar: '.tm-sidebar', navItem: '.tm-desktop-nav [aria-current=page]',
        navRail: '.tm-shell[data-compact=true] .tm-sidebar', bottomNav: '.tm-mobile-bottom',
        appBar: '.tm-mobile-utility', brand: '.tm-sidebar .tm-brand-mark, .tm-mobile-utility .tm-brand-mark' })) {
        record(id, find(document, selector), selector);
      }
      const pageRoot = root.closest('.tm-screen') ?? root;
      record('header', pageRoot, '.tm-screen', '.tm-page-header, .tm-trip-header, .tm-settings-content > header');
    }
    for (const [id, selector] of Object.entries(landmarks)) record(id, root, rootSelector, selector);
    for (const [id, selector] of Object.entries({ title: 'h1, h2', form: '.tm-dialog-body, form',
      footer: '.tm-dialog-footer', cta: '.tm-dialog-footer .tm-primary, .tm-plan-save .tm-primary, .tm-primary',
      image: '.tm-detail-photo img, .tm-guide-featured img, .tm-today-hero img, .tm-place-hero img' })) {
      if (!geometry[id]) record(id, root, rootSelector, selector);
    }
    const nested = {
      post: ['.tm-post', { author: '.tm-post-heading', avatar: '.tm-post-heading .tm-avatar', body: '.tm-post-body', postActions: '.tm-post-actions' }],
      identity: ['.tm-profile-heading', { avatar: '.tm-profile-avatar', name: 'h2', stats: '.tm-profile-counts' }],
      discussion: ['.tm-detail-discussion', { author: '.tm-post-heading', avatar: '.tm-post-heading .tm-avatar', body: '.tm-post-body',
        thread: '.tm-detail-thread-list', chatComposer: '.tm-discussion-compose', comment: '.tm-reply' }],
      inspector: ['.tm-planner-inspector', { inspectorTitle: 'header h3', inspectorField: 'input', inspectorNotes: 'textarea', inspectorSave: '.tm-primary' }],
    };
    for (const [key, [selector, values]] of Object.entries(nested)) {
      if (!geometry[key]) continue;
      const scope = find(root, selector);
      for (const [id, child] of Object.entries(values)) record(id, scope, rootSelector + ' ' + selector, child);
    }
    if (root.matches('.tm-plan-inspector-sheet')) {
      record('inspectorField', root, rootSelector, 'input');
      record('inspectorNotes', root, rootSelector, 'textarea');
      record('inspectorSave', root, rootSelector, '.tm-primary');
    }
    if (!activeDialog && screen === '07') {
      const saved = root.closest('.tm-screen');
      record('footer', saved, '.tm-screen:has(.tm-saved-body)', '.tm-selection-bar');
    }
    for (const [id, item] of Object.entries(geometry)) {
      const scope = measuredNodes.get(id);
      const children = [...scope.querySelectorAll('img, svg, button, a, input, h2, h3, strong, small, span, time, p')].filter(visible);
      for (const [index, child] of children.slice(0, 8).entries()) {
        record(id + '.' + index, child, item.rootSelector + ' ' + item.selector + ' → ' + child.tagName.toLowerCase());
      }
    }
    return geometry;
  }, { screen, rootSelector, landmarks });
}
