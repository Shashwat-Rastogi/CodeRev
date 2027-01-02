/**
 * Runs in <head> before the first paint and decides whether the intro plays, so the home page never flashes first.
 * It plays once per browser, only when the home page is the first page opened. /?intro=1 plays it again.
 * Crawlers, automated browsers and people who ask for less motion go straight to the home page.
 * If the page's own code has not taken over after 4 seconds, the intro is dropped so nobody is left waiting.
 * Until then the visitor already sees the student and falling code, which are sent with the page.
 */
export const INTRO_GATE_SCRIPT = `(function(){try{
var d=document,r=d.documentElement,replay=/[?&]intro=1(&|$)/.test(location.search);
if(location.pathname!=='/'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
if(!replay&&(localStorage.getItem('algolamp-intro')||d.referrer.indexOf(location.origin+'/')===0||navigator.webdriver||/bot|crawl|spider|lighthouse|inspection/i.test(navigator.userAgent)))return;
localStorage.setItem('algolamp-intro','seen');
r.dataset.intro='waiting';
d.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-intro-skip]'))delete r.dataset.intro;});
setTimeout(function(){if(r.dataset.intro==='waiting')delete r.dataset.intro;},4000);
}catch(e){}})();`;
