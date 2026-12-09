let activePrintableModalCount = 0;

export function acquirePrintModalLock() {
  activePrintableModalCount += 1;
  document.body.classList.add('has-printable-modal');
}

export function releasePrintModalLock() {
  activePrintableModalCount = Math.max(0, activePrintableModalCount - 1);
  if (activePrintableModalCount === 0) {
    document.body.classList.remove('has-printable-modal');
  }
}

export function printWithDocumentTitle(fileTitle) {
  const previousTitle = document.title;
  let restored = false;

  const restoreTitle = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener('afterprint', restoreTitle);
  };

  if (fileTitle) {
    document.title = fileTitle;
  }

  window.addEventListener('afterprint', restoreTitle);
  window.print();
  // Fallback for browsers where afterprint does not fire reliably
  setTimeout(restoreTitle, 1500);
}
