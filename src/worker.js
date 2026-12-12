// Registro de Notas — API (Cloudflare Worker + D1 + Workers AI)

const PERMISSOES = ['registrar', 'ver_todos', 'editar', 'excluir', 'exportar', 'cadastros'];
const SESSAO_DIAS = 30;
const MAX_FOTO = 1_900_000; // limite de um BLOB no D1 é 2 MB
const MAX_FOTOS = 12;
const ITERACOES = 100_000;

// ---------- utilidades ----------
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const aleatorio = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (txt) => hex(await crypto.subtle.digest('SHA-256', enc.encode(txt)));

async function hashSenha(senha, sal) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: ITERACOES }, chave, 256);
  return hex(bits);
}
function iguais(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const hojeBR = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const dataValida = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const txt = (v, max = 300) => (v == null ? '' : String(v).trim().slice(0, max));
const num = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
};

class Erro extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}
const json = (dados, status = 200) => new Response(JSON.stringify(dados), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

function lerPermissoes(u) {
  let p = {};
  try { p = JSON.parse(u.permissoes || '{}'); } catch { p = {}; }
  const out = {};
  for (const k of PERMISSOES) out[k] = !!p[k];
  out.empresas = Array.isArray(p.empresas) ? p.empresas.map(Number).filter(Boolean) : null; // null = todas
  return out;
}
function publico(u) {
  return {
    id: u.id, nome: u.nome, usuario: u.usuario, papel: u.papel, ativo: !!u.ativo,
    trocar_senha: !!u.trocar_senha, permissoes: lerPermissoes(u), criado_em: u.criado_em,
  };
}
const ehAdmin = (eu) => eu.papel === 'admin';
const pode = (eu, chave) => ehAdmin(eu) || !!eu.perm[chave];
function exigir(eu, chave) {
  if (!pode(eu, chave)) throw new Erro(403, 'Você não tem permissão para isso. Fale com o administrador.');
}
function empresaPermitida(eu, empresaId) {
  if (ehAdmin(eu) || eu.perm.empresas === null) return true;
  return eu.perm.empresas.includes(Number(empresaId));
}
function filtroEmpresas(eu, coluna = 'r.empresa_id') {
  if (ehAdmin(eu) || eu.perm.empresas === null) return { sql: '', args: [] };
  if (!eu.perm.empresas.length) return { sql: ' AND 0', args: [] };
  return { sql: ` AND ${coluna} IN (${eu.perm.empresas.map(() => '?').join(',')})`, args: eu.perm.empresas };
}

async function registrarLog(env, eu, acao, detalhe) {
  await env.DB.prepare('INSERT INTO log (usuario_id, acao, detalhe) VALUES (?,?,?)')
    .bind(eu ? eu.id : null, acao, detalhe ? String(detalhe).slice(0, 500) : null).run();
}

// ---------- sessão ----------
async function autenticar(req, env) {
  const h = req.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) throw new Erro(401, 'Faça login.');
  const th = await sha256(token);
  const u = await env.DB.prepare(
    `SELECT u.* FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token_hash = ? AND s.expira_em > datetime('now')`).bind(th).first();
  if (!u || !u.ativo) throw new Erro(401, 'Sessão expirada. Faça login de novo.');
  u.perm = lerPermissoes(u);
  u.token_hash = th;
  return u;
}
async function criarSessao(env, usuarioId) {
  const token = aleatorio(32);
  await env.DB.prepare(
    `INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, datetime('now', '+${SESSAO_DIAS} days'))`)
    .bind(await sha256(token), usuarioId).run();
  return token;
}

