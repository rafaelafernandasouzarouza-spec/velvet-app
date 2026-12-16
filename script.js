const CHAVE_STORAGE = 'velvet_mensagens_v1';
const LIMITE_CARACTERES = 500;
const TODOS_ENVELOPES = 'TODOS';

// Cole aqui a URL do seu formulário no Formspree (ex.: 'https://formspree.io/f/xabcdefg')
const FORMSPREE_ENDPOINT = 'https://formspree.io/f/SEU_CODIGO_AQUI';

const botoesEnvelope = document.querySelectorAll('.btn-envelope');
const campoMensagem = document.getElementById('mensagem');
const campoRemetente = document.getElementById('remetente');
const campoDica = document.getElementById('dica');
const avisoEnvio = document.getElementById('aviso-envio');
const botaoEnviar = document.querySelector('.btn-enviar');
const contadorCaracteres = document.getElementById('contador-caracteres');
const btnCopiarLink = document.getElementById('btn-copiar-link');

const nomePerfilEl = document.getElementById('nome-perfil');
const btnCaixaEntrada = document.getElementById('btn-caixa-entrada');
const painelMensagens = document.getElementById('painel-mensagens');
const listaMensagens = document.getElementById('lista-mensagens');
const contadorMensagens = document.getElementById('contador-mensagens');
const btnLimparMensagens = document.getElementById('btn-limpar-mensagens');

const areaStories = document.getElementById('area-stories');
const canvasStories = document.getElementById('canvas-stories');
const linkBaixarStories = document.getElementById('link-baixar-stories');
const btnFecharStories = document.getElementById('btn-fechar-stories');

let envelopeAtual = '❤️ Correio Elegante';
let filtroAtual = TODOS_ENVELOPES;
let timerAviso = null;

const dicasPorModo = {
  '❤️ Correio Elegante': 'Mande uma cantada, um elogio ou dê uma dica de quem você é...',
  '🌙 Confissão': 'Conte um segredo ou algo que nunca teve coragem de falar...',
  '🎵 Música': 'Escreva o nome de uma música que te lembra essa pessoa...'
};

function mostrarAviso(texto, tipo = '', duracao = 3500) {
  if (!avisoEnvio) return;

  if (timerAviso) {
    clearTimeout(timerAviso);
    timerAviso = null;
  }

  avisoEnvio.textContent = texto;
  avisoEnvio.className = tipo ? `aviso-envio ${tipo}` : 'aviso-envio';

  if (texto && duracao > 0) {
    timerAviso = setTimeout(() => {
      avisoEnvio.textContent = '';
      avisoEnvio.className = 'aviso-envio';
    }, duracao);
  }
}

function atualizarContadorCaracteres() {
  if (!campoMensagem || !contadorCaracteres) return;
  contadorCaracteres.textContent = `${campoMensagem.value.length} / ${LIMITE_CARACTERES}`;
}

function obterMensagens() {
  try {
    const bruto = localStorage.getItem(CHAVE_STORAGE);
    const lista = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lista) ? lista : [];
  } catch (erro) {
    return [];
  }
}

function salvarMensagens(mensagens) {
  try {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(mensagens));
  } catch (erro) {
    mostrarAviso('Não foi possível salvar no navegador.', 'erro');
  }
}

async function enviarParaFormspree(dados) {
  if (!FORMSPREE_ENDPOINT || FORMSPREE_ENDPOINT.includes('SEU_CODIGO_AQUI')) {
    return false;
  }

  const resposta = await fetch(FORMSPREE_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(dados)
  });

  if (!resposta.ok) {
    throw new Error('Falha no envio externo');
  }

  return true;
}

async function copiarTexto(texto) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texto);
    return true;
  }

  const areaTemp = document.createElement('textarea');
  areaTemp.value = texto;
  areaTemp.setAttribute('readonly', '');
  areaTemp.style.position = 'fixed';
  areaTemp.style.left = '-9999px';
  document.body.appendChild(areaTemp);
  areaTemp.select();

  let copiou = false;
  try {
    copiou = document.execCommand('copy');
  } finally {
    document.body.removeChild(areaTemp);
  }

  return copiou;
}

