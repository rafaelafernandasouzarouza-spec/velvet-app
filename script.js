import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  updateDoc,
  doc,
  query,
  where,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAf1hVIKlbsQ-17FBPv3igQVtIDDO7n6jc",
  authDomain: "velvet-app-e5125.firebaseapp.com",
  projectId: "velvet-app-e5125",
  storageBucket: "velvet-app-e5125.firebasestorage.app",
  messagingSenderId: "626686979367",
  appId: "1:626686979367:web:cc33256b456f023a234d02",
  measurementId: "G-05HM52219V"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const db = getFirestore(app);

const COLECAO_PERFIS = "perfis";
const COLECAO_MENSAGENS = "mensagens";
const LIMITE_CARACTERES = 500;
const TODOS_ENVELOPES = "TODOS";
const ENVELOPES_VALIDOS = ["Correio Elegante", "Confissão", "Música", "Amigo(a)"];

function normalizarHandle(valor) {
  return (valor || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9._-]/g, "");
}

const params = new URLSearchParams(window.location.search);
const usuarioAtual = normalizarHandle(params.get("para")) || "rafaela";

const botoesEnvelope = document.querySelectorAll(".btn-envelope");
const botoesCor = document.querySelectorAll(".btn-cor");
const campoMensagem = document.getElementById("mensagem");
const campoRemetente = document.getElementById("remetente");
const campoDica = document.getElementById("dica");
const avisoEnvio = document.getElementById("aviso-envio");
const botaoEnviar = document.querySelector(".btn-enviar");
const contadorCaracteres = document.getElementById("contador-caracteres");
const btnCopiarLink = document.getElementById("btn-copiar-link");

const btnLoginGoogle = document.getElementById("btn-login-google");
const btnSairGoogle = document.getElementById("btn-sair-google");
const statusConta = document.getElementById("status-conta");

const inputNovoUsuario = document.getElementById("novo-usuario");
const btnCriarPerfil = document.getElementById("btn-criar-perfil");

const nomePerfilEl = document.getElementById("nome-perfil");
const btnCaixaEntrada = document.getElementById("btn-caixa-entrada");
const painelMensagens = document.getElementById("painel-mensagens");
const listaMensagens = document.getElementById("lista-mensagens");
const contadorMensagens = document.getElementById("contador-mensagens");
const btnLimparMensagens = document.getElementById("btn-limpar-mensagens");

const areaStories = document.getElementById("area-stories");
const canvasStories = document.getElementById("canvas-stories");
const linkBaixarStories = document.getElementById("link-baixar-stories");
const btnFecharStories = document.getElementById("btn-fechar-stories");

let envelopeAtual = "Correio Elegante";
let filtroAtual = TODOS_ENVELOPES;
let timerAviso = null;
let cacheMensagens = [];
let usuarioLogado = null;
let perfilAtual = null;

const chaveCorPerfil = `velvet_cor_${usuarioAtual}`;
let corAtual = localStorage.getItem(chaveCorPerfil) || "#fb7185";

const dicasPorModo = {
  "Correio Elegante": "Mande uma cantada, um elogio ou dê uma dica de quem você é...",
  "Confissão": "Conte um segredo ou algo que nunca teve coragem de falar...",
  "Música": "Escreva o nome de uma música que te lembra essa pessoa...",
  "Amigo(a)": "Mande uma zoeira saudável, elogio de turma ou lembrança de vocês..."
};

function mostrarAviso(texto, tipo = "", duracao = 3500) {
  if (!avisoEnvio) return;
  if (timerAviso) {
    clearTimeout(timerAviso);
    timerAviso = null;
  }
  avisoEnvio.textContent = texto;
  avisoEnvio.className = tipo ? `aviso-envio ${tipo}` : "aviso-envio";
  if (texto && duracao > 0) {
    timerAviso = setTimeout(() => {
      avisoEnvio.textContent = "";
      avisoEnvio.className = "aviso-envio";
    }, duracao);
  }
}