// ---------- rotas ----------
async function rotear(req, env, url) {
  const p = url.pathname.replace(/\/+$/, '');
  const m = req.method;
  const corpo = async () => { try { return await req.json(); } catch { throw new Erro(400, 'Dados inválidos.'); } };
  let r;

  if (p === '/api/estado' && m === 'GET') {
    const c = await env.DB.prepare('SELECT COUNT(*) n FROM usuarios').first();
    return json({ precisa_setup: c.n === 0 });
  }

  if (p === '/api/setup' && m === 'POST') {
    const b = await corpo();
    const c = await env.DB.prepare('SELECT COUNT(*) n FROM usuarios').first();
    if (c.n > 0) throw new Erro(409, 'O administrador já foi criado.');
    if (!env.CODIGO_ADMIN || !iguais(txt(b.codigo, 100), env.CODIGO_ADMIN)) throw new Erro(403, 'Código de ativação incorreto.');
    const dados = validarNovoUsuario(b);
    const sal = aleatorio(16);
    const res = await env.DB.prepare(
      `INSERT INTO usuarios (nome, usuario, senha_hash, senha_sal, papel) VALUES (?,?,?,?, 'admin')`)
      .bind(dados.nome, dados.usuario, await hashSenha(dados.senha, sal), sal).run();
    const id = res.meta.last_row_id;
    await registrarLog(env, { id }, 'setup', 'Administrador criado');
    const u = await env.DB.prepare('SELECT * FROM usuarios WHERE id=?').bind(id).first();
    return json({ token: await criarSessao(env, id), eu: publico(u) });
  }

  if (p === '/api/login' && m === 'POST') {
    const b = await corpo();
    const login = txt(b.usuario, 60).toLowerCase();
    const senha = String(b.senha || '');
    const u = await env.DB.prepare('SELECT * FROM usuarios WHERE usuario = ?').bind(login).first();
    if (u && u.bloqueado_ate && u.bloqueado_ate > new Date().toISOString())
      throw new Erro(429, 'Muitas tentativas erradas. Tente de novo em 15 minutos.');
    const ok = u && iguais(await hashSenha(senha, u.senha_sal), u.senha_hash);
    if (!ok) {
      if (u) {
        const falhas = u.falhas + 1;
        const bloq = falhas >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
        await env.DB.prepare('UPDATE usuarios SET falhas=?, bloqueado_ate=? WHERE id=?')
          .bind(bloq ? 0 : falhas, bloq, u.id).run();
      } else {
        await hashSenha(senha, 'x'); // tempo parecido
      }
      throw new Erro(401, 'Usuário ou senha incorretos.');
    }
    if (!u.ativo) throw new Erro(403, 'Sua conta está desativada. Fale com o administrador.');
    await env.DB.batch([
      env.DB.prepare('UPDATE usuarios SET falhas=0, bloqueado_ate=NULL WHERE id=?').bind(u.id),
      env.DB.prepare(`DELETE FROM sessoes WHERE expira_em < datetime('now')`),
    ]);
    return json({ token: await criarSessao(env, u.id), eu: publico(u) });
  }

  // ---- daqui para baixo precisa estar logado ----
  const eu = await autenticar(req, env);

  if (p === '/api/logout' && m === 'POST') {
    await env.DB.prepare('DELETE FROM sessoes WHERE token_hash=?').bind(eu.token_hash).run();
    return json({ ok: true });
  }
  if (p === '/api/eu' && m === 'GET') return json({ eu: publico(eu) });

  if (p === '/api/senha' && m === 'POST') {
    const b = await corpo();
    if (!iguais(await hashSenha(String(b.atual || ''), eu.senha_sal), eu.senha_hash))
      throw new Erro(400, 'A senha atual está errada.');
    validarSenha(b.nova);
    const sal = aleatorio(16);
    await env.DB.batch([
      env.DB.prepare('UPDATE usuarios SET senha_hash=?, senha_sal=?, trocar_senha=0 WHERE id=?')
        .bind(await hashSenha(b.nova, sal), sal, eu.id),
      env.DB.prepare('DELETE FROM sessoes WHERE usuario_id=? AND token_hash<>?').bind(eu.id, eu.token_hash),
    ]);
    return json({ ok: true });
  }

  // ---- cadastros ----
  if (p === '/api/cadastros' && m === 'GET') {
    const fe = filtroEmpresas(eu, 'id');
    const empresas = (await env.DB.prepare(`SELECT * FROM empresas WHERE 1${fe.sql} ORDER BY nome`).bind(...fe.args).all()).results;
    const motivos = (await env.DB.prepare('SELECT * FROM motivos ORDER BY nome').all()).results;
    const fm = filtroEmpresas(eu, 'empresa_id');
    const motoristas = (await env.DB.prepare(
      `SELECT * FROM motoristas WHERE 1${fm.sql.replace('AND empresa_id IN', 'AND (empresa_id IS NULL OR empresa_id IN').replace(/\)$/, '))')} ORDER BY nome`)
      .bind(...fm.args).all()).results;
    return json({ empresas, motivos, motoristas });
  }
  if ((r = p.match(/^\/api\/(empresas|motivos|motoristas)(?:\/(\d+))?$/))) {
    exigir(eu, 'cadastros');
    const [, tabela, idStr] = r;
    const b = await corpo();
    const nome = txt(b.nome, 120);
    if (!nome) throw new Erro(400, 'Informe o nome.');
    const ativo = b.ativo === false ? 0 : 1;
    try {
      if (m === 'POST' && !idStr) {
        let res;
        if (tabela === 'empresas')
          res = await env.DB.prepare('INSERT INTO empresas (nome, cnpj) VALUES (?,?)').bind(nome, soDigitos(b.cnpj) || null).run();
        else if (tabela === 'motivos')
          res = await env.DB.prepare('INSERT INTO motivos (nome) VALUES (?)').bind(nome).run();
        else res = await env.DB.prepare('INSERT INTO motoristas (nome, empresa_id, placa) VALUES (?,?,?)').bind(nome, b.empresa_id || null, limparPlaca(b.placa) || null).run();
        await registrarLog(env, eu, `criou ${tabela.slice(0, -1)}`, nome);
        return json({ id: res.meta.last_row_id });
      }
      if (m === 'PUT' && idStr) {
        if (tabela === 'empresas')
          await env.DB.prepare('UPDATE empresas SET nome=?, cnpj=?, ativo=? WHERE id=?').bind(nome, soDigitos(b.cnpj) || null, ativo, idStr).run();
        else if (tabela === 'motivos')
          await env.DB.prepare('UPDATE motivos SET nome=?, ativo=? WHERE id=?').bind(nome, ativo, idStr).run();
        else await env.DB.prepare('UPDATE motoristas SET nome=?, empresa_id=?, placa=?, ativo=? WHERE id=?').bind(nome, b.empresa_id || null, limparPlaca(b.placa) || null, ativo, idStr).run();
        await registrarLog(env, eu, `editou ${tabela.slice(0, -1)}`, nome);
        return json({ ok: true });
      }
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) throw new Erro(409, 'Já existe um cadastro com esse nome.');
      throw e;
    }
  }

  // ---- registros ----
  if (p === '/api/registros' && m === 'GET') return json(await listarRegistros(env, eu, url.searchParams));
  if (p === '/api/registros' && m === 'POST') return json(await criarRegistro(req, env, eu));
  if ((r = p.match(/^\/api\/registros\/(\d+)$/))) {
    const reg = await carregarRegistro(env, eu, r[1]);
    if (m === 'GET') return json(await detalharRegistro(env, reg));
    if (m === 'PUT') return json(await editarRegistro(env, eu, reg, await corpo()));
    if (m === 'DELETE') {
      exigir(eu, 'excluir');
      const fotos = (await env.DB.prepare('SELECT id FROM fotos WHERE registro_id=?').bind(reg.id).all()).results;
      await env.DB.batch([
        env.DB.prepare('DELETE FROM itens WHERE registro_id=?').bind(reg.id),
        env.DB.prepare('DELETE FROM fotos WHERE registro_id=?').bind(reg.id),
        env.DB.prepare('DELETE FROM registros WHERE id=?').bind(reg.id),
      ]);
      if (fotos.length) await env.FOTOS.prepare(`DELETE FROM foto_dados WHERE id IN (${fotos.map(() => '?').join(',')})`).bind(...fotos.map((f) => f.id)).run();
      await registrarLog(env, eu, 'excluiu registro', `#${reg.id} nota ${reg.numero_nota || '-'}`);
      return json({ ok: true });
    }
  }
  if ((r = p.match(/^\/api\/registros\/(\d+)\/fotos$/)) && m === 'POST') {
    const reg = await carregarRegistro(env, eu, r[1]);
    exigirEdicao(eu, reg);
    const form = await req.formData();
    const n = await salvarFotos(env, reg.id, form);
    return json({ ok: true, adicionadas: n });
  }
  if (p === '/api/ler-numero' && m === 'POST') return json(await lerNumeroAvulso(req, env, eu));
  if ((r = p.match(/^\/api\/registros\/(\d+)\/ler$/)) && m === 'POST') {
    const reg = await carregarRegistro(env, eu, r[1]);
    exigirEdicao(eu, reg);
    return json(await lerRegistro(env, eu, reg));
  }
  if ((r = p.match(/^\/api\/fotos\/(\d+)$/))) {
    const foto = await env.DB.prepare('SELECT * FROM fotos WHERE id=?').bind(r[1]).first();
    if (!foto) throw new Erro(404, 'Foto não encontrada.');
    const reg = await carregarRegistro(env, eu, foto.registro_id);
    if (m === 'GET') {
      const d = await env.FOTOS.prepare('SELECT dados FROM foto_dados WHERE id=?').bind(foto.id).first();
      if (!d) throw new Erro(404, 'Foto não encontrada.');
      return new Response(new Uint8Array(d.dados), {
        headers: { 'content-type': foto.mime, 'cache-control': 'private, max-age=86400' },
      });
    }
    if (m === 'DELETE') {
      exigirEdicao(eu, reg);
      await env.DB.prepare('DELETE FROM fotos WHERE id=?').bind(foto.id).run();
      await env.FOTOS.prepare('DELETE FROM foto_dados WHERE id=?').bind(foto.id).run();
      return json({ ok: true });
    }
  }

  if (p === '/api/exportar' && m === 'GET') {
    exigir(eu, 'exportar');
    return json(await dadosExportacao(env, eu, url.searchParams));
  }

  // ---- administração (só admin) ----
  if (p.startsWith('/api/admin/')) {
    if (!ehAdmin(eu)) throw new Erro(403, 'Somente o administrador.');
    if (p === '/api/admin/usuarios' && m === 'GET') {
      const us = (await env.DB.prepare('SELECT * FROM usuarios ORDER BY papel, nome').all()).results;
      return json({ usuarios: us.map(publico) });
    }
    if (p === '/api/admin/usuarios' && m === 'POST') {
      const b = await corpo();
      const d = validarNovoUsuario(b);
      const sal = aleatorio(16);
      const papel = b.papel === 'admin' ? 'admin' : 'usuario';
      try {
        const res = await env.DB.prepare(
          `INSERT INTO usuarios (nome, usuario, senha_hash, senha_sal, papel, permissoes, trocar_senha, criado_por)
           VALUES (?,?,?,?,?,?,1,?)`)
          .bind(d.nome, d.usuario, await hashSenha(d.senha, sal), sal, papel, JSON.stringify(limparPermissoes(b.permissoes)), eu.id).run();
        await registrarLog(env, eu, 'criou usuário', d.usuario);
        return json({ id: res.meta.last_row_id });
      } catch (e) {
        if (String(e.message).includes('UNIQUE')) throw new Erro(409, 'Esse nome de usuário já existe.');
        throw e;
      }
    }
    if ((r = p.match(/^\/api\/admin\/usuarios\/(\d+)$/)) && m === 'PUT') {
      const alvo = await env.DB.prepare('SELECT * FROM usuarios WHERE id=?').bind(r[1]).first();
      if (!alvo) throw new Erro(404, 'Usuário não encontrado.');
      const b = await corpo();
      const nome = txt(b.nome, 80) || alvo.nome;
      const papel = b.papel === 'admin' ? 'admin' : b.papel === 'usuario' ? 'usuario' : alvo.papel;
      const ativo = b.ativo === undefined ? alvo.ativo : (b.ativo ? 1 : 0);
      if (alvo.papel === 'admin' && alvo.ativo && (papel !== 'admin' || !ativo)) {
        const c = await env.DB.prepare(`SELECT COUNT(*) n FROM usuarios WHERE papel='admin' AND ativo=1`).first();
        if (c.n <= 1) throw new Erro(400, 'Precisa existir pelo menos um administrador ativo.');
      }
      const perms = b.permissoes ? JSON.stringify(limparPermissoes(b.permissoes)) : alvo.permissoes;
      const lote = [env.DB.prepare('UPDATE usuarios SET nome=?, papel=?, ativo=?, permissoes=? WHERE id=?').bind(nome, papel, ativo, perms, alvo.id)];
      if (!ativo) lote.push(env.DB.prepare('DELETE FROM sessoes WHERE usuario_id=?').bind(alvo.id));
      await env.DB.batch(lote);
      await registrarLog(env, eu, 'alterou acesso', `${alvo.usuario}: ${papel}, ${ativo ? 'ativo' : 'desativado'}, ${perms}`);
      return json({ ok: true });
    }
    if ((r = p.match(/^\/api\/admin\/usuarios\/(\d+)\/senha$/)) && m === 'POST') {
      const b = await corpo();
      validarSenha(b.senha);
      const sal = aleatorio(16);
      await env.DB.batch([
        env.DB.prepare('UPDATE usuarios SET senha_hash=?, senha_sal=?, trocar_senha=1, falhas=0, bloqueado_ate=NULL WHERE id=?')
          .bind(await hashSenha(b.senha, sal), sal, r[1]),
        env.DB.prepare('DELETE FROM sessoes WHERE usuario_id=?').bind(r[1]),
      ]);
      await registrarLog(env, eu, 'redefiniu senha', `usuário #${r[1]}`);
      return json({ ok: true });
    }
    if (p === '/api/admin/log' && m === 'GET') {
      const rows = (await env.DB.prepare(
        `SELECT l.*, u.nome usuario_nome FROM log l LEFT JOIN usuarios u ON u.id=l.usuario_id ORDER BY l.id DESC LIMIT 300`).all()).results;
      return json({ log: rows });
    }
    if (p === '/api/admin/uso' && m === 'GET') {
      const f = await env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(tamanho),0) bytes FROM fotos').first();
      const rg = await env.DB.prepare('SELECT COUNT(*) n FROM registros').first();
      const l = await env.DB.prepare('SELECT total FROM leituras_uso WHERE dia=?').bind(hojeBR()).first();
      return json({ fotos: f.n, bytes: f.bytes, registros: rg.n, leituras_hoje: l ? l.total : 0,
        limite_leituras: Number(env.LIMITE_LEITURAS_DIA || 150), limite_bytes: 500 * 1024 * 1024 });
    }
  }

  throw new Erro(404, 'Não encontrado.');
}