function quebrarLinhas(ctx, texto, larguraMaxima) {
  const palavras = texto.split(/\s+/);
  const linhas = [];
  let linhaAtual = '';

  palavras.forEach((palavra) => {
    const teste = linhaAtual ? `${linhaAtual} ${palavra}` : palavra;
    if (ctx.measureText(teste).width <= larguraMaxima) {
      linhaAtual = teste;
    } else {
      if (linhaAtual) linhas.push(linhaAtual);
      linhaAtual = palavra;
    }
  });

  if (linhaAtual) linhas.push(linhaAtual);
  return linhas;
}

function gerarCartaoStory(item) {
  if (!canvasStories || !areaStories || !linkBaixarStories) return;

  const ctx = canvasStories.getContext('2d');
  const w = canvasStories.width;
  const h = canvasStories.height;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1a0b10');
  grad.addColorStop(0.5, '#0d0a0b');
  grad.addColorStop(1, '#18090e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Moldura externa
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, w - 112, h - 112);

  // Perfil
  const handle = nomePerfilEl ? nomePerfilEl.textContent.trim() : '@velvet';
  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 38px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`VELVET · ${handle}`, w / 2, 220);

  // Cartão central
  ctx.fillStyle = '#161113';
  ctx.fillRect(110, 460, w - 220, 960);
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(110, 460, w - 220, 960);

  // Envelope + remetente
  const nomeRemetente = item.remetente || '🕵️ Anônimo';
  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.fillText(`${item.envelope} · ${nomeRemetente}`, w / 2, 550);

  // Mensagem
  ctx.fillStyle = '#f8fafc';
  ctx.font = '500 48px "Segoe UI", sans-serif';
  const linhasMsg = quebrarLinhas(ctx, `"${item.texto}"`, w - 300);
  let yTexto = 690;
  linhasMsg.slice(0, 10).forEach((linha) => {
    ctx.fillText(linha, w / 2, yTexto);
    yTexto += 66;
  });

  if (item.dica) {
    ctx.fillStyle = '#fda4af';
    ctx.font = 'italic 32px "Segoe UI", sans-serif';
    ctx.fillText(`Dica: ${item.dica}`, w / 2, 1340);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '28px "Segoe UI", sans-serif';
  ctx.fillText('Mande a sua no link do perfil', w / 2, h - 140);

  areaStories.classList.remove('oculto');
  linkBaixarStories.href = canvasStories.toDataURL('image/png');
  areaStories.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function alternarLida(id) {
  const atualizadas = obterMensagens().map((item) =>
    item.id === id ? { ...item, lida: !item.lida } : item
  );
  salvarMensagens(atualizadas);
  renderizarMensagens();
}

function excluirMensagem(id) {
  const filtradas = obterMensagens().filter((item) => item.id !== id);
  salvarMensagens(filtradas);
  renderizarMensagens();
}

function criarBarraFiltros(mensagens) {
  const opcoes = [
    TODOS_ENVELOPES,
    '❤️ Correio Elegante',
    '🌙 Confissão',
    '🎵 Música'
  ];

  const barra = document.createElement('div');
  barra.className = 'acoes-caixa';
  barra.style.flexWrap = 'wrap';
  barra.style.justifyContent = 'flex-start';

  opcoes.forEach((opcao) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-acao-mini';

    const qtd = opcao === TODOS_ENVELOPES
      ? mensagens.length
      : mensagens.filter((m) => m.envelope === opcao).length;

    btn.textContent = opcao === TODOS_ENVELOPES ? `Todas (${qtd})` : `${opcao} (${qtd})`;

    if (filtroAtual === opcao) {
      btn.style.borderColor = '#fb7185';
      btn.style.backgroundColor = 'rgba(225, 29, 72, 0.22)';
      btn.style.color = '#ffffff';
    }

    btn.addEventListener('click', () => {
      filtroAtual = opcao;
      renderizarMensagens();
    });

    barra.appendChild(btn);
  });

  return barra;
}

