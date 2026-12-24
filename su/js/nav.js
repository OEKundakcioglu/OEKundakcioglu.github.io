/* Page tabs: on a phone the page tabs scroll sideways; start with the current page's tab in view. */
(() => {
  'use strict';
  const tabs = document.querySelector('.page-tabs');
  const here = tabs?.querySelector('[aria-current="page"]');
  if (!tabs || !here || tabs.scrollWidth <= tabs.clientWidth) return;
  tabs.scrollLeft = Math.max(0, here.offsetLeft - (tabs.clientWidth - here.offsetWidth) / 2);
})();