// ---------- validações ----------
function soDigitos(v) { return v ? String(v).replace(/\D/g, '').slice(0, 14) : ''; }
function validarSenha(s) {
  if (typeof s !== 'string' || s.length < 6) throw new Erro(400, 'A senha precisa ter pelo menos 6 caracteres.');
  if (s.length > 100) throw new Erro(400, 'Senha longa demais.');
}
function validarNovoUsuario(b) {
  const nome = txt(b.nome, 80);
  const usuario = txt(b.usuario, 40).toLowerCase();
  if (!nome) throw new Erro(400, 'Informe o nome.');
  if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) throw new Erro(400, 'Usuário: de 3 a 40 letras sem acento, números, ponto, traço ou _.');
  validarSenha(b.senha);
  return { nome, usuario, senha: b.senha };
}
function limparPermissoes(p) {
  p = p && typeof p === 'object' ? p : {};
  const out = {};
  for (const k of PERMISSOES) out[k] = !!p[k];
  out.empresas = Array.isArray(p.empresas) ? [...new Set(p.empresas.map(Number).filter(Boolean))] : null;
  return out;
}
function exigirEdicao(eu, reg) {
  if (pode(eu, 'editar')) return;
  // quem registrou pode corrigir o próprio registro no mesmo dia
  if (reg.criado_por === eu.id && reg.criado_em.slice(0, 10) >= new Date(Date.now() - 86400_000).toISOString().slice(0, 10)) return;
  throw new Erro(403, 'Você não tem permissão para alterar este registro.');
}

