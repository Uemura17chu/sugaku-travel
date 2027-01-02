/* =========================================================
   社会科トラベル（歴史・地理・公民）共通エンジン　2026-12-20 Claude
   ・理科トラベルと同じしくみ：番号は聞かない。同じ iPad の単語トラベル（localStorage "tangoTravel_v1"）の、今の学年の番号と名前を読むだけ。
   ・先生の確認用番号（1899・2899・3899）は全部の話を見られる。生徒は STUDENT_EPS の話だけ。
   ・成績QRは作らない。
   ・1話＝絵の場面を読み進め、「どうして？」のところに小さな問題（正解で+10、1問1回だけ）。読み終わりで+10。
   ・星は「ことばのおさらいゲーム」をやったときだけ（話の途中のいきなりゲームも）。1つのゲームで★1（1回だけ）。スキップすると星0。
     スキップしても話は進む。星1つ＝500ポイント分。コインにかえるか、スターのままとっておける。
   ・ポイントは単語トラベルと共通：localStorage の LOG（tt_rekishi_log など）に {w,q,b} を足すだけ。
     ※単語トラベル側が、このログを受けとるしくみ（理科の applyRikaPoints と同じもの）を足す必要がある（公開のときに Tango-test の差分で）。
   ・入力（年・えらんだもの）は、その画面で使うだけ。保存も送信もしない。
   ========================================================= */
(function () {
  "use strict";
  var C = window.TCONF;                       // 各トラベルの設定（config.js）
  var STUDENTS_OPEN = C.studentsOpen;
  var STUDENT_EPS = C.studentEps;
  var TEST_NUMS = ["1899", "2899", "3899"];
  var TANGO_URL = "/Tango-test/tango_travel/";
  var KEY = C.key, LOG = C.log;
  var STAR_PT = 500, Q_PT = 10, READ_PT = 10;
  var app = document.getElementById("app"), sky = document.getElementById("sky");
  var L = window.TLIST, EPS = window.TEP;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); }
  function ep3(n) { return ("00" + n).slice(-3); }
  function meta(n) { for (var i = 0; i < L.length; i++) if (L[i].n === n) return L[i]; return null; }
  function maxN() { return L.length ? L[L.length - 1].n : 0; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- 単語トラベルの番号（読むだけ） ---------- */
  function tango() { try { var t = JSON.parse(localStorage.getItem("tangoTravel_v1")); return t && t.v === 1 && t.entryYear ? t : null; } catch (e) { return null; } }
  function gradeOf(ey) { var d = new Date(); if (d < new Date(ey + 1, 3, 8)) return 1; if (d < new Date(ey + 2, 3, 8)) return 2; return 3; }
  var T = null, G = 0, NUM = "", WHO = "", TESTER = false;
  function readTango() {
    T = tango(); if (!T) return false;
    G = gradeOf(T.entryYear); NUM = (T.nums && T.nums[G]) || ""; if (!NUM) return false;
    WHO = T.entryYear + "-" + NUM; TESTER = TEST_NUMS.indexOf(String(NUM)) >= 0; return true;
  }

  /* ---------- 記録（この端末。番号ごと） ---------- */
  var ALL = null, S = null, pushing = false;
  function load() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1 && x.who) return x; } catch (e) {} return {v: 1, who: {}}; }
  function fresh() { var c = load(); return c.who[WHO] || null; }
  /* 1/2 数学：星のかけらは「どの話のどのゲームの星か」（s:話:ゲーム）で1つずつ数える。
     もらった星＝ゲームずみの印。コインにかえた星＝S.conv の印。のこり＝もらった星 − かえた星（0より下にならない）。
     印はつくだけで消えないので、2つの画面が同じ星を同時にかえても、同じ目じるし（k）のログが2件になるだけで、
     単語トラベルの受けとり側が1回しか足さない。 */
  function starIds(r) { var a = []; Object.keys((r && r.eps) || {}).sort(function (x, y) { return x - y; }).forEach(function (n) { var g = r.eps[n] && r.eps[n].g; Object.keys(g || {}).sort().forEach(function (k) { if (g[k]) a.push("s:" + n + ":" + k); }); }); return a; }
  function recount() {
    if (!S) return; var ids = starIds(S);
    if (!S.conv) { S.conv = {}; var used = Math.max(0, (+S.starGot || 0) - (+S.stars || 0)); ids.slice(0, used).forEach(function (id) { S.conv[id] = 1; }); }   // 前の形の記録：かえた数だけ、古い星から「かえた」にする
    var left = ids.filter(function (id) { return !S.conv[id]; });
    S.starGot = ids.length; S.stars = left.length; return left;
  }
  function pullStars() { pullMarks(); recount(); }
  /* 1/2 数学：ほかの画面（タブ・窓）でついた「正解ずみ・読み終わり・ゲームずみ」の印を、保存やポイントの前に取りこむ。
     印は「つく」だけで、消えない（1回ついたら、どの画面でも ずみ）。同じ問題・同じ話で、ポイントが2回出ないようにするため。 */
  function pullMarks() {
    if (!S) return; var f = fresh(); if (!f) { scanMarks(); return; }
    if ((+f.seq || 0) > (S.seq || 0)) S.seq = +f.seq;
    Object.keys(f.eps || {}).forEach(function (n) {
      var x = f.eps[n]; if (!x) return; var e = E(+n);
      Object.keys(x.q || {}).forEach(function (k) { if (x.q[k]) e.q[k] = 1; });
      Object.keys(x.g || {}).forEach(function (k) { if (x.g[k]) e.g[k] = 1; });
      if (x.read && !e.read) { e.read = 1; e.at = x.at || e.at; }
    });
    if (f.conv) { if (!S.conv) recount(); Object.keys(f.conv).forEach(function (id) { if (f.conv[id]) S.conv[id] = 1; }); }
    scanMarks();
  }
  /* 単語トラベルの今の番号が、この画面を開いたときの番号（WHO）と同じか。記録を消した・番号を変えたあとの古い画面では false。 */
  var GEN0 = null; try { GEN0 = localStorage.getItem("tt_sugaku_gen"); } catch (e) {}
  function live() {
    try { if (localStorage.getItem("tt_sugaku_gen") !== GEN0) return false;   // 単語トラベルの記録が消された・登録し直された（同じ番号でも）あとの古い画面
      var t = tango(); if (!t) return false; var g = gradeOf(t.entryYear); return (t.entryYear + "-" + ((t.nums && t.nums[g]) || "")) === WHO; } catch (e) { return false; }
  }
  function stale() {
    app.innerHTML = '<div class="logo">' + C.icon + ' ' + esc(C.title) + '</div><div class="card center"><div class="h1">開き直してください</div>' +
      '<p>単語トラベルの番号が変わったか、記録が消されています。<br>この画面では、記録もポイントもつきません。</p>' +
      '<a class="btn" style="text-align:center;text-decoration:none" href="' + TANGO_URL + '">単語トラベルを開く</a></div>';
  }
  function save() {
    if (!live()) return false;
    pullMarks(); recount();
    try { var c = load(); c.who[WHO] = S; ALL = c; localStorage.setItem(KEY, JSON.stringify(ALL)); return true; } catch (e) { return false; }
  }
  function saveStars() { pushing = true; var ok = save(); pushing = false; return ok; }
  function me() { ALL = load(); if (!ALL.who[WHO]) ALL.who[WHO] = {cur: 1, eps: {}, stars: 0, starGot: 0, seq: 0}; S = ALL.who[WHO]; pullMarks(); recount(); return S; }
  function E(n) { S.eps[n] = S.eps[n] || {sc: 0, q: {}, g: {}, read: 0}; if (!S.eps[n].g) S.eps[n].g = {}; return S.eps[n]; }
  function readCount() { var c = 0; Object.keys(S.eps).forEach(function (k) { if (S.eps[k].read) c++; }); return c; }

  /* ---------- 単語トラベルへポイント（ログに足すだけ。理科と同じ） ---------- */
