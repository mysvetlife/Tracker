/* plan-seed.js
   Готовые направления с планом обучения: Аналитик данных, Английский, Изучение ИИ, UX/UI Design.
   Содержимое планов лежит в src/plans.json и собрано ТОЛЬКО из файлов Светы в её проектах
   (D:\Projects\Личное Personal\Обучение\..., D:\Projects\Аналитик Данных\...); у каждой задачи там есть поле source.
   Здесь ничего про содержание планов не придумывается: код строит разделы из JSON.
   Номера разделов, этапов и задач фиксированные: два устройства, создавшие направление независимо, при слиянии не дублируют его.
   Один раз: если раздел удалён (тумбстон в data.secDeleted), заново он не появляется.
   Старые разделы «Английский» (kind:"english") и «Дизайн и карьера» (kind:"career") заменяются новыми направлениями;
   их данные не теряются: полная копия лежит в project.legacy (как у «Понедельника»). */
import PLANS from "./plans.json";
import PATCHES from "./patches.json";

/* оформление направлений (цвет, значок) и какой старый раздел заменяет направление */
/* ver: версия плана направления. Раздел, заведённый по более старой версии, обновляется один раз (upgradePlan);
   у направлений без ver остаётся версия 1 и их id не меняются. */
const PLAN_META={
  "pj-analyst":{color:"var(--a-blue)",icon:"star",replaces:"",ver:2},
  "pj-english":{color:"var(--a-green)",icon:"lang",replaces:"english",ver:2},
  "pj-ai":{color:"var(--a-violet)",icon:"sparkle",replaces:"",ver:2},
  "pj-ux":{color:"var(--a-rose)",icon:"target",replaces:"career",ver:2},
  "pj-fast":{color:"var(--a-amber)",icon:"clock",replaces:""}
};
const PLAN_ST={n:1,i:1,d:1,o:1};
function planSection(dir){ const used={}, ver=(PLAN_META[dir.id]||{}).ver||1, sp=ver>1?"-v"+ver:"";
  const stages=(dir.stages||[]).map((st,si)=>({id:dir.id+sp+"-s"+si,name:st.name,tasks:(st.tasks||[]).map((r,ri)=>{
    let id=dir.id+"-t"+pjHash(st.name+"|"+r.name); if(used[id]){ id+="-"+ri; } used[id]=1;
    const status=PLAN_ST[r.status]?r.status:"n";
    const t=ensureTask({id:id,name:r.name,status:status,start:r.start||"",end:r.end||"",hours:r.hours||0});
    if(status==="d") t.doneOn=r.end||r.start||"";
    t.subs=(r.subs||[]).map((n,i)=>({id:id+"-u"+i,name:n,done:false,type:""}));
    const para=(k,arr)=>{ if(arr.length) t.blocks[k]=arr.map((x,i)=>({id:id+"-"+k.charAt(0)+i,type:"p",text:x})); };
    para("notes",r.note?[r.note]:[]); para("practice",r.out?[r.out]:[]); para("links",r.links||[]);
    para("theory",r.theory?[r.theory]:[]); para("questions",r.questions||[]);
    return t; })}));
  const meta=PLAN_META[dir.id]||{};
  /* в цели из файлов бывают пометки источника «(Файл.md, раздел)», кавычки и приписка «Цель (её слова, дата):»; в шапку идёт первая фраза, полный текст - в «Цели» */
  const full=(dir.goal||"").replace(/\s*\([^()]*\.md[^()]*\)/g,"").replace(/^Цель[^:]{0,40}:\s*/,"").replace(/[«»]/g,"").replace(/^[\s;.]+|[\s;]+$/g,"").trim();
  const m=full.match(/^(.{20,}?[.;])\s/), short=m?m[1].replace(/[.;]$/,""):full;
  const goals=short!==full?[{id:dir.id+"-g0",kind:"global",title:full,date:"",pct:0}]:[];
  const sec=newProjectSection({id:dir.id,name:dir.name,goal:short,color:meta.color,icon:meta.icon,project:{stages:stages,goals:goals}});
  if(meta.ver>1) sec.planVer=meta.ver; return sec; }
/* Раздел заведён по плану старой версии: старые этапы и задачи удаляются, ставится новый план.
   Id старых этапов и задач идут в тумбстоны, чтобы устройство со старым планом не вернуло их при синхронизации.
   Записи времени и настроения не относятся к плану и остаются. */