function aplicarCorTema(cor, salvarLocal = true) {
  corAtual = cor || "#fb7185";
  if (salvarLocal) {
    localStorage.setItem(chaveCorPerfil, corAtual);
  }
  document.documentElement.style.setProperty("--cor-destaque", corAtual);
  if (nomePerfilEl) {
    nomePerfilEl.style.color = corAtual;
  }
  botoesCor.forEach((btn) => {
    const ativa = btn.dataset.cor === corAtual;
    btn.classList.toggle("ativo", ativa);
    btn.style.borderColor = ativa ? "#ffffff" : "transparent";
  });
}

function ehDonoDoPerfil() {
  return Boolean(usuarioLogado && perfilAtual && perfilAtual.uid === usuarioLogado.uid);
}

function atualizarEstadoConta() {
  const dono = ehDonoDoPerfil();

  if (statusConta) {
    statusConta.textContent = usuarioLogado
      ? dono
        ? `Logado (dono de @${usuarioAtual})`
        : `Logado como ${usuarioLogado.displayName || "conta Google"}`
      : "Visitante";
  }

  if (btnLoginGoogle) {
    btnLoginGoogle.classList.toggle("oculto", Boolean(usuarioLogado));
  }
  if (btnSairGoogle) {
    btnSairGoogle.classList.toggle("oculto", !usuarioLogado);
  }
  if (btnLimparMensagens) {
    btnLimparMensagens.disabled = !dono;
  }
  if (btnCriarPerfil) {
    btnCriarPerfil.textContent = usuarioLogado ? "Criar / Abrir @" : "Criar link (Google)";
  }
}

async function carregarPerfilFirestore() {
  try {
    const snap = await getDoc(doc(db, COLECAO_PERFIS, usuarioAtual));
    perfilAtual = snap.exists() ? { id: snap.id, ...snap.data() } : null;
    if (perfilAtual && perfilAtual.cor) {
      aplicarCorTema(perfilAtual.cor, true);
    }
  } catch (erro) {
    console.error("Erro ao carregar perfil:", erro);
    perfilAtual = null;
  }
  atualizarEstadoConta();
}

async function salvarCorNoFirestore(cor) {
  aplicarCorTema(cor, true);
  if (!ehDonoDoPerfil()) return;
  try {
    await updateDoc(doc(db, COLECAO_PERFIS, usuarioAtual), { cor });
    perfilAtual.cor = cor;
  } catch (erro) {
    mostrarAviso("Não foi possível salvar a cor na nuvem.", "erro", 3000);
  }
}

async function reivindicarOuAbrirHandle() {
  if (!inputNovoUsuario) return;
  const handle = normalizarHandle(inputNovoUsuario.value);
  if (!handle) {
    mostrarAviso("Digite um @ válido (ex: ana ou joao.silva).", "erro", 3000);
    inputNovoUsuario.focus();
    return;
  }

  let usuario = usuarioLogado;
  if (!usuario) {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      usuario = cred.user;
      usuarioLogado = usuario;
      atualizarEstadoConta();
    } catch (erro) {
      console.error("Login cancelado/falhou:", erro);
      mostrarAviso("É preciso entrar com Google para criar ou reivindicar um link.", "erro", 4000);
      return;
    }
  }

  const url = new URL(window.location.href);
  url.searchParams.set("para", handle);

  try {
    const refPerfil = doc(db, COLECAO_PERFIS, handle);
    const snap = await getDoc(refPerfil);

    if (!snap.exists()) {
      await setDoc(refPerfil, {
        uid: usuario.uid,
        handle,
        cor: corAtual,
        criadoEm: Date.now()
      });
      mostrarAviso(`@${handle} criado na sua conta Google!`, "sucesso", 2500);
    } else if (snap.data().uid !== usuario.uid) {
      mostrarAviso(`@${handle} já pertence a outra conta Google.`, "erro", 3500);
      return;
    }

    window.location.assign(url.toString());
  } catch (erro) {
    console.error("Erro ao reivindicar @:", erro);
    mostrarAviso("Erro ao salvar o perfil no Firestore.", "erro", 3500);
  }
}

