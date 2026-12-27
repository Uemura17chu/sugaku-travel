/* 数学トラベルのはじまりの画面（12/24 上村先生：「うおっと始まるんや」「じわーっと時間をかける」）
   ・白い紙に、鉛筆の絵が1枚ずつ、もやっと浮かんでは消える（op01〜op04）→ 5人の後ろ姿（op05）→ まん中から色がひろがる（op06）→ 題名。約24秒。どこかを押すと、とばせる。
   ・絵を全部読みこんでから始める。5秒待っても読めないときは、絵なしで題名だけ出す。
   ・記録（星・ポイント・QR）には何もさわらない。 */
(function () {
  /* 枠は先生の確認用。travel.jsの入口と同じ番号・学年判定で開幕を制御。
     単語トラベルの登録は読むだけで、保存・加算・送信はしない。 */
  try {
    var t = JSON.parse(localStorage.getItem("tangoTravel_v1"));
    if (!t || t.v !== 1 || !t.entryYear) return;
    var d = new Date(), ey = t.entryYear;
    var grade = d < new Date(ey + 1, 3, 8) ? 1 : d < new Date(ey + 2, 3, 8) ? 2 : 3;
    var num = t.nums && t.nums[grade];
    if (!num || (!window.TCONF.studentsOpen && ["1899", "2899", "3899"].indexOf(String(num)) < 0)) return;
  } catch (e) { return; }
  var N = 6, base = window.OP_BASE || "img/op/", V = "?v=2", SRC = window.OP_SRC || null;
  var url = function (i) { return SRC ? SRC[i - 1] : base + "op0" + i + ".webp" + V; };
  var o = document.createElement("div"); o.id = "mathOp";
  o.innerHTML = '<style>' +
    '#mathOp{position:fixed;inset:0;z-index:99999;background:#fff;overflow:hidden;cursor:pointer;transition:opacity .9s}' +
    '#mathOp .st{position:absolute;left:50%;top:46%;width:min(100vw,138vh,1100px);aspect-ratio:3/2;transform:translate(-50%,-50%)}' +
    '#mathOp img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;mix-blend-mode:multiply}' +
    '#mathOp.go .p{animation:mopP 4.6s ease-in-out both}' +
    '#mathOp.go .p1{animation-delay:.3s}#mathOp.go .p2{animation-delay:3.7s}#mathOp.go .p3{animation-delay:7.1s}#mathOp.go .p4{animation-delay:10.5s}' +
    '#mathOp.go .p5{animation:mopIn 2.4s ease 14.2s both}' +
    /* 色は、ぼかした円の「窓」が大きくなって出てくる（ふちが二重に見えないように、境目をやわらかく） */
    '#mathOp .p6{-webkit-mask:radial-gradient(circle,#000 0 34%,transparent 62%) center/0 0 no-repeat;mask:radial-gradient(circle,#000 0 34%,transparent 62%) center/0 0 no-repeat}' +
    '#mathOp.go .p6{opacity:1;animation:mopCol 4.8s ease-in-out 16.8s both}' +
    '#mathOp .ttl{position:absolute;left:0;right:0;bottom:max(7vh,56px);text-align:center;opacity:0}' +
    '#mathOp.go .ttl{animation:mopT 2.2s ease 20.6s both}' +
    '#mathOp .ttl b{display:block;font-size:min(13vw,12vh,78px);line-height:1.15;font-weight:900;color:#2f3f8f;letter-spacing:.06em;text-shadow:0 0 14px #fff,0 0 14px #fff,0 0 6px #fff,0 0 3px #fff}' +
    '#mathOp .ttl i{display:inline-block;margin-top:10px;font-style:normal;font-size:min(5.4vw,26px);font-weight:900;color:#fff;background:#3b5bdb;border-radius:999px;padding:8px 22px}' +
    '#mathOp .skip{position:absolute;right:14px;bottom:12px;font-size:14px;font-weight:800;color:#666}' +
    '@media (max-aspect-ratio:1/1){#mathOp .ttl{bottom:auto;top:calc(46% + 37vw)}}' +
    '@keyframes mopP{0%{opacity:0;filter:blur(10px);transform:scale(1.03)}30%{opacity:1;filter:blur(0)}68%{opacity:1;filter:blur(0)}100%{opacity:0;filter:blur(8px);transform:scale(1)}}' +
    '@keyframes mopIn{from{opacity:0;filter:blur(8px)}to{opacity:1;filter:blur(0)}}' +
    '@keyframes mopCol{from{-webkit-mask-size:0 0;mask-size:0 0}to{-webkit-mask-size:300% 300%;mask-size:300% 300%}}' +
    '@keyframes mopT{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}' +
    /* 絵が読めないとき・動きをへらす設定のとき：止まった絵と題名だけ */
    '#mathOp.still .p6{opacity:1;-webkit-mask:none;mask:none}#mathOp.still .ttl{opacity:1}#mathOp.none .st{display:none}#mathOp.none .ttl{bottom:42%}' +
    '</style><div class="st" aria-hidden="true"></div>' +
    '<div class="ttl"><b>数学トラベル</b><i>もうすぐ出発！</i></div><div class="skip">おすと、とばせます</div>';
  var done = false, tm = 0;
  function key(e) { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") end(); }
  function end() { if (done) return; done = true; clearTimeout(tm); document.removeEventListener("keydown", key); o.style.opacity = "0"; setTimeout(function () { o.remove(); }, 950); }
  o.addEventListener("click", end); document.addEventListener("keydown", key);
  function go() {
    document.body.appendChild(o);
    var st = o.querySelector(".st"), left = N, bad = false, started = false;
    function start() {
      if (started || done) return; started = true;
      var calm = false; try { calm = matchMedia("(prefers-reduced-motion:reduce)").matches; } catch (e) {}
      if (bad || left > 0) { o.classList.add("still", "none"); tm = setTimeout(end, 4000); }
      else if (calm) { o.classList.add("still"); tm = setTimeout(end, 6000); }
      else { o.classList.add("go"); tm = setTimeout(end, 25500); }
    }
    for (var i = 1; i <= N; i++) {
      var m = new Image(); m.alt = ""; m.className = (i <= 4 ? "p " : "") + "p" + i;
      m.onload = function () { if (--left === 0) start(); }; m.onerror = function () { bad = true; start(); };
      m.src = url(i); st.appendChild(m);
    }
    setTimeout(start, 5000);
  }
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
})();