function renderizarMensagens() {
  if (!listaMensagens || !contadorMensagens) return;

  const todasMensagens = obterMensagens();
  const naoLidas = todasMensagens.filter((m) => !m.lida).length;
  contadorMensagens.textContent = naoLidas > 0
    ? `${todasMensagens.length} · ${naoLidas} nova`
    : `${todasMensagens.length}`;

  const barraAntiga = painelMensagens ? painelMensagens.querySelector('.barra-filtros-velvet') : null;
  if (barraAntiga) barraAntiga.remove();

  if (painelMensagens && todasMensagens.length > 0) {
    const barraFiltros = criarBarraFiltros(todasMensagens);
    barraFiltros.classList.add('barra-filtros-velvet');
    painelMensagens.insertBefore(barraFiltros, listaMensagens);
  }

  const mensagensExibidas = filtroAtual === TODOS_ENVELOPES
    ? todasMensagens
    : todasMensagens.filter((m) => m.envelope === filtroAtual);

  listaMensagens.innerHTML = '';

  if (todasMensagens.length === 0) {
    const vazio = document.createElement('li');
    vazio.className = 'mensagem-vazia';
    vazio.textContent = 'Nenhuma mensagem salva neste navegador ainda.';
    listaMensagens.appendChild(vazio);
    return;
  }

  if (mensagensExibidas.length === 0) {
    const vazioFiltro = document.createElement('li');
    vazioFiltro.className = 'mensagem-vazia';
    vazioFiltro.textContent = 'Nenhuma mensagem nesse tipo de envelope.';
    listaMensagens.appendChild(vazioFiltro);
    return;
  }

  mensagensExibidas.forEach((item) => {
    const li = document.createElement('li');
    li.className = item.lida ? 'item-mensagem lida' : 'item-mensagem';

    const topo = document.createElement('div');
    topo.className = 'topo-mensagem';

    const nomeRemetente = item.remetente || '🕵️ Anônimo';
    const spanEnvelope = document.createElement('span');
    spanEnvelope.textContent = item.lida
      ? `${item.envelope} · ${nomeRemetente} · Lida`
      : `${item.envelope} · ${nomeRemetente}`;

    const spanHora = document.createElement('span');
    spanHora.className = 'hora-mensagem';
    spanHora.textContent = item.hora || '';

    topo.appendChild(spanEnvelope);
    topo.appendChild(spanHora);

    const pTexto = document.createElement('p');
    pTexto.className = 'texto-mensagem';
    pTexto.textContent = item.texto;

    li.appendChild(topo);
    li.appendChild(pTexto);

    if (item.dica) {
      const pDica = document.createElement('p');
      pDica.className = 'dica-mensagem';
      pDica.textContent = `Dica: ${item.dica}`;
      li.appendChild(pDica);
    }

    const acoes = document.createElement('div');
    acoes.className = 'acoes-item';

    const btnCopiarMsg = document.createElement('button');
    btnCopiarMsg.type = 'button';
    btnCopiarMsg.className = 'btn-acao-mini';
    btnCopiarMsg.textContent = 'Copiar';
    btnCopiarMsg.addEventListener('click', async () => {
      const linhas = [
        `[${item.envelope}] De: ${nomeRemetente}`,
        item.texto
      ];
      if (item.dica) linhas.push(`Dica: ${item.dica}`);

      const ok = await copiarTexto(linhas.join('\n'));
      mostrarAviso(
        ok ? '📋 Mensagem copiada!' : 'Não foi possível copiar automaticamente.',
        ok ? 'sucesso' : 'erro',
        2500
      );
    });

    const btnStory = document.createElement('button');
    btnStory.type = 'button';
    btnStory.className = 'btn-acao-mini';
    btnStory.textContent = 'Story';
    btnStory.addEventListener('click', () => gerarCartaoStory(item));

    const btnLida = document.createElement('button');
    btnLida.type = 'button';
    btnLida.className = 'btn-acao-mini';
    btnLida.textContent = item.lida ? 'Marcar não lida' : 'Marcar lida';
    btnLida.addEventListener('click', () => alternarLida(item.id));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn-acao-mini';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => excluirMensagem(item.id));

    acoes.appendChild(btnCopiarMsg);
    acoes.appendChild(btnStory);
    acoes.appendChild(btnLida);
    acoes.appendChild(btnExcluir);
    li.appendChild(acoes);

    listaMensagens.appendChild(li);
  });
}

if (campoMensagem) {
  campoMensagem.setAttribute('maxlength', String(LIMITE_CARACTERES));
  campoMensagem.addEventListener('input', atualizarContadorCaracteres);
}