/* 1/2 数学：ポイントは「1件＝1つのキー」で書く（tt_sugaku_e:入学年-番号:目じるし）。
     1本のログを「読んで→足して→書く」形だと、2つの画面が別々の問題を同時に送ったとき、あとから書いたほうが先の1件を消してしまう。
     1件ずつ別のキーに書けば、読み直しがいらないので、消し合わない。同じ目じるし（k）は同じキーなので、2回書いても1件のまま。
     受けとるのは単語トラベル（同じ k は1回だけ足して、足したらキーを消す）。 */
  var EK = "tt_" + C.id + "_e:", MK = "tt_" + C.id + "_m:";
  /* 世代（gen）：単語トラベルで記録を消す・登録し直すたびに変わる目じるし。ポイントのキーと印のキーには、書いたときの世代を入れる
     （tt_sugaku_e:入学年-番号:世代:目じるし）。受けとる側も、印をもどす側も、今の世代のキーしか読まない。
     だから、古い画面が「記録を消す」と入れちがいに書いたキーは、新しい登録では読まれない。 */
  function genNow() { try { return localStorage.getItem("tt_sugaku_gen") || "0"; } catch (e) { return "0"; } }
  var G0 = GEN0 || "0";
  function sendPts(b, key) {
    if (!live()) return null;
    var amounts = Array.isArray(b) ? b : [b], keys = Array.isArray(key) ? key : [key], done = [], t0 = Date.now();
    for (var i = 0; i < amounts.length; i++) {
      var k1 = keys[i]; if (!k1) return null;
      try {
        var full = EK + WHO + ":" + G0 + ":" + k1;
        if (localStorage.getItem(full) != null) continue;   // ほかの画面が、もう同じ分を書いている。さわらない
        localStorage.setItem(full, JSON.stringify({w: WHO, b: amounts[i], t: t0, k: k1, g: G0})); done.push(k1);
        if (!live()) { try { localStorage.removeItem(full); } catch (x) {} done.pop(); return null; }   // 書いている間に記録が消された・登録し直された：自分が今書いた古い世代のキーだけ消して、やめる
      } catch (e) { return done.length ? done : null; }   // 書けた分は、そのまま生かす（消さない）
    }
    return done;
  }
  // 一度書いたポイントのキーは、この画面からは消さない（同じキーを、ほかの画面が書いていることがあるため）。消すのは、単語トラベルで記録を消したときだけ。
  /* 印（正解ずみ q:話:問／読み終わり r:話／ゲームずみ g:話:ゲーム）も、1つずつ別のキーに書く。
     記録の本体（1つの大きなデータ）を2つの画面が書き合って、片方の印が消えても、この印からもどせる。 */
  function setMark(m) { try { if (localStorage.getItem(MK + WHO + ":" + G0 + ":" + m) == null) localStorage.setItem(MK + WHO + ":" + G0 + ":" + m, "1"); return true; } catch (e) { return false; } }   // 印は、つけたら消さない
  function applyMark(m) {
    var a = String(m).split(":"), n = +a[1]; if (!(n >= 1) || !meta(n)) return; var e = E(n);
    if (a[0] === "q" && a[2]) e.q[a[2]] = 1;
    else if (a[0] === "r") { if (!e.read) e.read = 1; }
    else if (a[0] === "g" && a[2]) e.g[a[2]] = 1;
    else if (a[0] === "s" && a[2]) { e.g[a[2]] = 1; if (!S.conv) recount(); S.conv["s:" + n + ":" + a[2]] = 1; }   // コインにかえた星（もらった星でもある）
  }
  function scanMarks() {
    if (!S) return;
    try {
      if (genNow() !== G0) return;   // 世代が変わった（この画面は古い）：何も取りこまない
      var pm = MK + WHO + ":" + G0 + ":", pe = EK + WHO + ":" + G0 + ":";
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!k) continue; if (k.indexOf(pm) === 0) applyMark(k.slice(pm.length)); else if (k.indexOf(pe) === 0) applyMark(k.slice(pe.length)); }
      var t = tango(), r = t && t[C.id]; if (r && r.w === WHO && r.ks) Object.keys(r.ks).forEach(applyMark);   // 単語トラベルが受けとりずみの分
    } catch (e) {}
  }
  window.addEventListener("storage", function (ev) { if (ev.key === KEY || ev.key === null || (ev.key && (ev.key.indexOf(MK) === 0 || ev.key.indexOf(EK) === 0))) { try { pullMarks(); pullStars(); } catch (x) {} } });

  /* ---------- 画面の部品 ---------- */
  function setSky() { var c = C.col; sky.style.background = "linear-gradient(180deg," + c[0] + " 0%," + c[1] + " 45%," + c[2] + " 100%)"; }
  function bar(title, back) {
    return '<div class="bar">' + (back ? '<button class="back" id="bk">← もどる</button>' : '') + '<div class="t">' + title + '</div>' +
      '<span class="chip stars" title="星のかけら">★' + S.stars + '</span><button class="chip tango" id="travels">🧳 ほかのトラベルへ</button></div>';
  }
  function wireBack(fn) { if ($("bk")) $("bk").onclick = fn || home; if ($("travels")) $("travels").onclick = travels; }
  function travels() {
    var o = document.createElement("div"); o.className = "night"; o.style.justifyContent = "center"; o.style.background = "rgba(10,16,48,.75)";
    // 12/20：歴史・地理・公民は、公開したものだけ開く（config.js の openTravels）。まだのものは「準備中」で、押しても移らない
    var OPEN = C.openTravels || [];
    var links = [["🌏 単語トラベル", TANGO_URL, "gold"], ["📘 英文法トラベル", TANGO_URL + "eibunpo/index.html", "#2f7fd8"], ["✍️ 漢字トラベル", "/kanji-travel/", "#7b4fc9"],
      ["🔬 理科トラベル", "/rika-travel/", "#1f8a70"], ["🏺 歴史トラベル", "/rekishi-travel/", "#8a2a3a", "rekishi"], ["🗺️ 地理トラベル", "/chiri-travel/", "#1f6f8b", "chiri"], ["🏛️ 公民トラベル", "/koumin-travel/", "#c8661c", "koumin"], ["📐 数学トラベル", "/sugaku-travel/", "#3b5bdb", "sugaku"]]
      .filter(function (x) { return x[1].indexOf("/" + C.repo + "/") < 0; });
    o.innerHTML = '<div class="card" style="width:min(92vw,460px);max-height:90vh;overflow:auto"><div class="h1">🧳 ほかのトラベル</div>' +
      links.map(function (x) {
        if (x[3] && OPEN.indexOf(x[3]) < 0 && !(x[3] === "sugaku" && TESTER)) return '<button class="btn gray" disabled style="margin-bottom:8px">' + x[0] + '<small style="display:block;font-size:13px">準備中</small></button>';
        return '<a class="btn' + (x[2] === "gold" ? ' gold' : '') + '" style="text-align:center;text-decoration:none;margin-bottom:8px;' + (x[2] === "gold" ? '' : 'background:' + x[2]) + '" href="' + x[1] + '">' + x[0] + '</a>';
      }).join("") +
      '<button class="btn gray" id="tvBack">もどる</button></div>';
    document.body.appendChild(o);
    var close = function () { document.removeEventListener("keydown", key); o.remove(); };
    var key = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key); $("tvBack").onclick = close; o.onclick = function (e) { if (e.target === o) close(); };
  }
  function pic(src, draw, big) {
    var c = C.col, ph = 'linear-gradient(160deg,' + c[0] + ',' + c[1] + ' 55%,' + c[2] + ')';
    return '<div class="pic' + (big ? ' big' : '') + '" style="background:' + ph + '">' +
      '<div class="ph"><b>' + (big ? '✨ 感動の一枚絵 ✨' : '🎨 イラスト準備中') + '</b>' + (TESTER && draw ? '<small>' + esc(draw) + '</small>' : '') + '</div>' +
      (src ? '<img src="img/' + esc(src) + '" alt="" onerror="this.remove()">' : '') + '</div>';
  }
  function lines(arr) {
    return (arr || []).map(function (l) {
      var who = l[0], cls = /^(はると|れんと|ひなた|みさき|みなみ)/.test(who) ? who.slice(0, 3) : (who === "ナレーション" ? "nar" : "other");
      if (who === "ナレーション") return '<div class="nar">' + esc(l[1]) + '</div>';
      return '<div class="line"><span class="nm ' + cls + '">' + esc(who) + '</span><div class="tx">' + esc(l[1]) + '</div></div>';
    }).join("");
  }
  function bubble(t) { return t ? '<div class="tbub"><img src="img/teacher/' + esc(t.who) + '.webp" alt="" onerror="this.remove()"><div class="tbtx">' + esc(t.say) + '</div></div>' : ''; }

  /* ---------- 入口 ---------- */
  function gate() {
    setSky();
    if (!readTango()) {
      app.innerHTML = '<div class="logo">' + C.icon + ' ' + esc(C.title) + '</div><div class="card center"><div class="h1">はじめに</div>' +
        '<p>' + esc(C.title) + 'は、単語トラベルの番号と名前で始めます。<br>先に<b>単語トラベル</b>で、今の学年の番号を入れてから来てね。</p>' +
        '<a class="btn" style="text-align:center;text-decoration:none" href="' + TANGO_URL + '">単語トラベルを開く</a></div>';
      return;
    }
    if (!STUDENTS_OPEN && !TESTER) {
      app.innerHTML = '<div class="bar"><div class="t"></div><a class="chip tango" href="' + TANGO_URL + '">← 単語トラベルへ戻る</a></div><div class="logo">' + C.icon + ' ' + esc(C.title) + '</div>' +
        '<div class="card"><div class="h1">🚧 準備中</div><p style="font-size:18px;font-weight:800">' + esc(C.title) + 'は準備中です</p><p class="hint">始まったら、先生からお知らせします。</p></div>';
      return;
    }
    me(); home();
  }

  /* ---------- ホーム ---------- */
  function home() {
    try { pullStars(); } catch (e) {}   // ほかの画面の分（印・かえた星）を取りこんでから出す
    setSky();
    var n = S.cur || 1, m = meta(n) || L[0];
    app.innerHTML = bar(C.icon + " " + esc(C.title)) +
      '<div class="logo">' + C.icon + ' ' + esc(C.title) + '</div><div class="sub">' + esc(C.sub) + '</div>' +
      '<div class="card"><div class="who">' + G + '年　' + esc(NUM) + '　' + esc(T.name || "") + (TESTER ? '　<span class="tmark">先生の確認用</span>' : '') + '</div>' +
      '<p class="hint" style="margin:4px 0 0">読んだ話 ' + readCount() + ' / ' + L.length + '　　星のかけら ★' + S.stars + '（もらった数 ' + S.starGot + '）</p></div>' +
      (C.notice ? '<div class="card" style="padding:10px 14px"><b>🚧 ' + esc(C.notice) + '</b></div>' : '') +
      '<div class="card"><div class="hint">' + esc(m.part || "") + '</div><div class="h1">第' + m.n + '話　' + esc(m.t) + '</div><div class="hint">' + esc(m.sub || "") + '</div>' +
      '<button class="btn gold" id="go">' + (S.eps[m.n] && S.eps[m.n].sc ? "つづきから読む" : "読む") + '</button></div>' +
      '<button class="btn gray" id="list">📚 話をえらぶ</button><button class="btn gray" id="wallet">★ 星のかけら（' + S.stars + '）</button>';
    $("go").onclick = function () { read(m.n); };
    $("list").onclick = list; $("wallet").onclick = wallet;
    if ($("travels")) $("travels").onclick = travels;
  }
  function list() {
    try { pullStars(); } catch (e) {}   // ほかの画面の分（印・かえた星）を取りこんでから出す
    var h = bar("📚 話をえらぶ", true), part = "";
    L.forEach(function (m) {
      if (m.part !== part) { part = m.part; h += '<div class="unit">' + esc(part) + '</div>'; }
      var e = S.eps[m.n], ok = studentOK(m.n);
      var st = !ok ? "準備中" : e && e.read ? "✓" + (e.g && Object.keys(e.g).length ? ' <span class="stars">' + "★".repeat(Object.keys(e.g).length) + '</span>' : "") : (e && e.sc ? "読みかけ" : "");
      h += '<button class="ep" data-n="' + m.n + '"><span class="no">第' + m.n + '話</span><span class="ti">' + esc(m.t) + '<small>' + esc(m.sub || "") + '</small></span><span class="st">' + st + '</span></button>';
    });
    app.innerHTML = h; wireBack();
    app.querySelectorAll(".ep").forEach(function (b) { b.onclick = function () { read(+b.getAttribute("data-n")); }; });
  }

  /* ---------- 話を読む ---------- */
  function loadEp(n, cb) {
    if (EPS[n]) return cb(EPS[n]);
    var s = document.createElement("script"); s.src = "js/ep/ep" + ep3(n) + ".js?v=" + C.ver;
    s.onload = function () { cb(EPS[n] || null); }; s.onerror = function () { cb(null); };
    document.head.appendChild(s);
  }
  function studentOK(n) { return TESTER || STUDENT_EPS.indexOf(n) >= 0; }
  function read(n) {
    if (!meta(n)) return home();
    S.cur = n; save();
    if (!studentOK(n)) return notYet(n);
    loadEp(n, function (ep) { if (!ep) return notYet(n); scene(n, ep, Math.min(E(n).sc || 0, ep.scenes.length - 1)); });
  }
  function notYet(n) {
    var m = meta(n);
    app.innerHTML = bar("第" + n + "話", true) + '<div class="card"><div class="h1">第' + n + '話　' + esc(m.t) + '</div>' +
      '<p style="font-size:18px;font-weight:800">🚧 制作中です</p><p class="hint">できあがったら、ここで読めるようになります。もう少し待っていてね。</p></div>';
    wireBack();
  }
  function head(n, ep, i) { return bar("第" + n + "話　" + esc(meta(n).t), true) + '<div class="prog"><i style="width:' + Math.round(i / ep.scenes.length * 100) + '%"></i></div>'; }
  function next(n, ep, i) { if (i >= ep.scenes.length - 1) finish(n, ep); else scene(n, ep, i + 1); }
  function scene(n, ep, i) {
    var sc = ep.scenes[i], e = E(n); setSky();
    e.sc = i; save();
    if (sc.q) return question(n, ep, i);
    if (sc.game) return gameIntro(n, ep, i, sc.game, function () { next(n, ep, i); });
    app.innerHTML = head(n, ep, i) + '<div class="card">' + (sc.noPic ? (sc.fig ? '<div class="fig">' + sc.fig + '</div>' : '') : pic(sc.img, sc.draw, sc.big)) + (sc.sub ? '<div class="fig sub"><img src="img/' + esc(sc.sub.src) + '" alt="' + esc(sc.sub.cap) + '" loading="lazy" style="width:100%;max-width:420px;border-radius:10px"><div class="hint">' + esc(sc.sub.cap) + '</div></div>' : '') + (sc.map ? '<div class="fig map">' + sc.map + '<div class="hint">この図は、緯度・経度の数字どおりにかいた図です（上の絵は、イメージの絵）。</div></div>' : '') +
      (sc.cap ? '<div class="cap">' + esc(sc.cap) + '</div>' : '') + lines(sc.lines) + bubble(sc.teacher) +
      (sc.self ? '<div class="self">' + esc(sc.self) + '</div>' : '') + selfBox(sc) +
      '<div class="nav">' + (i > 0 ? '<button class="btn gray" id="pv">← もどる</button>' : '') + '<button class="btn" id="nx">' + (i >= ep.scenes.length - 1 ? "読み終わった！" : "つぎへ →") + '</button></div></div>';
    wireBack();
    if ($("pv")) $("pv").onclick = function () { scene(n, ep, i - 1); };
    $("nx").onclick = function () { next(n, ep, i); };
    wireSelf(sc);
  }
  // 「じぶんの時間・場所」の寄り道：入れた数・えらんだものは、この画面で使うだけ（保存も送信もしない）
  function selfBox(sc) {
    if (sc.calc) return '<div class="self"><b>' + esc(sc.calc.ask) + '</b><div style="display:flex;gap:8px;margin-top:6px"><input id="cx" type="number" inputmode="numeric" min="' + sc.calc.min + '" max="' + sc.calc.max + '" style="flex:1;font-size:18px;padding:8px;border-radius:10px;border:2px solid #d6dcec"><button class="btn" id="cgo" style="width:auto;padding:8px 16px">計算</button></div><div id="cout" style="margin-top:6px;font-weight:800"></div><div class="hint">※入れた数は、どこにも保存しません。</div></div>';
    if (sc.pick) return '<div class="self"><b>' + esc(sc.pick.ask) + '</b><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' +
      sc.pick.opts.map(function (o, k) { return '<button class="chip pk" data-k="' + k + '" style="border:2px solid #d6dcec">' + esc(o[0]) + '</button>'; }).join("") + '</div><div id="cout" style="margin-top:6px;font-weight:800;line-height:1.6"></div><div class="hint">※えらんだものは、どこにも保存しません。</div></div>';
    return "";
  }
  function wireSelf(sc) {
    if (sc.calc && $("cgo")) $("cgo").onclick = function () {
      var x = Math.floor(+$("cx").value);
      if (!(x >= sc.calc.min && x <= sc.calc.max)) { $("cout").textContent = sc.calc.min + "から" + sc.calc.max + "までの数を入れてね。"; return; }
      var v = sc.calc.mul ? x * sc.calc.mul : sc.calc.num / x; v = v >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
      $("cout").textContent = sc.calc.out.replace("{x}", x).replace("{v}", v.toLocaleString());
    };
    if (sc.pick) app.querySelectorAll(".pk").forEach(function (b) { b.onclick = function () { $("cout").textContent = sc.pick.opts[+b.getAttribute("data-k")][1]; }; });
  }
  function question(n, ep, i) {
    var q = ep.scenes[i].q, e = E(n), qi = ep.scenes.slice(0, i + 1).filter(function (s) { return s.q; }).length;
    var order = shuffle(q.ch.map(function (_, k) { return k; })), tries = 0;
    function draw(only) {
      app.innerHTML = head(n, ep, i) + '<div class="card"><span class="qtag">どうして？ ' + qi + '</span><div class="qt">' + esc(q.t) + '</div>' +
        (only || order).map(function (k) { return '<button class="choice" data-k="' + k + '">' + esc(q.ch[k]) + '</button>'; }).join("") +
        '<div id="fb"></div><div class="nav">' + (i > 0 ? '<button class="btn gray" id="pv">← もどる</button>' : '') + '</div></div>';
      wireBack();
      if ($("pv")) $("pv").onclick = function () { scene(n, ep, i - 1); };
      if (e.q[qi]) $("fb").innerHTML = '<div class="hint">この問題は、もう正解しています（ポイントは1回だけ）。</div>';
      app.querySelectorAll(".choice").forEach(function (b) {
        b.onclick = function () {
          var k = +b.getAttribute("data-k");
          if (k === q.a) {
            b.classList.add("ok"); app.querySelectorAll(".choice").forEach(function (x) { x.disabled = true; });
            if (!live()) return stale();
            var got = 0; pullMarks();
            if (!e.q[qi]) { var qs = sendPts(Q_PT, "q:" + n + ":" + qi); if (qs) { e.q[qi] = 1; setMark("q:" + n + ":" + qi); save(); if (qs.length) got = Q_PT; } }
            if (!live()) return stale();   // 書いている間に、記録が消された・登録し直された   // ポイントのキーが書けたら、それが「正解ずみ」のしるし。本体の保存に失敗しても、キーは消さない（ほかの画面が書いた同じキーを消さないため）。本体は、次にキーから直る
            $("fb").innerHTML = '<div class="fb" style="color:#2f9e62">⭕ せいかい！' + (got ? '<span class="pt">+' + got + ' ポイント</span>' : '') + '</div>' + lines(q.after) + bubble(q.teacher) +
              '<button class="btn" id="nx">つぎへ →</button>';
            $("nx").onclick = function () { next(n, ep, i); };
          } else {
            tries++; b.classList.add("ng"); b.disabled = true;
            var other = order.filter(function (x) { return x !== q.a && x !== k; })[0];
            var two = shuffle([q.a, other]);
            $("fb").innerHTML = '<div class="fb" style="color:#e0543a">もう一度考えてみよう。</div>' + lines([q.hint]) +
              (tries === 1 ? '<button class="btn gray" id="re">ヒントを見て、もう一度（2つからえらぶ）</button>' : '');
            if ($("re")) $("re").onclick = function () { draw(two); $("fb").innerHTML = lines([q.hint]); };
          }
        };
      });
    }
    draw();
  }

  /* ---------- ゲーム（話の途中のいきなりゲーム・おさらい） ---------- */
  // id は「ゲームの番号」。同じゲームの星は1回だけ。
  function gameIntro(n, ep, i, g, done) {
    var e = E(n), got = !!e.g[g.id];
    var hd = i == null ? bar("第" + n + "話　ことばのおさらい", true) : head(n, ep, i);
    app.innerHTML = hd + '<div class="card center gintro"><div class="gpop">' + (i == null ? "🎮 ことばのおさらい" : "⚡ いきなりゲーム！") + '</div>' +
      '<div class="h1">' + esc(g.title) + '</div><div class="starrule">★ やると星が落ちてくる！<br><small>スキップすると、このゲームの星は 0 こ</small></div>' +
      (got ? '<p class="hint">このゲームの星は、もうもらっています。もう一度あそべます。</p>' : '') +
      '<button class="btn gold" id="play">あそぶ</button><button class="btn gray" id="skip">スキップ（星0）→</button></div>';
    wireBack();
    $("play").onclick = function () { play(n, g, function () { award(n, g, done); }); };
    $("skip").onclick = done;
  }
  function award(n, g, done) {
    if (!live()) return stale();
    var e = E(n); pullMarks(); pullStars();
    if (e.g[g.id]) return cleared(false, done);
    e.g[g.id] = 1; recount();
    if (!setMark("g:" + n + ":" + g.id)) { e.g[g.id] = 0; recount(); alert("保存できませんでした。"); return done(); }   // 印のキーが書けなかったときだけ、やめる（何も書いていない）
    saveStars();   // 本体の保存に失敗しても、印のキーは消さない。本体は、次に印から直る
    starFall(1, done);
  }
  function cleared(star, done) {
    var o = document.createElement("div"); o.className = "night";
    o.innerHTML = '<div class="msg" style="opacity:1;animation:none"><div class="h1">クリア！</div><p>このゲームの星は、もうもらっています。</p><button class="btn gold" id="ok">つぎへ</button></div>';
    document.body.appendChild(o); $("ok").onclick = function () { o.remove(); done(); };
  }
  function play(n, g, win) {
    if (g.kind === "match") return gMatch(n, g, win);
    if (g.kind === "pairs") return gPairs(n, g, win);
    if (g.kind === "mole") return gMole(n, g, win);
    if (g.kind === "card") return gCard(n, g, win);
    win();
  }
  // 線むすび：左をタップ→右をタップ。正しい組は線でつながる。
  function gMatch(n, g, win) {
    var left = g.pairs.map(function (p, k) { return k; }), right = shuffle(left), sel = null, okc = 0;
    app.innerHTML = bar("⚡ " + esc(g.title), false) + '<div class="card"><p class="hint">左をタップしてから、右の正しいものをタップ。</p><div class="mt" id="mt">' +
      '<div class="col">' + left.map(function (k) { return '<button class="mi L" data-k="' + k + '">' + esc(g.pairs[k][0]) + '</button>'; }).join("") + '</div>' +
      '<svg id="ln"></svg><div class="col">' + right.map(function (k) { return '<button class="mi R" data-k="' + k + '">' + esc(g.pairs[k][1]) + '</button>'; }).join("") + '</div></div><div id="fb"></div></div>';
    function lineTo(a, b) {
      var box = $("mt").getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), s = $("ln");
      s.setAttribute("width", box.width); s.setAttribute("height", box.height);
      s.innerHTML += '<line x1="' + (ra.right - box.left) + '" y1="' + (ra.top + ra.height / 2 - box.top) + '" x2="' + (rb.left - box.left) + '" y2="' + (rb.top + rb.height / 2 - box.top) + '" stroke="#2f9e62" stroke-width="4" stroke-linecap="round"/>';
    }
    app.querySelectorAll(".mi").forEach(function (b) {
      b.onclick = function () {
        if (b.classList.contains("done")) return;
        if (b.classList.contains("L")) { app.querySelectorAll(".mi.L").forEach(function (x) { x.classList.remove("sel"); }); b.classList.add("sel"); sel = b; $("fb").innerHTML = ""; return; }
        if (!sel) { $("fb").innerHTML = '<div class="hint">先に左をタップしてね。</div>'; return; }
        if (g.pairs[+sel.getAttribute("data-k")][1] === g.pairs[+b.getAttribute("data-k")][1]) {   // 同じ答え（例：25歳が2つ）はどちらでも正解
          sel.classList.remove("sel"); sel.classList.add("done"); b.classList.add("done"); lineTo(sel, b); sel = null; okc++;
          if (okc === g.pairs.length) setTimeout(win, 500);
        } else { b.classList.add("shake"); setTimeout(function () { b.classList.remove("shake"); }, 400); $("fb").innerHTML = '<div class="fb" style="color:#e0543a">ちがうみたい。もう一度！</div>'; }
      };
    });
  }
  // 神経衰弱：「絵・ことば」と「名前・説明」のペア。そろうと説明が出る。
  function gPairs(n, g, win) {
    var cards = []; g.pairs.forEach(function (p, k) { cards.push({k: k, t: p[0]}); cards.push({k: k, t: p[1]}); });
    cards = shuffle(cards); var open = [], got = 0, lock = false;
    app.innerHTML = bar("🃏 " + esc(g.title), false) + '<div class="card"><p class="hint">カードを2まいめくって、組になるものをそろえよう。</p><div class="pg">' +
      cards.map(function (c, j) { return '<button class="pc" data-j="' + j + '"><span>' + esc(c.t) + '</span></button>'; }).join("") + '</div><div id="fb"></div></div>';
    app.querySelectorAll(".pc").forEach(function (b) {
      b.onclick = function () {
        if (lock || b.classList.contains("up")) return;
        b.classList.add("up"); open.push(b);
        if (open.length < 2) return;
        var a = cards[+open[0].getAttribute("data-j")], c = cards[+open[1].getAttribute("data-j")];
        if (a.k === c.k) {
          open.forEach(function (x) { x.classList.add("done"); }); open = []; got++;
          var why = g.pairs[a.k][2]; $("fb").innerHTML = why ? '<div class="fb" style="color:#2f9e62">⭕ ' + esc(why) + '</div>' : '';
          if (got === g.pairs.length) setTimeout(win, 900);
        } else { lock = true; setTimeout(function () { open.forEach(function (x) { x.classList.remove("up"); }); open = []; lock = false; }, 900); }
      };
    });
  }
  // もぐらたたき：yes のものだけタップ。yes を全部たたけばクリア（時間切れなし）。
  function gMole(n, g, win) {
    var all = g.yes.map(function (t) { return {t: t, y: 1}; }).concat(g.no.map(function (t) { return {t: t, y: 0}; }));
    var left = g.yes.slice(), timer = null, miss = 0;
    app.innerHTML = bar("🔨 " + esc(g.title), false) + '<div class="card"><p class="qt" style="font-size:16px">' + esc(g.ask) + '</p><div class="mg">' +
      [0, 1, 2, 3, 4, 5].map(function (h) { return '<button class="mh" data-h="' + h + '"></button>'; }).join("") + '</div><div id="fb" class="hint">のこり ' + left.length + '</div></div>';
    function pop() {
      var holes = app.querySelectorAll(".mh"); if (!holes.length) return clearInterval(timer);
      holes.forEach(function (h) { h.textContent = ""; h.removeAttribute("data-t"); h.classList.remove("on"); });
      var pool = shuffle(all.filter(function (x) { return !x.y || left.indexOf(x.t) >= 0; })).slice(0, 3), hs = shuffle([0, 1, 2, 3, 4, 5]);
      pool.forEach(function (x, j) { var h = holes[hs[j]]; h.textContent = x.t; h.setAttribute("data-t", x.t); h.setAttribute("data-y", x.y); h.classList.add("on"); });
    }
    app.querySelectorAll(".mh").forEach(function (h) {
      h.onclick = function () {
        var t = h.getAttribute("data-t"); if (!t) return;
        if (h.getAttribute("data-y") === "1") { left = left.filter(function (x) { return x !== t; }); h.classList.add("hit"); h.textContent = "⭕"; h.removeAttribute("data-t"); }
        else { miss++; h.classList.add("bad"); setTimeout(function () { h.classList.remove("bad"); }, 300); }
        $("fb").textContent = "のこり " + left.length + (miss ? "　（まちがい " + miss + "）" : "");
        if (!left.length) { clearInterval(timer); setTimeout(win, 500); }
      };
    });
    pop(); timer = setInterval(pop, g.speed || 1700);
  }
  // 思い出しカード：問い→答えと理由
  function gCard(n, g, win) {
    var k = 0;
    function show() {
      var c = g.cards[k];
      app.innerHTML = bar("💡 " + esc(g.title), false) + '<div class="card center"><div class="hint">' + (k + 1) + ' / ' + g.cards.length + '</div>' +
        (c.img ? pic(c.img, "", false) : '') + '<div class="qt">' + esc(c.q) + '</div><div id="ans"></div><button class="btn" id="op">答えを見る</button></div>';
      $("op").onclick = function () {
        $("ans").innerHTML = '<div class="ansbox"><b>' + esc(c.a) + '</b>' + (c.why ? '<br>' + esc(c.why) : '') + '</div>';
        $("op").textContent = k < g.cards.length - 1 ? "つぎのカード →" : "おわり！";
        $("op").onclick = function () { k++; if (k < g.cards.length) show(); else win(); };
      };
    }
    show();
  }

  /* ---------- 読み終わり → ほんとうのこと → おさらい ---------- */
  function finish(n, ep) {
    if (!live()) return stale();
    pullMarks();
    var e = E(n), first = !e.read, got = 0;
    if (first) { var qs = sendPts(READ_PT, "r:" + n); if (qs) { e.read = 1; e.at = Date.now(); setMark("r:" + n); save(); if (qs.length) got = READ_PT; } }
    if (!live()) return stale();
    facts(n, ep, first ? got : -1);
  }
  function facts(n, ep, readGot) {
    var f = ep.facts || {};
    app.innerHTML = bar("第" + n + "話", true) +
      '<div class="card"><div class="h1">📖 第' + n + '話を読み終わった！' + (readGot > 0 ? '<span class="pt">+' + readGot + ' ポイント</span>' : '') + '</div></div>' +
      '<div class="card"><div class="h1" style="font-size:18px">' + esc(C.factTitle) + '</div><ul class="fl">' + (f.real || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>' +
      '<div class="h1" style="font-size:18px;margin-top:10px">📕 お話の部分</div><ul class="fl story">' + (f.story || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div>' +
      '<div class="card center"><div class="starrule big">★ おさらいをやると星が落ちてくる！<br><small>やらないと星は 0 だよ</small></div>' +
      '<button class="btn gold" id="rv">ことばのおさらいをする</button><button class="btn gray" id="sk">今はしない（星0）→</button></div>';
    wireBack();
    $("rv").onclick = function () { review(n, ep, 0); };
    $("sk").onclick = function () { afterRead(n); };
  }
  function review(n, ep, k) {
    var gs = (ep.review || []);
    if (k >= gs.length) return afterRead(n);
    gameIntro(n, ep, null, gs[k], function () { review(n, ep, k + 1); });
  }
  function starFall(k, done) {
    var o = document.createElement("div"); o.className = "night";
    var fr = ""; for (var i = 0; i < k; i++) fr += '<div class="frag" style="left:' + (50 + (i - (k - 1) / 2) * 16) + '%;margin-left:-23px;animation-delay:' + (i * 0.35) + 's">⭐</div>';
    o.innerHTML = '<div class="bg"></div>' + fr + '<div class="msg"><div class="h1">星のかけら ×' + k + '</div><p>' + (k * STAR_PT) + 'ポイント分</p>' +
      '<button class="btn gold" id="toCoin">コインにかえる</button><button class="btn gray" id="keep">スターのまま、とっておく</button></div>';
    document.body.appendChild(o);
    $("toCoin").onclick = function () { convert(k); o.remove(); done(); };
    $("keep").onclick = function () { o.remove(); done(); };
  }
  function convert(k) {
    if (!live()) { stale(); return 0; }
    pullMarks(); var ids = recount().slice(0, Math.max(0, k)); k = ids.length; if (k <= 0) { alert("星のかけらはもう残っていません。"); return 0; }
    var a = []; for (var i = 0; i < k; i++) a.push(STAR_PT);
    var qs = sendPts(a, ids); if (!qs) { alert("コインにかえられませんでした。もう一度ためしてね。"); return 0; }
    pullMarks(); recount();   // 書けた500のキーから「かえた」印がつく
    saveStars();   // 500のキーが書けたら、それが「かえた」しるし。本体の保存に失敗しても、キーは消さない
    return qs.length;
  }
  function afterRead(n) {
    var nx = null; for (var i = 0; i < L.length; i++) if (L[i].n === n && L[i + 1]) nx = L[i + 1].n;
    if (nx) { S.cur = nx; save(); }
    app.innerHTML = bar("第" + n + "話", true) + '<div class="card"><div class="h1">🌟 第' + n + '話、おつかれさま！</div>' +
      '<p class="hint">ポイントは、単語トラベルを開くと入ります（単語トラベルと共通のコイン）。</p>' +
      (nx ? '<button class="btn gold" id="nx">第' + nx + '話へ →</button>' : '') + '<button class="btn gray" id="hm">ホームへ</button></div>';
    wireBack();
    if ($("nx")) $("nx").onclick = function () { read(nx); };
    $("hm").onclick = home;
  }
  function wallet() {
    try { pullStars(); } catch (e) {}   // ほかの画面の分（印・かえた星）を取りこんでから出す
    app.innerHTML = bar("★ 星のかけら", true) + '<div class="card"><div class="h1">★ ' + S.stars + ' こ（' + (S.stars * STAR_PT) + 'ポイント分）</div>' +
      '<p class="hint">星のかけら1つ＝500ポイント分。好きなときに、単語トラベルのコインにかえられます。これまでにもらった数：' + S.starGot + '</p>' +
      '<p class="hint">星のかけらは、今使っているiPad（またはスマートフォン）の中にしか残りません。iPadからスマートフォンに変えるときは、先にコインにかえておいてね。</p>' +   // 1/2 上村先生
      (S.stars ? '<button class="btn gold" id="one">1つだけコインにかえる（+500）</button>' + (S.stars > 1 ? '<button class="btn gray" id="all">全部コインにかえる（+' + (S.stars * STAR_PT) + '）</button>' : '') :
        '<p>話の途中のゲームや、読み終わったあとの「ことばのおさらい」をやると、星のかけらが降ってきます。</p>') + '</div>';
    wireBack();
    if ($("one")) $("one").onclick = function () { convert(1); wallet(); };
    if ($("all")) $("all").onclick = function () { convert(S.stars); wallet(); };
  }

  gate();
})();
