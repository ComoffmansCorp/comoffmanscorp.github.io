(() => {
  'use strict';
  if (location.origin !== 'https://comoffmans.is-a.dev') return;

  const id = 115184041;
  const key = 'portfolio:analytics';
  const notice = document.querySelector('#analytics-notice');
  const settings = document.querySelector('#analytics-settings');
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* Выбор действует до закрытия страницы. */ }

  function start() {
    // При отправке событий Метрика повторно читает location.href.
    const page = new URL(location.pathname, location.origin);
    const query = new URLSearchParams(location.search);
    for (const name of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) {
      if (query.has(name)) page.searchParams.set(name, query.get(name));
    }

    const anchor = document.getElementById(location.hash.slice(1)) ? location.hash : '';
    if (location.href !== page.href + anchor) {
      history.replaceState(history.state, '', page.href + anchor);
    }

    const ym = window.ym = window.ym || function () {
      (ym.a = ym.a || []).push(arguments);
    };
    ym.l = Date.now();
    ym(id, 'init', {
      ssr: true,
      url: page.href,
      referrer: document.referrer ? new URL(document.referrer).origin : '',
      accurateTrackBounce: true,
      webvisor: false,
      clickmap: false,
      trackLinks: false,
      ecommerce: false,
      disableYtm: true
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + id;
    document.head.append(tag);
  }

  function record(event) {
    if (choice !== 'yes' || typeof window.ym !== 'function') return;
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('[data-metric]');
    if (link) window.ym(id, 'params', { 'Портфолио': link.dataset.metric });
  }
  document.addEventListener('click', record);
  document.addEventListener('auxclick', record);

  function show(open) {
    notice.hidden = !open;
    settings.setAttribute('aria-expanded', String(open));
    settings.textContent = choice === 'yes' ? 'Аналитика включена' :
      choice === 'no' ? 'Аналитика отключена' : 'Аналитика';
  }
  settings.hidden = false;
  settings.addEventListener('click', () => {
    show(notice.hidden);
    if (!notice.hidden) notice.querySelector('button').focus();
  });
  notice.addEventListener('click', event => {
    const next = event.target.closest('[data-choice]')?.dataset.choice;
    if (!next) return;
    const previous = choice;
    choice = next;
    try { localStorage.setItem(key, choice); } catch { /* Хранилище может быть недоступно. */ }
    show(false);
    if (previous === next) return;
    if (choice === 'yes') start();
    // Перезагрузка при отзыве согласия выгружает скрипт и его фоновые обработчики.
    else if (previous === 'yes') location.reload();
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    if (choice === 'yes' && event.newValue !== 'yes') return location.reload();
    if (choice !== 'yes' && event.newValue === 'yes') start();
    choice = event.newValue;
    show(choice !== 'yes' && choice !== 'no');
  });
  show(choice !== 'yes' && choice !== 'no');
  if (choice === 'yes') start();
})();
