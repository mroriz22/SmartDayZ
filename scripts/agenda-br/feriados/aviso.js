  // ---------- feriados da cidade (só na agenda BR) ----------
  // Este trecho entra no fim do script da agenda BR (scripts/agenda-br.mjs). A agenda em inglês não
  // tem nada disto. As contas ficam em regras.js e as datas em dados.json; aqui é só a tela.
  //
  // A pessoa escolhe a cidade (nunca a localização do aparelho). Uma semana antes de cada feriado
  // aparece um cartão: marcar folga ou dizer que vai trabalhar. Tudo fica em store.feriados:
  //   { cidade: { nome, uf } | null, avisar, facultativo, convite: "nao", resp: { "AAAA-MM-DD": "folga" | "trabalho" } }
  // É um campo a mais na mesma agenda guardada: nada do que já existe muda de lugar.
  // Tudo dentro de um try: se algo aqui falhar, a agenda abre como sempre, só que sem o aviso.
  try {
  const F = window.SmartFeriados;
  if (!F || !F.base) throw new Error("sem as datas");
  const ANTES = 7; // avisa a partir de uma semana antes
  const FER_SOL = '<svg class="ico" aria-hidden="true"><use href="#i-sun"/></svg>';
  let ferPronto = false;   // conta e nuvem já conferidas (ver o fim deste trecho)
  let ferFase = null;      // depois de marcar folga: { dias, destino, itens: [{ id, tipo, ctx, ... , vai }] }
  let ferEmenda = {};      // caixa "folgar também" marcada, por dia de feriado
  let ferDesenhado = "";   // o que está na tela: só redesenha quando muda (não apaga o que se digita)
  let ferTrocando = false; // no perfil, com a busca aberta

  function ferEstado() {
    const f = store.feriados && typeof store.feriados === "object" ? store.feriados : {};
    const cid = f.cidade && typeof f.cidade.nome === "string" && F.base.existe(f.cidade) ? { nome: f.cidade.nome, uf: f.cidade.uf } : null;
    return { cidade: cid, avisar: f.avisar !== false, facultativo: f.facultativo !== false, convite: f.convite || "", resp: f.resp && typeof f.resp === "object" ? f.resp : {} };
  }
  function ferGuardar(muda) {
    const f = Object.assign(ferEstado(), muda);
    // resposta de feriado que já passou há mais de dois meses não serve mais para nada
    const corte = F.somaDias(todayISO, -60);
    f.resp = Object.fromEntries(Object.entries(f.resp).filter(([ds]) => ds >= corte));
    store.feriados = f;
    save();
  }
  function ferResponder(dias, resposta) {
    const resp = Object.assign({}, ferEstado().resp);
    dias.forEach((ds) => { if (resposta) resp[ds] = resposta; else delete resp[ds]; });
    ferGuardar({ resp });
  }

  // ---- jeito de falar das datas e dos lugares ----
  function ferSemana(ds) { return WEEKDAYS[F.diaDaSemana(ds)].replace("-feira", ""); }
  function ferData(ds) { const d = parseISO(ds); return d.getDate() + " de " + MONTHS[d.getMonth()]; }
  function ferNumero(ds) { return parseISO(ds).getDate(); }
  function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function naSemana(ds) { return (["sábado", "domingo"].includes(ferSemana(ds)) ? "no " : "na ") + ferSemana(ds); }
  function naCidade(cid) { return (cid.nome === "Rio de Janeiro" ? "no " : "em ") + cid.nome; }
  function ferFaltam(ds) {
    const n = F.diasEntre(todayISO, ds);
    return n <= 0 ? "É hoje" : n === 1 ? "É amanhã" : "Faltam " + n + " dias";
  }
  function ferSelo(f, cid) {
    if (f.tipo === "facultativo") return "Ponto facultativo " + naCidade(cid);
    if (f.tipo === "aconferir") return f.motivo === "muda" ? "Dia a confirmar " + F.base.noEstado(cid.uf) : "Ainda não conferido " + naCidade(cid);
    return f.onde === "pais" ? "Feriado nacional" : f.onde === "estado" ? "Feriado " + F.base.noEstado(cid.uf) : "Feriado " + naCidade(cid);
  }
  function ferExplica(f, cid) {
    const lugar = naCidade(cid), ano = f.data.slice(0, 4);
    if (f.tipo === "facultativo") return "Não é feriado: órgão público pode fechar e cada empresa decide se abre.";
    if (f.motivo === "muda") return "O governo do estado costuma passar esse feriado para perto do fim de semana. Vale conferir o dia certo de " + ano + ".";
    if (f.motivo === "feriadoOutroAno") return "Em " + f.anoVisto + " foi feriado " + lugar + ". Falta conferir o calendário de " + ano + " da prefeitura.";
    if (f.motivo === "outroAno") return "Em " + f.anoVisto + " foi ponto facultativo " + lugar + ", e não feriado. Falta conferir o calendário de " + ano + " da prefeitura.";
    if (f.motivo === "semCalendario") return "Não está na lei de feriados " + lugar.replace(/^em /, "de ").replace(/^no /, "do ") + " que a gente conferiu. Falta ver o calendário de " + ano + " da prefeitura.";
    if (f.tipo === "aconferir") return maiuscula(lugar) + " pode ser feriado: vale olhar no site da prefeitura.";
    return f.onde === "pais" ? "Vale no Brasil todo." : f.onde === "estado" ? "Vale para todas as cidades do estado." : "É lei da cidade: vale só " + lugar + ".";
  }

  // ---- o que a pessoa tem no dia, em todas as agendas (a folga vale para todas) ----
  function ferItens(ds) {
    const r = [];
    store.contexts.forEach((c) => {
      const d = store.data[c.id]; if (!d) return;
      d.events.forEach((e) => { if (e.date === ds && !e.done) r.push({ id: e.id, tipo: "event", ctx: c.id, titulo: e.title, hora: e.time || "", serie: !!e.serie }); });
      d.tasks.forEach((t) => {
        const ini = t.start || t.due, fim = t.due || t.start;
        if (t.done || fim !== ds || d.tasks.some((x) => x.parentId === t.id && x.entrega && !x.done)) return;
        r.push({ id: t.id, tipo: "task", ctx: c.id, titulo: t.title, hora: t.time || "", serie: !!t.serie, umDia: ini === fim });
      });
      // rotina que ainda não virou item nesse dia (a agenda só cria os da semana)
      if (isDayOff(ds) && c.name !== "Pessoal") return;
      const ids = new Set(d.events.concat(d.tasks).map((x) => x.id));
      (d.series || []).forEach((s) => {
        if (R.ocorre(s, ds) && !ids.has(idDoDia(s, ds))) r.push({ id: idDoDia(s, ds), tipo: s.tipo, ctx: c.id, titulo: s.modelo.title, hora: s.modelo.time || "", serie: true });
      });
    });
    return r;
  }
  function ferQuantos(itens) {
    const e = itens.filter((x) => x.tipo === "event").length, t = itens.length - e, p = [];
    if (e) p.push(e + (e > 1 ? " compromissos" : " compromisso"));
    if (t) p.push(t + (t > 1 ? " tarefas" : " tarefa"));
    return p.join(" e ");
  }
  function ferPassar(item, destino) {
    const d = store.data[item.ctx]; if (!d) return;
    if (item.tipo === "event") { const e = d.events.find((x) => x.id === item.id); if (e) e.date = destino; return; }
    const t = d.tasks.find((x) => x.id === item.id); if (!t) return;
    const de = t.due || t.start;
    if (t.start === de) t.start = destino;
    if (t.due) t.due = destino;
    if (t.entrega) { const mae = d.tasks.find((x) => x.id === t.parentId); if (mae && mae.due === de) mae.due = destino; }
  }

  // ---- qual aviso mostrar agora ----
  function ferProximo() {
    const f = ferEstado();
    if (!f.cidade || !f.avisar) return null;
    return F.base.entre(f.cidade, todayISO, F.somaDias(todayISO, ANTES)).find((x) => {
      if (f.resp[x.data] || isDayOff(x.data) || F.diaDaSemana(x.data) === 0) return false;
      // "só feriado": some o que é ou foi ponto facultativo; o que pode ser feriado continua avisando
      return f.facultativo || x.tipo === "feriado" || (x.tipo === "aconferir" && !["outroAno", "semCalendario"].includes(x.motivo));
    }) || null;
  }

  // Conta aberta em mais de um aparelho: vence a última gravação. Se a nuvem está sendo lida neste
  // instante, espera terminar antes de gravar, para não passar por cima do que veio do outro.
  async function ferSemCorrida(fn) {
    for (let i = 0; pulling && i < 50; i++) await new Promise((r) => setTimeout(r, 100));
    fn();
  }
  function ferDesfazivel(msg, desfazer) {
    toast(msg, "ok");
    const t = $("#toast"), b = document.createElement("button");
    b.type = "button"; b.className = "fer-desfazer"; b.textContent = "Desfazer";
    b.addEventListener("click", () => { t.classList.remove("show"); b.remove(); ferSemCorrida(desfazer); });
    t.appendChild(b);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove("show"); b.remove(); }, 7000);
  }

  // ---- busca da cidade: a mesma no cartão e no perfil ----
  function ferMontarBusca(alvo, id, aoEscolher) {
    alvo.className = "fer-busca";
    alvo.innerHTML = '<input type="text" id="' + id + '" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="' + id + 'Lista" aria-label="Sua cidade" placeholder="Digite sua cidade" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search">' +
      '<div class="fer-lista" id="' + id + 'Lista" role="listbox" aria-label="Cidades" hidden></div>';
    const campo = alvo.querySelector("input"), lista = alvo.querySelector(".fer-lista");
    let achadas = [], atual = 0;
    const pintar = () => {
      achadas = F.base.buscar(campo.value, 6);
      atual = Math.min(atual, Math.max(achadas.length - 1, 0));
      const digitou = campo.value.trim().length >= 2;
      lista.hidden = !digitou; campo.setAttribute("aria-expanded", String(digitou));
      lista.innerHTML = "";
      achadas.forEach((c, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.id = id + "Op" + i; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(i === atual));
        b.className = i === atual ? "atual" : ""; b.append(c.nome, " ");
        const uf = document.createElement("span"); uf.textContent = c.uf; b.appendChild(uf);
        b.addEventListener("click", () => aoEscolher(c));
        lista.appendChild(b);
      });
      if (digitou && !achadas.length) lista.innerHTML = "<p>Não achei essa cidade. Confira se o nome está completo.</p>";
      if (achadas.length) campo.setAttribute("aria-activedescendant", id + "Op" + atual); else campo.removeAttribute("aria-activedescendant");
    };
    campo.addEventListener("input", () => { atual = 0; pintar(); });
    campo.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && achadas[atual]) { e.preventDefault(); aoEscolher(achadas[atual]); }
      else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && achadas.length) {
        e.preventDefault(); atual = (atual + (e.key === "ArrowDown" ? 1 : achadas.length - 1)) % achadas.length; pintar();
      }
    });
    return campo;
  }
  function ferEscolherCidade(c) {
    ferSemCorrida(() => {
      const antes = ferEstado().cidade;
      ferTrocando = false; ferFase = null;
      // cidade nova, feriados novos: a resposta "vou trabalhar" de outra cidade não vale aqui
      const mudou = !antes || antes.nome !== c.nome || antes.uf !== c.uf;
      const resp = mudou ? Object.fromEntries(Object.entries(ferEstado().resp).filter(([, r]) => r !== "trabalho")) : ferEstado().resp;
      ferGuardar({ cidade: { nome: c.nome, uf: c.uf }, resp });
      render(); ferPerfil();
      toast(F.base.conferida(c)
        ? "Pronto: a agenda avisa uma semana antes dos feriados " + naCidade(c) + "."
        : "Pronto. " + maiuscula(naCidade(c)) + " a agenda avisa os feriados do país e do estado. Os da cidade ainda não foram conferidos.", "ok");
    });
  }

  // ---- cartão no alto da agenda ----
  const ferCartao = document.createElement("section");
  ferCartao.className = "panel fer"; ferCartao.id = "ferCartao"; ferCartao.hidden = true;
  ferCartao.tabIndex = -1;
  $("#viewAgenda").insertBefore(ferCartao, $("#viewAgenda").firstChild);

  function ferDesenhar() {
    const f = ferEstado(), prox = ferPronto && !ferFase ? ferProximo() : null;
    const itens = prox ? ferItens(prox.data) : [];
    const tela = !ferPronto ? "" : ferFase ? "folga" : !f.cidade ? (f.convite === "nao" ? "" : "convite") : prox ? "aviso" : "";
    const sinal = tela + JSON.stringify([tela === "folga" ? ferFase : 0, prox, itens, f.cidade, todayISO, prox ? isDayOff(F.base.emenda(prox.data) || "") : 0]);
    if (sinal === ferDesenhado) return;
    ferDesenhado = sinal;
    ferCartao.hidden = !tela;
    if (tela === "convite") ferTelaConvite();
    else if (tela === "aviso") ferTelaAviso(prox, f.cidade, itens);
    else if (tela === "folga") ferTelaFolga();
    else ferCartao.innerHTML = "";
  }
  function ferTelaConvite() {
    ferCartao.innerHTML = "<h2>Quer saber antes dos feriados da sua cidade?</h2>" +
      "<p>Escolha a cidade. Uma semana antes de cada feriado, a agenda pergunta se você vai folgar.</p>" +
      '<div></div><p class="nota">A gente guarda só o nome da cidade. O app não pede a localização do seu celular.</p>' +
      '<button type="button" class="fer-link" id="ferNao">Agora não</button>';
    ferMontarBusca(ferCartao.querySelector("div"), "ferCidade", ferEscolherCidade);
    $("#ferNao").addEventListener("click", () => ferSemCorrida(() => {
      ferGuardar({ convite: "nao" }); render();
      toast("Tudo bem. Se mudar de ideia, a cidade fica no seu perfil.", "ok");
    }));
  }
  function ferTelaAviso(prox, cid, itens) {
    const ds = prox.data, vizinho = F.base.emenda(ds);
    const juntar = vizinho && vizinho >= todayISO && !isDayOff(vizinho) && (F.base.doDia(cid, vizinho) || {}).tipo !== "feriado" ? vizinho : null;
    ferCartao.innerHTML = '<div class="topo">' + FER_SOL + " <span>" + ferFaltam(ds) + "</span></div><h2></h2>" +
      '<div class="dia">' + maiuscula(WEEKDAYS[F.diaDaSemana(ds)]) + ", " + ferData(ds) + "</div>" +
      '<div class="selo ' + prox.tipo + '"></div><p id="ferExplica"></p>' +
      (itens.length ? "<p><b>Você tem " + ferQuantos(itens) + " nesse dia.</b></p>" : "") +
      (juntar ? '<label class="junto"><input type="checkbox" id="ferJunto"' + (ferEmenda[ds] ? " checked" : "") + "> Folgar também " + naSemana(juntar) + ", dia " + ferNumero(juntar) + "</label>" : "") +
      '<div class="acoes"><button type="button" class="btn" id="ferFolga">Marcar folga</button><button type="button" class="btn-ghost" id="ferTrabalho">Vou trabalhar</button></div>';
    ferCartao.querySelector("h2").textContent = prox.nome;
    ferCartao.querySelector(".selo").textContent = ferSelo(prox, cid);
    $("#ferExplica").textContent = ferExplica(prox, cid);
    if (juntar) $("#ferJunto").addEventListener("change", (e) => { ferEmenda[ds] = e.target.checked; });
    $("#ferFolga").addEventListener("click", () => ferSemCorrida(() => ferMarcarFolga(juntar && ferEmenda[ds] ? [ds, juntar].sort() : [ds], ds)));
    $("#ferTrabalho").addEventListener("click", () => ferSemCorrida(() => {
      ferResponder([ds], "trabalho"); render();
      ferDesfazivel("Combinado: " + ferSemana(ds) + ", dia " + ferNumero(ds) + ", é dia normal.", () => { ferResponder([ds], null); render(); });
    }));
  }
  function ferMarcarFolga(dias, feriado) {
    $("#toast").classList.remove("show"); // o recado de antes cobria os botões no celular
    ferResponder([feriado], "folga");
    dias.forEach((ds) => { if (!isDayOff(ds)) toggleDayOff(ds); });
    const cid = ferEstado().cidade, destino = F.base.proximoDiaDeTrabalho(cid, dias[dias.length - 1], store.daysOff);
    // a rotina de outras agendas já saiu desse dia (é o que a folga faz); a da Pessoal fica
    const itens = [];
    dias.forEach((ds) => ferItens(ds).filter((x) => !x.serie).forEach((x) => itens.push(Object.assign(x, { dia: ds, vai: x.tipo === "task" }))));
    ferFase = itens.length ? { dias, destino, itens } : null;
    render();
    if (ferFase) ferCartao.focus({ preventScroll: true }); // o botão tocado saiu da tela
    if (!ferFase) {
      ferDesfazivel("Folga marcada: " + dias.map((ds) => ferSemana(ds) + ", dia " + ferNumero(ds)).join(" e ") + ".", () => {
        dias.forEach((ds) => { if (isDayOff(ds)) toggleDayOff(ds); });
        ferResponder([feriado], null); render();
      });
    }
  }
  function ferTelaFolga() {
    const { dias, destino, itens } = ferFase, dois = dias.length > 1;
    const quando = maiuscula(ferSemana(destino)), n = itens.filter((x) => x.vai).length;
    ferCartao.innerHTML = '<div class="topo ok"><svg class="ico" aria-hidden="true"><use href="#i-check-circle"/></svg> <span>Folga marcada</span></div><h2>' +
      (dois ? maiuscula(ferSemana(dias[0])) + " e " + ferSemana(dias[1]) + ", dias " + ferNumero(dias[0]) + " e " + ferNumero(dias[1]) : maiuscula(ferSemana(dias[0])) + ", " + ferData(dias[0])) + "</h2>" +
      "<p>" + (itens.length > 1 ? "Ficaram " + itens.length + " coisas " : "Ficou 1 coisa ") + (dois ? "nesses dias" : "nesse dia") + ". O que passa para " + quando.toLowerCase() + ", dia " + ferNumero(destino) + "?</p>" +
      '<div id="ferItens"></div><div class="acoes uma"><button type="button" class="btn" id="ferPassa"' + (n ? "" : " hidden") + ">Passar " + n + " para " + quando.toLowerCase() + "</button>" +
      '<button type="button" class="btn-ghost" id="ferDeixa">' + (dois ? "Deixar tudo como está" : "Deixar tudo " + naSemana(dias[0])) + "</button></div>";
    itens.forEach((x) => {
      const l = document.createElement("label"); l.className = "lin";
      l.innerHTML = '<input type="checkbox"' + (x.vai ? " checked" : "") + "><span><b></b><small></small></span>";
      l.querySelector("b").textContent = x.titulo;
      const ctx = store.contexts.length > 1 ? (store.contexts.find((c) => c.id === x.ctx) || {}).name : "";
      const partes = [dois ? maiuscula(ferSemana(x.dia)) : "", x.tipo === "event" ? "Compromisso" : "Tarefa", ctx, x.hora].filter(Boolean).join(" · ");
      l.querySelector("small").textContent = partes + (x.tipo === "event" ? ". Combine com a pessoa antes de mudar." : "");
      l.querySelector("input").addEventListener("change", (e) => {
        x.vai = e.target.checked;
        const k = itens.filter((y) => y.vai).length;
        $("#ferPassa").hidden = !k; $("#ferPassa").textContent = "Passar " + k + " para " + quando.toLowerCase();
      });
      $("#ferItens").appendChild(l);
    });
    $("#ferPassa").addEventListener("click", () => ferSemCorrida(() => {
      const vao = itens.filter((x) => x.vai);
      vao.forEach((x) => ferPassar(x, destino));
      ferFase = null; save(); render();
      toast((vao.length > 1 ? vao.length + " coisas passaram" : "“" + vao[0].titulo + "” passou") + " para " + quando.toLowerCase() + ", dia " + ferNumero(destino) + ".", "ok");
    }));
    $("#ferDeixa").addEventListener("click", () => { ferFase = null; render(); });
  }

  // ---- nome do feriado debaixo da data, no painel do dia ----
  const ferDoDia = document.createElement("div");
  ferDoDia.className = "fer-do-dia"; ferDoDia.id = "ferDoDia"; ferDoDia.hidden = true;
  $("#daySub").after(ferDoDia);
  function ferPintarDia() {
    const cid = ferEstado().cidade, f = cid ? F.base.doDia(cid, selected) : null;
    ferDoDia.hidden = !f;
    if (!f) { ferDoDia.textContent = ""; return; }
    ferDoDia.className = "fer-do-dia " + f.tipo;
    const selo = ferSelo(f, cid);
    ferDoDia.textContent = f.nome + ", " + selo.charAt(0).toLowerCase() + selo.slice(1);
  }

  // ---- no perfil: trocar a cidade e desligar o aviso (vale na hora, sem "Salvar pico") ----
  const ferPf = document.createElement("div");
  ferPf.className = "fer-pf"; ferPf.id = "ferPerfil";
  $("#profileOverlay .theme-sub").before(ferPf);
  function ferPerfil() {
    const f = ferEstado(), aberta = ferTrocando || !f.cidade;
    const par = (id, rotulo, ligado, sim, nao) => '<div class="field"><label id="' + id + 'Lbl">' + rotulo + '</label><div class="pf-grid" id="' + id + '" role="radiogroup" aria-labelledby="' + id + 'Lbl">' +
      [[true, sim], [false, nao]].map(([v, t]) => '<button type="button" role="radio" class="pf-opt' + (v === ligado ? " on" : "") + '" aria-checked="' + (v === ligado) + '" data-v="' + v + '">' + t + "</button>").join("") + "</div></div>";
    ferPf.innerHTML = '<div class="field"><label>Feriados da sua cidade</label>' +
      (f.cidade ? '<div class="cidade"><b></b><button type="button" class="btn-ghost btn-sm" id="ferTrocar">' + (aberta ? "Cancelar" : "Trocar") + "</button></div>" : "") +
      (aberta ? '<div id="ferPfBusca"></div>' : "") +
      '<p class="nota"></p>' + (f.cidade && aberta ? '<button type="button" class="fer-link" id="ferTirar">Tirar a cidade</button>' : "") + "</div>" +
      (f.cidade ? par("ferAvisar", "Avisar uma semana antes do feriado", f.avisar, "Sim", "Não avisar") : "") +
      (f.cidade && f.avisar ? par("ferFacult", "Avisar também do ponto facultativo", f.facultativo, "Sim", "Só feriado") : "");
    ferPf.querySelector(".nota").textContent = !f.cidade ? "Escolha a cidade para a agenda avisar uma semana antes de cada feriado. A gente guarda só o nome dela."
      : F.base.conferida(f.cidade) ? "Feriados do país, do estado e da cidade."
      : "Feriados do país e do estado. Os da cidade ainda não foram conferidos.";
    if (f.cidade) {
      ferPf.querySelector(".cidade b").textContent = f.cidade.nome + ", " + f.cidade.uf;
      $("#ferTrocar").addEventListener("click", () => { ferTrocando = !ferTrocando; ferPerfil(); if (ferTrocando) $("#ferPfCidade").focus(); });
      [["#ferAvisar", "avisar"], ["#ferFacult", "facultativo"]].forEach(([sel, chave]) => {
        const g = $(sel); if (!g) return;
        g.addEventListener("click", (e) => {
          const b = e.target.closest(".pf-opt"); if (!b) return;
          ferSemCorrida(() => { ferGuardar({ [chave]: b.dataset.v === "true" }); render(); ferPerfil(); const on = $(sel + " .on"); if (on) on.focus(); });
        });
      });
    }
    if (aberta) ferMontarBusca($("#ferPfBusca"), "ferPfCidade", ferEscolherCidade);
    if ($("#ferTirar")) $("#ferTirar").addEventListener("click", () => ferSemCorrida(() => {
      ferTrocando = false; ferFase = null;
      ferGuardar({ cidade: null, convite: "nao" }); render(); ferPerfil();
      toast("Cidade apagada. A agenda não avisa mais dos feriados.", "ok");
    }));
  }

  // ---- encaixe na agenda: as funções de sempre rodam iguais e, depois, vem o feriado ----
  const renderSemFeriado = render;
  render = function () {
    renderSemFeriado();
    try { if (currentView === "agenda") ferPintarDia(); ferDesenhar(); }
    catch (e) { ferCartao.hidden = true; console.error("[feriados]", e); }
  };
  const openProfileSemFeriado = openProfile;
  $("#profileBtn").removeEventListener("click", openProfileSemFeriado);
  openProfile = function () {
    ferTrocando = false;
    try { ferPerfil(); } catch (e) { ferPf.innerHTML = ""; console.error("[feriados]", e); }
    openProfileSemFeriado();
  };
  $("#profileBtn").addEventListener("click", openProfile);
  // agenda da nuvem gravada antes de existir feriado: a cidade escolhida neste aparelho continua
  const applyRemoteSemFeriado = applyRemote;
  applyRemote = function (remote) {
    const daqui = store.feriados;
    applyRemoteSemFeriado(remote);
    ferFase = null;
    if (daqui && !store.feriados) { store.feriados = daqui; save(); }
    render();
  };
  // O cartão só aparece depois de conferir a conta e a nuvem: respondido antes, ele gravaria a
  // agenda deste aparelho por cima de uma mais nova. Sem rede, aparece em seguida.
  const cloudSyncSemFeriado = cloudSync;
  cloudSync = async function (motivo) {
    try { await cloudSyncSemFeriado(motivo); }
    finally { if (!ferPronto) { ferPronto = true; render(); } }
  };
  setTimeout(() => { if (!ferPronto) { ferPronto = true; render(); } }, 6000);
  } catch (e) { console.error("[feriados]", e); }
