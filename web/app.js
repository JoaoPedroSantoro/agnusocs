'use strict';
// Agnus — app (vanilla JS)

const VERSAO = 'v5';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const dataBR = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
const dataHoraBR = (s) => { if (!s) return ''; const d = new Date(s.replace(' ', 'T') + 'Z'); return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); };
const numBR = (n, casas) => (n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', casas != null ? { minimumFractionDigits: casas, maximumFractionDigits: casas } : { maximumFractionDigits: 3 }));
const iniciais = (nome) => String(nome || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const STATUS = { pendente: 'Sem número', lendo: 'Lendo…', lida: 'Nº conferido', erro: 'Sem número', manual: 'Nº digitado' };
const fmtNum = (n) => (n ? Number(n).toLocaleString('pt-BR') : '');
const PERMS = [
  ['registrar', 'Registrar ocorrências', 'Tirar fotos e enviar novas ocorrências'],
  ['ver_todos', 'Ver registros de todos', 'Sem isso, vê só o que ele mesmo registrou'],
  ['editar', 'Corrigir registros', 'Alterar número, itens e dados de qualquer registro'],
  ['excluir', 'Excluir registros', 'Apagar registros e fotos'],
  ['exportar', 'Exportar para Excel', 'Baixar planilhas por empresa e período'],
  ['cadastros', 'Gerenciar cadastros', 'Empresas, motoristas e tipos de ocorrência'],
];

// ---------- ícones (traço) ----------
const IC = {
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/>',
  casa: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  lista: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  baixar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  planilha: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  mais: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  predio: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  dir: '<path d="m9 18 6-6-6-6"/>',
  esq: '<path d="m15 18-6-6 6-6"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
  somar: '<path d="M12 5v14M5 12h14"/>',
  imagem: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  lixo: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
  lapis: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  brilho: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4M17 5h4"/>',
  ok: '<path d="M20 6 9 17l-5-5"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  caminhao: '<path d="M10 17h4V5H2v12h3M20 17h2v-3.3a1 1 0 0 0-.2-.6l-3.5-4.4a1 1 0 0 0-.8-.4H14v8.7"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  caixa: '<path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
  calendario: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  etiqueta: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  chave: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  filtro: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  atualizar: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
};
const ic = (nome, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[nome] || ''}</svg>`;

let eu = null;
let cad = null; // cadastros em cache

// ---------- API ----------
const token = () => localStorage.getItem('rn_token');
async function api(caminho, opcoes = {}) {
  const headers = { ...(opcoes.headers || {}) };
  if (token()) headers.authorization = `Bearer ${token()}`;
  let body = opcoes.body;
  if (body && !(body instanceof FormData)) { headers['content-type'] = 'application/json'; body = JSON.stringify(body); }
  let r;
  try {
    r = await fetch(caminho, { method: opcoes.method || (body ? 'POST' : 'GET'), headers, body });
  } catch {
    throw new Error('Sem conexão com a internet. Tente de novo.');
  }
  if (opcoes.bruto && r.ok) return r;
  let d = {};
  try { d = await r.json(); } catch { /* vazio */ }
  if (r.status === 401 && !caminho.endsWith('/login') && !caminho.endsWith('/setup')) {
    localStorage.removeItem('rn_token'); eu = null; location.hash = '#/login';
  }
  if (!r.ok) throw new Error(d.erro || `Erro ${r.status}`);
  return d;
}
const fotoCache = new Map();
async function urlFoto(id) {
  if (fotoCache.has(id)) return fotoCache.get(id);
  const p = api(`/api/fotos/${id}`, { bruto: true }).then(async (r) => URL.createObjectURL(await r.blob()));
  fotoCache.set(id, p);
  p.catch(() => fotoCache.delete(id));
  return p;
}
function carregarFotos(raiz = app) {
  $$('img[data-foto]', raiz).forEach(async (img) => {
    try { img.src = await urlFoto(Number(img.dataset.foto)); img.classList.add('carregada'); } catch { img.alt = 'erro'; }
  });
}

// ---------- interface ----------
let tAviso;
function aviso(msg, tipo = 'ok') {
  const el = $('#aviso');
  el.className = `aviso-${tipo}`;
  el.innerHTML = `${ic(tipo === 'erro' ? 'alerta' : 'ok')}<span>${esc(msg)}</span>`;
  requestAnimationFrame(() => el.classList.add('vis'));
  clearTimeout(tAviso); tAviso = setTimeout(() => el.classList.remove('vis'), 3500);
}
const dlg = $('#dlg');
function abrirDialogo(html, classe = '') { dlg.className = classe; dlg.innerHTML = html; dlg.showModal(); }
function fecharDialogo() { dlg.close(); dlg.innerHTML = ''; }
dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.dlg-fechar')) fecharDialogo(); });
function ampliar(src) {
  abrirDialogo(`<button class="dlg-fechar" aria-label="Fechar">${ic('fechar')}</button><img class="zoom" src="${esc(src)}" alt="Foto">`, 'dlg-foto');
}
function confirmar(msg, textoOk = 'Confirmar', perigo = false) {
  return new Promise((res) => {
    abrirDialogo(`<div class="dlg-corpo"><div class="dlg-icone ${perigo ? 'perigo' : ''}">${ic(perigo ? 'alerta' : 'info')}</div>
      <p class="dlg-texto">${esc(msg)}</p><div class="dlg-acoes">
      <button class="btn sec" data-r="0">Cancelar</button><button class="btn ${perigo ? 'perigo-cheio' : ''}" data-r="1">${esc(textoOk)}</button></div></div>`, 'dlg-pequeno');
    $$('[data-r]', dlg).forEach((b) => b.onclick = () => { fecharDialogo(); res(b.dataset.r === '1'); });
  });
}
async function ocupado(btn, fn) {
  const original = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${btn.dataset.ocupado || 'Aguarde…'}`;
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = original; }
}
function erroEm(el, e) { el.innerHTML = `<div class="erro">${ic('alerta')}<span>${esc(e.message || e)}</span></div>`; el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
const vazio = (icone, titulo, texto = '') => `<div class="vazio">${ic(icone)}<b>${titulo}</b>${texto ? `<p>${texto}</p>` : ''}</div>`;
const pill = (status) => `<span class="pill ${status}">${STATUS[status] || status}</span>`;

const ehAdmin = () => eu && eu.papel === 'admin';
const pode = (k) => ehAdmin() || (eu && eu.permissoes[k]);

// cabeçalho de cada tela
function topo({ titulo = '', voltar = null, marca = false, fechar = false } = {}) {
  const t = $('#topo');
  t.hidden = false;
  t.classList.toggle('topo-marca', marca);
  t.innerHTML = marca
    ? `<a href="#/" class="marca"><span class="marca-logo"><img src="/icon.svg" alt=""></span>Agnus</a>
       <a href="#/conta" class="avatar" aria-label="Minha conta">${esc(iniciais(eu.nome))}</a>`
    : `${voltar ? `<a href="${voltar}" class="topo-voltar" aria-label="${fechar ? 'Fechar' : 'Voltar'}">${ic(fechar ? 'fechar' : 'esq')}</a>` : '<span class="topo-espaco"></span>'}
       <h1 class="topo-titulo">${esc(titulo)}</h1><span class="topo-espaco"></span>`;
}
// barra de navegação inferior
function montarAbas(h) {
  const abas = [
    ['#/', 'casa', 'Início'],
    ['#/registros', 'lista', 'Registros'],
    pode('registrar') && ['#/novo', 'camera', 'Registrar', 'central'],
    pode('exportar') && ['#/exportar', 'baixar', 'Exportar'],
    ['#/mais', 'mais', 'Mais'],
  ].filter(Boolean);
  const ativa = (href) => (href === '#/' ? h === '#/' || h === '#' || h === '' : h.startsWith(href) || (href === '#/registros' && h.startsWith('#/r/'))
    || (href === '#/mais' && /^#\/(mais|cadastros|admin|conta)/.test(h)));
  $('#abas').innerHTML = abas.map(([href, icone, rotulo, extra]) =>
    `<a href="${href}" class="aba ${extra || ''} ${ativa(href) ? 'ativa' : ''}">${extra ? `<span class="aba-central">${ic(icone)}</span>` : ic(icone)}<span>${rotulo}</span></a>`).join('');
}

async function cadastros(forcar = false) {
  if (!cad || forcar) cad = await api('/api/cadastros');
  return cad;
}
const opcoesEmpresas = (sel, todas = false, soAtivas = true) =>
  (todas ? '<option value="">Todas as empresas</option>' : '<option value="">Escolha a empresa</option>') +
  cad.empresas.filter((e) => !soAtivas || e.ativo).map((e) => `<option value="${e.id}" ${String(sel) === String(e.id) ? 'selected' : ''}>${esc(e.nome)}</option>`).join('');

// ---------- rotas ----------
const rotas = [
  [/^#\/login$/, telaLogin],
  [/^#\/setup$/, telaSetup],
  [/^#\/?$/, telaInicio],
  [/^#\/novo$/, telaNovo],
  [/^#\/registros$/, telaRegistros],
  [/^#\/r\/(\d+)$/, telaRegistro],
  [/^#\/exportar$/, telaExportar],
  [/^#\/mais$/, telaMais],
  [/^#\/cadastros$/, telaCadastros],
  [/^#\/admin$/, telaUsuarios],
  [/^#\/admin\/u\/(novo|\d+)$/, telaUsuario],
  [/^#\/admin\/log$/, telaLog],
  [/^#\/conta$/, telaConta],
];

async function navegar() {
  const h = location.hash || '#/';
  if (!token()) {
    if (h !== '#/login' && h !== '#/setup') {
      try {
        const est = await api('/api/estado');
        location.hash = est.precisa_setup ? '#/setup' : '#/login';
      } catch { location.hash = '#/login'; }
      return;
    }
  } else if (!eu) {
    try { eu = (await api('/api/eu')).eu; } catch (e) { if (!token()) return navegar(); app.innerHTML = `<div class="erro">${esc(e.message)}</div>`; return; }
  }
  const publica = h === '#/login' || h === '#/setup';
  if (eu && publica) { location.hash = '#/'; return; }
  if (eu && eu.trocar_senha && h !== '#/conta') { location.hash = '#/conta'; return; }
  const inicio = h === '#/' || h === '#' || h === '';
  document.body.classList.toggle('fundo-verde', publica || inicio);
  document.body.classList.toggle('com-abas', !!eu && h !== '#/novo');
  $('#topo').hidden = publica;
  $('#abas').hidden = !eu || h === '#/novo';
  if (eu) montarAbas(h);
  for (const [re, fn] of rotas) {
    const m = h.match(re);
    if (m) {
      app.innerHTML = '<div class="carregando"><span class="spinner escuro"></span></div>';
      app.classList.remove('entrar'); void app.offsetWidth; app.classList.add('entrar');
      window.scrollTo(0, 0);
      try { await fn(...m.slice(1)); } catch (e) { app.innerHTML = `${vazio('alerta', 'Algo deu errado', esc(e.message))}<div class="centralizar"><a class="btn sec" href="#/">Voltar ao início</a></div>`; }
      return;
    }
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', navegar);

// ---------- login / setup ----------
const ICONE = {
  usuario: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v1.5h16V19c0-2.8-3.6-5-8-5Z"/></svg>',
  cadeado: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 9h-1V7a4 4 0 1 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Zm2 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"/></svg>',
  olho: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C6.5 5 2.7 9.1 1.5 12c1.2 2.9 5 7 10.5 7s9.3-4.1 10.5-7C21.3 9.1 17.5 5 12 5Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-2.2a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z"/></svg>',
  chave: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3a7 7 0 0 0-6.6 9.3L2 17.7V22h4.3l1-1v-2h2v-2h2l1.4-1.4A7 7 0 1 0 14 3Zm2.5 6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/></svg>',
  pessoa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm-4 9h8c0-1.7-1.8-3-4-3s-4 1.3-4 3Zm10-8v1.5h6V9h-6Zm0 3.5V14h5v-1.5h-5Z"/></svg>',
};
function campoBonito(id, rotulo, icone, tipo = 'text', extra = '') {
  const senha = tipo === 'password';
  return `<div class="campo-b">
    <span class="campo-ic">${ICONE[icone]}</span>
    <input id="${id}" type="${tipo}" placeholder=" " ${extra}>
    <label for="${id}">${rotulo}</label>
    ${senha ? `<button type="button" class="ver-senha" data-ver="${id}" aria-label="Mostrar senha">${ICONE.olho}</button>` : ''}
  </div>`;
}
function ligarVerSenha() {
  $$('[data-ver]').forEach((b) => b.onclick = () => {
    const i = $('#' + b.dataset.ver);
    const mostrar = i.type === 'password';
    i.type = mostrar ? 'text' : 'password';
    b.classList.toggle('ativo', mostrar);
    b.setAttribute('aria-label', mostrar ? 'Esconder senha' : 'Mostrar senha');
  });
}
const cabecalhoLogin = (titulo, sub) => `<div class="login-topo">
    <div class="login-logo"><img src="/icon.svg" alt=""></div>
    <h1>${titulo}</h1><p>${sub}</p></div>`;

function telaLogin() {
  app.innerHTML = `<div class="login-card">
    ${cabecalhoLogin('Agnus', 'Registro de ocorrências')}
    <form id="f" novalidate>
      ${campoBonito('u', 'Usuário', 'usuario', 'text', 'autocomplete="username" autocapitalize="none" spellcheck="false" required')}
      ${campoBonito('s', 'Senha', 'cadeado', 'password', 'autocomplete="current-password" required')}
      <div id="msg"></div>
      <button class="btn-login" data-ocupado="Entrando…">Entrar <span class="seta">→</span></button>
    </form>
    <p class="login-rodape">Esqueceu a senha? Peça ao administrador para redefinir.</p></div>`;
  ligarVerSenha();
  $('#u').focus();
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if (!$('#u').value.trim() || !$('#s').value) return erroEm($('#msg'), new Error('Preencha usuário e senha.'));
    const btn = $('button[data-ocupado]', e.target);
    await ocupado(btn, async () => {
      try {
        const d = await api('/api/login', { body: { usuario: $('#u').value, senha: $('#s').value } });
        localStorage.setItem('rn_token', d.token); eu = d.eu; cad = null;
        location.hash = '#/';
      } catch (err) {
        erroEm($('#msg'), err);
        $('.login-card').classList.remove('tremer'); void $('.login-card').offsetWidth; $('.login-card').classList.add('tremer');
      }
    });
  };
}

function telaSetup() {
  app.innerHTML = `<div class="login-card">
    ${cabecalhoLogin('Criar administrador', 'Primeiro acesso: esta conta terá acesso total')}
    <form id="f">
      ${campoBonito('c', 'Código de ativação', 'chave', 'text', 'required autocomplete="off" autocapitalize="characters"')}
      ${campoBonito('n', 'Seu nome', 'pessoa', 'text', 'required autocomplete="name"')}
      ${campoBonito('u', 'Usuário (para entrar)', 'usuario', 'text', 'required autocapitalize="none" autocomplete="username"')}
      ${campoBonito('s', 'Senha (mín. 6)', 'cadeado', 'password', 'required minlength="6" autocomplete="new-password"')}
      ${campoBonito('s2', 'Repita a senha', 'cadeado', 'password', 'required autocomplete="new-password"')}
      <div id="msg"></div>
      <button class="btn-login" data-ocupado="Criando…">Criar e entrar <span class="seta">→</span></button>
    </form></div>`;
  ligarVerSenha();
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if ($('#s').value !== $('#s2').value) return erroEm($('#msg'), new Error('As senhas não são iguais.'));
    await ocupado($('button[data-ocupado]', e.target), async () => {
      try {
        const d = await api('/api/setup', { body: { codigo: $('#c').value.trim(), nome: $('#n').value, usuario: $('#u').value, senha: $('#s').value } });
        localStorage.setItem('rn_token', d.token); eu = d.eu;
        location.hash = '#/cadastros';
        aviso('Administrador criado. Cadastre as empresas para começar.');
      } catch (err) { erroEm($('#msg'), err); }
    });
  };
}

// ---------- início ----------
function cartaoRegistro(r) {
  return `<a class="reg" href="#/r/${r.id}">
    <span class="reg-capa">${r.foto_capa ? `<img data-foto="${r.foto_capa}" alt="">` : ic('lista')}</span>
    <span class="reg-info">
      <span class="reg-l1"><b>${r.numero_nota ? `NF ${esc(r.numero_nota)}` : 'Sem número'}</b>${pill(r.leitura_status)}</span>
      <span class="reg-l2">${ic('predio')}<span class="trunc">${esc(r.empresa_nome)} <i>·</i> ${esc(r.motivo_texto)}</span></span>
      <span class="reg-l3">${ic('caminhao')}<span class="trunc">${esc(r.motorista_nome)}${r.placa ? ` <i>·</i> ${esc(formatarPlaca(r.placa))}` : ''}</span><span class="reg-data">${dataBR(r.data).slice(0, 5)}</span></span>
    </span>
    ${ic('dir', 'reg-seta')}
  </a>`;
}
async function telaInicio() {
  topo({ marca: true });
  await cadastros();
  const d = await api('/api/registros?limite=5');
  const semEmpresas = !cad.empresas.length;
  const dataExtenso = (() => { const s = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); })();
  const opcao = (href, icone, titulo, sub, extra = '') => `<a class="opcao ${extra}" href="${href}">
    <span class="opcao-icone">${ic(icone)}</span><span class="opcao-texto"><b>${titulo}</b><small>${sub}</small></span>${ic('dir', 'opcao-seta')}</a>`;
  app.innerHTML = `<section class="hero">
    <p class="hero-data">${dataExtenso}</p>
    <p class="hero-ola">Olá, ${esc(eu.nome.split(' ')[0])}</p>
    <h1 class="hero-titulo">O que você quer fazer?</h1>
    ${semEmpresas ? `<div class="alerta">${ic('info')}<span>Nenhuma empresa cadastrada ainda. ${pode('cadastros') ? '<a href="#/cadastros">Cadastrar agora</a>' : 'Peça ao administrador.'}</span></div>` : ''}
    <div class="opcoes">
      ${pode('registrar') ? opcao('#/novo', 'camera', 'Registrar ocorrência', 'Tire foto da nota e dos itens deixados', 'principal') : ''}
      ${pode('exportar') ? opcao('#/exportar', 'planilha', 'Exportar dados', 'Planilha Excel por empresa e período') : ''}
      ${opcao('#/registros', 'lista', 'Ver registros', pode('ver_todos') ? 'Todas as ocorrências registradas' : 'As ocorrências que você registrou')}
    </div>
    ${!pode('registrar') && !pode('exportar') && !ehAdmin() ? '<p class="hero-nota">Sua conta ainda não tem permissões liberadas. Fale com o administrador.</p>' : ''}
  </section>
  <section class="folha">
    <div class="folha-cab"><h2>Últimos registros</h2>${d.registros.length ? '<a href="#/registros">Ver todos</a>' : ''}</div>
    ${d.registros.length ? `<div class="lista">${d.registros.map(cartaoRegistro).join('')}</div>` : vazio('lista', 'Nenhum registro ainda', pode('registrar') ? 'Toque em "Registrar ocorrência" para começar.' : '')}
  </section>`;
  carregarFotos();
}

// ---------- fotos: compressão e leitura do código de barras ----------
async function carregarImagem(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
async function comprimir(arquivo, lado = 1600, qualidade = 0.78) {
  const img = await carregarImagem(arquivo);
  let w = img.naturalWidth, h = img.naturalHeight;
  const k = Math.min(1, lado / Math.max(w, h));
  w = Math.round(w * k); h = Math.round(h * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  let q = qualidade, blob;
  do {
    blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    q -= 0.12;
  } while (blob.size > 1_400_000 && q > 0.3);
  return blob;
}

function chaveValida(ch) {
  if (!/^\d{44}$/.test(ch)) return false;
  let soma = 0, peso = 2;
  for (let i = 42; i >= 0; i--) { soma += Number(ch[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
  const resto = soma % 11;
  return (resto < 2 ? 0 : 11 - resto) === Number(ch[43]);
}
const numeroDaChave = (ch) => String(Number(ch.slice(25, 34)));
let zxingPromessa;
function carregarZXing() {
  zxingPromessa ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
    s.onload = () => res(window.ZXing); s.onerror = () => { zxingPromessa = null; rej(new Error('zxing')); };
    document.head.appendChild(s);
  });
  return zxingPromessa;
}
// Procura a chave de acesso (44 dígitos) no código de barras do DANFE.
async function lerChave(arquivo) {
  try {
    const img = await carregarImagem(arquivo);
    if ('BarcodeDetector' in window) {
      try {
        const det = new BarcodeDetector({ formats: ['code_128', 'itf', 'qr_code'] });
        for (const b of await det.detect(img)) {
          const d = (b.rawValue || '').replace(/\D/g, '');
          const m = d.match(/\d{44}/);
          if (m && chaveValida(m[0])) return m[0];
        }
      } catch { /* tenta zxing */ }
    }
    const ZX = await carregarZXing();
    const dicas = new Map([[ZX.DecodeHintType.POSSIBLE_FORMATS, [ZX.BarcodeFormat.CODE_128, ZX.BarcodeFormat.ITF, ZX.BarcodeFormat.QR_CODE]], [ZX.DecodeHintType.TRY_HARDER, true]]);
    const leitor = new ZX.BrowserMultiFormatReader(dicas);
    for (const giro of [0, 90]) {
      try {
        const c = document.createElement('canvas');
        const lado = 2000, k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
        const w = img.naturalWidth * k, h = img.naturalHeight * k;
        c.width = giro ? h : w; c.height = giro ? w : h;
        const ctx = c.getContext('2d');
        if (giro) { ctx.translate(h, 0); ctx.rotate(Math.PI / 2); }
        ctx.drawImage(img, 0, 0, w, h);
        const r = await leitor.decodeFromImageUrl(c.toDataURL('image/jpeg', 0.9));
        const m = (r.getText() || '').replace(/\D/g, '').match(/\d{44}/);
        if (m && chaveValida(m[0])) return m[0];
      } catch { /* não achou */ }
    }
  } catch { /* sem leitura */ }
  return null;
}

function seletorFotos(rotulo, nome, dica, icone, obrigatorio) {
  return `<div class="cartao bloco-foto" data-grupo="${nome}">
    <div class="bloco-cab"><span class="bloco-ic">${ic(icone)}</span><div><h3>${rotulo}${obrigatorio ? ' <span class="obrig">obrigatória</span>' : ''}</h3><p>${dica}</p></div></div>
    <div class="grade-fotos" id="mini-${nome}"></div>
    <div class="foto-botoes">
      <label class="tile-foto">${ic('camera')}<b>Tirar foto</b><input type="file" accept="image/*" capture="environment" hidden data-add="${nome}"></label>
      <label class="tile-foto sec">${ic('imagem')}<b>Galeria</b><input type="file" accept="image/*" multiple hidden data-add="${nome}"></label>
    </div></div>`;
}

// ---------- novo registro (passo 1: fotos · passo 2: o que aconteceu) ----------
const normNome = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const limparPlaca = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const placaValida = (p) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p);
const formatarPlaca = (p) => (p && /^[A-Z]{3}\d{4}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p || '');

// imagem em resolução maior só para a leitura do número (não é guardada)
const paraLeitura = (arq) => comprimir(arq, 2200, 0.9);

// pede o número digitado duas vezes (para não errar)
function digitarNumero(atual = '') {
  return new Promise((res) => {
    abrirDialogo(`${dlgCabecalho('Digitar número da nota')}<form id="fn" class="dlg-corpo">
      <p class="pequeno" style="margin-top:0">Confira na nota e digite só os números (sem os zeros da frente).</p>
      <label for="n1">Número da nota</label><input id="n1" inputmode="numeric" autocomplete="off" maxlength="12" value="${esc(atual)}" class="num-grande">
      <label for="n2">Digite de novo para conferir</label><input id="n2" inputmode="numeric" autocomplete="off" maxlength="12" class="num-grande">
      <div id="n-msg"></div>
      <div class="dlg-acoes"><button type="button" class="btn sec" id="n-canc">Cancelar</button><button class="btn">Confirmar</button></div></form>`, 'dlg-form');
    $('#n1').focus();
    $('#n-canc').onclick = () => { fecharDialogo(); res(null); };
    $('#fn').onsubmit = (e) => {
      e.preventDefault();
      const a = $('#n1').value.replace(/\D/g, '').replace(/^0+/, ''), b = $('#n2').value.replace(/\D/g, '').replace(/^0+/, '');
      if (!a || a.length > 9) return erroEm($('#n-msg'), new Error('Digite um número de nota válido (até 9 dígitos).'));
      if (a !== b) return erroEm($('#n-msg'), new Error('Os dois números não são iguais. Confira e digite de novo.'));
      fecharDialogo(); res(a);
    };
  });
}

async function telaNovo() {
  if (!pode('registrar')) throw new Error('Você não tem permissão para registrar ocorrências.');
  topo({ titulo: 'Nova ocorrência', voltar: '#/', fechar: true });
  await cadastros(true);
  const ativas = cad.empresas.filter((e) => e.ativo);
  const ultimaEmpresa = localStorage.getItem('rn_ultima_empresa') || (ativas.length === 1 ? String(ativas[0].id) : '');
  const fotos = { nota: [], item: [] };
  // número da nota: { numero, fonte: 'chave'|'dupla'|'manual', chave }
  let nota = null;
  let estadoLeitura = 'vazio'; // vazio | lendo | ok | falhou
  let msgFalha = '';
  const fila = [];
  let lendoAgora = false;
  let motoristaAtual = null;

  app.innerHTML = `<form id="f" class="fluxo">
    <div class="passos-barra"><div class="passo-item ativo" id="pb1"><span>1</span>Foto da nota</div><div class="passo-linha"></div><div class="passo-item" id="pb2"><span>2</span>Detalhes</div></div>
    <section id="passo1">
      ${seletorFotos('Foto da nota', 'nota', 'De frente, com boa luz, sem reflexo e com o <b>número da nota</b> bem nítido.', 'lista', true)}
      <div id="numeroPainel"></div>
      ${seletorFotos('Fotos dos itens', 'item', 'Fotografe os produtos que o motorista deixou.', 'caixa', false)}
      <div id="msg1"></div>
      <div class="rodape-fixo"><button type="button" class="btn grande" id="continuar" disabled>Continuar ${ic('dir')}</button>
      <p class="rodape-dica" id="dicaFoto">Tire a foto da nota para continuar</p></div>
    </section>

    <section id="passo2" hidden>
      <div class="resumo-nota" id="resumoNota"></div>
      <div class="cartao">
        <h3 class="sec-titulo">${ic('etiqueta')} O que aconteceu?</h3>
        <label for="emp">Empresa</label><select id="emp" required>${opcoesEmpresas(ultimaEmpresa)}</select>
        <label>Ocorrência</label>
        <div class="chips" id="chipsMotivo">
          ${cad.motivos.filter((m) => m.ativo).map((m) => `<label class="chip"><input type="radio" name="motivo" value="${m.id}" required><span>${esc(m.nome)}</span></label>`).join('')}
          <label class="chip"><input type="radio" name="motivo" value="outro"><span>Outro…</span></label>
        </div>
        <input id="motivoTxt" placeholder="Qual foi a ocorrência?" class="mt8" hidden maxlength="200">
        <label for="obs">Descrição <span class="opcional">opcional</span></label>
        <textarea id="obs" maxlength="1000" placeholder="Ex.: 3 caixas chegaram amassadas e o cliente recusou"></textarea>
        <label for="data">Data</label><input id="data" type="date" value="${hoje()}" max="${hoje()}" required>
      </div>
      <div class="cartao">
        <h3 class="sec-titulo">${ic('caminhao')} Motorista</h3>
        <label for="mot">Nome ou placa</label>
        <div class="input-ic">${ic('busca')}<input id="mot" list="lista-mot" required autocomplete="off" placeholder="Digite o nome ou a placa"></div>
        <datalist id="lista-mot"></datalist>
        <div id="motInfo"></div>
        <div id="placaBox" hidden>
          <label for="placa">Placa do veículo</label>
          <input id="placa" class="placa" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="ABC1D23">
        </div>
      </div>
      <div id="msg"></div>
      <div class="rodape-fixo duplo"><button type="button" class="btn sec" id="voltar">${ic('esq')} Voltar</button>
        <button class="btn grande" data-ocupado="Enviando…">${ic('ok')} Registrar</button></div>
    </section>
  </form>`;

  // ---- painel do número da nota ----
  const FONTE = { chave: 'Confirmado pelo código de barras', dupla: 'Conferido por duas leituras independentes', manual: 'Digitado e conferido por você' };
  function desenharNumero() {
    const p = $('#numeroPainel');
    if (estadoLeitura === 'lendo') {
      p.innerHTML = `<div class="num-painel lendo"><span class="spinner escuro"></span><div><b>Lendo o número da nota…</b><span>Conferindo duas vezes para não errar. Leva alguns segundos.</span></div></div>`;
    } else if (estadoLeitura === 'ok' && nota) {
      p.innerHTML = `<div class="num-painel ok">
        <div class="num-topo">${ic('ok')}<span>Número da nota</span></div>
        <div class="num-valor">${fmtNum(nota.numero)}</div>
        <div class="num-fonte">${FONTE[nota.fonte]}</div>
        <div class="num-acoes"><button type="button" class="link" id="numErrado">Está errado? Corrigir</button></div></div>`;
      $('#numErrado').onclick = corrigirManual;
    } else if (estadoLeitura === 'falhou') {
      p.innerHTML = `<div class="num-painel falhou">
        <div class="num-topo">${ic('alerta')}<span>Número não confirmado</span></div>
        <p>${esc(msgFalha)}</p>
        <div class="num-botoes">
          <label class="btn">${ic('camera')} Nova foto<input type="file" accept="image/*" capture="environment" hidden data-add="nota"></label>
          <button type="button" class="btn sec" id="numDigitar">Digitar o número</button></div></div>`;
      ligarAdicionar($('#numeroPainel'));
      $('#numDigitar').onclick = corrigirManual;
    } else {
      p.innerHTML = '';
    }
    atualizarContinuar();
  }
  async function corrigirManual() {
    const n = await digitarNumero(nota?.fonte === 'manual' ? nota.numero : '');
    if (!n) return;
    nota = { numero: n, fonte: 'manual', chave: null };
    estadoLeitura = 'ok'; desenharNumero();
  }
  function empresaPelaChave(ch) {
    const emp = cad.empresas.find((e) => e.cnpj && e.cnpj === ch.slice(6, 20) && e.ativo);
    if (emp) { $('#emp').value = emp.id; atualizarMotoristas(); }
  }
  async function processarFila() {
    if (lendoAgora) return;
    lendoAgora = true;
    while (fila.length && !(nota && estadoLeitura === 'ok')) {
      const arq = fila.shift();
      estadoLeitura = 'lendo'; desenharNumero();
      try {
        // 1º: código de barras no próprio celular (chave com dígito verificador = certeza)
        const ch = await lerChave(arq);
        if (ch) {
          nota = { numero: numeroDaChave(ch), fonte: 'chave', chave: ch };
          empresaPelaChave(ch);
        } else {
          // 2º: duas leituras independentes no servidor
          const fd = new FormData();
          fd.append('foto', await paraLeitura(arq), 'nota.jpg');
          const r = await api('/api/ler-numero', { body: fd });
          if (r.ok) {
            nota = { numero: r.numero, fonte: r.fonte, chave: r.chave || null };
            if (r.chave) empresaPelaChave(r.chave);
          } else { msgFalha = r.erro; }
        }
      } catch (e) { msgFalha = e.message; }
      estadoLeitura = nota ? 'ok' : 'falhou';
      desenharNumero();
    }
    lendoAgora = false;
  }

  // ---- passo 1: fotos ----
  function atualizarContinuar() {
    const pronto = fotos.nota.length && nota && estadoLeitura === 'ok';
    $('#continuar').disabled = !pronto;
    $('#dicaFoto').hidden = !!pronto;
    $('#dicaFoto').textContent = !fotos.nota.length ? 'Tire a foto da nota para continuar'
      : estadoLeitura === 'lendo' ? 'Aguarde a leitura do número…' : 'Falta confirmar o número da nota';
  }
  const desenhar = (tipo) => {
    $(`#mini-${tipo}`).innerHTML = fotos[tipo].map((f, i) => `<div class="miniatura"><img src="${f.url}" alt="" class="carregada"><button type="button" data-del="${i}" aria-label="Remover foto">${ic('fechar')}</button></div>`).join('');
    $$(`#mini-${tipo} [data-del]`).forEach((b) => b.onclick = () => {
      URL.revokeObjectURL(fotos[tipo][b.dataset.del].url); fotos[tipo].splice(b.dataset.del, 1); desenhar(tipo);
      if (tipo === 'nota' && !fotos.nota.length) { nota = null; estadoLeitura = 'vazio'; fila.length = 0; desenharNumero(); }
    });
    $$(`#mini-${tipo} img`).forEach((im) => im.onclick = () => ampliar(im.src));
    atualizarContinuar();
  };
  function ligarAdicionar(raiz) {
    $$('[data-add]', raiz).forEach((inp) => inp.onchange = async () => {
      const tipo = inp.dataset.add;
      const arquivos = [...inp.files]; inp.value = '';
      for (const arq of arquivos) {
        if (fotos.nota.length + fotos.item.length >= 12) { aviso('Máximo de 12 fotos por registro.', 'erro'); break; }
        try {
          const blob = await comprimir(arq);
          fotos[tipo].push({ blob, url: URL.createObjectURL(blob) });
          desenhar(tipo);
          if (tipo === 'nota' && !(nota && estadoLeitura === 'ok')) { fila.push(arq); processarFila(); }
        } catch { aviso('Não consegui abrir essa imagem.', 'erro'); }
      }
    });
  }
  ligarAdicionar($('#passo1'));

  const irPasso = (n) => {
    $('#passo1').hidden = n !== 1; $('#passo2').hidden = n !== 2;
    $('#pb2').classList.toggle('ativo', n === 2); $('#pb1').classList.toggle('feito', n === 2);
    if (n === 2) {
      $('#resumoNota').innerHTML = `<div class="resumo-fotos">${[...fotos.nota, ...fotos.item].slice(0, 3).map((f) => `<img src="${f.url}" alt="">`).join('')}</div>
        <div class="resumo-txt"><small>Nota</small><b>${fmtNum(nota.numero)}</b><span>${ic('ok')} ${nota.fonte === 'manual' ? 'digitado' : 'conferido'} · ${fotos.nota.length + fotos.item.length} foto(s)</span></div>`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('#continuar').onclick = () => irPasso(2);
  $('#voltar').onclick = () => irPasso(1);

  // ---- passo 2: ocorrência e motorista ----
  $$('input[name=motivo]').forEach((r) => r.onchange = () => {
    const o = $('input[name=motivo]:checked')?.value === 'outro';
    $('#motivoTxt').hidden = !o; $('#motivoTxt').required = o;
    if (o) $('#motivoTxt').focus();
  });
  const motoristasDaEmpresa = () => {
    const emp = Number($('#emp').value);
    return cad.motoristas.filter((m) => m.ativo && (!m.empresa_id || m.empresa_id === emp));
  };
  function atualizarMotoristas() {
    $('#lista-mot').innerHTML = motoristasDaEmpresa()
      .map((m) => `<option value="${esc(m.nome)}" label="${esc(formatarPlaca(m.placa))}">`).join('');
    conferirMotorista();
  }
  function conferirMotorista() {
    const valor = $('#mot').value;
    const n = normNome(valor);
    const lista = motoristasDaEmpresa();
    const pl = limparPlaca(valor);
    if (placaValida(pl)) {
      const porPlaca = lista.find((m) => m.placa === pl) || cad.motoristas.find((m) => m.placa === pl);
      if (porPlaca) { $('#mot').value = porPlaca.nome; return conferirMotorista(); }
    }
    motoristaAtual = lista.find((m) => normNome(m.nome) === n) || null;
    const deOutraEmpresa = !motoristaAtual && cad.motoristas.find((m) => normNome(m.nome) === n && m.placa);
    if (!n || n.length < 3) {
      $('#motInfo').innerHTML = ''; $('#placaBox').hidden = true; $('#placa').required = false; return;
    }
    if (motoristaAtual && motoristaAtual.placa) {
      $('#motInfo').innerHTML = `<div class="motorista-card">${ic('ok')}<div><b>${esc(motoristaAtual.nome)}</b><span>Placa <span class="placa-tag">${esc(formatarPlaca(motoristaAtual.placa))}</span></span></div><button type="button" class="link" id="trocarPlaca">Trocar placa</button></div>`;
      $('#placaBox').hidden = true; $('#placa').required = false; $('#placa').value = '';
      $('#trocarPlaca').onclick = () => { $('#placaBox').hidden = false; $('#placa').required = true; $('#placa').focus(); };
    } else {
      $('#motInfo').innerHTML = `<div class="motorista-novo">${ic('info')}<span>${motoristaAtual ? 'Este motorista ainda não tem placa. Informe para as próximas vezes.' : '<b>Motorista novo.</b> Informe a placa: das próximas vezes ela já vem preenchida.'}</span></div>`;
      $('#placaBox').hidden = false; $('#placa').required = true;
      if (deOutraEmpresa && !$('#placa').value) $('#placa').value = formatarPlaca(deOutraEmpresa.placa);
    }
  }
  $('#emp').onchange = () => { atualizarMotoristas(); localStorage.setItem('rn_ultima_empresa', $('#emp').value); };
  $('#mot').addEventListener('input', conferirMotorista);
  $('#mot').addEventListener('change', conferirMotorista);
  $('#placa').addEventListener('input', () => { $('#placa').value = $('#placa').value.toUpperCase(); });
  atualizarMotoristas();

  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if (!fotos.nota.length || !nota) { irPasso(1); return erroEm($('#msg1'), new Error('Falta a foto da nota com o número confirmado.')); }
    if (!$('#emp').value) return erroEm($('#msg'), new Error('Escolha a empresa.'));
    const motivo = $('input[name=motivo]:checked')?.value;
    if (!motivo) return erroEm($('#msg'), new Error('Escolha a ocorrência.'));
    if (motivo === 'outro' && !$('#motivoTxt').value.trim()) return erroEm($('#msg'), new Error('Descreva qual foi a ocorrência.'));
    if (!$('#mot').value.trim()) return erroEm($('#msg'), new Error('Informe o motorista.'));
    const placa = limparPlaca($('#placa').value);
    if (!$('#placaBox').hidden && !placaValida(placa)) return erroEm($('#msg'), new Error('Placa inválida. Use o formato ABC1234 ou ABC1D23.'));
    const btn = $('button[data-ocupado]', e.target);
    await ocupado(btn, async () => {
      try {
        const fd = new FormData();
        fd.append('dados', JSON.stringify({
          empresa_id: Number($('#emp').value), motorista: $('#mot').value.trim(), placa: $('#placaBox').hidden ? '' : placa,
          motivo_id: motivo === 'outro' ? null : Number(motivo), motivo_texto: motivo === 'outro' ? $('#motivoTxt').value : '',
          data: $('#data').value, numero_nota: nota.numero, numero_fonte: nota.fonte, observacao: $('#obs').value, chave_acesso: nota.chave,
        }));
        fotos.nota.forEach((f, i) => fd.append('fotos_nota', f.blob, `nota-${i + 1}.jpg`));
        fotos.item.forEach((f, i) => fd.append('fotos_item', f.blob, `item-${i + 1}.jpg`));
        const r = await api('/api/registros', { body: fd });
        localStorage.setItem('rn_ultima_empresa', $('#emp').value);
        cad = null;
        location.hash = `#/r/${r.id}`;
        aviso(`Ocorrência da nota ${fmtNum(nota.numero)} registrada!`);
      } catch (err) { erroEm($('#msg'), err); }
    });
  };
}

// ---------- detalhe do registro ----------
async function telaRegistro(id) {
  topo({ titulo: 'Ocorrência', voltar: '#/registros' });
  const [{ registro: r, fotos }] = await Promise.all([api(`/api/registros/${id}`), cadastros()]);
  const podeEditar = pode('editar') || (r.criado_por === eu.id && (Date.now() - new Date(r.criado_em.replace(' ', 'T') + 'Z')) < 86400_000);
  const linha = (icone, rotulo, valor) => (valor ? `<div class="dado">${ic(icone)}<span class="dado-rot">${rotulo}</span><span class="dado-val">${valor}</span></div>` : '');
  app.innerHTML = `
    <div class="cabeca-reg">
      <div><p class="sobre">${esc(r.empresa_nome)}</p><h2>${r.numero_nota ? `Nota ${fmtNum(r.numero_nota)}` : 'Nota sem número'}</h2></div>
      ${pill(r.numero_nota ? r.leitura_status : 'erro')}
    </div>
    ${!r.numero_nota ? `<div class="erro">${ic('alerta')}<span>${esc(r.leitura_erro || 'O número desta nota ainda não foi confirmado.')}</span></div>` : ''}

    <div class="galeria">${fotos.map((f) => `<div class="miniatura grande"><img data-foto="${f.id}" alt="">
      <span class="tipo">${f.tipo === 'nota' ? 'Nota' : 'Item'}</span>
      ${podeEditar ? `<button type="button" data-delfoto="${f.id}" aria-label="Apagar foto">${ic('fechar')}</button>` : ''}</div>`).join('')}
      ${podeEditar ? `<label class="miniatura grande add">${ic('somar')}<span>Nota</span><input type="file" accept="image/*" multiple hidden data-mais="nota"></label>
      <label class="miniatura grande add">${ic('somar')}<span>Item</span><input type="file" accept="image/*" multiple hidden data-mais="item"></label>` : ''}
    </div>

    <div class="cartao dados">
      ${linha('lista', 'Nº da nota', r.numero_nota ? `${fmtNum(r.numero_nota)}${r.serie ? ` <small>série ${esc(r.serie)}</small>` : ''}` : '—')}
      ${linha('etiqueta', 'Ocorrência', esc(r.motivo_texto))}
      ${linha('caminhao', 'Motorista', `${esc(r.motorista_nome)}${r.placa ? ` <span class="placa-tag">${esc(formatarPlaca(r.placa))}</span>` : ''}`)}
      ${linha('calendario', 'Data', dataBR(r.data))}
      ${r.chave_acesso ? linha('chave', 'Chave', `<span class="chave-lida">${esc(r.chave_acesso.replace(/(\d{4})/g, '$1 '))}</span>`) : ''}
      ${linha('info', 'Descrição', esc(r.observacao || ''))}
      ${linha('usuario', 'Registrado', `${esc(r.criado_por_nome)} <small>${dataHoraBR(r.criado_em)}</small>`)}
      ${podeEditar ? `<div class="acoes-grade">
        <button class="btn sec" id="btnEditar">${ic('lapis')} Corrigir dados</button>
        <button class="btn sec" id="btnLer" data-ocupado="Lendo…">${ic('brilho')} ${r.numero_nota ? 'Conferir número' : 'Ler número'}</button></div>` : ''}
    </div>
    ${pode('excluir') ? `<button class="btn-texto perigo" id="btnExcluir">${ic('lixo')} Excluir este registro</button>` : ''}`;
  carregarFotos();
  $$('.galeria img').forEach((im) => im.onclick = () => im.src && ampliar(im.src));
  $$('[data-delfoto]').forEach((b) => b.onclick = async () => {
    if (!await confirmar('Apagar esta foto?', 'Apagar', true)) return;
    try { await api(`/api/fotos/${b.dataset.delfoto}`, { method: 'DELETE' }); telaRegistro(id); } catch (e) { aviso(e.message, 'erro'); }
  });
  $$('[data-mais]').forEach((inp) => inp.onchange = async () => {
    const fd = new FormData();
    for (const arq of inp.files) fd.append(`fotos_${inp.dataset.mais}`, await comprimir(arq), 'foto.jpg');
    try { await api(`/api/registros/${id}/fotos`, { body: fd }); aviso('Foto adicionada.'); telaRegistro(id); } catch (e) { aviso(e.message, 'erro'); }
  });
  $('#btnEditar') && ($('#btnEditar').onclick = () => editarDados(r));
  $('#btnLer') && ($('#btnLer').onclick = (e) => ocupado(e.currentTarget, async () => {
    try {
      const x = await api(`/api/registros/${id}/ler`, { method: 'POST' });
      if (!x.ok) { aviso(x.erro, 'erro'); return telaRegistro(id); }
      if (x.salvo) { aviso(`Número ${fmtNum(x.numero)} confirmado e salvo.`); return telaRegistro(id); }
      if (x.numero === x.atual) { aviso(`Conferido: o número ${fmtNum(x.numero)} está certo.`); return; }
      if (await confirmar(`A leitura encontrou o número ${fmtNum(x.numero)}, mas o registro está com ${fmtNum(x.atual)}. Trocar para ${fmtNum(x.numero)}?`, 'Trocar')) {
        await api(`/api/registros/${id}`, { method: 'PUT', body: { numero_nota: x.numero, numero_fonte: 'dupla' } });
        aviso('Número corrigido.'); telaRegistro(id);
      }
    } catch (err) { aviso(err.message, 'erro'); }
  }));
  $('#btnExcluir') && ($('#btnExcluir').onclick = async () => {
    if (!await confirmar('Excluir este registro e todas as fotos? Não dá para desfazer.', 'Excluir', true)) return;
    try { await api(`/api/registros/${id}`, { method: 'DELETE' }); aviso('Registro excluído.'); location.hash = '#/registros'; } catch (e) { aviso(e.message, 'erro'); }
  });
}

function dlgCabecalho(titulo) {
  return `<div class="dlg-cab"><h2>${titulo}</h2><button type="button" class="icone-btn dlg-fechar" aria-label="Fechar">${ic('fechar')}</button></div>`;
}
function editarDados(r) {
  const motivoAtual = cad.motivos.find((m) => m.id === r.motivo_id);
  abrirDialogo(`${dlgCabecalho('Corrigir dados')}<form id="fe" class="dlg-corpo">
      <label>Empresa</label><select id="e-emp">${opcoesEmpresas(r.empresa_id, false, false)}</select>
      <div class="grade2"><div><label>Motorista</label><input id="e-mot" value="${esc(r.motorista_nome)}" required></div>
        <div><label>Placa</label><input id="e-placa" class="placa" value="${esc(formatarPlaca(r.placa || ''))}" maxlength="8"></div></div>
      <label>Ocorrência</label><select id="e-motivo">${cad.motivos.map((m) => `<option value="${m.id}" ${m.id === r.motivo_id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}<option value="outro" ${!motivoAtual ? 'selected' : ''}>Outro…</option></select>
      <input id="e-motivoTxt" class="mt8" value="${!motivoAtual ? esc(r.motivo_texto) : ''}" placeholder="Descreva a ocorrência" ${motivoAtual ? 'hidden' : ''}>
      <div class="grade2">
        <div><label>Data</label><input id="e-data" type="date" value="${r.data}" required></div>
        <div><label>Nº da nota</label><input id="e-num" inputmode="numeric" value="${esc(r.numero_nota || '')}"></div>
        <div><label>Série</label><input id="e-serie" value="${esc(r.serie || '')}"></div>
        <div><label>Emissão</label><input id="e-emissao" type="date" value="${esc(r.data_emissao || '')}"></div>
      </div>
      <label>Emitente</label><input id="e-emitente" value="${esc(r.emitente || '')}">
      <label>Chave de acesso <span class="opcional">44 dígitos</span></label><input id="e-chave" inputmode="numeric" value="${esc(r.chave_acesso || '')}">
      <label>Descrição</label><textarea id="e-obs">${esc(r.observacao || '')}</textarea>
      <div id="e-msg"></div>
      <div class="dlg-acoes"><button type="button" class="btn sec" id="e-canc">Cancelar</button><button class="btn" data-ocupado="Salvando…">Salvar</button></div>
    </form>`, 'dlg-form');
  $('#e-canc').onclick = fecharDialogo;
  $('#e-motivo').onchange = () => { $('#e-motivoTxt').hidden = $('#e-motivo').value !== 'outro'; };
  $('#fe').onsubmit = (e) => {
    e.preventDefault();
    const chave = $('#e-chave').value.replace(/\D/g, '');
    if (chave && !chaveValida(chave)) return erroEm($('#e-msg'), new Error('Chave de acesso inválida (confira os 44 dígitos).'));
    const mv = $('#e-motivo').value;
    ocupado($('button[data-ocupado]', e.target), async () => {
      try {
        await api(`/api/registros/${r.id}`, { method: 'PUT', body: {
          empresa_id: Number($('#e-emp').value), motorista: $('#e-mot').value, placa: limparPlaca($('#e-placa').value),
          motivo_id: mv === 'outro' ? null : Number(mv), motivo_texto: mv === 'outro' ? $('#e-motivoTxt').value : '',
          data: $('#e-data').value, numero_nota: $('#e-num').value.replace(/\D/g, ''), serie: $('#e-serie').value,
          data_emissao: $('#e-emissao').value, emitente: $('#e-emitente').value, chave_acesso: chave, observacao: $('#e-obs').value,
        } });
        fecharDialogo(); aviso('Dados salvos.'); telaRegistro(r.id);
      } catch (err) { erroEm($('#e-msg'), err); }
    });
  };
}

// ---------- lista de registros ----------
async function telaRegistros() {
  topo({ titulo: 'Registros' });
  await cadastros();
  const f = JSON.parse(sessionStorage.getItem('rn_filtro') || 'null') || { empresa: '', de: diasAtras(30), ate: hoje(), q: '' };
  app.innerHTML = `<form id="ff" class="barra-busca">
      <div class="input-ic grande">${ic('busca')}<input id="f-q" type="search" value="${esc(f.q)}" placeholder="Buscar nº da nota, motorista ou placa"></div>
      <div class="filtros-linha">
        <select id="f-emp" aria-label="Empresa">${opcoesEmpresas(f.empresa, true, false)}</select>
        <button type="button" class="btn sec filtro-btn" id="btnFiltro" aria-expanded="false">${ic('calendario')} <span id="rotPeriodo"></span></button>
      </div>
      <div class="cartao periodo" id="periodo" hidden>
        <div class="grade2"><div><label>De</label><input type="date" id="f-de" value="${f.de}"></div><div><label>Até</label><input type="date" id="f-ate" value="${f.ate}"></div></div>
        <button class="btn bloco">Aplicar</button>
      </div>
    </form>
    <p class="resultado" id="resultado"></p>
    <div id="res" class="lista"></div><div id="maisArea"></div>`;
  const rotular = () => { $('#rotPeriodo').textContent = `${dataBR($('#f-de').value).slice(0, 5)} – ${dataBR($('#f-ate').value).slice(0, 5)}`; };
  rotular();
  $('#btnFiltro').onclick = () => { const p = $('#periodo'); p.hidden = !p.hidden; $('#btnFiltro').setAttribute('aria-expanded', String(!p.hidden)); };
  let pagina = 0, contagem = 0;
  const buscar = async (nova) => {
    if (nova) { pagina = 0; contagem = 0; $('#res').innerHTML = '<div class="carregando"><span class="spinner escuro"></span></div>'; }
    const filtro = { empresa: $('#f-emp').value, de: $('#f-de').value, ate: $('#f-ate').value, q: $('#f-q').value.trim() };
    sessionStorage.setItem('rn_filtro', JSON.stringify(filtro));
    rotular();
    const qs = new URLSearchParams({ ...filtro, pagina, limite: 30 });
    try {
      const d = await api(`/api/registros?${qs}`);
      if (nova) $('#res').innerHTML = '';
      contagem += d.registros.length;
      $('#resultado').textContent = contagem ? `${contagem}${d.mais ? '+' : ''} ${contagem === 1 ? 'registro' : 'registros'}` : '';
      $('#res').insertAdjacentHTML('beforeend', d.registros.map(cartaoRegistro).join('') || (nova ? vazio('busca', 'Nada encontrado', 'Tente outro período ou outra busca.') : ''));
      $('#maisArea').innerHTML = d.mais ? `<button class="btn sec bloco" id="btnMais">Carregar mais</button>` : '';
      if (d.mais) $('#btnMais').onclick = () => { pagina++; buscar(false); };
      carregarFotos($('#res'));
    } catch (e) { erroEm($('#res'), e); }
  };
  let tBusca;
  $('#f-q').oninput = () => { clearTimeout(tBusca); tBusca = setTimeout(() => buscar(true), 400); };
  $('#f-emp').onchange = () => buscar(true);
  $('#ff').onsubmit = (e) => { e.preventDefault(); $('#periodo').hidden = true; buscar(true); };
  buscar(true);
}

// ---------- exportação ----------
let exceljsPromessa;
function carregarExcelJS() {
  exceljsPromessa ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
    s.onload = () => res(window.ExcelJS); s.onerror = () => { exceljsPromessa = null; rej(new Error('Não consegui carregar o gerador de Excel. Verifique a internet.')); };
    document.head.appendChild(s);
  });
  return exceljsPromessa;
}
async function telaExportar() {
  if (!pode('exportar')) throw new Error('Você não tem permissão para exportar.');
  topo({ titulo: 'Exportar dados' });
  await cadastros();
  const inicioMes = hoje().slice(0, 8) + '01';
  app.innerHTML = `<form class="cartao" id="fx">
      <h3 class="sec-titulo">${ic('predio')} Empresa</h3>
      <select id="x-emp">${opcoesEmpresas('', true, false)}</select>
      <label class="interruptor" id="boxSeparar"><input type="checkbox" id="x-separar"><span class="trilho"></span><span>Uma aba para cada empresa</span></label>
      <h3 class="sec-titulo mt16">${ic('calendario')} Período</h3>
      <div class="segmento" role="radiogroup">
        <label><input type="radio" name="per" value="hoje"><span>Hoje</span></label>
        <label><input type="radio" name="per" value="7"><span>7 dias</span></label>
        <label><input type="radio" name="per" value="mes" checked><span>Este mês</span></label>
        <label><input type="radio" name="per" value="mesant"><span>Mês ant.</span></label>
      </div>
      <div class="grade2">
        <div><label>Do dia</label><input type="date" id="x-de" value="${inicioMes}" required></div>
        <div><label>Até o dia</label><input type="date" id="x-ate" value="${hoje()}" required></div>
      </div>
      <div id="x-msg"></div>
      <button class="btn grande bloco mt16" data-ocupado="Gerando planilha…">${ic('baixar')} Baixar planilha Excel</button>
    </form>
    <div class="cartao explica">
      <h3 class="sec-titulo">${ic('planilha')} O que vem na planilha</h3>
      <div class="explica-item"><b>Notas</b><span>Uma linha por nota: data, empresa, nº da nota, motorista, placa, ocorrência, descrição e quem registrou.</span></div>
      <div class="explica-item"><b>Resumo</b><span>Quantidade de notas por empresa, ocorrência e motorista.</span></div>
    </div>`;
  const sincronizarSeparar = () => { $('#boxSeparar').hidden = !!$('#x-emp').value; };
  $('#x-emp').onchange = sincronizarSeparar; sincronizarSeparar();
  $$('input[name=per]').forEach((r) => r.onchange = () => {
    const p = r.value;
    const d = new Date();
    if (p === 'hoje') { $('#x-de').value = hoje(); $('#x-ate').value = hoje(); }
    if (p === '7') { $('#x-de').value = diasAtras(6); $('#x-ate').value = hoje(); }
    if (p === 'mes') { $('#x-de').value = inicioMes; $('#x-ate').value = hoje(); }
    if (p === 'mesant') {
      const ini = new Date(d.getFullYear(), d.getMonth() - 1, 1), fim = new Date(d.getFullYear(), d.getMonth(), 0);
      const f = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
      $('#x-de').value = f(ini); $('#x-ate').value = f(fim);
    }
  });
  ['#x-de', '#x-ate'].forEach((s) => $(s).addEventListener('change', () => $$('input[name=per]').forEach((r) => { r.checked = false; })));
  $('#fx').onsubmit = (e) => {
    e.preventDefault();
    const emp = $('#x-emp').value, de = $('#x-de').value, ate = $('#x-ate').value;
    if (de > ate) return erroEm($('#x-msg'), new Error('A data inicial é depois da final.'));
    $('#x-msg').innerHTML = '';
    ocupado($('button[data-ocupado]', e.target), async () => {
      try {
        const [dados, ExcelJS] = await Promise.all([api(`/api/exportar?${new URLSearchParams({ empresa: emp, de, ate })}`), carregarExcelJS()]);
        if (!dados.notas.length) return erroEm($('#x-msg'), new Error('Nenhuma nota nesse período.'));
        const nomeEmp = emp ? cad.empresas.find((x) => String(x.id) === emp)?.nome || 'empresa' : 'Todas';
        await gerarPlanilha(ExcelJS, dados, { nomeEmp, de, ate, separar: !emp && $('#x-separar').checked });
        $('#x-msg').innerHTML = `<div class="ok">${ic('ok')}<span>Planilha gerada com ${dados.notas.length} notas.</span></div>`;
      } catch (err) { erroEm($('#x-msg'), err); }
    });
  };
}

const dataExcel = (iso) => { if (!iso) return null; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
async function gerarPlanilha(ExcelJS, { notas }, { nomeEmp, de, ate, separar }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Agnus'; wb.created = new Date();
  const nomesUsados = new Set();
  const nomeAba = (base) => {
    let n = base.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Aba', k = n, i = 2;
    while (nomesUsados.has(k.toLowerCase())) k = `${n.slice(0, 25)} ${i++}`;
    nomesUsados.add(k.toLowerCase()); return k;
  };
  const nomeTabela = (s) => `T_${s.normalize('NFD').replace(/[^\w]/g, '_')}_${nomesUsados.size}`;

  const addTabela = (ws, nome, colunas, linhas, larguras, formatos) => {
    ws.addTable({
      name: nomeTabela(nome), ref: 'A1', headerRow: true, totalsRow: false,
      style: { theme: 'TableStyleMedium7', showRowStripes: true },
      columns: colunas.map((c) => ({ name: c, filterButton: true })),
      rows: linhas.length ? linhas : [colunas.map(() => null)],
    });
    larguras.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    Object.entries(formatos || {}).forEach(([i, f]) => { ws.getColumn(Number(i)).numFmt = f; });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };

  const ORIGEM = { lida: 'Conferido', manual: 'Digitado', pendente: 'Sem número', erro: 'Sem número', lendo: 'Sem número' };
  const abaNotas = (titulo, lista) => {
    const ws = wb.addWorksheet(nomeAba(titulo));
    addTabela(ws, titulo, ['Data', 'Empresa', 'Nº Nota', 'Motorista', 'Placa', 'Ocorrência', 'Descrição da ocorrência', 'Nº conferido', 'Fotos', 'Série', 'Chave de acesso', 'Registrado por', 'Registrado em'],
      lista.map((n) => [dataExcel(n.data), n.empresa, n.numero_nota ? Number(n.numero_nota) || n.numero_nota : '', n.motorista, formatarPlaca(n.placa), n.motivo,
        n.observacao || '', n.numero_nota ? ORIGEM[n.leitura_status] || '' : 'Sem número', n.n_fotos, n.serie || '', n.chave_acesso || '',
        n.registrado_por || '', n.criado_em ? new Date(n.criado_em.replace(' ', 'T') + 'Z').toLocaleString('pt-BR') : '']),
      [12, 22, 13, 26, 11, 22, 40, 13, 8, 7, 48, 20, 18], { 1: 'dd/mm/yyyy', 3: '0' });
    ws.getColumn(11).numFmt = '@';
  };

  if (separar) {
    const empresas = [...new Set(notas.map((n) => n.empresa))];
    empresas.forEach((e) => abaNotas(e, notas.filter((n) => n.empresa === e)));
  } else {
    abaNotas('Notas', notas);
  }

  const wsR = wb.addWorksheet(nomeAba('Resumo'));
  wsR.getCell('A1').value = `Agnus — ${nomeEmp}`; wsR.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF15803D' } };
  wsR.getCell('A2').value = `Período: ${dataBR(de)} a ${dataBR(ate)} · gerado em ${new Date().toLocaleString('pt-BR')}`;
  wsR.getCell('A3').value = `${notas.length} notas`;
  const contar = (chave) => { const m = new Map(); notas.forEach((n) => m.set(n[chave], (m.get(n[chave]) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
  let linha = 5;
  for (const [titulo, chave] of [['Notas por empresa', 'empresa'], ['Notas por ocorrência', 'motivo'], ['Notas por motorista', 'motorista']]) {
    wsR.getCell(`A${linha}`).value = titulo; wsR.getCell(`A${linha}`).font = { bold: true };
    linha++;
    for (const [nome, qtd] of contar(chave)) { wsR.getCell(`A${linha}`).value = nome; wsR.getCell(`B${linha}`).value = qtd; linha++; }
    linha++;
  }
  wsR.getColumn(1).width = 36; wsR.getColumn(2).width = 10;

  const buf = await wb.xlsx.writeBuffer();
  const limpo = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_');
  const nomeArq = `Agnus_${limpo(nomeEmp)}_${dataBR(de).replace(/\//g, '-')}_a_${dataBR(ate).replace(/\//g, '-')}.xlsx`;
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = nomeArq; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------- mais ----------
function telaMais() {
  topo({ titulo: 'Mais' });
  const item = (href, icone, titulo, sub) => `<a class="menu-item" href="${href}"><span class="menu-ic">${ic(icone)}</span><span class="menu-txt"><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</span>${ic('dir', 'menu-seta')}</a>`;
  app.innerHTML = `<a class="perfil" href="#/conta"><span class="avatar grande">${esc(iniciais(eu.nome))}</span>
      <span><b>${esc(eu.nome)}</b><small>${ehAdmin() ? 'Administrador' : 'Usuário'} · ${esc(eu.usuario)}</small></span>${ic('dir', 'menu-seta')}</a>
    <div class="menu-grupo">
      ${pode('exportar') ? item('#/exportar', 'planilha', 'Exportar dados', 'Planilha Excel por empresa e período') : ''}
      ${pode('cadastros') ? item('#/cadastros', 'predio', 'Cadastros', 'Empresas, motoristas e ocorrências') : ''}
      ${ehAdmin() ? item('#/admin', 'usuarios', 'Usuários e permissões', 'Criar contas e liberar acessos') : ''}
      ${ehAdmin() ? item('#/admin/log', 'relogio', 'Histórico de ações', 'Quem fez o quê e quando') : ''}
    </div>
    <div class="menu-grupo">
      ${item('#/conta', 'usuario', 'Minha conta', 'Trocar senha')}
      <button class="menu-item sair" id="sairMais"><span class="menu-ic">${ic('sair')}</span><span class="menu-txt"><b>Sair</b></span></button>
    </div>
    <p class="versao">Agnus · versão ${VERSAO}</p>`;
  $('#sairMais').onclick = sair;
}
async function sair() {
  try { await api('/api/logout', { method: 'POST' }); } catch { /* ignora */ }
  localStorage.removeItem('rn_token'); eu = null; cad = null; fotoCache.clear(); location.hash = '#/login';
}

// ---------- cadastros ----------
let abaCadastro = 'empresas';
async function telaCadastros() {
  if (!pode('cadastros')) throw new Error('Você não tem permissão para gerenciar cadastros.');
  topo({ titulo: 'Cadastros', voltar: '#/mais' });
  await cadastros(true);
  const TIPOS = {
    empresas: { rot: 'Empresas', um: 'empresa', icone: 'predio', sub: (e) => (e.cnpj ? `CNPJ ${e.cnpj}` : 'Sem CNPJ'), dica: 'Com o CNPJ preenchido, o app escolhe a empresa sozinho quando lê o código de barras da nota.' },
    motoristas: { rot: 'Motoristas', um: 'motorista', icone: 'caminhao', sub: (m) => `${m.placa ? formatarPlaca(m.placa) : 'Sem placa'} · ${cad.empresas.find((e) => e.id === m.empresa_id)?.nome || 'qualquer empresa'}`, dica: 'Motoristas novos entram aqui sozinhos quando alguém registra uma ocorrência.' },
    motivos: { rot: 'Ocorrências', um: 'tipo de ocorrência', icone: 'etiqueta', sub: () => '', dica: 'São as opções que aparecem em "O que aconteceu?".' },
  };
  const desenhar = () => {
    const t = TIPOS[abaCadastro];
    const lista = cad[abaCadastro];
    app.innerHTML = `<div class="segmento abas-cad">${Object.entries(TIPOS).map(([k, v]) => `<label><input type="radio" name="aba" value="${k}" ${k === abaCadastro ? 'checked' : ''}><span>${v.rot}</span></label>`).join('')}</div>
      <button class="btn bloco mt12" id="novoCad">${ic('somar')} Adicionar ${t.um}</button>
      <div class="lista-simples mt12">${lista.map((x) => `<button class="linha-cad" data-id="${x.id}">
        <span class="menu-ic">${ic(t.icone)}</span><span class="menu-txt"><b>${esc(x.nome)}</b>${t.sub(x) ? `<small>${esc(t.sub(x))}</small>` : ''}</span>
        ${x.ativo ? '' : '<span class="pill erro">Inativo</span>'}${ic('lapis', 'menu-seta')}</button>`).join('') || vazio(t.icone, `Nenhum cadastro em ${t.rot.toLowerCase()}`)}</div>
      <p class="nota-rodape">${ic('info')} ${t.dica}</p>`;
    $$('input[name=aba]').forEach((r) => r.onchange = () => { abaCadastro = r.value; desenhar(); });
    $('#novoCad').onclick = () => form(abaCadastro);
    $$('.linha-cad').forEach((b) => b.onclick = () => form(abaCadastro, lista.find((x) => String(x.id) === b.dataset.id)));
  };
  const form = (tipo, x = {}) => {
    abrirDialogo(`${dlgCabecalho(`${x.id ? 'Editar' : 'Adicionar'} ${TIPOS[tipo].um}`)}<form id="fc" class="dlg-corpo">
      <label>Nome</label><input id="c-nome" value="${esc(x.nome || '')}" required>
      ${tipo === 'empresas' ? `<label>CNPJ <span class="opcional">opcional</span></label><input id="c-cnpj" inputmode="numeric" value="${esc(x.cnpj || '')}">` : ''}
      ${tipo === 'motoristas' ? `<label>Placa</label><input id="c-placa" class="placa" maxlength="8" value="${esc(formatarPlaca(x.placa || ''))}" placeholder="ABC1D23"><label>Empresa</label><select id="c-emp"><option value="">Qualquer empresa</option>${cad.empresas.map((e) => `<option value="${e.id}" ${e.id === x.empresa_id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select>` : ''}
      ${x.id ? `<label class="interruptor"><input type="checkbox" id="c-ativo" ${x.ativo ? 'checked' : ''}><span class="trilho"></span><span>Ativo (aparece nas opções)</span></label>` : ''}
      <div id="c-msg"></div>
      <div class="dlg-acoes"><button type="button" class="btn sec" id="c-canc">Cancelar</button><button class="btn" data-ocupado="Salvando…">Salvar</button></div></form>`, 'dlg-form');
    $('#c-canc').onclick = fecharDialogo;
    $('#c-nome').focus();
    $('#fc').onsubmit = (e) => {
      e.preventDefault();
      ocupado($('button[data-ocupado]', e.target), async () => {
        try {
          await api(`/api/${tipo}${x.id ? '/' + x.id : ''}`, { method: x.id ? 'PUT' : 'POST', body: {
            nome: $('#c-nome').value, cnpj: $('#c-cnpj')?.value, placa: $('#c-placa') ? limparPlaca($('#c-placa').value) : undefined, empresa_id: $('#c-emp') ? Number($('#c-emp').value) || null : undefined,
            ativo: $('#c-ativo') ? $('#c-ativo').checked : true } });
          fecharDialogo(); aviso('Salvo.'); await cadastros(true); desenhar();
        } catch (err) { erroEm($('#c-msg'), err); }
      });
    };
  };
  desenhar();
}

// ---------- administração ----------
async function telaUsuarios() {
  if (!ehAdmin()) throw new Error('Somente o administrador.');
  topo({ titulo: 'Usuários', voltar: '#/mais' });
  const [{ usuarios }, uso] = await Promise.all([api('/api/admin/usuarios'), api('/api/admin/uso')]);
  const pct = Math.min(100, (uso.bytes / uso.limite_bytes) * 100);
  app.innerHTML = `<a class="btn bloco" href="#/admin/u/novo">${ic('somar')} Criar usuário</a>
    <div class="lista-simples mt12">${usuarios.map((u) => `<a class="linha-cad" href="#/admin/u/${u.id}">
      <span class="avatar">${esc(iniciais(u.nome))}</span>
      <span class="menu-txt"><b>${esc(u.nome)}</b><small>${esc(u.usuario)} · ${u.papel === 'admin' ? 'acesso total' : esc(resumoPerm(u.permissoes))}</small></span>
      ${u.papel === 'admin' ? '<span class="pill lida">Admin</span>' : ''}${u.ativo ? '' : '<span class="pill erro">Bloqueado</span>'}${ic('dir', 'menu-seta')}</a>`).join('')}</div>
    <div class="cartao mt16">
      <h3 class="sec-titulo">${ic('info')} Uso do sistema</h3>
      <div class="numeros"><div><b>${uso.registros}</b><span>registros</span></div><div><b>${uso.fotos}</b><span>fotos</span></div><div><b>${uso.leituras_hoje}/${uso.limite_leituras}</b><span>leituras hoje</span></div></div>
      <div class="barra"><div style="width:${pct}%"></div></div>
      <p class="pequeno">${(uso.bytes / 1048576).toFixed(1)} MB de ${uso.limite_bytes / 1048576} MB usados com fotos</p>
    </div>`;
}
function resumoPerm(p) {
  const nomes = PERMS.filter(([k]) => p[k]).map(([, t]) => t.toLowerCase());
  const emp = p.empresas === null ? 'todas as empresas' : `${p.empresas.length} empresa(s)`;
  return nomes.length ? `${nomes.join(', ')} · ${emp}` : 'sem permissões';
}

async function telaUsuario(id) {
  if (!ehAdmin()) throw new Error('Somente o administrador.');
  const novo = id === 'novo';
  topo({ titulo: novo ? 'Novo usuário' : 'Editar usuário', voltar: '#/admin' });
  await cadastros(true);
  const u = novo ? { nome: '', usuario: '', papel: 'usuario', ativo: true, permissoes: { registrar: true, empresas: null } }
    : (await api('/api/admin/usuarios')).usuarios.find((x) => String(x.id) === id);
  if (!u) throw new Error('Usuário não encontrado.');
  const p = u.permissoes;
  const todas = p.empresas === null;
  const sw = (attrs, titulo, sub) => `<label class="interruptor linha"><input type="checkbox" ${attrs}><span class="trilho"></span><span class="sw-txt"><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  app.innerHTML = `<form id="fu">
    <div class="cartao">
      <h3 class="sec-titulo">${ic('usuario')} Dados</h3>
      <label>Nome</label><input id="u-nome" value="${esc(u.nome)}" required>
      ${novo ? `<label>Usuário (para entrar)</label><input id="u-user" required autocapitalize="none" autocomplete="off" placeholder="ex.: maria.silva">
        <label>Senha inicial <span class="opcional">mín. 6</span></label><input id="u-senha" type="text" required minlength="6" autocomplete="off">
        <p class="pequeno">A pessoa troca essa senha no primeiro acesso.</p>` : `<p class="pequeno">Usuário <b>${esc(u.usuario)}</b> · criado em ${dataHoraBR(u.criado_em)}</p>`}
      ${!novo && u.id !== eu.id ? sw(`id="u-ativo" ${u.ativo ? 'checked' : ''}`, 'Conta ativa', 'Desligue para bloquear o acesso') : ''}
    </div>
    <div class="cartao">
      <h3 class="sec-titulo">${ic('escudo')} Tipo de acesso</h3>
      <div class="segmento">
        <label><input type="radio" name="papel" value="usuario" ${u.papel !== 'admin' ? 'checked' : ''} ${u.id === eu.id ? 'disabled' : ''}><span>Usuário</span></label>
        <label><input type="radio" name="papel" value="admin" ${u.papel === 'admin' ? 'checked' : ''} ${u.id === eu.id ? 'disabled' : ''}><span>Administrador</span></label>
      </div>
      <p class="pequeno" id="papelDica"></p>
      <div id="blocoPerm">
        <h4 class="sub-titulo">O que pode fazer</h4>
        ${PERMS.map(([k, t, d]) => sw(`data-perm="${k}" ${p[k] ? 'checked' : ''}`, t, d)).join('')}
        <h4 class="sub-titulo">Quais empresas</h4>
        ${sw(`id="u-todas" ${todas ? 'checked' : ''}`, 'Todas as empresas', 'Inclusive as cadastradas depois')}
        <div id="listaEmp" class="chips mt8" ${todas ? 'hidden' : ''}>${cad.empresas.map((e) => `<label class="chip"><input type="checkbox" data-emp="${e.id}" ${!todas && p.empresas.includes(e.id) ? 'checked' : ''}><span>${esc(e.nome)}</span></label>`).join('') || '<p class="sub">Nenhuma empresa cadastrada.</p>'}</div>
      </div>
    </div>
    <div id="u-msg"></div>
    <button class="btn grande bloco" data-ocupado="Salvando…">${ic('ok')} ${novo ? 'Criar usuário' : 'Salvar alterações'}</button>
    </form>
    ${!novo ? `<form class="cartao mt16" id="fs"><h3 class="sec-titulo">${ic('chave')} Redefinir senha</h3>
      <p class="pequeno">Use quando a pessoa esquecer a senha. Ela terá que trocar no próximo acesso.</p>
      <div class="linha-form"><input id="s-nova" type="text" minlength="6" required placeholder="Nova senha" autocomplete="off">
      <button class="btn sec" data-ocupado="Salvando…">Redefinir</button></div><div id="s-msg"></div></form>` : ''}`;

  const sincronizar = () => {
    const admin = $('input[name=papel]:checked').value === 'admin';
    $('#blocoPerm').hidden = admin;
    $('#papelDica').textContent = admin ? 'Acesso total, inclusive criar usuários e liberar permissões.' : 'Só o que você liberar abaixo.';
  };
  $$('input[name=papel]').forEach((r) => r.onchange = sincronizar); sincronizar();
  $('#u-todas').onchange = () => { $('#listaEmp').hidden = $('#u-todas').checked; };

  $('#fu').onsubmit = (e) => {
    e.preventDefault();
    const permissoes = Object.fromEntries($$('[data-perm]').map((c) => [c.dataset.perm, c.checked]));
    permissoes.empresas = $('#u-todas').checked ? null : $$('[data-emp]:checked').map((c) => Number(c.dataset.emp));
    const corpo = { nome: $('#u-nome').value, papel: $('input[name=papel]:checked').value, permissoes };
    if ($('#u-ativo')) corpo.ativo = $('#u-ativo').checked;
    ocupado($('button[data-ocupado]', e.target), async () => {
      try {
        if (novo) {
          await api('/api/admin/usuarios', { body: { ...corpo, usuario: $('#u-user').value, senha: $('#u-senha').value } });
          aviso('Usuário criado. Passe o usuário e a senha para a pessoa.');
        } else {
          await api(`/api/admin/usuarios/${u.id}`, { method: 'PUT', body: corpo });
          aviso('Alterações salvas.');
          if (u.id === eu.id) eu = (await api('/api/eu')).eu;
        }
        location.hash = '#/admin';
      } catch (err) { erroEm($('#u-msg'), err); }
    });
  };
  $('#fs') && ($('#fs').onsubmit = (e) => {
    e.preventDefault();
    ocupado($('button[data-ocupado]', e.target), async () => {
      try { await api(`/api/admin/usuarios/${u.id}/senha`, { body: { senha: $('#s-nova').value } }); $('#s-msg').innerHTML = `<div class="ok">${ic('ok')}<span>Senha redefinida.</span></div>`; $('#s-nova').value = ''; }
      catch (err) { erroEm($('#s-msg'), err); }
    });
  });
}

async function telaLog() {
  if (!ehAdmin()) throw new Error('Somente o administrador.');
  topo({ titulo: 'Histórico', voltar: '#/mais' });
  const { log } = await api('/api/admin/log');
  app.innerHTML = log.length ? `<div class="lista-simples">${log.map((l) => `<div class="linha-log">
      <span class="avatar pequeno">${esc(iniciais(l.usuario_nome || 'Sistema'))}</span>
      <span class="menu-txt"><b>${esc(l.usuario_nome || 'Sistema')} <i>${esc(l.acao)}</i></b>${l.detalhe ? `<small>${esc(l.detalhe)}</small>` : ''}</span>
      <span class="log-data">${dataHoraBR(l.criado_em)}</span></div>`).join('')}</div>` : vazio('relogio', 'Nenhuma ação ainda');
}

// ---------- conta ----------
function telaConta() {
  topo({ titulo: 'Minha conta', voltar: eu.trocar_senha ? null : '#/mais' });
  app.innerHTML = `${eu.trocar_senha ? `<div class="alerta">${ic('info')}<span>Crie uma senha sua para continuar.</span></div>` : ''}
    <div class="perfil estatico"><span class="avatar grande">${esc(iniciais(eu.nome))}</span>
      <span><b>${esc(eu.nome)}</b><small>${ehAdmin() ? 'Administrador' : 'Usuário'} · ${esc(eu.usuario)}</small></span></div>
    <form class="cartao" id="fp"><h3 class="sec-titulo">${ic('chave')} Trocar senha</h3>
      <label>Senha atual</label><input type="password" id="p-atual" required autocomplete="current-password">
      <label>Nova senha <span class="opcional">mín. 6</span></label><input type="password" id="p-nova" required minlength="6" autocomplete="new-password">
      <label>Repita a nova senha</label><input type="password" id="p-nova2" required autocomplete="new-password">
      <div id="p-msg"></div>
      <button class="btn bloco mt16" data-ocupado="Salvando…">Salvar senha</button></form>
    <button class="btn-texto perigo" id="sair">${ic('sair')} Sair da conta</button>`;
  $('#fp').onsubmit = (e) => {
    e.preventDefault();
    if ($('#p-nova').value !== $('#p-nova2').value) return erroEm($('#p-msg'), new Error('As senhas novas não são iguais.'));
    ocupado($('button[data-ocupado]', e.target), async () => {
      try {
        await api('/api/senha', { body: { atual: $('#p-atual').value, nova: $('#p-nova').value } });
        eu.trocar_senha = false; aviso('Senha alterada.'); location.hash = '#/';
      } catch (err) { erroEm($('#p-msg'), err); }
    });
  };
  $('#sair').onclick = sair;
}

// ---------- início ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
navegar();
