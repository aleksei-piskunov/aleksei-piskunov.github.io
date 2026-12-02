(() => {
  const root = document.documentElement;
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try {
    preference = localStorage.getItem('site-theme');
  } catch { /* Storage can be disabled. Keep the theme for this visit. */ }

  function applyTheme() {
    const dark = preference === 'dark' || (preference !== 'light' && systemTheme.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    document.getElementById('toggle-theme')?.setAttribute('aria-pressed', String(dark));
  }

  function setupPageNavigation() {
    const main = document.getElementById('main');
    const topButton = document.getElementById('back-to-top');
    const nav = document.querySelector('.section-nav');
    const disclosure = nav.querySelector('details');
    const list = nav.querySelector('ul');
    const desktop = window.matchMedia('(min-width: 64rem)');
    const sections = [...main.querySelectorAll(':scope > h2, :scope > h3, :scope > details > summary')];
    const links = [];
    let active = -1;

    if (sections.length >= 3 || (sections.length >= 2 && sections.some(section => section.matches('summary')))) {
      for (const section of sections) {
        if (!section.id) {
          const slug = section.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
          let id = slug;
          let suffix = 2;
          while (document.getElementById(id)) id = slug + '-' + suffix++;
          section.id = id;
        }
        const link = document.createElement('a');
        link.textContent = section.textContent.trim();
        link.href = '#' + encodeURIComponent(section.id);
        const item = document.createElement('li');
        if (section.matches('h3')) item.className = 'subsection';
        item.append(link);
        list.append(item);
        links.push(link);
        link.addEventListener('click', () => {
          if (!desktop.matches) disclosure.open = false;
          if (section.matches('summary')) section.parentElement.open = true;
        });
      }
      nav.hidden = false;
      const syncLayout = () => { disclosure.open = desktop.matches; };
      desktop.addEventListener('change', syncLayout);
      syncLayout();
    }

    function updatePosition() {
      topButton.hidden = window.scrollY <= 0;
      if (!links.length) return;
      const threshold = Math.max(32, window.innerHeight * 0.18);
      let current = 0;
      for (let i = 1; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top > threshold) break;
        current = i;
      }
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 1) current = links.length - 1;
      if (current === active) return;
      links[active]?.removeAttribute('aria-current');
      links[current].setAttribute('aria-current', 'location');
      active = current;
    }

    topButton.addEventListener('click', () => {
      document.querySelector('.site-name').focus({preventScroll: true});
      window.scrollTo(0, 0);
    });
    window.addEventListener('scroll', updatePosition, {passive: true});
    window.addEventListener('resize', updatePosition);
    window.addEventListener('pageshow', updatePosition);
    main.addEventListener('toggle', updatePosition, true);
    updatePosition();
  }

  applyTheme();
  systemTheme.addEventListener('change', applyTheme);

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    document.getElementById('toggle-theme').addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      try { localStorage.setItem('site-theme', preference); } catch { /* Session only. */ }
    });

    const menu = document.getElementById('seminar-menu');
    document.addEventListener('click', event => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
    menu.addEventListener('focusout', event => {
      if (!menu.contains(event.relatedTarget)) menu.open = false;
    });

    const dialog = document.getElementById('site-search');
    const input = document.getElementById('search-query');
    const results = document.getElementById('search-results');
    const status = document.getElementById('search-status');
    const pages = [...document.getElementById('search-index').content.querySelectorAll('a')];
    const openButton = document.getElementById('open-search');
    let opener;

    const platform = navigator.userAgentData?.platform || navigator.platform || '';
    const isMac = /^Mac/i.test(platform);
    // iPadOS can report the same desktop platform as Safari on a Mac.
    const isMobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
      || (isMac && navigator.maxTouchPoints > 1);
    if (!isMobile && (isMac || /^(Win|Linux|Chrome OS)/i.test(platform)) && window.matchMedia('(any-pointer: fine)').matches) {
      const shortcut = document.getElementById('search-shortcut');
      shortcut.textContent = isMac ? '⌘K' : 'Ctrl+K';
      shortcut.hidden = false;
      openButton.title = 'Search site (' + shortcut.textContent + ')';
      openButton.setAttribute('aria-keyshortcuts', isMac ? 'Meta+K' : 'Control+K');
    }

    function showResults() {
      const query = input.value.trim().toLowerCase();
      const words = query.split(/\s+/).filter(Boolean);
      results.replaceChildren();
      const matches = pages.filter(page => {
        const text = (page.dataset.title + ' ' + page.textContent).toLowerCase();
        return words.every(word => text.includes(word));
      });
      if (query) {
        matches.sort((a, b) => Number(b.dataset.title.toLowerCase().includes(query))
          - Number(a.dataset.title.toLowerCase().includes(query)));
      }
      for (const page of matches) {
        const link = document.createElement('a');
        link.href = page.getAttribute('href');
        link.textContent = page.dataset.title;
        if (query) {
          const body = page.textContent;
          const lower = body.toLowerCase();
          const phraseAt = lower.indexOf(query);
          const firstWord = words.find(word => lower.includes(word));
          const pos = phraseAt >= 0 ? phraseAt : Math.max(0, firstWord ? lower.indexOf(firstWord) : 0);
          const start = Math.max(0, body.lastIndexOf(' ', Math.max(0, pos - 40)));
          const end = start + 145;
          const excerpt = document.createElement('small');
          excerpt.textContent = (start ? '…' : '') + body.slice(start, end).trim() + (end < body.length ? '…' : '');
          link.append(excerpt);
        }
        const item = document.createElement('li');
        item.append(link);
        results.append(item);
      }
      status.classList.toggle('visually-hidden', matches.length > 0);
      status.textContent = matches.length ? matches.length + (matches.length === 1 ? ' page' : ' pages') : 'No pages found.';
    }

    function openSearch() {
      if (dialog.open) return;
      opener = document.activeElement;
      input.value = '';
      showResults();
      dialog.showModal();
      input.focus();
    }

    openButton.addEventListener('click', openSearch);
    input.addEventListener('input', showResults);
    document.getElementById('close-search').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => (opener === document.body ? openButton : opener)?.focus());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('keydown', event => {
      const links = [...results.querySelectorAll('a')];
      if (!links.length) return;
      if (event.key === 'Enter' && event.target === input) {
        event.preventDefault();
        links[0].click();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const current = links.indexOf(document.activeElement);
        const next = event.key === 'ArrowDown' ? (current + 1) % links.length : (current <= 0 ? links.length - 1 : current - 1);
        links[next].focus();
      }
    });
    document.addEventListener('keydown', event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
      }
    });
    document.querySelector('.header-tools').hidden = false;
    setupPageNavigation();
  });
})();
