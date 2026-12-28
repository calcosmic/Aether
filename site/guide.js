const copyStatus = document.getElementById('copy-status');
for (const button of document.querySelectorAll('pre button')) {
  if (!navigator.clipboard?.writeText) continue;
  button.hidden = false;
  button.addEventListener('click', async () => {
    const code = button.previousElementSibling;
    copyStatus.textContent = '';
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
      copyStatus.textContent = 'Copied ' + code.textContent;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Select & copy';
      copyStatus.textContent = 'Automatic copy failed. The command is selected. Use your device’s Copy command.';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 1800);
  });
}
