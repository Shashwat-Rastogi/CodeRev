export const INSTALL_EVENT = 'algolamp:install';

/** Runs in the page head, because the browser can offer the install before React has started. */
export const captureInstallPrompt = `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__algolampInstall=e;dispatchEvent(new Event('${INSTALL_EVENT}'));});addEventListener('appinstalled',function(){window.__algolampInstall=null;dispatchEvent(new Event('${INSTALL_EVENT}'));});`;
