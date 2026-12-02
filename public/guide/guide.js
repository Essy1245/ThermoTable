// The links and chapter content remain usable without JavaScript.
const tabs = [...document.querySelectorAll('[data-view]')];
const switcher = document.querySelector('.view-switch');
function selectView(tab) {
  for (const item of tabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
}
if (switcher) {
  switcher.hidden = false;
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectView(tab));
    tab.addEventListener('keydown', event => {
      const positions = {ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1};
      if (!(event.key in positions)) return;
      event.preventDefault();
      const next = tabs[positions[event.key]];
      selectView(next);
      next.focus();
    });
  });
}
const dialog = document.querySelector('.image-dialog');
const enlarged = document.getElementById('enlarged-image');
let imageTrigger;
if (dialog?.showModal) {
  document.querySelectorAll('a[href^="images/"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      imageTrigger = link;
      const alt = link.querySelector('img')?.alt || 'Tabs screenshot';
      enlarged.src = link.href;
      enlarged.alt = alt;
      document.getElementById('image-caption').textContent = alt;
      dialog.showModal();
      document.body.classList.add('image-open');
    });
  });
  dialog.querySelector('[data-close-image]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {if (event.target === dialog) dialog.close();});
  dialog.addEventListener('close', () => {
    document.body.classList.remove('image-open');
    imageTrigger?.focus({preventScroll:true});
  });
}
const chapters = [...document.querySelectorAll('.chapters > section[id]')];
const links = [...document.querySelectorAll('.contents a')];
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    const entry = entries.find(item => item.isIntersecting);
    if (!entry) return;
    links.forEach(link => {
      if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, {rootMargin:'-12% 0px -62% 0px', threshold:0});
  chapters.forEach(chapter => observer.observe(chapter));
}
