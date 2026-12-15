// Link time limit for the shop's printed QR codes.
// The QR codes point to the plain page address, which can't change (they're printed). So when the page is opened
// without a time mark, it adds one to the address bar (?k=...). If someone copies or shares that address, the
// person who opens it gets the same mark, and after 60 minutes the page shows a "scan the QR at the shop" note
// instead of the test.
// Not a lock: there's no server, so someone who deletes the ?k=... part gets a fresh hour. It only stops
// ordinary forwarding. A test already saved on this phone (in progress or finished) always opens, so nobody
// who scanned is cut off mid-test or loses their result.
// Usage: <script src="gate.js" data-key="localStorage key of the page's saved test"></script>, then in the page:
//   if (!window.T16Gate || T16Gate.allowed) render(); else T16Gate.block();
(function () {
  var LIMIT_MIN = 60, AHEAD_MIN = 10, P = 'k';
  var me = document.currentScript, key = me && me.getAttribute('data-key');
  var MASK = 0x5a3c91;
  // Minutes since 1970, mixed with a mask, plus a 2-character check, so hand-edited numbers don't pass.
  function check(v) { var h = 7; var s = String(v); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return h; }
  function encode(min) { var v = min ^ MASK; return v.toString(36) + ('0' + check(v).toString(36)).slice(-2); }
  function decode(tok) {
    if (!/^[0-9a-z]{3,12}$/.test(tok || '')) return null;
    var v = parseInt(tok.slice(0, -2), 36), c = parseInt(tok.slice(-2), 36);
    if (!isFinite(v) || check(v) !== c) return null;
    return v ^ MASK;
  }
  function hasSaved() { try { return !!(key && localStorage.getItem(key)); } catch (e) { return false; } }

  var now = Math.floor(Date.now() / 60000), allowed = true, url;
  try { url = new URL(location.href); } catch (e) { url = null; }
  if (url) {
    var tok = url.searchParams.get(P);
    if (tok === null) {
      // Fresh open (scanned QR, or the plain address): mark the address with the time of opening.
      url.searchParams.set(P, encode(now));
      try { history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch (e) {}
    } else {
      var t = decode(tok), age = t === null ? Infinity : now - t;
      if (!(age >= -AHEAD_MIN && age <= LIMIT_MIN) && !hasSaved()) allowed = false;
    }
  }

  function block() {
    ['top', 'tick'].forEach(function (id) { var el = document.getElementById(id); if (el) el.hidden = true; });
    var view = document.getElementById('view') || document.body;
    view.innerHTML =
      '<h2>ลิงก์นี้หมดเวลาแล้ว</h2>' +
      '<p>ลิงก์แบบทดสอบใช้ได้ 1 ชั่วโมงหลังสแกน QR</p>' +
      '<p>ถ้าอยากทำแบบทดสอบ แวะมาสแกน QR ที่ร้าน DRAFT Specialty Coffee Soft Zone ได้เลยนะ ระหว่างรอกาแฟก็ทำเสร็จพอดี</p>';
  }
  window.T16Gate = { allowed: allowed, block: block };
})();
