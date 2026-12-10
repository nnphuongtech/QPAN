(function () {
  'use strict';
  const B = window.STUDY_BANK, C = window.StudyCore;
  const KEY = 'tram-on-tap-gdqp-v1', LETTERS = 'ABCDEFGH';
  const $ = selector => document.querySelector(selector);
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const byId = new Map(B.questions.map(q => [q.id, q]));
  const bySet = new Map(B.sets.map(s => [s.id, s]));
  const bySource = new Map(B.sources.map(s => [s.id, s]));
  const allSets = B.sets.map(s => s.id);
  const svg = {
    book:'<path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H3zM21 4h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h5z"/>',
    home:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    pen:'<path d="m4 16-1 5 5-1L20 8a3 3 0 0 0-4-4zM14 6l4 4"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    folder:'<path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    chart:'<path d="M4 3v18h17M8 17v-6m5 6V6m5 11v-9"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    repeat:'<path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5m-4 8a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/>',
    star:'<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"/>',
    shield:'<path d="M12 3 4 6v5c0 5 4 8 8 10 4-2 8-5 8-10V6z"/><path d="m8 12 3 3 5-6"/>',
    download:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
    upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 17v4h16v-4"/>',
    flag:'<path d="M5 22V3m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
    stack:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg[name] || svg.book}</svg>`;
  const btn = (text, action, kind='secondary', attrs='') => `<button type="button" class="button ${kind}" data-action="${action}" ${attrs}>${text}</button>`;
  const pill = (text, kind='') => `<span class="pill ${kind}">${esc(text)}</span>`;
  let storageOkay = true, toastTimer, timerId, confirmAction = null;
  let store;
  try { const raw = localStorage.getItem(KEY); store = raw ? C.clean(JSON.parse(raw), B.questions) : C.blank(); }
  catch (_) { store = C.blank(); storageOkay = false; }
  const validViews = ['home','practice','exam','bank','documents','progress','session','result'];
  let view = validViews.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  let setup = {mode:'practice',sets:[...allSets],topic:'',scope:'all',count:'20',minutes:20,mixQuestions:true,mixOptions:true,includeUncertain:true,paper:''};
  let bankFilter = {sets:null,topic:'',scope:'all',search:''}, bankPage = 0, reviewPage = 0, reviewWrongOnly = true;
  const fileUrls = {};

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); storageOkay = true; }
    catch (_) { if (storageOkay) toast('Trình duyệt không lưu được tiến độ. Hãy dùng Xuất tiến độ để giữ bản sao.'); storageOkay = false; }
  }
  function toast(message) {
    $('#toast').textContent = message; $('#toast').classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 4000);
  }
  function confirm(title, message, callback, label='Xác nhận') {
    $('#dialog-title').textContent = title; $('#dialog-body').textContent = message; $('#dialog-ok').textContent = label;
    confirmAction = callback; $('#confirm-dialog').showModal();
  }
  $('#dialog-cancel').onclick = () => { confirmAction = null; $('#confirm-dialog').close(); };
  $('#dialog-ok').onclick = () => { const action = confirmAction; confirmAction = null; $('#confirm-dialog').close(); action?.(); };
  $('#confirm-dialog').addEventListener('cancel', () => { confirmAction = null; });
  const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  function touchDay() { const d = localDay(); if (!store.days.includes(d)) store.days.push(d); store.days = store.days.slice(-1000); }
  const fmtDate = time => new Date(time).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const duration = seconds => `${Math.floor(seconds/60)}:${String(Math.max(0,seconds)%60).padStart(2,'0')}`;
  function stats(questions=B.questions) {
    let seen=0, mastered=0, wrong=0, saved=0, due=0, attempts=0, correct=0;
    for (const q of questions) {
      const p=store.progress[q.id]; if (!p) continue;
      if (p.attempts) { seen++; attempts+=p.attempts; correct+=p.correct; if ((p.due||0)<=Date.now()) due++; }
      if (C.isMastered(p)) mastered++;
      if (C.isWrong(p)) wrong++;
      if (p.saved) saved++;
    }
    return {seen,mastered,wrong,saved,due,attempts,correct,unseen:questions.length-seen};
  }
  function sourceQuestions(id) { return B.questions.filter(q => q.refs.some(r => r.source===id)); }
  function getPool(config=setup) {
    const sets = config.paper ? [config.paper] : config.sets;
    return B.questions.filter(q => C.eligible(q,{sets,topic:config.paper?'':config.topic,scope:config.mode==='exam'?'all':config.scope,excludeUncertain:!config.includeUncertain},store.progress));
  }
  function selectedCount(pool=getPool()) { return Math.min(pool.length,setup.count==='all'?pool.length:Math.max(1,Number(setup.count)||20)); }
  function navigate(next, updateHash=true) {
    if (!validViews.includes(next)) next='home';
    if (next==='session'&&!store.session) next=store.recent?'result':'home';
    if (next==='result'&&!store.recent) next='progress';
    view=next; if (updateHash) history.replaceState(null,'',`#${view}`);
    render(); window.scrollTo({top:0,behavior:'instant'});
    $('#main')?.focus({preventScroll:true});
  }
  function header() {
    const navs=[['home','home','Tổng quan'],['practice','pen','Luyện tập'],['exam','clock','Thi thử'],['bank','search','Tra cứu'],['documents','folder','Tài liệu'],['progress','chart','Tiến độ']];
    const active=view==='session'?(store.session?.mode==='exam'?'exam':'practice'):view==='result'?'progress':view;
    return `<div class="shell"><aside class="sidebar"><a class="brand" href="#home" data-action="nav" data-view="home"><span class="brand-mark">${icon('book')}</span><span><span class="brand-name">Trạm Ôn Tập</span><span class="brand-sub">GDQP · MIL1210</span></span></a><div class="nav-label">GÓC HỌC TẬP</div><nav aria-label="Điều hướng chính">${navs.map(([id,i,text])=>`<a href="#${id}" data-action="nav" data-view="${id}" class="nav-item ${active===id?'active':''}" ${active===id?'aria-current="page"':''}>${icon(i)}<span>${text}</span></a>`).join('')}</nav><div class="sidebar-bottom"><span class="offline-chip">${icon('shield')} Học theo cách của bạn</span><p>Tiến độ lưu riêng trên thiết bị.<br>Không cần tài khoản để ôn tập.</p></div></aside><div class="content"><header class="topbar"><div class="breadcrumb">Góc học tập <span aria-hidden="true">/</span> <b>${navs.find(n=>n[0]===active)?.[2] || 'Ôn tập'}</b></div><div class="top-tools"><span class="top-note" id="connection-note">${location.protocol==='file:'?'Bản local · không cần mạng':navigator.onLine?'Lưu tiến độ trên thiết bị':'Đang dùng ngoại tuyến'}</span><span class="avatar" aria-hidden="true">ÔT</span></div></header><main id="main" tabindex="-1">`;
  }
  const footer = () => `<footer class="footer-note"><span>Trạm Ôn Tập · ${B.stats.uniqueCount} câu · 3 tài liệu</span><span>Đáp án theo tài liệu gốc · ${B.stats.uncertainCount} câu cần đối chiếu</span></footer>`;
  function render() {
    const pages={home:homeView,practice:()=>setupView('practice'),exam:()=>setupView('exam'),bank:bankView,documents:documentsView,progress:progressView,session:sessionView,result:resultView};
    if(view==='session'&&!store.session) view=store.recent?'result':'home';
    if(view==='result'&&!store.recent) view='progress';
    $('#app').innerHTML=header()+(!storageOkay?'<div class="notice">Chưa đọc hoặc lưu được tiến độ trong trình duyệt. Bạn vẫn ôn được và có thể xuất tiến độ để giữ bản sao.</div>':'')+pages[view]()+footer()+'</main></div></div>';
    if(view==='bank') renderBankResults();
    if(view==='result') renderReview();
    if(view==='session') updateClock();
    updateSourceChecks();
  }
  function homeView() {
    const s=stats(), pct=Math.round(s.mastered/B.questions.length*100);
    return `<section class="hero"><div class="hero-copy"><div class="eyebrow">MỘT GÓC NHỎ · ÔN TẬP MỖI NGÀY</div><h1>Học từng câu.<br>Nhớ chắc từng phần.</h1><p>Tập trung vào điều cần nhớ với ${B.questions.length} câu GDQP và MIL1210, được tổng hợp từ ba tài liệu của bạn.</p><div class="actions">${btn(`${icon('pen')} Bắt đầu ôn tập`,'nav','primary','data-view="practice"')}${btn(`${icon('clock')} Thi thử 20 câu`,'quick-exam','secondary')}</div></div><div class="hero-progress"><div class="progress-ring" style="--progress:${pct}"><div class="ring-inner"><strong>${pct}%</strong><span>đã vững kiến thức</span></div></div><small>${s.mastered} / ${B.questions.length} câu đã vững</small></div></section>
      ${store.session?`<div class="resume"><div><strong>Bạn có một buổi ${store.session.mode==='exam'?'thi thử':'luyện tập'} đang dở</strong><p>${esc(store.session.title)} · ${Object.keys(store.session.mode==='exam'?store.session.answers:store.session.checked).length}/${store.session.ids.length} câu đã ${store.session.mode==='exam'?'chọn':'làm'}</p></div>${btn('Tiếp tục buổi học','nav','primary compact','data-view="session"')}</div>`:''}
      <section class="stats" aria-label="Thống kê ôn tập">${statCard('Đã vững',s.mastered,'Đúng liên tiếp ít nhất 2 lần','check')}${statCard('Cần ôn lại',s.wrong,'Câu sai hoặc đã xem đáp án','repeat')}${statCard('Chưa học',s.unseen,'Bắt đầu từ một câu mới','book')}${statCard('Ngày đã học',store.days.length,'Mỗi ngày một chút tiến bộ','chart')}</section>
      <section><div class="section-title"><div><h2>Kho câu hỏi của bạn</h2><p>Ôn riêng từng phần hoặc kết hợp các bộ câu hỏi.</p></div>${btn('Xem tất cả','nav','ghost compact','data-view="bank"')}</div><div class="source-grid">${B.sources.map(src=>{const p=stats(sourceQuestions(src.id));return `<article class="source-card"><div class="source-icon ${src.color}">${icon(src.id==='mil'?'book':src.id==='pdf'?'folder':'shield')}</div><h3>${esc(src.name)}</h3><p>${esc(src.subtitle)}</p><div class="source-count">${src.count} câu <span>${src.originalCount!==src.count?`/ ${src.originalCount} lượt gốc`:''}</span></div><div class="meter"><i style="width:${Math.round(p.mastered/src.count*100)}%"></i></div><small class="muted">${p.mastered} câu đã vững · ${p.seen} câu đã học</small>${btn('Ôn phần này','source-practice','secondary','data-source="'+src.id+'"')}</article>`}).join('')}</div></section>
      <div class="home-bottom"><section class="panel"><h2>Ôn đúng phần bạn cần</h2><div class="list-row"><div><strong>Quay lại câu đã sai</strong><br><span>Học lại để không lặp lỗi cũ</span></div>${btn(`${s.wrong} câu`,'quick-scope','secondary compact','data-scope="wrong"')}</div><div class="list-row"><div><strong>Câu đã lưu</strong><br><span>Những câu bạn muốn xem kỹ hơn</span></div>${btn(`${s.saved} câu`,'quick-scope','secondary compact','data-scope="saved"')}</div><div class="list-row"><div><strong>Đến lúc nhắc lại</strong><br><span>Lịch ôn theo lần trả lời gần nhất</span></div>${btn(`${s.due} câu`,'quick-scope','secondary compact','data-scope="due"')}</div></section><section class="panel"><div class="eyebrow">BẮT ĐẦU NHẸ NHÀNG</div><h2 style="margin-top:12px">20 câu, một nhịp học.</h2><p>Chọn một bộ, trả lời từng câu rồi xem lại phần còn nhầm. Tiến độ được giữ khi bạn đóng trang.</p><div class="notice info">732 câu gồm câu chọn một và chọn nhiều đáp án. Web luôn ghi rõ trước khi bạn trả lời.</div>${btn('Chọn nội dung ôn','nav','ghost compact','data-view="practice"')}</section></div>`;
  }
  function statCard(label,value,caption,i) { return `<div class="stat"><div class="stat-top">${label}<span class="stat-icon">${icon(i)}</span></div><strong>${value}</strong><span class="caption">${caption}</span></div>`; }
  function prepareMode(mode) {
    if(setup.mode!==mode){setup.mode=mode;setup.scope='all';setup.paper='';setup.includeUncertain=mode!=='exam';setup.count='20';}
  }
  function setupView(mode) {
    prepareMode(mode); const exam=mode==='exam', pool=getPool(), count=selectedCount(pool), uncertain=pool.filter(q=>q.uncertain).length;
    const topics=[...new Set(B.questions.flatMap(q=>q.refs.filter(r=>setup.sets.includes(r.set)).map(r=>r.topic)))].sort((a,b)=>a.localeCompare(b,'vi'));
    return `<div class="page-head"><div><div class="eyebrow">${exam?'THỬ SỨC & TỰ ĐÁNH GIÁ':'HỌC THEO NHỊP CỦA BẠN'}</div><h1 style="margin-top:8px">${exam?'Thi thử':'Luyện tập'}</h1><p>${exam?'Làm bài có thời gian, xem điểm và đáp án sau khi nộp.':'Chọn nội dung và xem đáp án sau mỗi câu.'}</p></div>${store.session?btn('Buổi đang dở','nav','secondary','data-view="session"'):''}</div>
    <div class="setup-layout"><div class="setup-form"><section class="panel"><div class="section-title" style="margin:0 0 12px"><h2>Nội dung ôn tập</h2>${btn(setup.sets.length===allSets.length?'Bỏ chọn tất cả':'Chọn tất cả','toggle-all','ghost compact')}</div>
    ${exam?`<label class="field">Chọn đề thi<select id="exam-paper"><option value="">Ngẫu nhiên từ các bộ đã chọn</option>${B.sets.map(s=>`<option value="${s.id}" ${setup.paper===s.id?'selected':''}>${esc(bySource.get(s.source).name+' · '+s.name)} (${s.count} câu)</option>`).join('')}</select></label>`:''}
    <div ${setup.paper?'hidden':''}>${B.sources.map(src=>`<details class="setup-group" ${new Set(setup.sets.map(id=>bySet.get(id).source)).size===1&&setup.sets.some(id=>bySet.get(id).source===src.id)?'open':''}><summary><label><input type="checkbox" data-source-check="${src.id}" aria-label="Chọn toàn bộ ${esc(src.name)}"><span>${esc(src.name)} <small class="muted">· ${src.count} câu</small></span></label></summary><div class="set-choices">${B.sets.filter(s=>s.source===src.id).map(s=>`<label class="set-choice"><input type="checkbox" data-set-check="${s.id}" ${setup.sets.includes(s.id)?'checked':''}><span>${esc(s.name)}</span><small>${s.count} câu</small></label>`).join('')}</div></details>`).join('')}
      <label class="field" style="margin-top:20px">Lọc theo chủ đề<select id="setup-topic"><option value="">Tất cả chủ đề đã chọn</option>${topics.map(t=>`<option ${setup.topic===t?'selected':''}>${esc(t)}</option>`).join('')}</select></label></div></section>
      ${!exam?`<section class="panel"><h2>Bạn muốn ôn phần nào?</h2><div class="segmented">${[['all','Tất cả'],['wrong','Câu sai / đã xem'],['saved','Câu đã lưu'],['unseen','Chưa học'],['due','Đến lịch ôn'],['uncertain','Cần đối chiếu']].map(([id,name])=>`<button class="filter-chip ${setup.scope===id?'active':''}" data-action="setup-scope" data-scope="${id}" aria-pressed="${setup.scope===id}">${name}</button>`).join('')}</div></section>`:''}
      <section class="panel"><h2>Tùy chọn buổi ${exam?'thi':'ôn'}</h2><div class="form-grid" style="margin-top:17px"><label class="field">Số câu<select id="setup-count">${['10','20','40','60','100','all'].map(v=>`<option value="${v}" ${setup.count===v?'selected':''}>${v==='all'?'Toàn bộ câu phù hợp':v+' câu'}</option>`).join('')}</select></label>${exam?`<label class="field">Thời gian (phút)<input id="setup-minutes" type="number" min="1" max="240" value="${setup.minutes}" required></label>`:`<div class="small muted" style="align-self:end">Chọn đúng 2 lần liên tiếp để một câu được đánh dấu “đã vững”.</div>`}</div>
        <label class="check-line"><input id="mix-questions" type="checkbox" ${setup.mixQuestions?'checked':''}>Xáo trộn câu hỏi</label><label class="check-line"><input id="mix-options" type="checkbox" ${setup.mixOptions?'checked':''}>Đảo vị trí đáp án khi nội dung cho phép</label><label class="check-line"><input id="include-uncertain" type="checkbox" ${setup.includeUncertain?'checked':''}>Bao gồm câu có đáp án nguồn chưa chắc chắn</label></section></div>
      <aside class="panel setup-summary"><span class="eyebrow">SẴN SÀNG CHƯA?</span><div class="big-count">${count}</div><div class="count-note">câu trong buổi ${exam?'thi':'ôn'} này</div><div class="summary-line"><span>Câu phù hợp</span><strong>${pool.length}</strong></div><div class="summary-line"><span>${exam?'Thời gian':'Chế độ'}</span><strong id="setup-duration">${exam?setup.minutes+' phút':'Xem đáp án từng câu'}</strong></div><div class="summary-line"><span>Nguồn câu hỏi</span><strong>${setup.paper?'1 đề gốc':new Set(setup.sets.map(id=>bySet.get(id).source)).size+' tài liệu'}</strong></div>${uncertain?`<div class="notice">Có ${uncertain} câu cần đối chiếu trong kho đang chọn. Web sẽ đánh dấu rõ từng câu.</div>`:''}${btn(exam?'Bắt đầu thi thử':'Bắt đầu luyện tập','start','primary',pool.length?'':'disabled')}<p>${exam?'Chỉ chấm khi nộp bài hoặc hết giờ. Tải lại trang vẫn giữ bài và đồng hồ.':'Bạn có thể dừng và quay lại buổi ôn bất cứ lúc nào.'}</p>${!pool.length?'<p>Thử đổi bộ lọc hoặc chọn thêm nội dung.</p>':''}</aside></div>`;
  }
  function updateSourceChecks() {
    document.querySelectorAll('[data-source-check]').forEach(el=>{const children=B.sets.filter(s=>s.source===el.dataset.sourceCheck);const on=children.filter(s=>setup.sets.includes(s.id)).length;el.checked=on===children.length;el.indeterminate=on>0&&on<children.length;});
  }
  function begin(ids, mode, title, options={}) {
    const launch=()=>{
      const chosen=options.mixQuestions?C.shuffle(ids):[...ids];
      store.session={id:'s-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),mode,title,ids:chosen,index:0,order:{},answers:{},checked:{},started:Date.now(),deadline:mode==='exam'?Date.now()+(options.minutes||20)*60000:0};
      for(const id of chosen) store.session.order[id]=C.optionOrder(byId.get(id),options.mixOptions!==false);
      save();navigate('session');
    };
    if(store.session) confirm('Bắt đầu buổi mới?', 'Buổi đang dở sẽ được thay bằng buổi mới. Những câu đã chấm vẫn được giữ trong tiến độ.',launch,'Bắt đầu buổi mới'); else launch();
  }
  function start() {
    if(setup.mode==='exam'&&$('#setup-minutes'))setup.minutes=Number($('#setup-minutes').value);
    if(setup.mode==='exam'&&(!Number.isInteger(setup.minutes)||setup.minutes<1||setup.minutes>240)){toast('Chọn thời gian từ 1 đến 240 phút.');return;}
    let pool=getPool(); if(!pool.length)return;
    if(setup.mixQuestions)pool=C.shuffle(pool);
    pool=pool.slice(0,selectedCount(pool));
    const scopeLabels={all:'Ôn tập tổng hợp',wrong:'Ôn câu sai',saved:'Ôn câu đã lưu',unseen:'Học câu mới',due:'Nhắc lại kiến thức',uncertain:'Đối chiếu đáp án'};
    const title=setup.paper?bySet.get(setup.paper).name:setup.topic||(!setup.sets.length?'Ôn tập':new Set(setup.sets.map(id=>bySet.get(id).source)).size===1?bySource.get(bySet.get(setup.sets[0]).source).name:setup.mode==='exam'?'Thi thử tổng hợp':scopeLabels[setup.scope]);
    begin(pool.map(q=>q.id),setup.mode,title,{mixQuestions:false,mixOptions:setup.mixOptions,minutes:setup.minutes});
  }
  function refLine(q) {
    const r=q.refs[0];return `${bySource.get(r.source).name} · ${bySet.get(r.set).name} · Câu ${r.number}`;
  }
  function refsHtml(q) {
    return `<ul class="reference-list">${q.refs.map(r=>`<li>${esc(bySource.get(r.source).name)} · ${esc(bySet.get(r.set).name)} · Câu ${r.number}${r.page?` · <a href="sources/FULL.pdf#page=${r.page}" data-action="pdf" data-page="${r.page}">PDF trang ${r.pages.join(', ')}</a>`:''}${r.uncertain?' · đáp án nguồn chưa chắc chắn':''}</li>`).join('')}</ul>`;
  }
  function sessionView() {
    const s=store.session;if(!s)return '';
    const q=byId.get(s.ids[s.index]), order=s.order[q.id], selected=s.answers[q.id]||[], checked=s.checked[q.id], exam=s.mode==='exam';
    const done=Object.keys(exam?s.answers:s.checked).length, p=store.progress[q.id];
    return `<div class="session-top"><div><h1>${esc(s.title)}</h1><p>${exam?'Thi thử':'Luyện tập'} · Câu ${s.index+1} / ${s.ids.length}</p></div><div class="actions">${exam?`<div class="timer" id="exam-clock" role="timer" aria-label="Thời gian còn lại">${icon('clock')}<span>--:--</span></div>`:''}${btn(exam?'Nộp bài':'Kết thúc','finish',exam?'primary compact':'secondary compact')}</div></div>
      <div class="quiz-layout"><section><article class="question-card" aria-labelledby="question-title"><div class="question-meta"><div class="question-tags">${pill('Câu '+(s.index+1))}${pill(q.ans.length>1?'Chọn nhiều đáp án':'Chọn một đáp án','blue')}${q.uncertain?pill('Cần đối chiếu','warn'):''}</div>${btn(icon('star')+(p?.saved?' Đã lưu':' Lưu câu'),'save-question',p?.saved?'saved compact':'secondary compact',`data-id="${q.id}" aria-pressed="${!!p?.saved}"`)}</div><h2 class="question-heading" id="question-title">${esc(q.q)}</h2><p class="question-source">${esc(refLine(q))}</p><p class="selection-hint">${q.ans.length>1?'Chọn tất cả phương án đúng rồi bấm '+(exam?'Câu tiếp.':'Kiểm tra.'):'Chọn một phương án'+(exam?'. Bạn có thể đổi đáp án trước khi nộp.':' rồi bấm Kiểm tra.')}</p>
      ${q.uncertain?'<div class="notice">Đáp án câu này được nguồn đánh dấu chưa chắc chắn. Hãy đối chiếu tài liệu học của bạn.</div>':''}
      <div class="options" role="group" aria-label="Các phương án trả lời">${order.map((orig,slot)=>{
        const on=selected.includes(orig), right=q.ans.includes(orig), isWrong=checked&&on&&!right;
        const cls=checked?(right?'correct':isWrong?'wrong':''):on?'selected':'';
        return `<button class="option ${cls}" data-action="answer" data-option="${orig}" aria-pressed="${on}" ${checked?'disabled':''}><span class="option-key">${LETTERS[slot]}</span><span class="option-text">${esc(q.opts[orig])}</span>${checked&&right?'<span class="option-mark" aria-label="Đáp án đúng">✓</span>':isWrong?'<span class="option-mark" aria-label="Chọn sai">×</span>':''}</button>`;
      }).join('')}</div>
      ${checked?`<div class="feedback ${checked.revealed?'revealed':checked.correct?'':'wrong'}" role="status"><strong>${checked.revealed?'Bạn đã xem đáp án':checked.correct?'Chính xác theo đáp án nguồn':'Cần nhớ lại câu này'}</strong><p>Đáp án nguồn: <b>${order.map((orig,i)=>q.ans.includes(orig)?LETTERS[i]:null).filter(Boolean).join(', ')}</b>. ${checked.revealed?'Lần này chưa được tính là trả lời đúng.':q.ans.length>1?'Cần chọn đủ đáp án đúng và không chọn thêm phương án khác.':'Hãy đọc lại nội dung phương án được tô xanh.'}</p></div>`:''}
      <div class="question-actions">${btn('Câu trước','previous','secondary',s.index===0?'disabled':'')}<div class="actions">${!exam&&!checked?btn('Xem đáp án','reveal','ghost'):''}${!exam&&!checked?btn('Kiểm tra','check','primary',selected.length?'':'disabled'):btn(s.index===s.ids.length-1?(exam?'Nộp bài':'Xem kết quả'):'Câu tiếp','next','primary')}${!exam&&!checked?btn('Bỏ qua','next','secondary'):''}</div></div>
      <details class="question-details"><summary>Nguồn câu hỏi & ghi chú</summary>${refsHtml(q)}${q.keepOrder?'<p class="small muted">Thứ tự phương án được giữ để các tham chiếu trong đáp án không bị thay đổi.</p>':''}<div class="notes"><label for="question-note">Ghi chú riêng của bạn</label><textarea id="question-note" maxlength="4000" placeholder="Ghi lại điểm dễ nhầm…">${esc(p?.note||'')}</textarea></div></details></article><p class="keyboard-hint"><kbd>1</kbd>–<kbd>${q.opts.length}</kbd> hoặc <kbd>A</kbd>–<kbd>${LETTERS[q.opts.length-1]}</kbd> chọn đáp án · <kbd>Enter</kbd> kiểm tra / tiếp tục</p></section>
      <aside class="panel navigator"><h2>Bản đồ câu hỏi</h2><div class="meter"><i style="width:${done/s.ids.length*100}%"></i></div><div class="navigator-caption"><span>${done} / ${s.ids.length} đã ${exam?'chọn':'chấm'}</span><span>${Math.round(done/s.ids.length*100)}%</span></div><div class="question-grid">${s.ids.map((id,i)=>{const ch=s.checked[id];return `<button class="q-number ${i===s.index?'current':''} ${ch?ch.correct&&!ch.revealed?'right':'wrong':s.answers[id]?.length?'selected-answer':''} ${store.progress[id]?.saved?'flagged':''}" data-action="jump" data-index="${i}" aria-label="Câu ${i+1}${i===s.index?', đang xem':''}${ch?ch.correct&&!ch.revealed?', đã đúng':', cần ôn':s.answers[id]?.length?', đã chọn':''}" ${i===s.index?'aria-current="step"':''}>${i+1}</button>`}).join('')}</div><div class="legend">${exam?'<span><i class="swatch blue"></i>Đã chọn</span>':'<span><i class="swatch green"></i>Đúng</span><span><i class="swatch red"></i>Cần ôn</span>'}<span><i class="swatch"></i>Chưa làm</span><span>★ Đã lưu</span></div><p class="small muted" style="margin-top:14px">${exam?'Chưa hiện đáp án khi đang thi. Đồng hồ vẫn chạy khi bạn rời trang.':'Bấm vào số để chuyển tới bất kỳ câu nào.'}</p></aside></div>`;
  }
  function selectAnswer(orig) {
    const s=store.session;if(!s)return;const id=s.ids[s.index],q=byId.get(id);if(s.checked[id])return;
    if(s.mode==='exam'&&Date.now()>=s.deadline){finish(true);return;}
    const selected=s.answers[id]||[];
    s.answers[id]=q.ans.length>1?(selected.includes(orig)?selected.filter(i=>i!==orig):[...selected,orig]):[orig];
    if(!s.answers[id].length)delete s.answers[id];save();render();
  }
  function check(reveal=false) {
    const s=store.session;if(!s||s.mode==='exam')return;const id=s.ids[s.index],q=byId.get(id);if(s.checked[id]||(!reveal&&!s.answers[id]?.length))return;
    const correct=C.grade(q,s.answers[id]);s.checked[id]={correct:!reveal&&correct,revealed:reveal};
    store.progress[id]=C.record(store.progress[id],reveal?null:correct);touchDay();save();render();
  }
  function next() {
    const s=store.session;if(!s)return;
    if(s.index===s.ids.length-1){requestFinish();return;}
    s.index++;save();render();$('#question-title')?.scrollIntoView({block:'nearest'});
  }
  function resultStats(s) {
    let correct=0,answered=0,uncertain=0;
    for(const id of s.ids){const q=byId.get(id),checked=s.mode==='exam'||s.checked[id];if(checked){if(s.answers[id]?.length)answered++;if(!s.checked[id]?.revealed&&C.grade(q,s.answers[id]))correct++;}if(q.uncertain)uncertain++;}
    return {correct,answered,uncertain,total:s.ids.length};
  }
  function requestFinish() {
    const s=store.session;if(!s)return;const n=s.ids.length-Object.keys(s.mode==='exam'?s.answers:s.checked).length;
    confirm(s.mode==='exam'?'Nộp bài thi thử?':'Kết thúc buổi luyện tập?',n?`Còn ${n} câu ${s.mode==='exam'?'chưa chọn đáp án. Câu bỏ trống sẽ không có điểm.':'chưa chấm. Các câu này vẫn được giữ là chưa học.'}`:'Bài đã sẵn sàng. Bạn có thể xem kết quả và đối chiếu từng câu.',()=>finish(false),s.mode==='exam'?'Nộp bài':'Xem kết quả');
  }
  function finish(automatic=false) {
    const s=store.session;if(!s)return;
    if($('#confirm-dialog').open){confirmAction=null;$('#confirm-dialog').close();}
    if(s.mode==='exam'){for(const id of s.ids)store.progress[id]=C.record(store.progress[id],C.grade(byId.get(id),s.answers[id]));touchDay();}
    const now=Date.now(),r=resultStats(s);
    store.history.push({id:s.id,mode:s.mode,title:s.title,...r,time:now,duration:Math.max(0,Math.round(((automatic&&s.mode==='exam'?s.deadline:now)-s.started)/1000))});store.history=store.history.slice(-100);
    store.recent={session:s,completedAt:now,automatic};store.session=null;reviewPage=0;reviewWrongOnly=true;save();navigate('result');
    if(automatic)toast('Đã hết giờ. Bài đã được nộp và chấm tự động.');
  }
  function updateClock() {
    const s=store.session;if(!s||s.mode!=='exam')return;
    const seconds=Math.max(0,Math.ceil((s.deadline-Date.now())/1000));
    const el=$('#exam-clock');if(el){el.classList.toggle('urgent',seconds<=120);el.innerHTML=icon('clock')+'<span>'+duration(seconds)+'</span>';el.setAttribute('aria-label','Còn '+Math.floor(seconds/60)+' phút '+seconds%60+' giây');}
    if(!seconds)finish(true);
  }
  function resultView() {
    const recent=store.recent;if(!recent)return '';const s=recent.session,r=resultStats(s),percent=Math.round(r.correct/r.total*100),score=(r.correct/r.total*10).toFixed(1);
    return `<section class="result-hero"><div class="result-score">${score}<small>điểm / 10</small></div><div><div class="eyebrow" style="color:var(--gold)">${s.mode==='exam'?'KẾT QUẢ THI THỬ':'HOÀN THÀNH BUỔI ÔN'}</div><h1 style="margin-top:8px">${r.correct} / ${r.total} câu đúng</h1><p>${esc(s.title)} · ${percent}% · ${esc(fmtDate(recent.completedAt))}${recent.automatic?' · Tự nộp khi hết giờ':''}</p><div class="actions">${btn('Ôn lại câu sai / bỏ qua','retry-wrong','primary')}${btn('Chọn buổi mới','nav','secondary',`data-view="${s.mode==='exam'?'exam':'practice'}"`)}</div></div></section>${r.uncertain?`<div class="notice">Kết quả có ${r.uncertain} câu được nguồn đánh dấu chưa chắc chắn. Điểm chỉ phản ánh đáp án của tài liệu.</div>`:''}
      <section class="panel"><h2>Xem lại để nhớ lâu hơn</h2><p>${s.mode==='exam'?'Các câu bỏ trống được tính là chưa đúng.':'Câu đã xem đáp án và câu chưa làm không được tính là trả lời đúng.'} Đáp án hiển thị theo nội dung gốc.</p><div class="segmented"><button class="filter-chip ${reviewWrongOnly?'active':''}" data-action="review-filter" data-wrong="true">Câu sai / bỏ qua</button><button class="filter-chip ${!reviewWrongOnly?'active':''}" data-action="review-filter" data-wrong="false">Tất cả câu</button></div></section><div id="review-results"></div>`;
  }
  function isResultRight(s,id) { return (s.mode==='exam'||s.checked[id])&&!s.checked[id]?.revealed&&C.grade(byId.get(id),s.answers[id]); }
  function renderReview() {
    const s=store.recent?.session;if(!s)return;const ids=s.ids.filter(id=>!reviewWrongOnly||!isResultRight(s,id));reviewPage=Math.min(reviewPage,Math.max(0,Math.ceil(ids.length/20)-1));
    $('#review-results').innerHTML=ids.length?ids.slice(reviewPage*20,reviewPage*20+20).map(id=>{const q=byId.get(id),right=isResultRight(s,id),answer=s.answers[id]||[];return `<article class="panel review-card"><div class="bank-card-top">${pill('Câu '+(s.ids.indexOf(id)+1),right?'':'red')}${btn(icon('star')+(store.progress[id]?.saved?' Đã lưu':' Lưu câu'),'save-question',store.progress[id]?.saved?'saved compact':'secondary compact',`data-id="${id}"`)}</div><h3>${esc(q.q)}</h3><div class="${right?'muted':'answer-wrong'}">Bạn chọn: ${answer.length?answer.map(i=>esc(q.opts[i])).join(' · '):'Chưa chọn đáp án'}${s.checked[id]?.revealed?' (đã xem đáp án)':''}</div><div class="result-answer"><b>Đáp án nguồn:</b> ${q.ans.map(i=>esc(q.opts[i])).join(' · ')}</div>${q.uncertain?pill('Đáp án nguồn cần đối chiếu','warn'):''}${refsHtml(q)}${btn('Ôn riêng câu này','practice-one','ghost compact',`data-id="${id}"`)}</article>`}).join('')+pagination(reviewPage,Math.ceil(ids.length/20),'review-page'):`<div class="empty" style="margin-top:20px">${icon('check')}<h2>Bạn đã trả lời đúng toàn bộ!</h2><p>Chọn Tất cả câu nếu muốn đọc lại nội dung buổi học.</p></div>`;
  }
  function pagination(page,pages,action) {return pages>1?`<div class="pagination">${btn('Trang trước',action,'secondary compact',`data-page="${page-1}" ${page===0?'disabled':''}`)}<span>${page+1} / ${pages}</span>${btn('Trang sau',action,'secondary compact',`data-page="${page+1}" ${page>=pages-1?'disabled':''}`)}</div>`:'';}
  function bankView() {
    const sourceId=bankFilter.sets?bySet.get(bankFilter.sets[0])?.source:'';
    return `<div class="page-head"><div><div class="eyebrow">TÌM KIẾN & ĐỐI CHIẾU</div><h1 style="margin-top:8px">Tra cứu câu hỏi</h1><p>Tìm không dấu được cả câu hỏi và phương án trả lời.</p></div></div><div class="bank-toolbar"><input type="search" id="bank-search" placeholder="Tìm câu hỏi, từ khóa…" value="${esc(bankFilter.search)}" aria-label="Tìm câu hỏi"><select id="bank-source" aria-label="Lọc tài liệu"><option value="">Tất cả tài liệu</option>${B.sources.map(s=>`<option value="${s.id}" ${sourceId===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select><select id="bank-scope" aria-label="Lọc trạng thái">${[['all','Tất cả trạng thái'],['wrong','Câu sai / đã xem'],['saved','Câu đã lưu'],['unseen','Chưa học'],['mastered','Đã vững'],['uncertain','Cần đối chiếu']].map(([id,label])=>`<option value="${id}" ${bankFilter.scope===id?'selected':''}>${label}</option>`).join('')}</select></div><div id="bank-results" aria-live="polite"></div>`;
  }
  function bankPool() {return B.questions.filter(q=>C.eligible(q,bankFilter,store.progress));}
  function renderBankResults() {
    const list=bankPool(),pages=Math.ceil(list.length/20);bankPage=Math.min(bankPage,Math.max(0,pages-1));
    $('#bank-results').innerHTML=`<div class="bank-meta"><span>${list.length} câu phù hợp${list.length?` · Đang xem ${bankPage*20+1}–${Math.min(list.length,(bankPage+1)*20)}`:''}</span>${btn('Ôn kết quả tìm kiếm','practice-results','secondary compact',list.length?'':'disabled')}</div>`+(list.length?list.slice(bankPage*20,bankPage*20+20).map(q=>{const p=store.progress[q.id];return `<article class="bank-card"><div class="bank-card-top"><div class="question-tags">${pill(bySource.get(q.refs[0].source).name)}${q.ans.length>1?pill('Nhiều đáp án','blue'):''}${q.uncertain?pill('Cần đối chiếu','warn'):''}${C.isMastered(p)?pill('Đã vững'):C.isWrong(p)?pill('Cần ôn','red'):''}</div><div class="actions">${btn(icon('star'),'save-question',p?.saved?'saved compact':'secondary compact',`data-id="${q.id}" aria-label="${p?.saved?'Bỏ lưu':'Lưu'} câu hỏi" aria-pressed="${!!p?.saved}"`)}</div></div><h3>${esc(q.q)}</h3><details class="bank-answer"><summary>Xem phương án & đáp án nguồn</summary><ol type="A">${q.opts.map((text,i)=>`<li class="${q.ans.includes(i)?'answer':''}">${esc(text)}${q.ans.includes(i)?' ✓':''}</li>`).join('')}</ol><div class="correct-key">Đáp án nguồn: <b>${q.ans.map(i=>LETTERS[i]).join(', ')}</b>${q.uncertain?' · Chưa chắc chắn':''}</div>${refsHtml(q)}${p?.note?`<p class="small muted" style="margin-top:12px">Ghi chú: ${esc(p.note)}</p>`:''}</details><div class="bank-footer"><span class="muted">${esc(bySet.get(q.refs[0].set).name)} · Câu ${q.refs[0].number}</span>${btn('Ôn câu này','practice-one','ghost compact',`data-id="${q.id}"`)}</div></article>`}).join('')+pagination(bankPage,pages,'bank-page'):`<div class="empty">${icon('search')}<h2>Chưa có câu phù hợp</h2><p>Thử từ khóa ngắn hơn, đổi tài liệu hoặc bỏ bộ lọc trạng thái.</p>${btn('Bỏ bộ lọc','reset-bank','secondary')}</div>`);
  }
  function sourceUrl(source) {
    if(fileUrls[source])return fileUrls[source];
    const embedded=window.EMBEDDED_FILES?.[source];
    if(embedded){const bytes=Uint8Array.from(atob(embedded),c=>c.charCodeAt(0));return fileUrls[source]=URL.createObjectURL(new Blob([bytes],{type:source==='pdf'?'application/pdf':'text/html;charset=utf-8'}));}
    return {pdf:'sources/FULL.pdf',mil:'sources/MIL1210-original.html',gdqp:'sources/quiz-original.html'}[source];
  }
  function documentsView() {
    return `<div class="page-head"><div><div class="eyebrow">ĐỌC LẠI NGUỒN GỐC</div><h1 style="margin-top:8px">Tài liệu & đáp án</h1><p>${B.stats.originalCount} lượt câu hỏi được giữ thành ${B.stats.uniqueCount} câu; ${B.stats.duplicatesMerged} câu trùng hoàn toàn được gộp.</p></div></div><div class="notice">Đáp án được giữ theo tài liệu bạn cung cấp, chưa được kiểm chứng độc lập. ${B.stats.uncertainCount} câu có dấu chưa chắc chắn từ nguồn được đánh dấu “Cần đối chiếu” và mặc định loại khỏi thi thử.</div>
      ${B.sources.map(src=>`<section class="panel document-card"><div class="doc-heading"><div class="source-icon ${src.color}">${icon(src.id==='pdf'?'folder':'book')}</div><div><h2>${esc(src.file)}</h2><p>${src.originalCount} lượt câu gốc · ${src.count} câu sau gộp trùng</p></div></div><p style="margin-top:17px">${esc(src.answerNote)}</p>${src.id==='pdf'?'<p>PDF có 25 trang, 5 đề với 110 lượt câu hỏi. Phương án tô đỏ được dùng làm đáp án; nếu nhiều phương án đỏ, web dùng câu chọn nhiều đáp án.</p>':''}<div class="actions">${src.id==='pdf'?btn('Đọc PDF gốc','pdf','primary','data-page="1"'):''}${btn(icon('download')+' Tải tài liệu gốc','download-source','secondary','data-source="'+src.id+'"')}${btn('Ôn bộ này','source-practice','ghost','data-source="'+src.id+'"')}</div></section>`).join('')}
      <section class="panel document-card"><h2>Cách sử dụng</h2><div class="list-row"><div><strong>Luyện tập</strong><p>Chọn đáp án, bấm Kiểm tra. Câu sai và câu đã xem đáp án sẽ vào phần Cần ôn lại.</p></div></div><div class="list-row"><div><strong>Đã vững & lịch nhắc lại</strong><p>Một câu đúng liên tiếp 2 lần được đánh dấu đã vững. Lịch nhắc lại sau câu đúng lần lượt là 1, 3, 7, 14 và 30 ngày; câu sai được đưa về ôn ngay.</p></div></div><div class="list-row"><div><strong>Thi thử</strong><p>Không hiện đáp án trước khi nộp. Đồng hồ vẫn chạy khi đóng trang; mở lại bài quá hạn sẽ tự nộp theo lựa chọn đã lưu. Câu nhiều đáp án chỉ đúng khi chọn đủ và không chọn thừa.</p></div></div><div class="list-row"><div><strong>Dùng trên máy & chia sẻ</strong><p>Bản local mở trực tiếp bằng trình duyệt. Bản trên GitHub dùng cùng nội dung. Tiến độ thuộc từng trình duyệt; dùng Xuất / Nhập tiến độ để chuyển giữa hai bản.</p></div></div></section><section class="panel document-card" id="pdf-reader" hidden><div class="section-title" style="margin-top:0"><h2>FULL.pdf · Tài liệu gốc</h2>${btn('Đóng PDF','close-pdf','secondary compact')}</div><p class="small muted">Nếu trình duyệt không hiển thị PDF, dùng Tải tài liệu gốc ở phía trên để mở bằng ứng dụng đọc PDF.</p><iframe class="pdf-view" title="Tài liệu FULL.pdf gốc"></iframe></section>`;
  }
  function openPdf(page=1) {
    const src=sourceUrl('pdf')+'#page='+Math.max(1,Math.min(25,Number(page)||1));
    if(view!=='documents')navigate('documents');
    const reader=$('#pdf-reader');reader.hidden=false;reader.querySelector('iframe').src=src;reader.scrollIntoView({block:'start',behavior:'smooth'});
  }
  function download(blob,name) {const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  function downloadSource(id) {const a=document.createElement('a');a.href=sourceUrl(id);a.download=bySource.get(id).file;document.body.append(a);a.click();a.remove();}
  function progressView() {
    const s=stats();
    return `<div class="page-head"><div><div class="eyebrow">NHÌN LẠI CHẶNG ĐƯỜNG ĐÃ HỌC</div><h1 style="margin-top:8px">Tiến độ của bạn</h1><p>Những gì đã học được lưu riêng trong trình duyệt này.</p></div>${store.recent?btn('Kết quả gần nhất','nav','secondary','data-view="result"'):''}</div><section class="stats">${statCard('Đã làm qua',s.seen,'Trên '+B.questions.length+' câu trong kho','book')}${statCard('Đã vững',s.mastered,'Ít nhất 2 lần đúng liên tiếp','check')}${statCard('Tỷ lệ đúng',s.attempts?Math.round(s.correct/s.attempts*100)+'%':'—',s.attempts+' lượt chấm, gồm lần xem đáp án','chart')}${statCard('Đã lưu',s.saved,'Câu bạn muốn ghi nhớ kỹ','star')}</section>
      <section class="panel"><h2>Theo từng tài liệu</h2><div class="table-scroll"><table class="progress-table"><thead><tr><th>Tài liệu</th><th>Đã học</th><th>Đã vững</th><th>Cần ôn</th><th>Tiến độ đã vững</th></tr></thead><tbody>${B.sources.map(src=>{const p=stats(sourceQuestions(src.id));return `<tr><td><strong>${esc(src.name)}</strong></td><td>${p.seen} / ${src.count}</td><td>${p.mastered}</td><td>${p.wrong}</td><td><div class="meter" style="min-width:110px"><i style="width:${p.mastered/src.count*100}%"></i></div></td></tr>`}).join('')}</tbody></table></div></section>
      <section class="panel backup-panel"><div><h2>Giữ lại tiến độ của bạn</h2><p>Xuất tệp để sao lưu hoặc chuyển sang trình duyệt khác. Nhập tiến độ sẽ ghép dữ liệu, ưu tiên lần cập nhật mới hơn của mỗi câu.</p></div><div class="data-actions">${btn(icon('download')+' Xuất tiến độ','export','primary')}${btn(icon('upload')+' Nhập tiến độ','import','secondary')}</div></section>
      <section class="panel" style="margin-top:24px"><div class="section-title" style="margin-top:0"><h2>Những buổi học gần đây</h2><small class="muted">Lưu tối đa 100 buổi</small></div>${store.history.length?`<div class="table-scroll"><table class="progress-table"><thead><tr><th>Buổi học</th><th>Chế độ</th><th>Kết quả</th><th>Thời gian</th></tr></thead><tbody>${[...store.history].reverse().slice(0,30).map(h=>`<tr><td><strong>${esc(h.title)}</strong><br><small class="muted">${esc(fmtDate(h.time))}</small></td><td>${h.mode==='exam'?'Thi thử':'Luyện tập'}</td><td>${h.correct} / ${h.total} · ${(h.correct/h.total*10).toFixed(1)} điểm</td><td>${Math.floor(h.duration/60)} phút ${h.duration%60} giây</td></tr>`).join('')}</tbody></table></div>`:'<p>Chưa có buổi học hoàn thành. Bắt đầu một buổi ôn để ghi lại tiến bộ nhé.</p>'}</section>
      <div class="section-title"><p class="small muted">Tiến độ của bản local và bản GitHub không tự đồng bộ.</p>${btn('Xóa tiến độ','reset-progress','danger compact')}</div>`;
  }
  function toggleSaved(id) {
    const previous=store.progress[id]||{};store.progress[id]={...previous,saved:!previous.saved,updated:Date.now()};save();
    const scroll=window.scrollY;if(view==='bank')renderBankResults();else if(view==='result')renderReview();else render();window.scrollTo(0,scroll);
  }
  function quickScope(scope) {prepareMode('practice');setup.sets=[...allSets];setup.topic='';setup.paper='';setup.scope=scope;setup.count='all';navigate('practice');}
  function sourcePractice(source) {prepareMode('practice');setup.sets=B.sets.filter(s=>s.source===source).map(s=>s.id);setup.scope='all';setup.topic='';setup.paper='';navigate('practice');}
  function readImported(file) {
    if(!file)return;if(file.size>10000000){toast('Tệp quá lớn. Hãy chọn tệp tiến độ do web này xuất.');return;}
    file.text().then(text=>{
      const incoming=C.clean(JSON.parse(text),B.questions);store=C.merge(store,incoming,B.questions);save();render();updateClock();toast('Đã ghép tiến độ. Dữ liệu mới hơn của mỗi câu được giữ lại.');
    }).catch(err=>toast(err instanceof SyntaxError?'Tệp không phải JSON hợp lệ.':err.message||'Không đọc được tệp tiến độ.'));
  }
  $('#import-file').onchange=e=>{readImported(e.target.files[0]);e.target.value='';};
  document.addEventListener('click',event=>{
    if(event.target.closest('.skip-link')){event.preventDefault();$('#main')?.focus();return;}
    const el=event.target.closest('[data-action]');if(!el||el.disabled)return;
    const a=el.dataset.action;
    if(el.tagName==='A')event.preventDefault();
    switch(a){
      case 'nav':if(el.dataset.view==='practice'||el.dataset.view==='exam')prepareMode(el.dataset.view);navigate(el.dataset.view);break;
      case 'quick-exam':prepareMode('exam');setup.sets=[...allSets];setup.count='20';setup.minutes=20;setup.paper='';setup.topic='';navigate('exam');break;
      case 'source-practice':sourcePractice(el.dataset.source);break;
      case 'quick-scope':quickScope(el.dataset.scope);break;
      case 'setup-scope':setup.scope=el.dataset.scope;render();break;
      case 'toggle-all':setup.sets=setup.sets.length===allSets.length?[]:[...allSets];setup.topic='';render();break;
      case 'start':start();break;
      case 'answer':selectAnswer(Number(el.dataset.option));break;
      case 'check':check();break;
      case 'reveal':check(true);break;
      case 'next':next();break;
      case 'previous':if(store.session&&store.session.index>0){store.session.index--;save();render();}break;
      case 'jump':if(store.session){store.session.index=Number(el.dataset.index);save();render();}break;
      case 'finish':requestFinish();break;
      case 'save-question':toggleSaved(el.dataset.id);break;
      case 'retry-wrong':{const s=store.recent?.session;if(!s)break;const ids=s.ids.filter(id=>!isResultRight(s,id));if(!ids.length){toast('Bạn đã đúng tất cả câu trong buổi vừa rồi.');break;}begin(ids,'practice','Ôn lại câu sai / bỏ qua',{mixQuestions:true,mixOptions:true});break;}
      case 'review-filter':reviewWrongOnly=el.dataset.wrong==='true';reviewPage=0;render();break;
      case 'review-page':reviewPage=Number(el.dataset.page);renderReview();$('#review-results').scrollIntoView({block:'start'});break;
      case 'bank-page':bankPage=Number(el.dataset.page);renderBankResults();$('#bank-results').scrollIntoView({block:'start'});break;
      case 'practice-one':begin([el.dataset.id],'practice','Ôn riêng một câu',{mixOptions:true});break;
      case 'practice-results':begin(bankPool().map(q=>q.id),'practice','Ôn kết quả tìm kiếm',{mixQuestions:true,mixOptions:true});break;
      case 'reset-bank':bankFilter={sets:null,topic:'',scope:'all',search:''};bankPage=0;render();break;
      case 'pdf':openPdf(el.dataset.page);break;
      case 'close-pdf':$('#pdf-reader').hidden=true;$('#pdf-reader iframe').removeAttribute('src');break;
      case 'download-source':downloadSource(el.dataset.source);break;
      case 'export':download(new Blob([JSON.stringify({...store,exportedAt:new Date().toISOString(),app:'Trạm Ôn Tập'},null,2)],{type:'application/json'}),'tien-do-on-tap-'+localDay()+'.json');toast('Đã xuất tệp sao lưu tiến độ.');break;
      case 'import':$('#import-file').click();break;
      case 'reset-progress':confirm('Xóa toàn bộ tiến độ?','Thao tác này xóa lịch sử, ghi chú, câu đã lưu và buổi đang dở trong trình duyệt này. Bạn nên xuất tiến độ nếu muốn giữ bản sao.',()=>{store=C.blank();save();navigate('progress');toast('Đã xóa tiến độ trên trình duyệt này.');},'Xóa tiến độ');break;
    }
  });
  document.addEventListener('change',event=>{
    const el=event.target;
    if(el.dataset.setCheck){setup.sets=el.checked?[...new Set([...setup.sets,el.dataset.setCheck])]:setup.sets.filter(id=>id!==el.dataset.setCheck);setup.topic='';render();}
    else if(el.dataset.sourceCheck){const ids=B.sets.filter(s=>s.source===el.dataset.sourceCheck).map(s=>s.id);setup.sets=el.checked?[...new Set([...setup.sets,...ids])]:setup.sets.filter(id=>!ids.includes(id));setup.topic='';render();}
    else switch(el.id){
      case 'setup-topic':setup.topic=el.value;render();break;
      case 'setup-count':setup.count=el.value;render();break;
      case 'setup-minutes':setup.minutes=Number(el.value);render();break;
      case 'mix-questions':setup.mixQuestions=el.checked;render();break;
      case 'mix-options':setup.mixOptions=el.checked;render();break;
      case 'include-uncertain':setup.includeUncertain=el.checked;render();break;
      case 'exam-paper':setup.paper=el.value;setup.topic='';if(setup.paper){setup.count='all';setup.minutes=bySet.get(setup.paper).count;setup.mixQuestions=false;}render();break;
      case 'bank-source':bankFilter.sets=el.value?B.sets.filter(s=>s.source===el.value).map(s=>s.id):null;bankPage=0;renderBankResults();break;
      case 'bank-scope':bankFilter.scope=el.value;bankPage=0;renderBankResults();break;
    }
  });
  document.addEventListener('input',event=>{
    const el=event.target;if(el.id==='bank-search'){bankFilter.search=el.value;bankPage=0;renderBankResults();}
    if(el.id==='setup-minutes'){setup.minutes=Number(el.value);const summary=$('#setup-duration');if(summary)summary.textContent=(el.value||'—')+' phút';}
    if(el.id==='question-note'&&store.session){const id=store.session.ids[store.session.index];store.progress[id]={...(store.progress[id]||{}),note:el.value.slice(0,4000),updated:Date.now()};save();}
  });
  document.addEventListener('keydown',event=>{
    if(view!=='session'||!store.session||event.altKey||event.ctrlKey||event.metaKey||$('#confirm-dialog').open||event.repeat)return;
    if(event.target.closest('input,textarea,select,summary'))return;
    const s=store.session,q=byId.get(s.ids[s.index]);let slot=-1;
    if(/^[1-8]$/.test(event.key))slot=Number(event.key)-1;else if(/^[a-h]$/i.test(event.key))slot=LETTERS.indexOf(event.key.toUpperCase());
    if(slot>=0&&slot<q.opts.length){event.preventDefault();selectAnswer(s.order[q.id][slot]);}
    else if(event.key==='Enter'&&event.target.tagName!=='BUTTON'&&event.target.tagName!=='A'){event.preventDefault();if(s.mode==='practice'&&!s.checked[q.id])check();else next();}
    else if(event.key==='ArrowRight'){event.preventDefault();next();}
    else if(event.key==='ArrowLeft'&&s.index>0){event.preventDefault();s.index--;save();render();}
  });
  window.addEventListener('hashchange',()=>navigate(location.hash.slice(1),false));
  window.addEventListener('online',()=>{const el=$('#connection-note');if(el)el.textContent=location.protocol==='file:'?'Bản local · không cần mạng':'Lưu tiến độ trên thiết bị';});
  window.addEventListener('offline',()=>{const el=$('#connection-note');if(el)el.textContent=location.protocol==='file:'?'Bản local · không cần mạng':'Đang dùng ngoại tuyến';});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateClock();});
  timerId=setInterval(updateClock,1000);
  navigate(view);updateClock();
  if('serviceWorker' in navigator && ['http:','https:'].includes(location.protocol)) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
