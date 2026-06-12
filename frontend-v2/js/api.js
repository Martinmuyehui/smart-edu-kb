/* ===== API Config ===== */
const API = 'http://127.0.0.1:8080';

/* ===== Fetch Wrapper ===== */
async function req(method, path, body, isForm=false) {
    const o = {method, headers:{}};
    if (body && !isForm) { o.headers['Content-Type']='application/json'; o.body=JSON.stringify(body); }
    else if (body && isForm) { o.body=body; }
    const r = await fetch(API+path, o);
    const d = await r.json();
    if (d.code!==200) throw new Error(d.message||'请求失败');
    return d.data;
}

/* ===== API Methods ===== */
const api = {
    // 导入服务
    upload(fd)                { return req('POST','/api/import/upload',fd,true); },
    batch(fd)                 { return req('POST','/api/import/batch',fd,true); },
    status(tid)               { return req('GET',`/api/import/status/${tid}`); },
    resources(p)              { return req('GET','/api/import/resources?'+new URLSearchParams(p)); },
    delRes(id)                { return req('DELETE',`/api/import/resources/${id}`); },
    delByCourse(b)            { return req('POST','/api/import/delete-by-course',b); },
    delByItem(b)              { return req('POST','/api/import/delete-by-item',b); },
    stats()                   { return req('GET','/api/import/stats'); },
    // 查询服务
    history(sid,n)            { return req('GET',`/api/query/history/${sid}?limit=${n||50}`); },
    clearHist(sid)            { return req('DELETE',`/api/query/history/${sid}`); },
    // 课程
    courses(p)                { return req('GET','/api/courses?'+new URLSearchParams(p)); },
    course(id)                { return req('GET',`/api/courses/${id}`); },
    addCourse(b)              { return req('POST','/api/courses',b); },
    updCourse(id,b)           { return req('PUT',`/api/courses/${id}`,b); },
    delCourse(id)             { return req('DELETE',`/api/courses/${id}`); },
};

/* ===== SSE: 智能问答 ===== */
function sseQuery(q, sid, onEvt) {
    const p = new URLSearchParams({query:q, is_stream:'true'});
    if (sid) p.set('session_id', sid);
    const es = new EventSource(API+'/api/query/ask?'+p);
    const h = {};
    ['progress','answer','sources','images','done','error'].forEach(e=>{
        es.addEventListener(e, ev => { const d=JSON.parse(ev.data); (h[e]||[]).forEach(f=>f(d)); if(onEvt)onEvt(e,d); });
    });
    es.onerror = ()=>{ (h.error||[]).forEach(f=>f({message:'连接中断'})); es.close(); };
    return {
        on(e,fn){ (h[e]||(h[e]=[])).push(fn); return this; },
        close(){ es.close(); }
    };
}

/* ===== SSE: 导入进度 ===== */
function sseImport(tid, onEvt) {
    const es = new EventSource(API+`/api/import/status-stream/${tid}`);
    ['progress','complete','error'].forEach(e=>{
        es.addEventListener(e, ev => { const d=JSON.parse(ev.data); if(onEvt)onEvt(e,d); if(e==='complete'||e==='error')es.close(); });
    });
    es.onerror = ()=>{ if(onEvt)onEvt('error',{message:'连接中断'}); es.close(); };
    return { close(){ es.close(); } };
}

/* ===== Toast ===== */
function toast(msg, type='info', ms=3000) {
    let c=document.querySelector('.toast-box');
    if(!c){c=document.createElement('div');c.className='toast-box';document.body.appendChild(c);}
    const t=document.createElement('div');t.className='toast '+type;t.textContent=msg;
    c.appendChild(t);
    setTimeout(()=>{t.style.opacity='0';setTimeout(()=>t.remove(),300);},ms);
}

/* ===== Utils ===== */
function esc(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML;}
function fmtTime(iso){if(!iso)return'-';const d=new Date(iso),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;}
function fmtSize(b){if(!b)return'-';const u=['B','KB','MB','GB'];let i=0,s=b;while(s>=1024&&i<u.length-1){s/=1024;i++;}return s.toFixed(i>0?1:0)+' '+u[i];}
function fmtCost(ms){if(ms==null)return'-';return ms>=1000?(ms/1000).toFixed(1)+'s':ms+'ms';}
function uid(){return'SES_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);}