async function copiarTexto(texto) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texto);
    return true;
  }
  const areaTemp = document.createElement("textarea");
  areaTemp.value = texto;
  areaTemp.setAttribute("readonly", "");
  areaTemp.style.position = "fixed";
  areaTemp.style.left = "-9999px";
  document.body.appendChild(areaTemp);
  areaTemp.select();
  let copiou = false;
  try {
    copiou = document.execCommand("copy");
  } finally {
    document.body.removeChild(areaTemp);
  }
  return copiou;
}

function quebrarLinhas(ctx, texto, larguraMaxima) {
  const palavras = texto.split(/\s+/);
  const linhas = [];
  let linhaAtual = "";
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
  const ctx = canvasStories.getContext("2d");
  const w = canvasStories.width;
  const h = canvasStories.height;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#1a0b10");
  grad.addColorStop(0.5, "#0d0a0b");
  grad.addColorStop(1, "#18090e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = corAtual;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, w - 112, h - 112);
  ctx.globalAlpha = 1;

  const handle = nomePerfilEl ? nomePerfilEl.textContent.trim() : `@${usuarioAtual}`;
  ctx.fillStyle = corAtual;
  ctx.font = 'bold 38px "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(`VELVET · ${handle}`, w / 2, 220);

  ctx.fillStyle = "#161113";
  ctx.fillRect(110, 460, w - 220, 960);
  ctx.strokeStyle = corAtual;
  ctx.lineWidth = 3;
  ctx.strokeRect(110, 460, w - 220, 960);

  const nomeRemetente = item.remetente || "Anônimo";
  ctx.fillStyle = corAtual;
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.fillText(`${item.envelope} · ${nomeRemetente}`, w / 2, 550);

  ctx.fillStyle = "#f8fafc";
  ctx.font = '500 48px "Segoe UI", sans-serif';
  const linhasMsg = quebrarLinhas(ctx, `"${item.texto}"`, w - 300);
  let yTexto = 690;
  linhasMsg.slice(0, 10).forEach((linha) => {
    ctx.fillText(linha, w / 2, yTexto);
    yTexto += 66;
  });

  if (item.dica) {
    ctx.fillStyle = corAtual;
    ctx.font = 'italic 32px "Segoe UI", sans-serif';
    ctx.fillText(`Dica: ${item.dica}`, w / 2, 1340);
  }

  ctx.fillStyle = "#94a3b8";
  ctx.font = '28px "Segoe UI", sans-serif';
  ctx.fillText("Mande a sua no link do perfil", w / 2, h - 140);

  areaStories.classList.remove("oculto");
  linkBaixarStories.href = canvasStories.toDataURL("image/png");
  areaStories.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function carregarMensagensFirestore() {
  if (!ehDonoDoPerfil()) {
    cacheMensagens = [];
    renderizarMensagens();
    return;
  }

  try {
    const q = query(
      collection(db, COLECAO_MENSAGENS),
      where("donoUid", "==", usuarioLogado.uid),
      where("para", "==", usuarioAtual),
      orderBy("criadoEm", "desc")
    );
    const snapshot = await getDocs(q);
    cacheMensagens = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (erro) {
    try {
      const qSimples = query(
        collection(db, COLECAO_MENSAGENS),
        where("donoUid", "==", usuarioLogado.uid),
        where("para", "==", usuarioAtual)
      );
      const snapshot = await getDocs(qSimples);
      cacheMensagens = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
    } catch (erro2) {
      mostrarAviso("Não foi possível carregar sua Caixa de Entrada.", "erro", 4000);
    }
  }
  renderizarMensagens();
}

async function alternarLida(item) {
  if (!ehDonoDoPerfil()) return;
  try {
    await updateDoc(doc(db, COLECAO_MENSAGENS, item.id), { lida: !item.lida });
    await carregarMensagensFirestore();
  } catch (erro) {
    mostrarAviso("Erro ao atualizar mensagem.", "erro", 3000);
  }
}

async function excluirMensagem(id) {
  if (!ehDonoDoPerfil()) return;
  try {
    await deleteDoc(doc(db, COLECAO_MENSAGENS, id));
    await carregarMensagensFirestore();
  } catch (erro) {
    mostrarAviso("Erro ao excluir mensagem.", "erro", 3000);
  }
}

function criarBarraFiltros(mensagens) {
  const opcoes = [TODOS_ENVELOPES, ...ENVELOPES_VALIDOS];
  const barra = document.createElement("div");
  barra.className = "acoes-caixa barra-filtros-velvet";
  barra.style.flexWrap = "wrap";
  barra.style.justifyContent = "flex-start";

  opcoes.forEach((opcao) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-acao-mini";
    const qtd = opcao === TODOS_ENVELOPES
      ? mensagens.length
      : mensagens.filter((m) => m.envelope === opcao).length;
    btn.textContent = opcao === TODOS_ENVELOPES ? `Todas (${qtd})` : `${opcao} (${qtd})`;
    if (filtroAtual === opcao) {
      btn.style.borderColor = corAtual;
      btn.style.color = "#ffffff";
    }
    btn.addEventListener("click", () => {
      filtroAtual = opcao;
      renderizarMensagens();
    });
    barra.appendChild(btn);
  });

  return barra;
}

function renderizarMensagens() {
  if (!listaMensagens || !contadorMensagens) return;

  if (!ehDonoDoPerfil()) {
    contadorMensagens.textContent = "Privada";
    const barraAntiga = painelMensagens ? painelMensagens.querySelector(".barra-filtros-velvet") : null;
    if (barraAntiga) barraAntiga.remove();
    listaMensagens.innerHTML = "";
    const li = document.createElement("li");
    li.className = "mensagem-vazia";
    li.textContent = perfilAtual
      ? `Entre com a conta Google dona de @${usuarioAtual} para ler a Caixa de Entrada.`
      : `@${usuarioAtual} ainda não foi reivindicado. Entre com Google e clique em "Criar / Abrir @".`;
    listaMensagens.appendChild(li);
    return;
  }

  const todasMensagens = cacheMensagens;
  const naoLidas = todasMensagens.filter((m) => !m.lida).length;
  contadorMensagens.textContent = naoLidas > 0
    ? `${todasMensagens.length} · ${naoLidas} nova`
    : `${todasMensagens.length}`;

  const barraAntiga = painelMensagens ? painelMensagens.querySelector(".barra-filtros-velvet") : null;
  if (barraAntiga) barraAntiga.remove();
  if (painelMensagens && todasMensagens.length > 0) {
    painelMensagens.insertBefore(criarBarraFiltros(todasMensagens), listaMensagens);
  }

  const mensagensExibidas = filtroAtual === TODOS_ENVELOPES
    ? todasMensagens
    : todasMensagens.filter((m) => m.envelope === filtroAtual);

  listaMensagens.innerHTML = "";

  if (mensagensExibidas.length === 0) {
    const vazio = document.createElement("li");
    vazio.className = "mensagem-vazia";
    vazio.textContent = todasMensagens.length === 0
      ? `Nenhuma mensagem para @${usuarioAtual} ainda.`
      : "Nenhuma mensagem nesse tipo de envelope.";
    listaMensagens.appendChild(vazio);
    return;
  }

  mensagensExibidas.forEach((item) => {
    const li = document.createElement("li");
    li.className = item.lida ? "item-mensagem lida" : "item-mensagem";

    const topo = document.createElement("div");
    topo.className = "topo-mensagem";
    const nomeRemetente = item.remetente || "Anônimo";
    const spanEnvelope = document.createElement("span");
    spanEnvelope.textContent = item.lida
      ? `${item.envelope} · ${nomeRemetente} · Lida`
      : `${item.envelope} · ${nomeRemetente}`;
    const spanHora = document.createElement("span");
    spanHora.className = "hora-mensagem";
    spanHora.textContent = item.hora || "";
    topo.append(spanEnvelope, spanHora);

    const pTexto = document.createElement("p");
    pTexto.className = "texto-mensagem";
    pTexto.textContent = item.texto;
    li.append(topo, pTexto);

    if (item.dica) {
      const pDica = document.createElement("p");
      pDica.className = "dica-mensagem";
      pDica.textContent = `Dica: ${item.dica}`;
      li.appendChild(pDica);
    }

    const acoes = document.createElement("div");
    acoes.className = "acoes-item";

    const btnCopiarMsg = document.createElement("button");
    btnCopiarMsg.type = "button";
    btnCopiarMsg.className = "btn-acao-mini";
    btnCopiarMsg.textContent = "Copiar";
    btnCopiarMsg.addEventListener("click", async () => {
      const textoCopia = `[${item.envelope}] De: ${nomeRemetente}\n${item.texto}${item.dica ? `\nDica: ${item.dica}` : ""}`;
      const ok = await copiarTexto(textoCopia);
      mostrarAviso(ok ? "Mensagem copiada!" : "Não foi possível copiar.", ok ? "sucesso" : "erro", 2500);
    });

    const btnStory = document.createElement("button");
    btnStory.type = "button";
    btnStory.className = "btn-acao-mini";
    btnStory.textContent = "Story";
    btnStory.addEventListener("click", () => gerarCartaoStory(item));

    const btnLida = document.createElement("button");
    btnLida.type = "button";
    btnLida.className = "btn-acao-mini";
    btnLida.textContent = item.lida ? "Marcar não lida" : "Marcar lida";
    btnLida.addEventListener("click", () => alternarLida(item));

    const btnExcluir = document.createElement("button");
    btnExcluir.type = "button";
    btnExcluir.className = "btn-acao-mini";
    btnExcluir.textContent = "Excluir";
    btnExcluir.addEventListener("click", () => excluirMensagem(item.id));

    acoes.append(btnCopiarMsg, btnStory, btnLida, btnExcluir);
    li.appendChild(acoes);
    listaMensagens.appendChild(li);
  });
}

if (nomePerfilEl) nomePerfilEl.textContent = `@${usuarioAtual}`;
aplicarCorTema(corAtual, false);

if (campoMensagem) {
  campoMensagem.setAttribute("maxlength", String(LIMITE_CARACTERES));
  campoMensagem.addEventListener("input", () => {
    if (contadorCaracteres) {
      contadorCaracteres.textContent = `${campoMensagem.value.length} / ${LIMITE_CARACTERES}`;
    }
  });
}

botoesCor.forEach((btn) => {
  btn.addEventListener("click", () => {
    salvarCorNoFirestore(btn.dataset.cor);
    renderizarMensagens();
  });
});

if (btnLoginGoogle) {
  btnLoginGoogle.addEventListener("click", async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      mostrarAviso("Login com Google concluído!", "sucesso", 2500);
    } catch (erro) {
      console.error(erro);
      mostrarAviso("Falha ao entrar com Google.", "erro", 3500);
    }
  });
}