function upgradePlan(d,old,fresh){ const op=ensureProject(old.project), np=fresh.project, del=op.del.slice();
  op.stages.forEach(st=>{ del.push(st.id); st.tasks.forEach(t=>{ del.push(t.id); t.subs.forEach(s=>{ del.push(s.id); }); }); });
  const live={}; np.stages.forEach(st=>{ live[st.id]=1; st.tasks.forEach(t=>{ live[t.id]=1; t.subs.forEach(s=>{ live[s.id]=1; }); }); });
  np.del=del.filter(id=>!live[id]); np.time=op.time; np.moods=op.moods;
  const i=d.sections.indexOf(old); d.sections[i]=Object.assign({},old,{goal:fresh.goal,project:np,planVer:fresh.planVer}); }
/* Один раз заводит направления из plans.json; старый раздел того же дела (english, career) уходит в project.legacy */
function seedPlans(d){ d.secDeleted=d.secDeleted||[];
  (PLANS.directions||[]).forEach(dir=>{ const have=PLAN_META[dir.id]&&d.sections.find(s=>s.id===dir.id);
    if(have&&have.kind==="project"&&(have.planVer||1)<(PLAN_META[dir.id].ver||1)){ upgradePlan(d,have,planSection(dir)); return; }
    if(!PLAN_META[dir.id]||have||d.secDeleted.indexOf(dir.id)>=0) return;
    const sec=planSection(dir), rep=PLAN_META[dir.id].replaces; let at=d.sections.length;
    if(rep){ const i=d.sections.findIndex(s=>s.kind===rep);
      if(i>=0){ const old=d.sections[i], lg={}; lg[rep]=JSON.parse(JSON.stringify(old[rep]||{}));
        if(old.blocks&&old.blocks.length) lg.blocks=JSON.parse(JSON.stringify(old.blocks));
        sec.project.legacy=lg; sec.legacyKey=rep; at=i;
        d.sections.splice(i,1); if(d.secDeleted.indexOf(old.id)<0) d.secDeleted.push(old.id); } }
    d.sections.splice(at,0,sec); });
  seedCases(d); seedPatches(d); }
/* Дописки к задачам уже заведённых направлений (patches.json): статус «выполнено» и текст в «Заметки» и «Практику».
   Один раз на устройство (d.patchDone[id]); трогаем только задачу, которую Света ещё не меняла (статус «n», заметки и практика пусты),
   удалённую (тумбстон) не возвращаем. Метки синхронизации ставятся с фиксированным временем ts (не Date.now()): правка Светы после этого
   всегда свежее, и устройство, дописавшее позже, не затрёт её заметку при слиянии. */
function seedPatches(d){ d.patchDone=d.patchDone||{};
  (PATCHES||[]).forEach(pt=>{ if(d.patchDone[pt.id]) return;
    const sec=d.sections.find(s=>s.id===pt.into&&s.kind==="project"); if(!sec) return;
    const p=ensureProject(sec.project);
    if(pt.add){ /* новая задача в существующем этапе: id фиксированный, удалённую или уже имеющуюся не трогаем */
      const ad=pt.add, st=p.stages.find(x=>x.name.indexOf(ad.stage)>=0); if(!st) return; d.patchDone[pt.id]=1;
      if(p.del.indexOf(ad.id)>=0||p.stages.some(x=>x.tasks.some(t=>t.id===ad.id))) return;
      const nt=ensureTask({id:ad.id,name:ad.name,status:"n",start:ad.start||"",end:ad.end||"",hours:0}), cp2=a=>JSON.parse(JSON.stringify(a||[]));
      nt.subs=(ad.subs||[]).map((n,i)=>({id:ad.id+"-u"+i,name:n,done:false,type:""}));
      nt.blocks.notes=cp2(ad.notes).map(b=>Object.assign(b,{id:ad.id+"-"+b.id})); nt.blocks.practice=cp2(ad.practice).map(b=>Object.assign(b,{id:ad.id+"-"+b.id}));
      const at=st.tasks.findIndex(t=>t.name===ad.after); st.tasks.splice(at>=0?at+1:st.tasks.length,0,nt);
      d._m=d._m||{}; d._m["pj:"+ad.id]=pt.ts; d._m["pb:"+ad.id+".notes"]=pt.ts; d._m["pb:"+ad.id+".practice"]=pt.ts;
      sec.project=p; return; }
    let task=null;
    p.stages.forEach(st=>st.tasks.forEach(t=>{ if(!task&&t.name===pt.task) task=t; }));
    if(!task||p.del.indexOf(task.id)>=0){ d.patchDone[pt.id]=1; return; }
    d.patchDone[pt.id]=1;
    if(task.status!=="n"||pjBlkCount(task.blocks.notes)||pjBlkCount(task.blocks.practice)) return;
    const cp=a=>JSON.parse(JSON.stringify(a||[]));
    if(pt.status){ task.status=pt.status; task.doneOn=pt.status==="d"?(pt.doneOn||""):""; }
    task.blocks.notes=cp(pt.notes).map(b=>Object.assign(b,{id:task.id+"-"+b.id})); task.blocks.practice=cp(pt.practice).map(b=>Object.assign(b,{id:task.id+"-"+b.id}));
    d._m=d._m||{}; d._m["pj:"+task.id]=pt.ts; d._m["pb:"+task.id+".notes"]=pt.ts; d._m["pb:"+task.id+".practice"]=pt.ts;
    sec.project=p; }); }
