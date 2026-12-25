'use strict';
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('backgroundLocalFile');
  if (!input) return;
  input.addEventListener('change', event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      alert('Choose PNG, JPEG, WebP or GIF up to 8 MB.');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      await chrome.storage.local.set({ backgroundImageDataUrl: reader.result, backgroundMode: 'localImage' });
      const mode = document.getElementById('backgroundMode');
      if (mode) mode.value = 'localImage';
      const status = document.getElementById('status');
      if (status) {
        status.textContent = t('localBackgroundSaved');
        status.className = 'status success';
        status.style.display = 'block';
      }
    };
    reader.readAsDataURL(file);
  });
});