if (btnSairGoogle) {
  btnSairGoogle.addEventListener("click", async () => {
    await signOut(auth);
    if (painelMensagens) painelMensagens.classList.add("oculto");
    mostrarAviso("Você saiu da conta.", "", 2500);
  });
}

if (btnCriarPerfil) {
  btnCriarPerfil.addEventListener("click", (evento) => {
    evento.preventDefault();
    reivindicarOuAbrirHandle();
  });
}
if (inputNovoUsuario) {
  inputNovoUsuario.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") {
      evento.preventDefault();
      reivindicarOuAbrirHandle();
    }
  });
}

if (btnCopiarLink) {
  btnCopiarLink.addEventListener("click", async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("para", usuarioAtual);
    const linkPessoal = url.toString();
    const ok = await copiarTexto(linkPessoal).catch(() => false);
    mostrarAviso(ok ? `Link de @${usuarioAtual} copiado!` : `Link: ${linkPessoal}`, "sucesso", 4000);
  });
}

botoesEnvelope.forEach((botao) => {
  botao.addEventListener("click", () => {
    botoesEnvelope.forEach((b) => b.classList.remove("ativo"));
    botao.classList.add("ativo");
    const rotuloLimpo = botao.textContent.replace(/^[^\p{L}\p{N}]+/u, "").trim();
    envelopeAtual = ENVELOPES_VALIDOS.includes(rotuloLimpo) ? rotuloLimpo : "Correio Elegante";
    if (campoMensagem && dicasPorModo[envelopeAtual]) {
      campoMensagem.placeholder = dicasPorModo[envelopeAtual];
    }
  });
});

