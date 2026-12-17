// 단어 시험 공용: 저장·채점·오답 누적 (이 기기·브라우저의 localStorage에만 저장)
// 저장 형태: { v:1, cur: 푸는 중인 시험|null, exams: [끝낸 시험] }
// 시험: { id, t: 제출 시각, label, items: [{ k:"챕터|단어", pos:["명"], m:{명:"뜻"}, f:[틀린 곳], over: 선생님 인정 }] }
// 오답 누적은 따로 저장하지 않고 exams에서 매번 계산 → 인정·삭제하면 횟수도 저절로 맞음
const VC = {
  KEY: "eq_voca_v1",
  mem: null,        // 저장이 막힌 브라우저에서 이번 방문 동안만 쓰는 사본
  failed: false,
  load() {
    if (this.failed) return this.mem;
    try {
      const d = JSON.parse(localStorage.getItem(this.KEY));
      if (d && Array.isArray(d.exams)) return { v: 1, cur: d.cur && Number.isFinite(d.cur.id) && this.okItems(d.cur.items) ? d.cur : null, exams: d.exams.filter(x => this.valid(x)) };
    } catch (e) {}
    return { v: 1, cur: null, exams: [] };
  },
  // 다른 탭에서 쌓인 기록을 덮지 않게 항상 새로 읽어서 고친 뒤 저장
  edit(fn) {
    const d = this.load();
    fn(d);
    this.mem = d;
    try { localStorage.setItem(this.KEY, JSON.stringify(d)); this.failed = false; } catch (e) { this.failed = true; }
    return d;
  },
  okItems: a => Array.isArray(a) && a.length > 0 && a.every(i => i && typeof i.k === "string" && Array.isArray(i.pos) && i.pos.every(p => "명동형부전접감".includes(p) && p.length === 1) &&
    i.m && typeof i.m === "object" && Object.values(i.m).every(v => typeof v === "string")),
  valid(x) { return !!x && Number.isFinite(x.id) && Number.isFinite(x.t) && this.okItems(x.items) && x.items.every(i => Array.isArray(i.f)); },
  good: i => !i.f.length || !!i.over,

  // 학생이 쓴 뜻 → 쉼표 등으로 나눈 조각. 조각 하나가 정답 표기와 똑같아야 인정("옷감"을 "옷"으로 치지 않게)
  segs(s) {
    const t = String(s || "").normalize("NFC").toLowerCase();
    return [t, t.replace(/\([^)]*\)/g, "")]
      // "~을 채택하다", "~을/를 ~"처럼 목록에 없는 ~조사를 붙여도 같은 답
      .flatMap(x => [x, x.replace(/[~∼〜～]\s*(에게|에|을|를|이|가|의|와|과|으로|로)(\s*\/\s*(를|을|가|이))?/g, " ")])
      .flatMap(x => x.split(/[,;/·.、，\n]/)).map(x => x.replace(/[^가-힣a-z0-9]/g, "")).filter(Boolean);
  },
  // 품사는 전부 맞아야 하고(빠짐·더 씀 모두 오답), 뜻은 품사마다 하나 이상
  grade(e, a) {
    const pos = a.pos || [];
    if (!pos.length) return ["안 씀"];
    const f = [];
    if (e.ms.some(m => !m.opt && !pos.includes(m.p)) || pos.some(p => !e.ms.some(m => m.p === p))) f.push("품사");
    e.ms.forEach(m => { if (pos.includes(m.p) && !this.segs((a.m || {})[m.p]).some(s => m.a.includes(s))) f.push(m.p + " 뜻"); });
    return f;
  },
  // 단어별 누적: n 틀린 횟수, seen 본 횟수, ok 마지막에 맞힘, log 틀린 답(최근 먼저)
  stats(exams) {
    const s = {};
    exams.slice().sort((a, b) => a.t - b.t).forEach(x => x.items.forEach(i => {
      const r = s[i.k] = s[i.k] || { k: i.k, n: 0, seen: 0, ok: true, t: 0, log: [] };
      r.seen++;
      r.ok = this.good(i);
      if (!r.ok) { r.n++; r.t = x.t; r.log.unshift({ t: x.t, i }); }
    }));
    return Object.values(s).filter(r => r.n);
  }
};