// ---------- registros ----------
async function carregarRegistro(env, eu, id) {
  const reg = await env.DB.prepare('SELECT * FROM registros WHERE id=?').bind(id).first();
  if (!reg || !empresaPermitida(eu, reg.empresa_id)) throw new Erro(404, 'Registro não encontrado.');
  if (!pode(eu, 'ver_todos') && reg.criado_por !== eu.id) throw new Erro(404, 'Registro não encontrado.');
  return reg;
}

function montarFiltro(eu, q) {
  let sql = ' WHERE 1';
  const args = [];
  const fe = filtroEmpresas(eu);
  sql += fe.sql; args.push(...fe.args);
  if (!pode(eu, 'ver_todos')) { sql += ' AND r.criado_por = ?'; args.push(eu.id); }
  const emp = q.get('empresa');
  if (emp) { sql += ' AND r.empresa_id = ?'; args.push(Number(emp)); }
  const de = q.get('de'), ate = q.get('ate');
  if (dataValida(de)) { sql += ' AND r.data >= ?'; args.push(de); }
  if (dataValida(ate)) { sql += ' AND r.data <= ?'; args.push(ate); }
  const mot = q.get('motorista');
  if (mot) { sql += ' AND (r.motorista_nome LIKE ? OR r.placa LIKE ?)'; args.push(`%${mot}%`, `%${mot}%`); }
  const motivo = q.get('motivo');
  if (motivo) { sql += ' AND r.motivo_id = ?'; args.push(Number(motivo)); }
  const busca = txt(q.get('q'), 60);
  if (busca) {
    sql += ` AND (r.numero_nota LIKE ? OR r.motorista_nome LIKE ? OR r.observacao LIKE ? OR r.chave_acesso LIKE ? OR r.placa LIKE ?
             OR EXISTS (SELECT 1 FROM itens i WHERE i.registro_id=r.id AND i.descricao LIKE ?))`;
    for (let i = 0; i < 6; i++) args.push(`%${busca}%`);
  }
  return { sql, args };
}

async function listarRegistros(env, eu, q) {
  const f = montarFiltro(eu, q);
  const limite = Math.min(Number(q.get('limite')) || 50, 200);
  const pagina = Math.max(Number(q.get('pagina')) || 0, 0);
  const rows = (await env.DB.prepare(
    `SELECT r.*, e.nome empresa_nome, u.nome criado_por_nome,
       (SELECT COUNT(*) FROM itens i WHERE i.registro_id=r.id) n_itens,
       (SELECT COUNT(*) FROM fotos f WHERE f.registro_id=r.id) n_fotos,
       (SELECT id FROM fotos f WHERE f.registro_id=r.id ORDER BY (f.tipo='nota') DESC, f.id LIMIT 1) foto_capa
     FROM registros r JOIN empresas e ON e.id=r.empresa_id LEFT JOIN usuarios u ON u.id=r.criado_por
     ${f.sql} ORDER BY r.data DESC, r.id DESC LIMIT ? OFFSET ?`)
    .bind(...f.args, limite + 1, pagina * limite).all()).results;
  return { registros: rows.slice(0, limite), mais: rows.length > limite };
}

async function detalharRegistro(env, reg) {
  const fotos = (await env.DB.prepare('SELECT id, tipo, tamanho FROM fotos WHERE registro_id=? ORDER BY tipo=\'item\', id').bind(reg.id).all()).results;
  const itens = (await env.DB.prepare('SELECT * FROM itens WHERE registro_id=? ORDER BY ordem, id').bind(reg.id).all()).results;
  const extra = await env.DB.prepare(
    `SELECT e.nome empresa_nome, u.nome criado_por_nome FROM empresas e, usuarios u WHERE e.id=? AND u.id=?`)
    .bind(reg.empresa_id, reg.criado_por).first();
  return { registro: { ...reg, ...extra }, fotos, itens };
}

