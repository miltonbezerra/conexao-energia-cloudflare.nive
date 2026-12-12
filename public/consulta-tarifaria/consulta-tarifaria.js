// public/consulta-tarifaria/consulta-tarifaria.js - Lógica interativa da Consulta Tarifária Conexão Energia com Supabase Auth

(function() {
  // Redirecionamento defensivo caso o Supabase envie o callback para /consulta-tarifaria/
  if (
    window.location.hash.includes("access_token") ||
    window.location.search.includes("code=") ||
    window.location.hash.includes("type=invite") ||
    window.location.hash.includes("type=recovery")
  ) {
    window.location.replace("callback/" + window.location.search + window.location.hash);
    return;
  }

  // Estado local da aplicação
  let distribuidoras = [];
  let records = [];
  let selectedSigla = "";
  let selectedGrupo = "A";
  let selectedSubgrupo = "TODOS";
  let selectedModalidade = "Ambas";
  let currentPage = 1;
  const pageSize = 15;

  // Elementos do DOM - Consulta Tarifária
  const comboboxBtn = document.getElementById("comboboxBtn");
  const comboboxBtnText = document.getElementById("comboboxBtnText");
  const comboboxDropdown = document.getElementById("comboboxDropdown");
  const comboboxSearch = document.getElementById("comboboxSearch");
  const comboboxList = document.getElementById("comboboxList");
  const btnAtualizar = document.getElementById("btnAtualizar");
  const loadingIndicator = document.getElementById("loadingIndicator");
  const initialPlaceholder = document.getElementById("initialPlaceholder");
  const dataContainer = document.getElementById("dataContainer");
  const emptyState = document.getElementById("emptyState");
  const errorBox = document.getElementById("errorBox");
  const errorMessage = document.getElementById("errorMessage");

  const statusTotalVigentes = document.getElementById("statusTotalVigentes");
  const statusCoverage = document.getElementById("statusCoverage");
  const statusConsultedAt = document.getElementById("statusConsultedAt");
  const refDateDisplay = document.getElementById("refDateDisplay");
  const alertIndeterminadas = document.getElementById("alertIndeterminadas");

  const btnGrupoA = document.getElementById("btnGrupoA");
  const btnGrupoB = document.getElementById("btnGrupoB");
  const selectSubgrupo = document.getElementById("selectSubgrupo");
  const modalidadeControls = document.getElementById("modalidadeControls");
  const btnModAmbas = document.getElementById("btnModAmbas");
  const btnModVerde = document.getElementById("btnModVerde");
  const btnModAzul = document.getElementById("btnModAzul");
  const incompatibilityNotice = document.getElementById("incompatibilityNotice");

  const comparisonSection = document.getElementById("comparisonSection");
  const comparisonSubgrupoName = document.getElementById("comparisonSubgrupoName");
  const verdeDemandaVal = document.getElementById("verdeDemandaVal");
  const verdePontaMwh = document.getElementById("verdePontaMwh");
  const verdePontaKwh = document.getElementById("verdePontaKwh");
  const verdeFpMwh = document.getElementById("verdeFpMwh");
  const verdeFpKwh = document.getElementById("verdeFpKwh");

  const azulDemandaPontaVal = document.getElementById("azulDemandaPontaVal");
  const azulDemandaFpVal = document.getElementById("azulDemandaFpVal");
  const azulPontaMwh = document.getElementById("azulPontaMwh");
  const azulPontaKwh = document.getElementById("azulPontaKwh");
  const azulFpMwh = document.getElementById("azulFpMwh");
  const azulFpKwh = document.getElementById("azulFpKwh");

  const tableCountDisplay = document.getElementById("tableCountDisplay");
  const tariffTableBody = document.getElementById("tariffTableBody");
  const btnPrevPage = document.getElementById("btnPrevPage");
  const btnNextPage = document.getElementById("btnNextPage");
  const pageIndicator = document.getElementById("pageIndicator");

  // Elementos do DOM - Autenticação
  const btnOpenLogin = document.getElementById("btnOpenLogin");
  const btnCloseLogin = document.getElementById("btnCloseLogin");
  const loginModal = document.getElementById("loginModal");
  const loginForm = document.getElementById("loginForm");
  const loginEmail = document.getElementById("loginEmail");
  const loginPassword = document.getElementById("loginPassword");
  const btnSubmitLogin = document.getElementById("btnSubmitLogin");
  const loginErrorAlert = document.getElementById("loginErrorAlert");
  const authUserInfo = document.getElementById("authUserInfo");
  const authUserEmail = document.getElementById("authUserEmail");
  const btnLogout = document.getElementById("btnLogout");
  const authGateBanner = document.getElementById("authGateBanner");
  const btnGateLogin = document.getElementById("btnGateLogin");

  // Formatador monetário brasileiro com precisão regulatória
  function formatMoney(num, decimals = 2) {
    if (isNaN(num) || num === null) return "—";
    return num.toLocaleString("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function parseBrFloat(val) {
    if (!val) return 0;
    const clean = String(val).trim().replace(/\./g, "").replace(",", ".");
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : num;
  }

  // Controle de Modal de Autenticação
  function openLoginModal(msg) {
    if (msg) {
      loginErrorAlert.textContent = msg;
      loginErrorAlert.style.display = "block";
    } else {
      loginErrorAlert.style.display = "none";
    }
    loginModal.classList.add("open");
    setTimeout(() => loginEmail && loginEmail.focus(), 100);
  }

  function closeLoginModal() {
    loginModal.classList.remove("open");
    loginErrorAlert.style.display = "none";
  }

  if (btnOpenLogin) btnOpenLogin.addEventListener("click", () => openLoginModal());
  if (btnGateLogin) btnGateLogin.addEventListener("click", () => openLoginModal());
  if (btnCloseLogin) btnCloseLogin.addEventListener("click", closeLoginModal);

  loginModal.addEventListener("click", (e) => {
    if (e.target === loginModal) closeLoginModal();
  });

  // Submissão do Login
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!email || !password) {
      loginErrorAlert.textContent = "Preencha e-mail e senha.";
      loginErrorAlert.style.display = "block";
      return;
    }

    btnSubmitLogin.disabled = true;
    btnSubmitLogin.textContent = "Autenticando...";
    loginErrorAlert.style.display = "none";

    const result = await window.ConexaoAuth.signInWithPassword(email, password);

    btnSubmitLogin.disabled = false;
    btnSubmitLogin.textContent = "Entrar na Plataforma";

    if (!result.success) {
      loginErrorAlert.textContent = result.error;
      loginErrorAlert.style.display = "block";
      return;
    }

    loginPassword.value = "";
    closeLoginModal();
  });

  // Logout
  if (btnLogout) {
    btnLogout.addEventListener("click", async () => {
      await window.ConexaoAuth.signOut();
    });
  }

  // Atualização da UI conforme estado de Autenticação
  function updateAuthUI(user) {
    if (user && user.email) {
      if (btnOpenLogin) btnOpenLogin.style.display = "none";
      if (authUserInfo) {
        authUserInfo.style.display = "inline-flex";
        authUserEmail.textContent = user.email;
      }
      if (btnLogout) btnLogout.style.display = "inline-flex";
      if (authGateBanner) authGateBanner.style.display = "none";
      comboboxBtn.disabled = false;
      loadDistribuidoras();
    } else {
      if (btnOpenLogin) btnOpenLogin.style.display = "inline-flex";
      if (authUserInfo) authUserInfo.style.display = "none";
      if (btnLogout) btnLogout.style.display = "none";
      if (authGateBanner) authGateBanner.style.display = "flex";
      comboboxBtn.disabled = true;
      comboboxBtnText.textContent = "Faça login para selecionar...";
      btnAtualizar.disabled = true;
      dataContainer.style.display = "none";
      initialPlaceholder.style.display = "block";
      distribuidoras = [];
      records = [];
    }
  }

  // 1. Carregar distribuidoras (requer autenticação)
  async function loadDistribuidoras() {
    const token = await window.ConexaoAuth.getAccessToken();
    if (!token) {
      comboboxBtnText.textContent = "Autenticação requerida";
      return;
    }

    comboboxBtnText.textContent = "Carregando distribuidoras...";
    try {
      const res = await fetch("/api/distribuidoras", {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
        },
      });

      if (res.status === 401) {
        throw new Error("Sessão expirada. Faça login novamente.");
      }

      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Erro ao listar distribuidoras");

      distribuidoras = json.distribuidoras || [];
      comboboxBtnText.textContent = selectedSigla ? selectedSigla : "Selecione uma distribuidora...";
      renderComboboxOptions("");
    } catch (err) {
      console.error(err);
      comboboxBtnText.textContent = "Erro ao carregar distribuidoras";
      if (err.message.includes("Sessão expirada")) {
        openLoginModal(err.message);
      }
    }
  }

  function renderComboboxOptions(filterText) {
    const q = filterText.toLowerCase().trim();
    const filtered = distribuidoras.filter(d => {
      const siglaMatch = d.sigla.toLowerCase().includes(q);
      const nomeMatch = d.nome ? d.nome.toLowerCase().includes(q) : false;
      return q === "" || siglaMatch || nomeMatch;
    });

    comboboxList.innerHTML = "";
    if (filtered.length === 0) {
      const li = document.createElement("li");
      li.className = "combobox-option";
      li.style.color = "var(--muted)";
      li.textContent = "Nenhuma distribuidora encontrada";
      comboboxList.appendChild(li);
      return;
    }

    filtered.forEach(d => {
      const li = document.createElement("li");
      li.className = "combobox-option" + (d.sigla === selectedSigla ? " selected" : "");
      li.textContent = d.nome ? `${d.nome} (${d.sigla})` : d.sigla;
      li.addEventListener("click", () => {
        selectDistribuidora(d.sigla, d.nome ? `${d.nome} (${d.sigla})` : d.sigla);
      });
      comboboxList.appendChild(li);
    });
  }

  function selectDistribuidora(sigla, label) {
    selectedSigla = sigla;
    comboboxBtnText.textContent = label || sigla;
    comboboxDropdown.classList.remove("open");
    btnAtualizar.disabled = !selectedSigla;
    fetchTarifas();
  }

  // Dropdown toggle
  comboboxBtn.addEventListener("click", () => {
    if (comboboxBtn.disabled) {
      openLoginModal();
      return;
    }
    const isOpen = comboboxDropdown.classList.contains("open");
    if (isOpen) {
      comboboxDropdown.classList.remove("open");
    } else {
      comboboxDropdown.classList.add("open");
      comboboxSearch.focus();
    }
  });

  comboboxSearch.addEventListener("input", (e) => {
    renderComboboxOptions(e.target.value);
  });

  document.addEventListener("click", (e) => {
    if (!comboboxBtn.contains(e.target) && !comboboxDropdown.contains(e.target)) {
      comboboxDropdown.classList.remove("open");
    }
  });

  // 2. Consulta de Tarifas Vigentes (requer autenticação)
  async function fetchTarifas() {
    if (!selectedSigla) return;

    const token = await window.ConexaoAuth.getAccessToken();
    if (!token) {
      openLoginModal("Sessão expirada ou não autenticada.");
      return;
    }

    loadingIndicator.style.display = "block";
    initialPlaceholder.style.display = "none";
    dataContainer.style.display = "none";
    emptyState.style.display = "none";
    errorBox.style.display = "none";
    btnAtualizar.disabled = true;

    try {
      const res = await fetch("/api/tarifas?sigAgente=" + encodeURIComponent(selectedSigla), {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
        },
      });

      if (res.status === 401) {
        throw new Error("Sessão expirada. Faça login novamente para consultar tarifas.");
      }

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro na consulta de tarifas da ANEEL");
      }

      records = json.records || [];
      const totalVigentes = json.totalVigentesDistribuidora || records.length;
      const refDate = json.referenceDate || "Hoje";

      refDateDisplay.textContent = refDate;
      statusTotalVigentes.textContent = `${totalVigentes} tarifas vigentes em ${refDate}`;
      statusCoverage.textContent = json.isComplete ? "Completa (sem omissões)" : "Parcialmente limitada";
      statusConsultedAt.textContent = json.consultedAt ? new Date(json.consultedAt).toLocaleTimeString("pt-BR") : "";

      if (json.indeterminadasCount > 0) {
        alertIndeterminadas.style.display = "block";
        alertIndeterminadas.textContent = `${json.indeterminadasCount} registro(s) com vigência indeterminada omitidos.`;
      } else {
        alertIndeterminadas.style.display = "none";
      }

      if (records.length === 0) {
        emptyState.style.display = "block";
      } else {
        updateSubgrupoOptions(json.subgruposDisponiveis || []);
        applyFiltersAndRender();
        dataContainer.style.display = "block";
      }
    } catch (err) {
      console.error(err);
      if (errorMessage) errorMessage.textContent = err.message;
      errorBox.style.display = "block";
      if (err.message.includes("Sessão expirada")) {
        openLoginModal(err.message);
      }
    } finally {
      loadingIndicator.style.display = "none";
      btnAtualizar.disabled = false;
    }
  }

  btnAtualizar.addEventListener("click", fetchTarifas);

  // 3. Atualizar Subgrupos no Select
  function updateSubgrupoOptions(allSubgrupos) {
    selectSubgrupo.innerHTML = '<option value="TODOS">Todos os subgrupos</option>';
    const filteredSubgrupos = allSubgrupos.filter(sg => {
      if (selectedGrupo === "A") return sg.startsWith("A");
      if (selectedGrupo === "B") return !sg.startsWith("A");
      return true;
    });

    filteredSubgrupos.forEach(sg => {
      const opt = document.createElement("option");
      opt.value = sg;
      opt.textContent = "Subgrupo " + sg;
      selectSubgrupo.appendChild(opt);
    });

    if (selectedGrupo === "A" && filteredSubgrupos.includes("A4")) {
      selectedSubgrupo = "A4";
      selectSubgrupo.value = "A4";
    } else {
      selectedSubgrupo = filteredSubgrupos.length > 0 ? filteredSubgrupos[0] : "TODOS";
      selectSubgrupo.value = selectedSubgrupo;
    }
  }

  // 4. Alternância Grupo A / B
  btnGrupoA.addEventListener("click", () => {
    selectedGrupo = "A";
    btnGrupoA.classList.add("active");
    btnGrupoB.classList.remove("active");
    modalidadeControls.style.display = "flex";
    const subgrupos = Array.from(new Set(records.map(r => r.DscSubGrupo))).sort();
    updateSubgrupoOptions(subgrupos);
    applyFiltersAndRender();
  });

  btnGrupoB.addEventListener("click", () => {
    selectedGrupo = "B";
    btnGrupoB.classList.add("active");
    btnGrupoA.classList.remove("active");
    modalidadeControls.style.display = "none";
    const subgrupos = Array.from(new Set(records.map(r => r.DscSubGrupo))).sort();
    updateSubgrupoOptions(subgrupos);
    applyFiltersAndRender();
  });

  selectSubgrupo.addEventListener("change", (e) => {
    selectedSubgrupo = e.target.value;
    applyFiltersAndRender();
  });

  // Modalidade Verde / Azul / Ambas
  btnModAmbas.addEventListener("click", () => {
    selectedModalidade = "Ambas";
    btnModAmbas.classList.add("active");
    btnModVerde.classList.remove("active");
    btnModAzul.classList.remove("active");
    applyFiltersAndRender();
  });

  btnModVerde.addEventListener("click", () => {
    selectedModalidade = "Verde";
    btnModVerde.classList.add("active");
    btnModAmbas.classList.remove("active");
    btnModAzul.classList.remove("active");
    applyFiltersAndRender();
  });

  btnModAzul.addEventListener("click", () => {
    selectedModalidade = "Azul";
    btnModAzul.classList.add("active");
    btnModAmbas.classList.remove("active");
    btnModVerde.classList.remove("active");
    applyFiltersAndRender();
  });

  // 5. Filtragem e Renderização
  function applyFiltersAndRender() {
    currentPage = 1;
    const filtered = records.filter(r => {
      const isA = r.DscSubGrupo.startsWith("A");
      if (selectedGrupo === "A" && !isA) return false;
      if (selectedGrupo === "B" && isA) return false;

      if (selectedSubgrupo !== "TODOS" && r.DscSubGrupo !== selectedSubgrupo) return false;

      if (selectedGrupo === "A") {
        if (selectedModalidade === "Verde" && r.DscModalidadeTarifaria !== "Verde") return false;
        if (selectedModalidade === "Azul" && r.DscModalidadeTarifaria !== "Azul") return false;
        if (selectedModalidade === "Ambas" && r.DscModalidadeTarifaria !== "Verde" && r.DscModalidadeTarifaria !== "Azul") return false;
      }
      return true;
    });

    renderComparison(filtered);
    renderTable(filtered);
  }

  // Comparação Lado a Lado
  function renderComparison(filteredList) {
    if (selectedGrupo !== "A" || selectedSubgrupo === "TODOS" || selectedModalidade !== "Ambas") {
      comparisonSection.style.display = "none";
      return;
    }

    const subRecords = records.filter(r => r.DscSubGrupo === selectedSubgrupo);
    const hasVerde = subRecords.some(r => r.DscModalidadeTarifaria === "Verde");
    const hasAzul = subRecords.some(r => r.DscModalidadeTarifaria === "Azul");

    if (!hasVerde || !hasAzul) {
      incompatibilityNotice.style.display = "block";
      incompatibilityNotice.textContent = `No subgrupo ${selectedSubgrupo}: ` +
        (!hasVerde ? "A modalidade Verde não está homologada para este nível de tensão. " : "") +
        (!hasAzul ? "A modalidade Azul não está homologada para este nível de tensão." : "");
      comparisonSection.style.display = "none";
      return;
    }

    incompatibilityNotice.style.display = "none";
    comparisonSection.style.display = "block";
    comparisonSubgrupoName.textContent = selectedSubgrupo;

    // Verde
    const verdeDemanda = subRecords.find(r => r.DscModalidadeTarifaria === "Verde" && r.DscUnidadeTerciaria.toLowerCase() === "kw");
    const verdePonta = subRecords.find(r => r.DscModalidadeTarifaria === "Verde" && r.DscUnidadeTerciaria.toLowerCase() === "mwh" && r.NomPostoTarifario === "Ponta");
    const verdeFp = subRecords.find(r => r.DscModalidadeTarifaria === "Verde" && r.DscUnidadeTerciaria.toLowerCase() === "mwh" && r.NomPostoTarifario === "Fora ponta");

    verdeDemandaVal.textContent = verdeDemanda ? `R$ ${verdeDemanda.VlrTUSD} / kW` : "Não aplicável";
    if (verdePonta) {
      const totMwh = parseBrFloat(verdePonta.VlrTUSD) + parseBrFloat(verdePonta.VlrTE);
      verdePontaMwh.textContent = `R$ ${formatMoney(totMwh, 2)} / MWh`;
      verdePontaKwh.textContent = `≈ R$ ${formatMoney(totMwh / 1000, 5)} / kWh`;
    } else {
      verdePontaMwh.textContent = "—";
      verdePontaKwh.textContent = "";
    }
    if (verdeFp) {
      const totMwh = parseBrFloat(verdeFp.VlrTUSD) + parseBrFloat(verdeFp.VlrTE);
      verdeFpMwh.textContent = `R$ ${formatMoney(totMwh, 2)} / MWh`;
      verdeFpKwh.textContent = `≈ R$ ${formatMoney(totMwh / 1000, 5)} / kWh`;
    } else {
      verdeFpMwh.textContent = "—";
      verdeFpKwh.textContent = "";
    }

    // Azul
    const azulDemandaPonta = subRecords.find(r => r.DscModalidadeTarifaria === "Azul" && r.DscUnidadeTerciaria.toLowerCase() === "kw" && r.NomPostoTarifario === "Ponta");
    const azulDemandaFp = subRecords.find(r => r.DscModalidadeTarifaria === "Azul" && r.DscUnidadeTerciaria.toLowerCase() === "kw" && r.NomPostoTarifario === "Fora ponta");
    const azulPonta = subRecords.find(r => r.DscModalidadeTarifaria === "Azul" && r.DscUnidadeTerciaria.toLowerCase() === "mwh" && r.NomPostoTarifario === "Ponta");
    const azulFp = subRecords.find(r => r.DscModalidadeTarifaria === "Azul" && r.DscUnidadeTerciaria.toLowerCase() === "mwh" && r.NomPostoTarifario === "Fora ponta");

    azulDemandaPontaVal.textContent = azulDemandaPonta ? `R$ ${azulDemandaPonta.VlrTUSD} / kW` : "—";
    azulDemandaFpVal.textContent = azulDemandaFp ? `R$ ${azulDemandaFp.VlrTUSD} / kW` : "—";
    if (azulPonta) {
      const totMwh = parseBrFloat(azulPonta.VlrTUSD) + parseBrFloat(azulPonta.VlrTE);
      azulPontaMwh.textContent = `R$ ${formatMoney(totMwh, 2)} / MWh`;
      azulPontaKwh.textContent = `≈ R$ ${formatMoney(totMwh / 1000, 5)} / kWh`;
    } else {
      azulPontaMwh.textContent = "—";
      azulPontaKwh.textContent = "";
    }
    if (azulFp) {
      const totMwh = parseBrFloat(azulFp.VlrTUSD) + parseBrFloat(azulFp.VlrTE);
      azulFpMwh.textContent = `R$ ${formatMoney(totMwh, 2)} / MWh`;
      azulFpKwh.textContent = `≈ R$ ${formatMoney(totMwh / 1000, 5)} / kWh`;
    } else {
      azulFpMwh.textContent = "—";
      azulFpKwh.textContent = "";
    }
  }

  // Tabela e Paginação
  function renderTable(filteredList) {
    const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * pageSize;
    const paged = filteredList.slice(start, start + pageSize);

    tableCountDisplay.textContent = `Exibindo ${paged.length} de ${filteredList.length} tarifas correspondentes aos filtros`;
    pageIndicator.textContent = `Página ${currentPage} de ${totalPages}`;
    btnPrevPage.disabled = currentPage <= 1;
    btnNextPage.disabled = currentPage >= totalPages;

    tariffTableBody.innerHTML = "";
    paged.forEach(r => {
      const isDemanda = r.DscUnidadeTerciaria.toLowerCase() === "kw";
      const isEnergia = r.DscUnidadeTerciaria.toLowerCase() === "mwh";
      const tusd = parseBrFloat(r.VlrTUSD);
      const te = parseBrFloat(r.VlrTE);
      const totalMwh = isEnergia ? tusd + te : null;
      const valorKwh = totalMwh !== null ? totalMwh / 1000 : null;

      const tr = document.createElement("tr");

      let modBadge = "";
      if (r.DscModalidadeTarifaria === "Verde") modBadge = '<span class="badge-tag verde">Verde</span>';
      else if (r.DscModalidadeTarifaria === "Azul") modBadge = '<span class="badge-tag azul">Azul</span>';
      else modBadge = `<span>${r.DscModalidadeTarifaria}</span>`;

      const unitBadge = isDemanda
        ? '<span class="badge-tag demanda">Demanda (R$/kW)</span>'
        : '<span class="badge-tag energia">Energia (R$/MWh)</span>';

      tr.innerHTML = `
        <td style="font-weight:700;">${r.DscSubGrupo}</td>
        <td>${modBadge}</td>
        <td style="font-weight:600;">${r.NomPostoTarifario}</td>
        <td>${unitBadge}</td>
        <td class="money">R$ ${r.VlrTUSD}</td>
        <td class="money">R$ ${r.VlrTE}</td>
        <td class="money">${valorKwh !== null ? '<strong>R$ ' + formatMoney(valorKwh, 5) + '</strong>' : '<span style="color:var(--muted);font-size:0.85rem;">Demanda</span>'}</td>
        <td style="font-size:0.85rem;color:var(--muted);">${r.DscDetalhe && r.DscDetalhe !== "Não se aplica" ? r.DscDetalhe : (r.DscClasse || "Padrão")}</td>
        <td style="font-size:0.85rem;color:var(--muted);" title="${r.DscREH || ''}">${r.DscREH ? r.DscREH.slice(0, 32) + '...' : 'Vigente'}</td>
      `;
      tariffTableBody.appendChild(tr);
    });

    btnPrevPage.onclick = () => {
      if (currentPage > 1) {
        currentPage--;
        renderTable(filteredList);
      }
    };

    btnNextPage.onclick = () => {
      if (currentPage < totalPages) {
        currentPage++;
        renderTable(filteredList);
      }
    };
  }

  // Inicialização vinculada ao Supabase Auth
  window.ConexaoAuth.onAuthStateChange((event, session, user) => {
    updateAuthUI(user);
  });
})();