if (btnCopiarLink) {
  btnCopiarLink.addEventListener('click', async () => {
    const linkAtual = window.location.href;
    try {
      const copiou = await copiarTexto(linkAtual);
      if (copiou) {
        mostrarAviso('🔗 Link copiado para a área de transferência!', 'sucesso', 3000);
      } else {
        mostrarAviso(`🔗 Link: ${linkAtual}`, 'sucesso', 6000);
      }
    } catch (erro) {
      mostrarAviso(`🔗 Link: ${linkAtual}`, 'sucesso', 6000);
    }
  });
}

botoesEnvelope.forEach((botao) => {
  botao.addEventListener('click', () => {
    botoesEnvelope.forEach((b) => b.classList.remove('ativo'));
    botao.classList.add('ativo');

    const textoBotao = botao.textContent.trim();
    envelopeAtual = textoBotao;

    if (campoMensagem && dicasPorModo[textoBotao]) {
      campoMensagem.placeholder = dicasPorModo[textoBotao];
    }
  });
});

if (botaoEnviar) {
  botaoEnviar.addEventListener('click', async () => {
    const textoDigitado = campoMensagem ? campoMensagem.value.trim() : '';
    const remetenteDigitado = campoRemetente ? campoRemetente.value.trim() : '';
    const dicaDigitada = campoDica ? campoDica.value.trim() : '';

    if (textoDigitado === '') {
      mostrarAviso('Escreva alguma mensagem antes de enviar.', 'erro', 3000);
      if (campoMensagem) campoMensagem.focus();
      return;
    }

    const remetenteFinal = remetenteDigitado || '🕵️ Anônimo';
    const horaAtual = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const novaMensagem = {
      id: Date.now(),
      envelope: envelopeAtual,
      remetente: remetenteFinal,
      texto: textoDigitado,
      dica: dicaDigitada,
      lida: false,
      hora: horaAtual
    };

    botaoEnviar.disabled = true;

    let enviouExterno = false;
    try {
      enviouExterno = await enviarParaFormspree({
        envelope: envelopeAtual,
        remetente: remetenteFinal,
        mensagem: textoDigitado,
        dica: dicaDigitada,
        hora: horaAtual
      });
    } catch (erro) {
      mostrarAviso('Aviso: sem envio externo agora, mas salvo localmente.', 'erro', 3500);
    } finally {
      botaoEnviar.disabled = false;
    }

    const mensagensAtuais = obterMensagens();
    mensagensAtuais.unshift(novaMensagem);
    salvarMensagens(mensagensAtuais);
    renderizarMensagens();

    mostrarAviso(
      enviouExterno
        ? `💌 Mensagem de ${remetenteFinal} enviada com sucesso!`
        : `💌 Salvo por ${remetenteFinal}! (Configure o Formspree para receber de fora)`,
      'sucesso',
      4000
    );

    if (campoMensagem) campoMensagem.value = '';
    if (campoRemetente) campoRemetente.value = '';
    if (campoDica) campoDica.value = '';
    atualizarContadorCaracteres();
  });
}

if (btnCaixaEntrada && painelMensagens) {
  btnCaixaEntrada.addEventListener('click', () => {
    painelMensagens.classList.toggle('oculto');
  });
}

if (btnFecharStories && areaStories) {
  btnFecharStories.addEventListener('click', () => {
    areaStories.classList.add('oculto');
  });
}

if (btnLimparMensagens) {
  btnLimparMensagens.addEventListener('click', () => {
    const mensagensAtuais = obterMensagens();

    if (mensagensAtuais.length === 0) {
      mostrarAviso('A Caixa de Entrada já está vazia.', '', 2500);
      return;
    }

    const confirmou = window.confirm(
      'Tem certeza de que deseja apagar todas as mensagens da Caixa de Entrada?'
    );

    if (!confirmou) return;

    localStorage.removeItem(CHAVE_STORAGE);
    filtroAtual = TODOS_ENVELOPES;
    if (areaStories) areaStories.classList.add('oculto');
    renderizarMensagens();
    mostrarAviso('🗑️ Todas as mensagens foram apagadas.', 'sucesso', 2500);
  });
}

atualizarContadorCaracteres();
renderizarMensagens();