// Placa brasileira: ABC1234 (antiga) ou ABC1D23 (Mercosul)
function limparPlaca(v) {
  const p = v ? String(v).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  if (!p) return '';
  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)) throw new Erro(400, 'Placa inválida. Use o formato ABC1234 ou ABC1D23.');
  return p;
}
async function resolverMotorista(env, nome, empresaId, placaInformada) {
  const n = txt(nome, 100).replace(/\s+/g, ' ');
  if (!n) throw new Erro(400, 'Informe o motorista.');
  const placa = limparPlaca(placaInformada);
  let mot = await env.DB.prepare('SELECT id, placa FROM motoristas WHERE nome = ? AND (empresa_id = ? OR empresa_id IS NULL) ORDER BY empresa_id IS NULL LIMIT 1')
    .bind(n, empresaId).first();
  if (!mot) {
    // motorista novo: precisa da placa (pode já existir em outra empresa com placa)
    const outro = await env.DB.prepare('SELECT placa FROM motoristas WHERE nome = ? AND placa IS NOT NULL LIMIT 1').bind(n).first();
    const p = placa || (outro && outro.placa);
    if (!p) throw new Erro(400, 'Motorista novo: informe a placa do veículo.');
    const res = await env.DB.prepare('INSERT INTO motoristas (nome, empresa_id, placa) VALUES (?,?,?)').bind(n, empresaId, p).run();
    return { id: res.meta.last_row_id, nome: n, placa: p };
  }
  if (placa && placa !== mot.placa) {
    await env.DB.prepare('UPDATE motoristas SET placa=? WHERE id=?').bind(placa, mot.id).run();
    mot.placa = placa;
  }
  return { id: mot.id, nome: n, placa: mot.placa || null };
}
async function resolverMotivo(env, b) {
  if (b.motivo_id) {
    const mo = await env.DB.prepare('SELECT * FROM motivos WHERE id=?').bind(b.motivo_id).first();
    if (!mo) throw new Erro(400, 'Motivo inválido.');
    const extra = txt(b.motivo_texto, 200);
    return { id: mo.id, texto: extra && extra.toLowerCase() !== mo.nome.toLowerCase() ? `${mo.nome} — ${extra}` : mo.nome };
  }
  const t = txt(b.motivo_texto, 200);
  if (!t) throw new Erro(400, 'Informe o motivo.');
  return { id: null, texto: t };
}

async function salvarFotos(env, registroId, form) {
  const atuais = await env.DB.prepare('SELECT COUNT(*) n FROM fotos WHERE registro_id=?').bind(registroId).first();
  let total = atuais.n, salvas = 0;
  for (const tipo of ['nota', 'item']) {
    for (const arq of form.getAll(`fotos_${tipo}`)) {
      if (!arq || typeof arq === 'string') continue;
      if (++total > MAX_FOTOS) throw new Erro(400, `Máximo de ${MAX_FOTOS} fotos por registro.`);
      if (!/^image\/(jpeg|png|webp)$/.test(arq.type)) throw new Erro(400, 'Envie fotos JPG, PNG ou WEBP.');
      const bytes = new Uint8Array(await arq.arrayBuffer());
      if (bytes.length > MAX_FOTO) throw new Erro(400, 'Foto grande demais (máx. 1,9 MB).');
      const res = await env.DB.prepare('INSERT INTO fotos (registro_id, tipo, mime, tamanho) VALUES (?,?,?,?)')
        .bind(registroId, tipo, arq.type, bytes.length).run();
      await env.FOTOS.prepare('INSERT INTO foto_dados (id, dados) VALUES (?,?)').bind(res.meta.last_row_id, bytes).run();
      salvas++;
    }
  }
  return salvas;
}

async function criarRegistro(req, env, eu) {
  exigir(eu, 'registrar');
  const form = await req.formData();
  let b;
  try { b = JSON.parse(form.get('dados') || '{}'); } catch { throw new Erro(400, 'Dados inválidos.'); }
  const empresaId = Number(b.empresa_id);
  const emp = await env.DB.prepare('SELECT * FROM empresas WHERE id=? AND ativo=1').bind(empresaId).first();
  if (!emp || !empresaPermitida(eu, empresaId)) throw new Erro(400, 'Escolha a empresa.');
  if (!form.getAll('fotos_nota').some((f) => typeof f !== 'string')) throw new Erro(400, 'Tire pelo menos uma foto da nota.');
  const mot = await resolverMotorista(env, b.motorista, empresaId, b.placa);
  const motivo = await resolverMotivo(env, b);
  const data = dataValida(b.data) ? b.data : hojeBR();
  const chave = soDigitosChave(b.chave_acesso);
  const numero = normNumero(chave && chaveValida(chave) ? chave.slice(25, 34) : b.numero_nota);
  if (!numero) throw new Erro(400, 'Falta o número da nota. Tire uma foto em que o número apareça ou digite-o.');
  const status = (chave && chaveValida(chave)) || b.numero_fonte === 'dupla' ? 'lida' : 'manual';
  const res = await env.DB.prepare(
    `INSERT INTO registros (empresa_id, motorista_id, motorista_nome, motivo_id, motivo_texto, observacao, data,
       numero_nota, serie, chave_acesso, criado_por, placa, leitura_status, leitura_em)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`)
    .bind(empresaId, mot.id, mot.nome, motivo.id, motivo.texto, txt(b.observacao, 1000) || null, data,
      numero, chave ? String(Number(chave.slice(22, 25))) : null, chave || null, eu.id, mot.placa, status).run();
  const id = res.meta.last_row_id;
  try {
    await salvarFotos(env, id, form);
  } catch (e) {
    const fotos = (await env.DB.prepare('SELECT id FROM fotos WHERE registro_id=?').bind(id).all()).results;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM fotos WHERE registro_id=?').bind(id),
      env.DB.prepare('DELETE FROM registros WHERE id=?').bind(id),
    ]);
    if (fotos.length) await env.FOTOS.prepare(`DELETE FROM foto_dados WHERE id IN (${fotos.map(() => '?').join(',')})`).bind(...fotos.map((f) => f.id)).run();
    throw e;
  }
  await registrarLog(env, eu, 'registrou nota', `#${id} ${emp.nome} / ${mot.nome}`);
  return { id };
}
function soDigitosChave(v) {
  const d = v ? String(v).replace(/\D/g, '') : '';
  return d.length === 44 ? d : '';
}

