/* Presentation-only dialog interactions. No data writes. */
(function () {
  document.querySelectorAll('dialog').forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target !== dialog) return;
      var rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        if (!dialog.querySelector('button:disabled')) dialog.close();
      }
    });
  });
})();
