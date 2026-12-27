/* 数学トラベルのはじまりの画面（12/24 上村先生：「うおっと始まるんや」「じわーっと時間をかける」）
   ・白い紙に、えんぴつの線がゆっくりかかれる → 色がひろがる → 題名が出る。約14秒。どこかを押すと、とばせる。
   ・絵はまだ無いので、線はプログラムでかいている。絵（op01〜op06）ができたら、ここを入れかえる。
   ・記録（星・ポイント・QR）には何もさわらない。 */
(function () {
  var o = document.createElement("div"); o.id = "mathOp";
  var P = function (d, t, len) { return '<path d="' + d + '" pathLength="1" style="animation:mopDraw ' + (len || 2.2) + 's ease-in-out ' + t + 's forwards"/>'; };
  o.innerHTML = '<style>' +
    '#mathOp{position:fixed;inset:0;z-index:99999;background:#fbfaf6;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;transition:opacity .9s}' +
    '#mathOp svg{width:min(96vw,150vh);height:auto}' +
    '#mathOp path{fill:none;stroke:#555;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;opacity:.85}' +
    '#mathOp .wash{position:absolute;left:50%;top:50%;width:20px;height:20px;border-radius:50%;transform:translate(-50%,-50%) scale(0);opacity:0;' +
      'background:radial-gradient(circle,#ffe9a8 0%,#ffd0b0 30%,#b9c6f2 62%,#8fd0c0 100%);animation:mopWash 4.5s ease-out 7.2s forwards}' +
    '#mathOp .ttl{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;opacity:0;animation:mopIn 2.4s ease 9.6s forwards}' +
    '#mathOp .ttl b{display:block;font-size:min(13vw,74px);font-weight:900;color:#2f3f8f;letter-spacing:.06em}' +
    '#mathOp .ttl span{display:block;margin-top:10px;font-size:min(5vw,24px);font-weight:800;color:#3a3a3a}' +
    '#mathOp .ttl i{display:inline-block;margin-top:18px;font-style:normal;font-size:min(5.4vw,26px);font-weight:900;color:#fff;background:#3b5bdb;border-radius:999px;padding:8px 22px}' +
    '#mathOp .skip{position:absolute;right:14px;bottom:14px;font-size:14px;font-weight:800;color:#777}' +
    '@keyframes mopDraw{to{stroke-dashoffset:0}}' +
    '@keyframes mopWash{0%{transform:translate(-50%,-50%) scale(0);opacity:0}15%{opacity:.95}100%{transform:translate(-50%,-50%) scale(160);opacity:.95}}' +
    '@keyframes mopIn{from{opacity:0;transform:translateY(-40%)}to{opacity:1;transform:translateY(-50%)}}' +
    '@media (prefers-reduced-motion:reduce){#mathOp path{animation-duration:.01s!important;animation-delay:0s!important}#mathOp .wash{animation-delay:.2s;animation-duration:.6s}#mathOp .ttl{animation-delay:.6s;animation-duration:.6s}}' +
    '</style>' +
    '<svg viewBox="0 0 800 450" aria-hidden="true">' +
    /* お手玉が3つ、手から手へ（放物線） */
    P("M120 330 Q200 60 280 330", 0.4, 2.6) +
    P("M108 330 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0", 1.0, 1.0) + P("M188 190 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0", 1.4, 1.0) + P("M268 330 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0", 1.8, 1.0) +
    /* 数直線 */
    P("M60 390 H740", 2.4, 2.4) + P("M100 382 V398 M200 382 V398 M300 382 V398 M400 376 V404 M500 382 V398 M600 382 V398 M700 382 V398", 3.2, 1.8) +
    /* 直角三角形と、辺の上の正方形 */
    P("M420 300 H560 V200 Z", 3.8, 2.2) + P("M560 300 H660 V200 H560", 4.6, 1.8) + P("M420 300 V440", 5.0, .01) +
    /* 円とコンパスのあと */
    P("M640 110 a62 62 0 1 0 0.1 0", 4.4, 2.6) + P("M640 172 L684 128", 5.6, 1.0) +
    /* 文字 x と = */
    P("M330 90 L372 150 M372 90 L330 150", 5.8, 1.2) + P("M392 110 H430 M392 130 H430", 6.4, .9) +
    '</svg><div class="wash"></div>' +
    '<div class="ttl"><b>数学トラベル</b><span>わかったら、世界に色がつく。</span><i>もうすぐ出発！</i></div>' +
    '<div class="skip">おすと、とばせます</div>';
  var done = false;
  function end() { if (done) return; done = true; o.style.opacity = "0"; setTimeout(function () { o.remove(); }, 950); }
  o.addEventListener("click", end);
  document.addEventListener("keydown", function k(e) { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { end(); document.removeEventListener("keydown", k); } });
  function go() { document.body.appendChild(o); setTimeout(end, 15000); }
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
})();