async function editarRegistro(env, eu, reg, b) {
  exigirEdicao(eu, reg);
  let empresaId = reg.empresa_id;
  if (b.empresa_id && Number(b.empresa_id) !== reg.empresa_id) {
    empresaId = Number(b.empresa_id);
    const emp = await env.DB.prepare('SELECT id FROM empresas WHERE id=?').bind(empresaId).first();
    if (!emp || !empresaPermitida(eu, empresaId)) throw new Erro(400, 'Empresa inválida.');
  }
  const mot = b.motorista !== undefined ? await resolverMotorista(env, b.motorista, empresaId, b.placa) : { id: reg.motorista_id, nome: reg.motorista_nome, placa: reg.placa };
  const motivo = b.motivo_id !== undefined || b.motivo_texto !== undefined ? await resolverMotivo(env, b) : { id: reg.motivo_id, texto: reg.motivo_texto };
  const campo = (k, max) => (b[k] !== undefined ? (txt(b[k], max) || null) : reg[k]);
  if (b.numero_nota !== undefined) b.numero_nota = normNumero(b.numero_nota);
  const mudouNumero = b.numero_nota !== undefined && (b.numero_nota || null) !== (reg.numero_nota || null);
  const novoStatus = !mudouNumero ? null : !b.numero_nota ? 'pendente' : b.numero_fonte === 'dupla' ? 'lida' : 'manual';
  const lote = [env.DB.prepare(
    `UPDATE registros SET empresa_id=?, motorista_id=?, motorista_nome=?, placa=?, motivo_id=?, motivo_texto=?, observacao=?, data=?,
       numero_nota=?, serie=?, chave_acesso=?, emitente=?, data_emissao=?,
       leitura_status = COALESCE(?, leitura_status), atualizado_em=datetime('now') WHERE id=?`)
    .bind(empresaId, mot.id, mot.nome, mot.placa, motivo.id, motivo.texto, campo('observacao', 1000),
      dataValida(b.data) ? b.data : reg.data, campo('numero_nota', 20), campo('serie', 5),
      b.chave_acesso !== undefined ? (soDigitosChave(b.chave_acesso) || null) : reg.chave_acesso,
      campo('emitente', 150), campo('data_emissao', 10),
      novoStatus, reg.id)];
  if (Array.isArray(b.itens)) {
    lote.push(env.DB.prepare('DELETE FROM itens WHERE registro_id=?').bind(reg.id));
    b.itens.slice(0, 300).forEach((it, i) => {
      const desc = txt(it.descricao, 300);
      if (!desc) return;
      lote.push(env.DB.prepare(
        `INSERT INTO itens (registro_id, ordem, codigo, descricao, quantidade, unidade, valor_unitario, valor_total, origem)
         VALUES (?,?,?,?,?,?,?,?,?)`)
        .bind(reg.id, i, txt(it.codigo, 40) || null, desc, num(it.quantidade), txt(it.unidade, 10) || null,
          num(it.valor_unitario), num(it.valor_total), ['nota', 'foto', 'manual'].includes(it.origem) ? it.origem : 'manual'));
    });
  }
  await env.DB.batch(lote);
  await registrarLog(env, eu, 'editou registro', `#${reg.id}`);
  return { ok: true };
}

// ---------- leitura do NÚMERO da nota com IA ----------
// Só o número interessa. Regras para não errar:
// 1) chave de acesso (44 dígitos) com dígito verificador correto => número garantido;
// 2) senão, pelo menos duas leituras independentes (modelos diferentes) precisam dar o MESMO número,
//    e nenhuma leitura "legível" pode discordar; 3) qualquer dúvida => pedir outra foto.
const PROMPT_NUMERO = `Esta é a foto de uma nota fiscal brasileira (DANFE de NF-e, nota de devolução, cupom fiscal ou romaneio).
Sua ÚNICA tarefa é encontrar o NÚMERO DA NOTA com total precisão. Ignore produtos, valores e todo o resto.
Onde procurar: no DANFE ele fica no quadro do topo, à direita, escrito "Nº" ou "NF-e Nº" seguido de algo como "000.012.345", perto de "SÉRIE" e "FOLHA". Em outras notas pode estar como "NÚMERO", "Nº DA NOTA" ou "NOTA FISCAL Nº".
NÃO confunda com: CNPJ, CPF, inscrição estadual, protocolo de autorização, chave de acesso, número do pedido, código de produto, CEP, telefone ou datas.
Se a CHAVE DE ACESSO (44 dígitos, normalmente em 11 blocos de 4 dígitos perto do código de barras) estiver inteira e nítida, copie-a também; se não, deixe "".
Leia dígito por dígito. Se QUALQUER dígito do número estiver borrado, cortado, coberto, com reflexo ou duvidoso, responda "legivel": false. Nunca adivinhe nem complete dígitos.
Responda SOMENTE com JSON, sem texto antes ou depois:
{"numero_nota":"000.012.345","chave_acesso":"","legivel":true}`;

const MODELOS = [
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
  '@cf/google/gemma-3-12b-it',
];

function paraBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function extrairJson(texto) {
  if (texto && typeof texto === 'object') return texto;
  const t = String(texto || '').replace(/```json|```/g, '');
  const ini = t.indexOf('{'), fim = t.lastIndexOf('}');
  if (ini < 0 || fim <= ini) return null;
  try { return JSON.parse(t.slice(ini, fim + 1)); } catch { return null; }
}

