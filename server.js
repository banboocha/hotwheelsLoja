const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const SENHA_ADMIN = process.env.ADMIN_PASSWORD || 'troque-esta-senha';
const WHATSAPP = process.env.WHATSAPP_NUMERO || '5511999999999';
const SITUACOES = ['disponivel', 'reservado', 'vendido'];

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'carros.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

[DATA_DIR, UPLOAD_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));

function lerBanco() {
  if (!fs.existsSync(DATA_FILE)) return { proximoId: 1, carros: [] };
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function salvarBanco(banco) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(banco, null, 2));
}
function removerArquivos(caminhosWeb) {
  (caminhosWeb || []).forEach(p => {
    const arq = path.join(UPLOAD_DIR, path.basename(p));
    fs.unlink(arq, () => {});
  });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) =>
      cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype))
});

const sessoes = new Set();
function autenticado(req, res, next) {
  const token = req.headers['x-token'];
  if (token && sessoes.has(token)) return next();
  res.status(401).json({ erro: 'Não autorizado' });
}

function validar(c, qtdFotos, criando) {
  if (criando && (!c.nome || c.preco === undefined || c.preco === '')) return 'Preencha nome e preço';
  if (c.nome !== undefined && !String(c.nome).trim()) return 'Informe o nome do modelo';
  if (c.preco !== undefined && !(Number(c.preco) >= 0)) return 'Preço inválido';
  if (c.situacao !== undefined && !SITUACOES.includes(c.situacao)) return 'Situação inválida';
  if (qtdFotos < 2 || qtdFotos > 3) return 'Envie de 2 a 3 fotos por carrinho';
  return null;
}

app.get('/api/config', (req, res) => res.json({ whatsapp: WHATSAPP }));

app.get('/api/carros', (req, res) => {
  const { carros } = lerBanco();
  res.json([...carros].sort((a, b) => b.id - a.id));
});

app.get('/api/carros/:id', (req, res) => {
  const carro = lerBanco().carros.find(c => c.id == req.params.id);
  if (!carro) return res.status(404).json({ erro: 'Carrinho não encontrado' });
  res.json(carro);
});

app.post('/api/admin/login', (req, res) => {
  if (req.body.senha !== SENHA_ADMIN) return res.status(401).json({ erro: 'Senha incorreta' });
  const token = crypto.randomUUID();
  sessoes.add(token);
  res.json({ token });
});

app.post('/api/admin/carros', autenticado, upload.array('fotos', 3), (req, res) => {
  const novas = (req.files || []).map(f => '/uploads/' + f.filename);
  const erro = validar(req.body, novas.length, true);
  if (erro) {
    removerArquivos(novas);
    return res.status(400).json({ erro });
  }

  const banco = lerBanco();
  const carro = {
    id: banco.proximoId,
    codigo: 'HW-' + String(banco.proximoId).padStart(4, '0'),
    nome: req.body.nome.trim(),
    preco: Number(req.body.preco),
    condicao: req.body.condicao || 'Lacrado',
    situacao: req.body.situacao || 'disponivel',
    descricao: (req.body.descricao || '').trim(),
    fotos: novas,
    criadoEm: new Date().toISOString()
  };
  banco.proximoId++;
  banco.carros.push(carro);
  salvarBanco(banco);
  res.status(201).json(carro);
});

app.put('/api/admin/carros/:id', autenticado, upload.array('fotos', 3), (req, res) => {
  const banco = lerBanco();
  const carro = banco.carros.find(c => c.id == req.params.id);
  const novas = (req.files || []).map(f => '/uploads/' + f.filename);

  if (!carro) {
    removerArquivos(novas);
    return res.status(404).json({ erro: 'Carrinho não encontrado' });
  }

  const qtdFotos = novas.length ? novas.length : carro.fotos.length;
  const erro = validar(req.body, qtdFotos, false);
  if (erro) {
    removerArquivos(novas);
    return res.status(400).json({ erro });
  }

  const c = req.body;
  if (c.nome !== undefined) carro.nome = c.nome.trim();
  if (c.preco !== undefined) carro.preco = Number(c.preco);
  if (c.condicao !== undefined) carro.condicao = c.condicao;
  if (c.situacao !== undefined) carro.situacao = c.situacao;
  if (c.descricao !== undefined) carro.descricao = c.descricao.trim();
  if (novas.length) {
    removerArquivos(carro.fotos);
    carro.fotos = novas;
  }

  salvarBanco(banco);
  res.json(carro);
});

app.delete('/api/admin/carros/:id', autenticado, (req, res) => {
  const banco = lerBanco();
  const idx = banco.carros.findIndex(c => c.id == req.params.id);
  if (idx < 0) return res.status(404).json({ erro: 'Carrinho não encontrado' });
  removerArquivos(banco.carros[idx].fotos);
  banco.carros.splice(idx, 1);
  salvarBanco(banco);
  res.json({ ok: true });
});

app.listen(PORT, () => console.log(`Loja rodando em http://localhost:${PORT}`));
