/* ========== API 基础配置 ========== */
const API_BASE = 'http://127.0.0.1:8080';

/* ========== 通用请求封装 ========== */
async function request(method, path, body, isFormData = false) {
    const opts = { method, headers: {} };
    if (body && !isFormData) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(body);
    } else if (body && isFormData) {
        opts.body = body; // FormData 自带 boundary
    }
    const res = await fetch(API_BASE + path, opts);
    const data = await res.json();
    if (data.code !== 200) throw new Error(data.message || '请求失败');
    return data.data;
}

const api = {
    // 导入服务
    uploadFile(fd)                     { return request('POST', '/api/import/upload', fd, true); },
    batchUpload(fd)                    { return request('POST', '/api/import/batch', fd, true); },
    importStatus(taskId)               { return request('GET', `/api/import/status/${taskId}`); },
    importResources(params)            { return request('GET', '/api/import/resources?' + new URLSearchParams(params)); },
    deleteResource(id)                 { return request('DELETE', `/api/import/resources/${id}`); },
    deleteByCourse(body)               { return request('POST', '/api/import/delete-by-course', body); },
    deleteByItem(body)                 { return request('POST', '/api/import/delete-by-item', body); },
    getStats()                         { return request('GET', '/api/import/stats'); },

    // 查询服务
    queryHistory(sid, limit)           { return request('GET', `/api/query/history/${sid}?limit=${limit||50}`); },
    clearHistory(sid)                  { return request('DELETE', `/api/query/history/${sid}`); },

    // 课程
    getCourses(params)                 { return request('GET', '/api/courses?' + new URLSearchParams(params)); },
    getCourseDetail(id)                { return request('GET', `/api/courses/${id}`); },
    createCourse(body)                 { return request('POST', '/api/courses', body); },
    updateCourse(id, body)             { return request('PUT', `/api/courses/${id}`, body); },
    deleteCourse(id)                   { return request('DELETE', `/api/courses/${id}`); },
};

/* ========== SSE 智能问答 ========== */
function createQuerySSE(query, sessionId, onEvent) {
    const params = new URLSearchParams({ query, is_stream: 'true' });
    if (sessionId) params.set('session_id', sessionId);
    const es = new EventSource(API_BASE + '/api/query/ask?' + params);
    const handlers = { progress:[], answer:[], sources:[], images:[], done:[], error:[] };
    ['progress','answer','sources','images','done','error'].forEach(evt => {
        es.addEventListener(evt, e => {
            const d = JSON.parse(e.data);
            (handlers[evt]||[]).forEach(fn => fn(d));
            if (onEvent) onEvent(evt, d);
        });
    });
    es.onerror = () => { (handlers.error||[]).forEach(fn => fn({message:'连接中断'})); es.close(); };
    return {
        on(evt, fn) { (handlers[evt]||[]).push(fn); return this; },
        close() { es.close(); }
    };
}

/* ========== SSE 导入进度 ========== */
function createImportSSE(taskId, onEvent) {
    const es = new EventSource(API_BASE + `/api/import/status-stream/${taskId}`);
    ['progress','complete','error'].forEach(evt => {
        es.addEventListener(evt, e => {
            const d = JSON.parse(e.data);
            if (onEvent) onEvent(evt, d);
            if (evt === 'complete' || evt === 'error') es.close();
        });
    });
    es.onerror = () => { if (onEvent) onEvent('error', {message:'连接中断'}); es.close(); };
    return { close() { es.close(); } };
}

/* ========== Toast 提示 ========== */
function showToast(msg, type = 'info', duration = 3000) {
    let c = document.querySelector('.toast-container');
    if (!c) { c = document.createElement('div'); c.className = 'toast-container'; document.body.appendChild(c); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, duration);
}

/* ========== 工具函数 ========== */
function formatSize(bytes) {
    if (!bytes) return '-';
    const u = ['B','KB','MB','GB'];
    let i = 0; let s = bytes;
    while (s >= 1024 && i < u.length - 1) { s /= 1024; i++; }
    return s.toFixed(i > 0 ? 1 : 0) + ' ' + u[i];
}
function formatTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    const pad = n => String(n).padStart(2,'0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function formatCost(ms) {
    if (!ms && ms !== 0) return '-';
    return ms >= 1000 ? (ms/1000).toFixed(1) + 's' : ms + 'ms';
}
function escapeHtml(s) {
    const d = document.createElement('div'); d.textContent = s; return d.innerHTML;
}
function generateId() {
    return 'SES_' + Date.now() + '_' + Math.random().toString(36).slice(2,8);
}