// Uma leitura por um "leitor" (Claude, se houver chave, ou um modelo do Workers AI).
async function perguntarLeitor(env, leitor, prompt, b64, mime) {
  if (leitor === 'claude') {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.MODELO_CLAUDE || 'claude-sonnet-5-5', max_tokens: 300,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: mime, data: b64 } },
          { type: 'text', text: prompt }] }],
      }),
    });
    if (!r.ok) throw new Error(`claude ${r.status}`);
    const d = await r.json();
    const j = extrairJson(d.content?.map((c) => c.text || '').join(''));
    if (!j) throw new Error('resposta sem JSON');
    return j;
  }
  const out = await env.AI.run(leitor, {
    messages: [{ role: 'user', content: [
      { type: 'text', text: prompt },
      { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } }] }],
    max_tokens: 300, temperature: 0,
  });
  const j = extrairJson(out?.response ?? out?.result?.response ?? out);
  if (!j) throw new Error('resposta sem JSON');
  return j;
}

const normNumero = (v) => {
  const d = String(v ?? '').replace(/\D/g, '').replace(/^0+/, '');
  return d && d.length <= 9 ? d : '';
};
const numeroDaChave = (ch) => String(Number(ch.slice(25, 34)));

async function contarLeituras(env, n) {
  if (!n) return;
  await env.DB.prepare(
    `INSERT INTO leituras_uso (dia, total) VALUES (?, ?) ON CONFLICT(dia) DO UPDATE SET total = total + excluded.total`)
    .bind(hojeBR(), n).run();
}
async function conferirLimite(env) {
  const limite = Number(env.LIMITE_LEITURAS_DIA || 150);
  const uso = await env.DB.prepare('SELECT total FROM leituras_uso WHERE dia=?').bind(hojeBR()).first();
  if (uso && uso.total >= limite) throw new Erro(429, `Limite de ${limite} leituras automáticas por dia atingido. Digite o número à mão.`);
}

// Lê o número de UMA foto. Retorna { ok, numero, chave, fonte } ou { ok:false, motivo }.
async function lerNumeroDaFoto(env, bytes, mime) {
  const b64 = paraBase64(bytes);
  const leitores = [...(env.ANTHROPIC_API_KEY ? ['claude'] : []), ...MODELOS];
  const leituras = [];
  let chamadas = 0;
  const avaliar = () => {
    const comChave = leituras.find((l) => l.chave);
    if (comChave) return { ok: true, numero: numeroDaChave(comChave.chave), chave: comChave.chave, fonte: 'chave' };
    const legiveis = leituras.filter((l) => l.numero);
    const distintos = [...new Set(legiveis.map((l) => l.numero))];
    if (distintos.length === 1 && legiveis.length >= 2) return { ok: true, numero: distintos[0], chave: null, fonte: 'dupla' };
    if (distintos.length > 1) return { ok: false, motivo: 'divergente' };
    return null; // ainda não dá para decidir
  };
  const ler = async (leitor) => {
    chamadas++;
    try {
      const d = await perguntarLeitor(env, leitor, PROMPT_NUMERO, b64, mime);
      const chave = String(d.chave_acesso || '').replace(/\D/g, '');
      leituras.push({
        leitor,
        numero: d.legivel === false ? '' : normNumero(d.numero_nota),
        chave: chave.length === 44 && chaveValida(chave) ? chave : '',
      });
    } catch (e) {
      leituras.push({ leitor, numero: '', chave: '', erro: String(e.message || e).slice(0, 120) });
    }
  };
  // duas primeiras leituras em paralelo; a terceira só se ainda houver dúvida
  await Promise.all(leitores.slice(0, 2).map(ler));
  let res = avaliar();
  for (const leitor of leitores.slice(2)) {
    if (res) break;
    await ler(leitor);
    res = avaliar();
  }
  await contarLeituras(env, chamadas);
  if (res && res.ok) return res;
  const falhas = leituras.filter((l) => l.erro).length;
  return {
    ok: false,
    motivo: res?.motivo || (falhas === leituras.length ? 'falha' : 'ilegivel'),
    detalhe: leituras.map((l) => `${l.leitor.split('/').pop()}: ${l.erro || l.numero || 'ilegível'}`).join(' | '),
  };
}

const MSG_LEITURA = {
  divergente: 'As leituras não bateram: o número não está nítido o bastante. Tire outra foto mais de perto, mostrando o número inteiro.',
  ilegivel: 'Não consegui ler o número com certeza. Tire outra foto mais de perto, com boa luz, sem reflexo e com o número inteiro aparecendo.',
  falha: 'A leitura automática não respondeu agora. Tente de novo em instantes ou digite o número.',
};

// Foto enviada na hora (antes de registrar).
async function lerNumeroAvulso(req, env, eu) {
  exigir(eu, 'registrar');
  await conferirLimite(env);
  const form = await req.formData();
  const arq = form.get('foto');
  if (!arq || typeof arq === 'string') throw new Erro(400, 'Envie a foto da nota.');
  if (!/^image\/(jpeg|png|webp)$/.test(arq.type)) throw new Erro(400, 'Envie uma foto JPG, PNG ou WEBP.');
  const bytes = new Uint8Array(await arq.arrayBuffer());
  if (bytes.length > 4_000_000) throw new Erro(400, 'Foto grande demais.');
  const r = await lerNumeroDaFoto(env, bytes, arq.type);
  return r.ok ? r : { ...r, erro: MSG_LEITURA[r.motivo] };
}