if (botaoEnviar) {
  botaoEnviar.addEventListener("click", async () => {
    const textoDigitado = campoMensagem ? campoMensagem.value.trim() : "";
    const remetenteDigitado = campoRemetente ? campoRemetente.value.trim() : "";
    const dicaDigitada = campoDica ? campoDica.value.trim() : "";

    if (!textoDigitado) {
      mostrarAviso("Escreva alguma mensagem antes de enviar.", "erro", 3000);
      if (campoMensagem) campoMensagem.focus();
      return;
    }

    if (!perfilAtual || !perfilAtual.uid) {
      mostrarAviso(`@${usuarioAtual} ainda não tem dono vinculado. Entre com Google e crie o @.`, "erro", 4500);
      return;
    }

    botaoEnviar.disabled = true;
    try {
      await addDoc(collection(db, COLECAO_MENSAGENS), {
        para: usuarioAtual,
        donoUid: perfilAtual.uid,
        envelope: envelopeAtual,
        remetente: remetenteDigitado || "Anônimo",
        texto: textoDigitado,
        dica: dicaDigitada,
        lida: false,
        hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        criadoEm: Date.now()
      });

      if (campoMensagem) campoMensagem.value = "";
      if (campoRemetente) campoRemetente.value = "";
      if (campoDica) campoDica.value = "";
      if (contadorCaracteres) contadorCaracteres.textContent = `0 / ${LIMITE_CARACTERES}`;
      mostrarAviso(`Mensagem enviada para @${usuarioAtual}!`, "sucesso", 4000);
      if (ehDonoDoPerfil()) await carregarMensagensFirestore();
    } catch (erro) {
      console.error("Erro ao enviar:", erro);
      mostrarAviso("Erro ao enviar mensagem. Verifique as Regras do Firestore.", "erro", 4500);
    } finally {
      botaoEnviar.disabled = false;
    }
  });
}

