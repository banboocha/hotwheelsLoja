const fmt = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const SITUACAO = { disponivel: 'Disponível', reservado: 'Reservado', vendido: 'Vendido' };

fetch('/api/carros')
  .then(r => r.json())
  .then(carros => {
    const grid = document.getElementById('grid');
    if (!carros.length) { grid.innerHTML = '<p>Nenhum carrinho cadastrado ainda.</p>'; return; }
    grid.innerHTML = carros.map(c => `
      <a class="card ${c.situacao !== 'disponivel' ? 'indisponivel' : ''}" href="carro.html?id=${c.id}">
        <span class="badge ${c.situacao}">${SITUACAO[c.situacao]}</span>
        <img src="${esc(c.fotos[0])}" alt="${esc(c.nome)}">
        <h3>${esc(c.nome)}</h3>
        <p class="codigo">${esc(c.codigo)} • ${esc(c.condicao)}</p>
        <p class="preco">${fmt(c.preco)}</p>
      </a>`).join('');
  });
