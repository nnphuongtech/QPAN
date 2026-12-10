(function (root) {
  'use strict';
  const DAY = 86400000;
  const normalized = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  function shuffle(items, random = Math.random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function grade(question, selection) {
    if (!Array.isArray(selection)) return false;
    const unique = [...new Set(selection)];
    return unique.length === question.ans.length && unique.every(i => question.ans.includes(i));
  }
  const optionOrder = (q, mix = true, random) => mix && !q.keepOrder ? shuffle(q.opts.map((_, i) => i), random) : q.opts.map((_, i) => i);
  const isWrong = p => p?.last === 'wrong' || p?.last === 'revealed';
  const isMastered = p => (p?.streak || 0) >= 2;
  function eligible(question, settings = {}, progress = {}, now = Date.now()) {
    const p = progress[question.id];
    if (settings.sets && !question.refs.some(r => settings.sets.includes(r.set) && (!settings.topic || r.topic === settings.topic))) return false;
    if (!settings.sets && settings.topic && !question.refs.some(r => r.topic === settings.topic)) return false;
    if (settings.excludeUncertain && question.uncertain) return false;
    if (settings.search && !normalized([question.q, ...question.opts, ...question.refs.map(r => r.topic)].join(' ')).includes(normalized(settings.search))) return false;
    switch (settings.scope) {
      case 'wrong': return isWrong(p);
      case 'saved': return !!p?.saved;
      case 'unseen': return !p?.attempts;
      case 'mastered': return isMastered(p);
      case 'due': return !!p?.attempts && (p.due || 0) <= now;
      case 'uncertain': return !!question.uncertain;
      default: return true;
    }
  }
  function record(previous = {}, result, now = Date.now()) {
    const streak = result === true ? (previous.streak || 0) + 1 : 0;
    return { ...previous, attempts: (previous.attempts || 0) + 1, correct: (previous.correct || 0) + (result === true ? 1 : 0),
      wrong: (previous.wrong || 0) + (result === false ? 1 : 0), streak,
      last: result === true ? 'correct' : result === false ? 'wrong' : 'revealed', updated: now,
      due: now + (result === true ? [1, 3, 7, 14, 30][Math.min(streak - 1, 4)] * DAY : 0) };
  }
  function blank() { return { schema: 1, progress: {}, history: [], days: [], session: null, recent: null }; }
  function clean(input, questions) {
    if (!input || input.schema !== 1 || !input.progress || typeof input.progress !== 'object' || Array.isArray(input.progress)) throw new Error('Tệp tiến độ không đúng định dạng.');
    const byId = new Map(questions.map(q => [q.id, q])), out = blank();
    const number = (v, max = Number.MAX_SAFE_INTEGER) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
    for (const [id, row] of Object.entries(input.progress)) {
      if (!byId.has(id) || !row || typeof row !== 'object') continue;
      out.progress[id] = { attempts: number(row.attempts, 1000000), correct: number(row.correct, 1000000), wrong: number(row.wrong, 1000000),
        streak: number(row.streak, 1000000), last: ['correct', 'wrong', 'revealed'].includes(row.last) ? row.last : '',
        updated: number(row.updated), due: number(row.due), saved: row.saved === true, note: typeof row.note === 'string' ? row.note.slice(0, 4000) : '' };
    }
    out.days = [...new Set((Array.isArray(input.days) ? input.days : []).filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].slice(-1000);
    out.history = (Array.isArray(input.history) ? input.history : []).filter(h => h && typeof h.id === 'string' && ['practice', 'exam'].includes(h.mode) && Number.isFinite(h.total) && h.total > 0 && h.total <= questions.length && Number.isFinite(h.correct) && h.correct >= 0 && h.correct <= h.total && Number.isFinite(h.time)).slice(-100).map(h => ({id:h.id.slice(0,100), mode:h.mode, title:String(h.title || '').slice(0,200), total:number(h.total), correct:number(h.correct), answered:number(h.answered, h.total), time:number(h.time), duration:number(h.duration), uncertain:number(h.uncertain, h.total)}));
    const s = input.session;
    if (s && ['practice', 'exam'].includes(s.mode) && typeof s.id === 'string' && Array.isArray(s.ids) && s.ids.length > 0 && s.ids.length <= questions.length && new Set(s.ids).size === s.ids.length && s.ids.every(id => byId.has(id)) && s.order && s.answers && s.checked) {
      let valid = true;
      const session = { id:s.id.slice(0,100), mode:s.mode, title:String(s.title || '').slice(0,200), ids:[...s.ids], index:number(s.index, s.ids.length - 1), order:{}, answers:{}, checked:{}, started:number(s.started), deadline:number(s.deadline) };
      for (const id of s.ids) {
        const q = byId.get(id), perm = s.order[id], answer = s.answers[id];
        if (!Array.isArray(perm) || perm.length !== q.opts.length || new Set(perm).size !== q.opts.length || !perm.every(i => Number.isInteger(i) && i >= 0 && i < q.opts.length) || (q.keepOrder && perm.some((v, i) => v !== i))) { valid = false; break; }
        session.order[id] = [...perm];
        if (Array.isArray(answer) && answer.every(i => Number.isInteger(i) && i >= 0 && i < q.opts.length) && new Set(answer).size === answer.length && (q.ans.length > 1 || answer.length <= 1)) session.answers[id] = [...answer];
        if (s.checked[id] && s.mode === 'practice') session.checked[id] = { correct:grade(q, session.answers[id]), revealed:s.checked[id].revealed === true };
      }
      if (valid && session.started > 0 && (s.mode !== 'exam' || session.deadline >= session.started)) out.session = session;
    }
    if (input.recent && input.recent.session && Number.isFinite(input.recent.completedAt)) {
      const checked = clean({schema:1,progress:{},session:input.recent.session}, questions).session;
      if (checked) out.recent = {session:checked, completedAt:number(input.recent.completedAt), automatic:input.recent.automatic===true};
    }
    return out;
  }
  function merge(current, incoming, questions) {
    const a = clean(current, questions), b = clean(incoming, questions);
    for (const [id, row] of Object.entries(b.progress)) if (!a.progress[id] || row.updated > a.progress[id].updated) a.progress[id] = row;
    a.days = [...new Set([...a.days, ...b.days])].sort().slice(-1000);
    a.history = [...new Map([...a.history, ...b.history].map(h => [h.id, h])).values()].sort((x, y) => x.time - y.time).slice(-100);
    a.session ||= b.session;
    if(a.session && a.history.some(h=>h.id===a.session.id)) a.session=null;
    return a;
  }
  const api = { normalized, shuffle, grade, optionOrder, eligible, record, blank, clean, merge, isWrong, isMastered, DAY };
  root.StudyCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