if (btnCaixaEntrada && painelMensagens) {
  btnCaixaEntrada.addEventListener("click", async () => {
    if (!usuarioLogado) {
      mostrarAviso("Entre com Google para abrir a Caixa de Entrada.", "erro", 3500);
      return;
    }
    painelMensagens.classList.toggle("oculto");
    if (!painelMensagens.classList.contains("oculto")) {
      await carregarMensagensFirestore();
    }
  });
}

if (btnFecharStories && areaStories) {
  btnFecharStories.addEventListener("click", () => areaStories.classList.add("oculto"));
}

if (btnLimparMensagens) {
  btnLimparMensagens.addEventListener("click", async () => {
    if (!ehDonoDoPerfil()) return;
    if (cacheMensagens.length === 0) {
      mostrarAviso("A Caixa de Entrada já está vazia.", "", 2500);
      return;
    }
    if (!window.confirm(`Apagar todas as mensagens de @${usuarioAtual}?`)) return;
    try {
      await Promise.all(cacheMensagens.map((item) => deleteDoc(doc(db, COLECAO_MENSAGENS, item.id))));
      filtroAtual = TODOS_ENVELOPES;
      if (areaStories) areaStories.classList.add("oculto");
      await carregarMensagensFirestore();
      mostrarAviso("Todas as mensagens foram apagadas.", "sucesso", 2500);
    } catch (erro) {
      mostrarAviso("Erro ao limpar mensagens.", "erro", 3000);
    }
  });
}

onAuthStateChanged(auth, async (user) => {
  usuarioLogado = user;
  await carregarPerfilFirestore();
  await carregarMensagensFirestore();
});
