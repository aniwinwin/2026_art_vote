(function () {
  "use strict";

  var root = (window.AniwinVote = window.AniwinVote || {});

  function normalizeText(value) {
    return String(value == null ? "" : value).normalize("NFC").trim();
  }

  function el(tag, options) {
    var node = document.createElement(tag);
    var config = options || {};
    if (config.className) node.className = config.className;
    if (config.text != null) node.textContent = config.text;
    if (config.attrs) {
      Object.keys(config.attrs).forEach(function (key) {
        node.setAttribute(key, String(config.attrs[key]));
      });
    }
    (config.children || []).forEach(function (child) {
      if (child) node.appendChild(child);
    });
    return node;
  }

  root.helpers = {
    normalizeText: normalizeText,
    el: el
  };
})();
