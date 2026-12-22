(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  if (location.hash === '#goforge') location.replace('#allforge');
  const clock = $('#clock');
  const samara = new Intl.DateTimeFormat('ru-RU', {timeZone:'Europe/Samara',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  function tick() {
    const now = new Date();
    clock.textContent = samara.format(now);
    clock.dateTime = now.toISOString();
  }
  tick();
  setInterval(tick, 1000);
  $('#year').textContent = new Date().getFullYear();

  const nav = $('#nav'), toggle = $('.nav-toggle');
  function menu(show) {
    toggle.setAttribute('aria-expanded',String(show));
    toggle.querySelector('use').setAttribute('href',show?'#close':'#menu');
    nav.classList.toggle('open',show);
  }
  toggle.addEventListener('click',()=>menu(!nav.classList.contains('open')));
  document.addEventListener('click',e=>{ if (!toggle.contains(e.target)) menu(false); });
  document.addEventListener('focusin',e=>{ if (!toggle.contains(e.target) && !nav.contains(e.target)) menu(false); });

  const base = 'https://github.com/ComoffmansCorp/consumer-maintenance-system/blob/beecafc4e14fda4b32a3c626bf02cb2d4f60e64c/';
  const examples = [
    {
      file:'hub.go', lang:'Go', url:'internal/chat/hub.go#L88-L102', n:94,
      text:`h.mu.Lock()
defer h.mu.Unlock()
for c := range h.conns[requestID] {
  select {
  case c.send <- payload:
  default:
  }
}`
    },
    {
      file:'requests.sql', lang:'SQL', url:'sql/request/requests.sql#L82-L87',
      text:`UPDATE service_requests
SET status = 'ASSIGNED',
    master_id = @master_id,
    agreed_price = @agreed_price,
    updated_at = NOW()
WHERE id = @id AND status = 'OPEN'
RETURNING id, client_id, service_id,
    description, address_text,
    latitude, longitude, status, master_id,
    agreed_price, cancel_reason,
    created_at, updated_at;`
    },
    {
      file:'api-overview.json', lang:'PromQL', url:'observability/grafana/dashboards/api-overview.json#L90',
      text:`histogram_quantile(
  0.95,
  sum(
    rate(
      http_request_duration_seconds_bucket[5m]
    )
  ) by (le, path)
)`
    },
    {
      file:'highload.js', lang:'JavaScript · k6', url:'loadtest/highload.js#L19-L26', n:19,
      text:`function stepStages() {
  const stages = [];
  for (const rps of STEPS_RPS) {
    stages.push({ target: rps, duration: RAMP });
    stages.push({ target: rps, duration: HOLD });
  }
  return stages;
}`
    }
  ];
  // Static, public examples only. Long expressions are wrapped for narrow screens.
  function showCode(index) {
    const ex = examples[index];
    $('#filename').textContent = ex.file;
    $('#language').textContent = ex.lang;
    $('#source').href = base+ex.url;
    const tokens = /('[^']*'|\b(?:for|const|defer|case|default|select|range|function|of|return|UPDATE|SET|WHERE|AND|RETURNING|by)\b|\b\w+(?=\()|@\w+|\b[A-Z_]{3,}\b|\d+\.?\d*m?|:=|<-|=)/g;
    const lines = ex.text.split('\n').map((line,i)=>{
      const row = document.createElement('span');
      row.className='line';
      row.dataset.line=i+(ex.n||1);
      const parts = line.split(tokens);
      parts.forEach((value,k)=>{
        if(k%2===0) return row.append(value);
        const token=document.createElement('span');
        token.className = /^['0-9@]/.test(value)?'literal':parts[k+1]?.startsWith('(')?'fn':/^[<:=]/.test(value)?'op':'kw';
        token.textContent = value;
        row.append(token);
      });
      return row;
    });
    $('#snippet').replaceChildren(...lines);
    $('pre').scrollLeft=0;
  }
  const topics = [...document.querySelectorAll('.topics details')];
  topics.forEach((item,i)=>{
    item.addEventListener('toggle',()=>{
      if (item.open) {
        topics.forEach(other=>{if(other!==item) other.open=false;});
        showCode(i);
      }
      $('#editor').classList.toggle('inactive', !topics.some(other=>other.open));
    });
  });
  showCode(0);

  const mailAddress = $('.mail a').textContent;
  let copyTimer;
  $('#copy').addEventListener('click',async ()=>{
    clearTimeout(copyTimer);
    try {
      await navigator.clipboard.writeText(mailAddress);
      $('#copied').textContent='Почта скопирована';
    } catch {
      const range=document.createRange(), selection=getSelection();
      range.selectNodeContents($('.mail a'));
      selection.removeAllRanges();
      selection.addRange(range);
      $('#copied').textContent='Адрес выделен для копирования';
    }
    copyTimer=setTimeout(()=>$('#copied').textContent='',2500);
  });

  // This console is a local command menu. Input is never evaluated or sent.
  const dialog=$('#console'), log=$('#log'), input=$('#command'), openButton=$('.console-open');
  const history=[];
  let historyPos=0;
  const help='whoami    Обо мне\nstack     Технологии и код\nprojects  Личные проекты\nallforge  IDE для macOS\ncontact   Связаться со мной\nscene     Сменить 3D-фигуру\nclear     Очистить терминал\nexit      Закрыть терминал';
  const commands = help.split('\n').map(x=>x.split(' ')[0]).concat('help');
  const mac=/Mac|iPhone|iPad/.test(navigator.platform);
  $('kbd').textContent=mac?'⌘ K':'Ctrl K';
  openButton.setAttribute('aria-keyshortcuts',mac?'Meta+k':'Control+k');
  function line(text,cl=''){
    const el=document.createElement('div');
    el.className=cl;
    el.textContent=text;
    log.append(el);
    if(log.childElementCount>80) log.firstElementChild.remove();
    return el;
  }
  function showConsole(){
    menu(false);
    if (!log.childElementCount) {
      line('Максим Бондарчук · Go-бэкендер в Авито');
      line('Выбери команду или введи её ниже.','input');
      line(help);
    }
    dialog.showModal();
    input.focus({preventScroll:true});
  }
  function run(raw) {
    const cmd=raw.trim().toLowerCase();
    input.value='';
    if(!cmd) return;
    if(history.at(-1)!==cmd) history.push(cmd);
    if(history.length>50)history.shift();
    historyPos=history.length;
    line('~ $ '+raw.trim(),'input');
    switch(cmd) {
      case 'whoami':
        line('Максим Бондарчук · @comoffmans\nGo-бэкендер в Авито. Самара, UTC+4.\nМои проекты — AllForge, Мастерская, OREBOUND и Стык.');
        break;
      case 'help': line(help); break;
      case 'clear': log.replaceChildren();break;
      case 'exit': dialog.close();return;
      case 'stack': case 'projects': case 'allforge': case 'contact': case 'scene':
        dialog.close();
        if(cmd==='scene') $('.next').click();
        document.getElementById(cmd==='scene'?'top':cmd).scrollIntoView();
        return;
      default: line('Неизвестная команда. Список команд — help.');
    }
    input.focus({preventScroll:true});
    log.scrollTop=log.scrollHeight;
  }
  openButton.onclick=showConsole;
  $('#console .editor-head button').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
  });
  dialog.addEventListener('close',()=>{input.value='';historyPos=history.length;});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && nav.classList.contains('open')) {menu(false);toggle.focus();}
    if((e.metaKey||e.ctrlKey) && e.code==='KeyK'){
      e.preventDefault();
      if(dialog.open) dialog.close(); else showConsole();
    }
  });
  $('#cmd').addEventListener('submit',e=>{e.preventDefault();run(input.value);});
  $('.quick').addEventListener('click',e=>{if(e.target.closest('button'))run(e.target.textContent);});
  input.addEventListener('keydown',e=>{
    if(e.key==='Tab'&&input.value&&!e.shiftKey){
      const matching=commands.filter(key=>key.startsWith(input.value.toLowerCase()));
      if(matching.length===1 && matching[0]!==input.value){e.preventDefault();input.value=matching[0];}
    }
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    historyPos=Math.max(0,Math.min(history.length,historyPos+(e.key==='ArrowUp'?-1:1)));
    input.value=history[historyPos]||'';
  });
})();