// Registro já salvo: lê as fotos da nota até achar o número com certeza.
async function lerRegistro(env, eu, reg) {
  await conferirLimite(env);
  const fotos = (await env.DB.prepare(`SELECT * FROM fotos WHERE registro_id=? AND tipo='nota' ORDER BY id`).bind(reg.id).all()).results;
  if (!fotos.length) throw new Erro(400, 'Este registro não tem foto da nota.');
  let ultimo = null;
  for (const f of fotos.slice(0, 3)) {
    const bytes = new Uint8Array((await env.FOTOS.prepare('SELECT dados FROM foto_dados WHERE id=?').bind(f.id).first()).dados);
    ultimo = await lerNumeroDaFoto(env, bytes, f.mime);
    if (ultimo.ok) break;
  }
  if (!ultimo.ok) {
    if (!reg.numero_nota) {
      await env.DB.prepare(`UPDATE registros SET leitura_status='erro', leitura_erro=?, leitura_em=datetime('now') WHERE id=?`)
        .bind(MSG_LEITURA[ultimo.motivo], reg.id).run();
    }
    return { ok: false, erro: MSG_LEITURA[ultimo.motivo] };
  }
  const atual = reg.numero_nota ? String(reg.numero_nota).replace(/^0+/, '') : '';
  if (!atual) {
    await env.DB.prepare(
      `UPDATE registros SET numero_nota=?, chave_acesso=COALESCE(chave_acesso, ?), serie=COALESCE(serie, ?), leitura_status='lida',
         leitura_erro=NULL, leitura_em=datetime('now'), atualizado_em=datetime('now') WHERE id=?`)
      .bind(ultimo.numero, ultimo.chave, ultimo.chave ? String(Number(ultimo.chave.slice(22, 25))) : null, reg.id).run();
    await registrarLog(env, eu, 'leu número da nota', `#${reg.id} nota ${ultimo.numero}`);
  }
  return { ok: true, numero: ultimo.numero, fonte: ultimo.fonte, atual: atual || null, salvo: !atual };
}

function chaveValida(ch) {
  if (!/^\d{44}$/.test(ch)) return false;
  let soma = 0, peso = 2;
  for (let i = 42; i >= 0; i--) { soma += Number(ch[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
  const resto = soma % 11;
  const dv = resto < 2 ? 0 : 11 - resto;
  return dv === Number(ch[43]);
}

// ---------- exportação ----------
async function dadosExportacao(env, eu, q) {
  const f = montarFiltro(eu, q);
  const notas = (await env.DB.prepare(
    `SELECT r.id, r.data, e.nome empresa, r.numero_nota, r.serie, r.chave_acesso, r.emitente, r.data_emissao,
       r.motorista_nome motorista, r.placa, r.motivo_texto motivo, r.observacao, r.leitura_status, u.nome registrado_por, r.criado_em,
       (SELECT COUNT(*) FROM itens i WHERE i.registro_id=r.id) n_itens,
       (SELECT COUNT(*) FROM fotos ft WHERE ft.registro_id=r.id) n_fotos
     FROM registros r JOIN empresas e ON e.id=r.empresa_id LEFT JOIN usuarios u ON u.id=r.criado_por
     ${f.sql} ORDER BY r.data, e.nome, r.id LIMIT 20000`).bind(...f.args).all()).results;
  const itens = (await env.DB.prepare(
    `SELECT i.registro_id, i.codigo, i.descricao, i.quantidade, i.unidade, i.valor_unitario, i.valor_total, i.origem
     FROM itens i JOIN registros r ON r.id=i.registro_id ${f.sql} ORDER BY r.data, r.id, i.ordem, i.id LIMIT 100000`)
    .bind(...f.args).all()).results;
  await registrarLog(env, eu, 'exportou', `${q.get('empresa') || 'todas'} ${q.get('de') || ''}..${q.get('ate') || ''} (${notas.length} notas)`);
  return { notas, itens };
}

// ---------- entrada ----------
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await rotear(req, env, url);
    } catch (e) {
      if (e instanceof Erro) return json({ erro: e.message }, e.status);
      console.error(e);
      return json({ erro: 'Erro no servidor. Tente de novo.' }, 500);
    }
  },
  // Limpeza única dos testes (pedido do dono em 09/12/2026): roda em 10/12/2026 às 03:00 de Brasília.
  // Apaga ocorrências, fotos, itens, motoristas e histórico, MENOS as notas do motorista Valdeci. Mantém contas, empresas e motivos.
  async scheduled(evento, env) {
    const agora = new Date(evento.scheduledTime);
    if (agora.toISOString().slice(0, 10) !== '2026-12-10') return;
    await limparTestes(env);
  },
};

// Limpeza única dos testes de 09/12/2026. A pedido do dono, as notas do motorista Valdeci ficam.
const MANTER = `SELECT id FROM registros WHERE motorista_nome LIKE '%valdec%'`;
async function limparTestes(env) {
  // fotos que ficam (para não apagar o arquivo delas no outro banco)
  const fotosQueFicam = (await env.DB.prepare(`SELECT id FROM fotos WHERE registro_id IN (${MANTER})`).all()).results.map((f) => f.id);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM itens WHERE registro_id NOT IN (${MANTER})`),
    env.DB.prepare(`DELETE FROM fotos WHERE registro_id NOT IN (${MANTER})`),
    env.DB.prepare(`DELETE FROM registros WHERE id NOT IN (${MANTER})`),
    env.DB.prepare('DELETE FROM motoristas WHERE id NOT IN (SELECT motorista_id FROM registros WHERE motorista_id IS NOT NULL)'),
    env.DB.prepare('DELETE FROM leituras_uso'),
    env.DB.prepare('DELETE FROM log'),
  ]);
  if (fotosQueFicam.length) {
    await env.FOTOS.prepare(`DELETE FROM foto_dados WHERE id NOT IN (${fotosQueFicam.map(() => '?').join(',')})`).bind(...fotosQueFicam).run();
  } else {
    await env.FOTOS.prepare('DELETE FROM foto_dados').run();
  }
  const ficaram = (await env.DB.prepare('SELECT COUNT(*) n FROM registros').first()).n;
  await env.DB.prepare(`INSERT INTO log (usuario_id, acao, detalhe) VALUES (NULL, 'limpeza', ?)`)
    .bind(`Dados de teste apagados; mantidas ${ficaram} nota(s) do motorista Valdeci`).run();
}

