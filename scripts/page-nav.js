/* ── page-nav.js ───────────────────────────────────────────────────────────
   window.TrackPageNav: a link to the page you are ON is followed in place,
   not by loading the page again (the user's 2026-12-04 request: "in both
   upper tab and search when I'm already on the page of web and click on
   things in the same page can you just take me there not reload again").
   The "upper tab" is Note to self's ⌄; the other caller is Universal
   Search's Go →.

   Two calls:

   - go(href) — a link to ANOTHER page loads it, as it always did. A link to
     THIS page (same path, whatever its `?…` and `#…`) first replaces the
     address — so a refresh lands where the link went — then hands the URL to
     the page's handler. When that says it applied it, nothing loads. When
     there is no handler (Home before its script ran, a React page still
     mounting), or the handler says no (a `?…` the page only reads at mount,
     like the Schedule's `?goal=`), the page reloads at the new address —
     exactly what every same-page link did before, so nothing is ever LESS
     reachable than it was.
   - handle(fn) — a page says what it does with its own address. `fn(url)`
     gets a URL object and returns true when it showed what the link names.
     One handler per page; registering again replaces it. Returns a function
     that removes it (a React effect's cleanup).

   Rules:

   - A READER. It writes nothing — not track_db, not a key of its own. The
     address is replaced, never pushed: the pages do not put their own tab
     clicks in the history either, so Back still leaves to the page you came
     from, as it did.
   - A handler does what the page's own click does — the same setters — so
     an in-place link can never show anything a fresh load would not.
   - A throwing handler counts as "no": the page reloads.
*/
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  var handler = null;

  function handle(fn) {
    handler = typeof fn === 'function' ? fn : null;
    return function () { if (handler === fn) handler = null; };
  }

  function go(href) {
    var u;
    try { u = new URL(href, window.location.href); } catch (e) { return 'none'; }
    if (u.origin !== window.location.origin || u.pathname !== window.location.pathname) {
      window.location.href = u.href;
      return 'load';
    }
    try { window.history.replaceState(window.history.state, '', u.href); } catch (e) {}
    var done = false;
    try { done = !!(handler && handler(u) === true); } catch (e) { done = false; }
    if (done) return 'in-place';
    window.location.reload();
    return 'reload';
  }

  // Whether a link would stay on this page — for a click handler deciding to
  // take the click over (Note to self's panel).
  function isSamePage(href) {
    try {
      var u = new URL(href, window.location.href);
      return u.origin === window.location.origin && u.pathname === window.location.pathname;
    } catch (e) { return false; }
  }

  window.TrackPageNav = { go: go, handle: handle, isSamePage: isSamePage };
})();
