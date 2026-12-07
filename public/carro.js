const fmt = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const SITUACAO = { disponivel: 'Disponível', reservado: 'Reservado', vendido: 'Vendido' };

const id = new URLSearchParams(location.search).get('id');

Promise.all([
  fetch('/api/carros/' + id).then(r => r.json()),
  fetch('/api/config').then(r => r.json())
]).then(([c, config]) => {
  if (c.erro) { document.getElementById('detalhe').innerHTML = '<p>Carrinho não encontrado.</p>'; return; }

  document.title = c.nome + ' | Hot Wheels';
  const fotosAbs = c.fotos.map(f => location.origin + f);

  document.getElementById('detalhe').innerHTML = `
    <div class="galeria">
      <img class="principal" id="principal" src="${esc(c.fotos[0])}" alt="${esc(c.nome)}">
      <div class="miniaturas">
        ${c.fotos.map((f, i) => `<img src="${esc(f)}" class="${i === 0 ? 'ativa' : ''}" data-i="${i}">`).join('')}
      </div>
    </div>
    <div class="info">
      <p class="codigo">${esc(c.codigo)}</p>
      <h1>${esc(c.nome)}</h1>
      <p><strong>Estado:</strong> ${esc(c.condicao)}</p>
      <p><strong>Situação:</strong> ${SITUACAO[c.situacao]}</p>
      <p class="preco">${fmt(c.preco)}</p>
      <p>${esc(c.descricao)}</p>
      <a id="comprar" class="btn-comprar ${c.situacao !== 'disponivel' ? 'off' : ''}" target="_blank" rel="noopener">
        ${c.situacao === 'disponivel' ? 'Comprar pelo WhatsApp' : 'Indisponível'}
      </a>
    </div>`;

  document.querySelectorAll('.miniaturas img').forEach(img => {
    img.onclick = () => {
      document.getElementById('principal').src = img.src;
      document.querySelectorAll('.miniaturas img').forEach(i => i.classList.remove('ativa'));
      img.classList.add('ativa');
    };
  });

  const msg =
`Olá! Tenho interesse neste Hot Wheels:

*Código:* ${c.codigo}
*Modelo:* ${c.nome}
*Estado:* ${c.condicao}
*Preço:* ${fmt(c.preco)}

*Foto(s):*
${fotosAbs.join('\n')}`;

  document.getElementById('comprar').href =
    `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(msg)}`;
});
