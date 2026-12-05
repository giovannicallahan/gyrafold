/* Send feedback link.
 * Paste the Google Form address between the quotes below. While it is empty
 * (or is not a Google Forms https address) every feedback link stays hidden.
 * This file makes no requests; it only fills in and shows links.
 */
(function () {
  'use strict';
  var FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdu78nSb-h07GAAV0Sfq8oPeX8z8_tdertr8mE-gtCbm0CYvw/viewform';

  var ok = /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)[A-Za-z0-9_\-\/?=&.%]+$/.test(FEEDBACK_URL);
  window.GYRAFOLD_FEEDBACK_URL = ok ? FEEDBACK_URL : '';
  if (!ok) return;
  var els = document.querySelectorAll('[data-feedback]');
  for (var i = 0; i < els.length; i++) {
    if (els[i].tagName === 'A') {
      els[i].href = FEEDBACK_URL;
      els[i].target = '_blank';
      els[i].rel = 'noopener noreferrer';
    }
    els[i].hidden = false;
  }
})();
