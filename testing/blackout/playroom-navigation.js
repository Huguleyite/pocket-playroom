(() => {
  const markup = "<a class=\"playroom-home\" href=\"https://pocketplayroom.com/\" aria-label=\"Back to Pocket Playroom\"><span class=\"home-full\">← Pocket Playroom</span><span class=\"home-short\" aria-hidden=\"true\">← Home</span></a>";
  function addDialogExits() {
    document.querySelectorAll('dialog, #overlay, #veil .card').forEach(dialog => {
      if (!dialog.querySelector(':scope > .playroom-home')) dialog.insertAdjacentHTML('afterbegin', markup);
    });
  }
  addDialogExits();
  new MutationObserver(addDialogExits).observe(document.body, {childList:true, subtree:true});
})();