/* Кейсы: готовые этапы, которые один раз дописываются в уже существующее направление (поле cases в plans.json).
   Нельзя класть их в stages самого направления: номера этапов там идут по порядку, и вставка в начало сдвинула бы их,
   а вместе с ними - отметки Светы. Поэтому у кейса свои номера (<id>-s0, -s1...), а задачи наследуют их.
   Что не трогаем: этап, который уже есть (Света могла править его), и всё, что в тумбстонах project.del (удалённое не возвращается).
   first: этапы встают в начало списка, сам список остальных этапов не меняется.
   Если направления ещё нет, ничего не делаем: после заведения направления кейс допишется при следующей загрузке. */
function seedCases(d){ (PLANS.cases||[]).forEach(cs=>{
  const sec=d.sections.find(s=>s.id===cs.into&&s.kind==="project"); if(!sec) return;
  const p=ensureProject(sec.project), have={}; p.stages.forEach(st=>{ have[st.id]=1; });
  const built=planSection({id:cs.id,name:cs.name||"",goal:"",stages:cs.stages}).project.stages;
  const add=built.filter(st=>!have[st.id]&&p.del.indexOf(st.id)<0).map(st=>{ st.tasks=st.tasks.filter(t=>p.del.indexOf(t.id)<0); return st; });
  if(!add.length) return;
  p.stages=cs.first?add.concat(p.stages):p.stages.concat(add); sec.project=p; }); }
/* Архив старых разделов «Дизайн и карьера» (career) и «Английский» (english).
   Их заменили направления «UX/UI Design» и «Английский», но старый раздел мог вернуться: устройство без данных заводило его заново
   с новым случайным номером, и тумбстон по номеру его не ловил. Теперь такой раздел никогда не становится вкладкой:
   он целиком уходит в data.legacyArchive[kind] (ничего не теряется, несколько копий объединяются по меткам),
   его номер идёт в secDeleted, а на экране его нет. Работает и при загрузке (migrate), и при слиянии с облаком (mergeData). */
const LEGACY_KINDS=["career","english"];
function legacyIntake(d,s,aM,bM){ const k=s.kind;
  if(k==="career") s.career=ensureCareer(s.career); if(k==="english") s.english=ensureEnglish(s.english);
  d.legacyArchive=d.legacyArchive||{}; d.secDeleted=d.secDeleted||[];
  const have=d.legacyArchive[k];
  if(!have) d.legacyArchive[k]=JSON.parse(JSON.stringify(s)); else mergeSection(have,s,aM,bM);
  if(d.secDeleted.indexOf(s.id)<0) d.secDeleted.push(s.id); }
function archiveLegacy(d){ d.legacyArchive=d.legacyArchive||{};
  d.sections=d.sections.filter(s=>{ if(LEGACY_KINDS.indexOf(s.kind)<0) return true;
    legacyIntake(d,s,d._m||{},d._m||{}); if(d.active===s.id) d.active="overview"; return false; }); }
/* порядок левой панели как в макете; один раз, дальше порядок остаётся как есть */
function orderSections(d){ if(d.navOrder) return; d.navOrder=1;
  const rank=s=>s.id==="pj-analyst"?0:s.id==="pj-english"?1:s.id==="pj-ai"?2:s.id==="pj-ux"?3:s.id===NARC_ID?4:s.kind==="sport"?5:(s.legacyKey==="course"||/понедельн/i.test(s.name))?6:7;
  d.sections=d.sections.map((s,i)=>[rank(s),i,s]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]); }

Object.assign(window,{ planSection, seedPlans, orderSections, LEGACY_KINDS, legacyIntake, archiveLegacy });
