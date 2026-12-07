const $ = s => document.querySelector(s);
const fmt = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const SITUACAO = { disponivel: 'Disponível', reservado: 'Reservado', vendido: 'Vendido' };

let token = sessionStorage.getItem('token');
let carros = [];

async function api(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), 'x-token': token } });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { sair(); throw new Error('Sessão expirada, faça login novamente'); }
  if (!r.ok) throw new Error(data.erro || 'Erro na operação');
  return data;
}

function mostrarPainel() {
  $('#tela-login').style.display = 'none';
  $('#tela-painel').style.display = 'block';
  carregarLista();
}
function sair() {
  sessionStorage.removeItem('token');
  token = null;
  $('#tela-login').style.display = 'block';
  $('#tela-painel').style.display = 'none';
}

$('#form-login').onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: $('#senha').value })
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.erro);
    token = data.token;
    sessionStorage.setItem('token', token);
    mostrarPainel();
  } catch (err) {
    $('#msg-login').textContent = err.message;
  }
};

async function carregarLista() {
  carros = await fetch('/api/carros').then(r => r.json());
  const tbody = $('#lista');
  if (!carros.length) {
    tbody.innerHTML = '<tr><td colspan="6">Nenhum carrinho cadastrado.</td></tr>';
    return;
  }
  tbody.innerHTML = carros.map(c => `
    <tr>
      <td><img src="${esc(c.fotos[0])}" alt=""></td>
      <td>${esc(c.codigo)}</td>
      <td>${esc(c.nome)}<br><small>${esc(c.condicao)}</small></td>
      <td>${fmt(c.preco)}</td>
      <td>
        <select data-situacao="${c.id}">
          ${Object.entries(SITUACAO).map(([k, v]) =>
            `<option value="${k}" ${k === c.situacao ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
      </td>
      <td>
        <button class="pequeno" data-editar="${c.id}">Editar</button>
        <button class="pequeno perigo" data-excluir="${c.id}">Excluir</button>
      </td>
    </tr>`).join('');

  tbody.querySelectorAll('[data-situacao]').forEach(sel => {
    sel.onchange = async () => {
      const fd = new FormData();
      fd.append('situacao', sel.value);
      try { await api('/api/admin/carros/' + sel.dataset.situacao, { method: 'PUT', body: fd }); }
      catch (err) { alert(err.message); }
    };
  });
  tbody.querySelectorAll('[data-editar]').forEach(b => b.onclick = () => editar(b.dataset.editar));
  tbody.querySelectorAll('[data-excluir]').forEach(b => b.onclick = () => excluir(b.dataset.excluir));
}

function editar(id) {
  const c = carros.find(x => x.id == id);
  const form = $('#form-carro');
  form.nome.value = c.nome;
  form.preco.value = c.preco;
  form.condicao.value = c.condicao;
  form.situacao.value = c.situacao;
  form.descricao.value = c.descricao || '';
  form.id.value = c.id;
  $('#titulo-form').textContent = 'Editar ' + c.codigo;
  $('#btn-salvar').textContent = 'Salvar alterações';
  $('#btn-cancelar').style.display = 'inline-block';
  $('#dica-fotos').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetarForm() {
  $('#form-carro').reset();
  $('#form-carro').id.value = '';
  $('#titulo-form').textContent = 'Novo carrinho';
  $('#btn-salvar').textContent = 'Cadastrar';
  $('#btn-cancelar').style.display = 'none';
  $('#msg-form').textContent = '';
}
$('#btn-cancelar').onclick = resetarForm;

$('#form-carro').onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const id = form.id.value;

  const fd = new FormData(form);
  const fotos = Array.from(form.fotos.files);
  fd.delete('fotos');
  fotos.forEach(f => fd.append('fotos', f));

  if (!id && fotos.length < 2) {
    $('#msg-form').textContent = 'Selecione de 2 a 3 fotos.';
    return;
  }
  if (fotos.length > 3) {
    $('#msg-form').textContent = 'Máximo de 3 fotos.';
    return;
  }

  try {
    await api(id ? '/api/admin/carros/' + id : '/api/admin/carros', {
      method: id ? 'PUT' : 'POST',
      body: fd
    });
    resetarForm();
    carregarLista();
    alert(id ? 'Carrinho atualizado!' : 'Carrinho cadastrado!');
  } catch (err) {
    $('#msg-form').textContent = err.message;
  }
};

async function excluir(id) {
  if (!confirm('Excluir este carrinho?')) return;
  try {
    await api('/api/admin/carros/' + id, { method: 'DELETE' });
    carregarLista();
  } catch (err) { alert(err.message); }
}

if (token) mostrarPainel();
