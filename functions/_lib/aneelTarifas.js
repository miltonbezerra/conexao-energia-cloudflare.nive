// services/aneelTarifas.mjs - Integração oficial com a API da ANEEL
const ANEEL_DATASTORE_ENDPOINT = "https://dadosabertos.aneel.gov.br/api/3/action/datastore_search";
const TARIFF_RESOURCE_ID = "fcf2906c-7c32-4b9b-a637-054e7a5234f4";
const TFSEE_RESOURCE_ID = "3ff1ab0a-0d0c-4fc6-b52e-050ee6ea19bd";
const SOURCE_DATASET_URL = "https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica";

const CACHE_TTL_MS = 60 * 60 * 1000;
let distribuidorasCache = null;
const agentTariffCache = new Map();


// Retry com backoff: a API da ANEEL fecha conexoes de forma intermitente.
async function fetchAneel(url){
  let last;
  for(let i=0;i<3;i++){
    try{
      const res=await fetch(url,{method:"GET",headers:{Accept:"application/json","User-Agent":"conexao-energia/1.0"},signal:AbortSignal.timeout(20000)});
      if(res.ok) return res;
      last=new Error("HTTP "+res.status);
    }catch(e){ last=e; }
    await new Promise(r=>setTimeout(r,600*(i+1)));
  }
  throw last;
}

export function getSaoPauloTodayIsoDate() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export function calculateStatusVigencia(datInicio, datFim, refDate) {
  if (
    typeof datInicio !== "string" ||
    typeof datFim !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(datInicio.trim()) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(datFim.trim())
  ) {
    return "indeterminada";
  }
  const ini = datInicio.trim();
  const fim = datFim.trim();
  if (refDate < ini) return "futura";
  if (refDate > fim) return "expirada";
  return "vigente";
}

async function fetchAllPages(resourceId, fields, filters) {
  const allRecords = [];
  const limit = 100;
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const params = new URLSearchParams();
    params.set("resource_id", resourceId);
    params.set("limit", String(limit));
    params.set("offset", String(offset));
    params.set("distinct", "true");
    params.set("fields", fields.join(","));
    if (filters) params.set("filters", JSON.stringify(filters));

    const url = `${ANEEL_DATASTORE_ENDPOINT}?${params.toString()}`;
    const res = await fetchAneel(url);
    if (!res.ok) throw new Error(`Falha HTTP ${res.status} no recurso ${resourceId}`);
    const json = await res.json();
    if (!json || json.success !== true || !json.result) throw new Error("Resposta inválida do CKAN");
    const rawRecords = json.result.records;
    const total = typeof json.result.total === "number" ? json.result.total : 0;
    if (Array.isArray(rawRecords)) {
      for (const rec of rawRecords) {
        if (rec && typeof rec === "object") allRecords.push(rec);
      }
    }
    offset += limit;
    if (offset >= total || !Array.isArray(rawRecords) || rawRecords.length === 0) hasMore = false;
  }
  return allRecords;
}

export async function getDistribuidoras() {
  const now = Date.now();
  if (distribuidorasCache && now - distribuidorasCache.timestamp < CACHE_TTL_MS) {
    return {
      success: true,
      status: "success",
      dark_mode_compatible: true,
      distribuidoras: distribuidorasCache.data,
      total: distribuidorasCache.data.length,
      consultedAt: new Date(distribuidorasCache.timestamp).toISOString(),
    };
  }

  const rawTariffAgents = await fetchAllPages(TARIFF_RESOURCE_ID, ["SigAgente", "NumCNPJDistribuidora"]);
  const tfseeCnpjToName = new Map();
  try {
    const rawTfseeAgents = await fetchAllPages(TFSEE_RESOURCE_ID, ["NumCPFCNPJ", "DscRazaoSocial"], { DscRamo: "Distribuição" });
    for (const rec of rawTfseeAgents) {
      const rawDigits = typeof rec.NumCPFCNPJ === "string" ? rec.NumCPFCNPJ.replace(/\D/g, "") : "";
      const cnpjNormalized = rawDigits.length > 0 && rawDigits.length <= 14 ? rawDigits.padStart(14, "0") : null;
      const razaoSocial = typeof rec.DscRazaoSocial === "string" ? rec.DscRazaoSocial.trim() : "";
      if (cnpjNormalized && cnpjNormalized.length === 14 && razaoSocial.length > 0) {
        tfseeCnpjToName.set(cnpjNormalized, razaoSocial);
      }
    }
  } catch {}

  const distributorsMap = new Map();
  for (const rec of rawTariffAgents) {
    const sigla = typeof rec.SigAgente === "string" ? rec.SigAgente.trim() : "";
    if (!sigla || sigla === "Não Informado") continue;
    const rawCnpj = typeof rec.NumCNPJDistribuidora === "string" ? rec.NumCNPJDistribuidora.trim() : "";
    const rawCnpjDigits = rawCnpj.replace(/\D/g, "");
    const cnpjNormalized = rawCnpjDigits.length > 0 && rawCnpjDigits.length <= 14 ? rawCnpjDigits.padStart(14, "0") : null;
    const nomeConfirmado = cnpjNormalized && tfseeCnpjToName.has(cnpjNormalized) ? tfseeCnpjToName.get(cnpjNormalized) : null;
    const existing = distributorsMap.get(sigla);
    if (!existing || (!existing.nome && nomeConfirmado)) {
      distributorsMap.set(sigla, {
        sigla,
        nome: nomeConfirmado,
        cnpj: rawCnpj.length > 0 ? rawCnpj : undefined,
      });
    }
  }

  const sortedDistributors = Array.from(distributorsMap.values()).sort((a, b) => {
    const labelA = (a.nome || a.sigla).toLowerCase();
    const labelB = (b.nome || b.sigla).toLowerCase();
    return labelA.localeCompare(labelB, "pt-BR");
  });

  distribuidorasCache = { data: sortedDistributors, timestamp: now };
  return {
    success: true,
    status: "success",
    dark_mode_compatible: true,
    distribuidoras: sortedDistributors,
    total: sortedDistributors.length,
    consultedAt: new Date().toISOString(),
  };
}

async function fetchDatastoreBatch(agent, limit, offset) {
  const params = new URLSearchParams();
  params.set("resource_id", TARIFF_RESOURCE_ID);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  params.set("sort", "DatInicioVigencia desc, _id desc");
  params.set("filters", JSON.stringify({ SigAgente: agent, DscBaseTarifaria: "Tarifa de Aplicação" }));
  const url = `${ANEEL_DATASTORE_ENDPOINT}?${params.toString()}`;
  const res = await fetchAneel(url);
  if (!res.ok) throw new Error(`Falha na API da ANEEL: HTTP ${res.status} (${res.statusText})`);
  const json = await res.json();
  if (!json || json.success !== true || !json.result || !Array.isArray(json.result.records)) throw new Error("Resposta inválida da API CKAN");
  const total = typeof json.result.total === "number" ? json.result.total : 0;
  return { records: json.result.records, total };
}

function parseTariffRecord(item, requestedAgent, referenceDate) {
  if (!item || typeof item !== "object") return null;
  const { _id, SigAgente, DatInicioVigencia, DatFimVigencia, DscBaseTarifaria, DscSubGrupo, DscModalidadeTarifaria, NomPostoTarifario, DscUnidadeTerciaria, VlrTUSD, VlrTE } = item;
  if (typeof _id !== "number") return null;
  if (typeof SigAgente !== "string" || SigAgente.trim() !== requestedAgent) return null;
  if (typeof DscBaseTarifaria !== "string" || DscBaseTarifaria !== "Tarifa de Aplicação") return null;
  if (typeof DscSubGrupo !== "string") return null;
  if (typeof DscModalidadeTarifaria !== "string") return null;
  if (typeof NomPostoTarifario !== "string") return null;
  if (typeof DscUnidadeTerciaria !== "string") return null;
  if (typeof VlrTUSD !== "string" || typeof VlrTE !== "string") return null;

  const datInicioStr = typeof DatInicioVigencia === "string" ? DatInicioVigencia.trim() : "";
  const datFimStr = typeof DatFimVigencia === "string" ? DatFimVigencia.trim() : "";
  const statusVigencia = calculateStatusVigencia(datInicioStr, datFimStr, referenceDate);

  return {
    _id,
    SigAgente: SigAgente.trim(),
    DatInicioVigencia: datInicioStr,
    DatFimVigencia: datFimStr,
    DscBaseTarifaria,
    DscSubGrupo: DscSubGrupo.trim(),
    DscModalidadeTarifaria: DscModalidadeTarifaria.trim(),
    NomPostoTarifario: NomPostoTarifario.trim(),
    DscUnidadeTerciaria: DscUnidadeTerciaria.trim(),
    VlrTUSD: VlrTUSD.trim(),
    VlrTE: VlrTE.trim(),
    statusVigencia,
    DatGeracaoConjuntoDados: item.DatGeracaoConjuntoDados,
    DscREH: item.DscREH,
    NumCNPJDistribuidora: item.NumCNPJDistribuidora,
    DscClasse: item.DscClasse,
    DscSubClasse: item.DscSubClasse,
    DscDetalhe: item.DscDetalhe,
    SigAgenteAcessante: item.SigAgenteAcessante,
  };
}

async function loadAllRelevantRecordsForAgent(agent, today) {
  const allParsed = [];
  const batchSize = 500;
  let offset = 0;
  let totalOnServer = 0;
  let hasMore = true;
  let isComplete = true;
  const consultedAtIso = new Date().toISOString();
  let foundAnyVigente = false;
  let batchesPastVigencia = 0;

  while (hasMore) {
    const batch = await fetchDatastoreBatch(agent, batchSize, offset);
    totalOnServer = batch.total;
    let vigentesInBatch = 0;
    for (const raw of batch.records) {
      const parsed = parseTariffRecord(raw, agent, today);
      if (parsed) {
        allParsed.push(parsed);
        if (parsed.statusVigencia === "vigente") {
          vigentesInBatch++;
          foundAnyVigente = true;
        }
      }
    }
    if (foundAnyVigente && vigentesInBatch === 0) {
      batchesPastVigencia++;
      if (batchesPastVigencia >= 2) {
        hasMore = false;
        break;
      }
    }
    offset += batchSize;
    if (offset >= totalOnServer || batch.records.length === 0) {
      hasMore = false;
      break;
    }
    if (offset >= 3500) {
      if (offset < totalOnServer) isComplete = false;
      hasMore = false;
      break;
    }
  }
  return { records: allParsed, totalOnServer, isComplete, consultedAtIso };
}

export async function getTarifasVigentes(sigAgenteParam) {
  if (!sigAgenteParam || sigAgenteParam.trim().length === 0 || sigAgenteParam.trim() === "TODAS") {
    return {
      statusHttp: 400,
      data: {
        success: false,
        status: "error",
        dark_mode_compatible: true,
        records: [],
        total: 0,
        consultedAt: new Date().toISOString(),
        referenceDate: getSaoPauloTodayIsoDate(),
        isComplete: false,
        totalVigentesDistribuidora: 0,
        indeterminadasCount: 0,
        subgruposDisponiveis: [],
        modalidadesDisponiveis: [],
        sourceDatasetUrl: SOURCE_DATASET_URL,
        error: "É obrigatório selecionar uma distribuidora antes de consultar as tarifas vigentes.",
      },
    };
  }

  const agent = sigAgenteParam.trim();
  const today = getSaoPauloTodayIsoDate();
  const now = Date.now();
  let cachedData = agentTariffCache.get(agent);

  if (!cachedData || now - cachedData.cachedAt >= CACHE_TTL_MS) {
    const loaded = await loadAllRelevantRecordsForAgent(agent, today);
    cachedData = {
      records: loaded.records,
      totalOnServer: loaded.totalOnServer,
      isComplete: loaded.isComplete,
      cachedAt: now,
      consultedAtIso: loaded.consultedAtIso,
    };
    agentTariffCache.set(agent, cachedData);
  }

  const validVigentesMap = new Map();
  let indeterminadasCount = 0;
  for (const rec of cachedData.records) {
    const currentStatus = calculateStatusVigencia(rec.DatInicioVigencia, rec.DatFimVigencia, today);
    if (currentStatus === "indeterminada") {
      indeterminadasCount++;
    } else if (currentStatus === "vigente") {
      validVigentesMap.set(rec._id, { ...rec, statusVigencia: "vigente" });
    }
  }

  const vigentesArray = Array.from(validVigentesMap.values()).sort((a, b) => {
    if (a.DscSubGrupo !== b.DscSubGrupo) return a.DscSubGrupo.localeCompare(b.DscSubGrupo);
    if (a.DscModalidadeTarifaria !== b.DscModalidadeTarifaria) return a.DscModalidadeTarifaria.localeCompare(b.DscModalidadeTarifaria);
    if (a.NomPostoTarifario !== b.NomPostoTarifario) return a.NomPostoTarifario.localeCompare(b.NomPostoTarifario);
    return b.DatInicioVigencia.localeCompare(a.DatInicioVigencia);
  });

  const subgruposDisponiveis = Array.from(new Set(vigentesArray.map(r => r.DscSubGrupo))).sort();
  const modalidadesDisponiveis = Array.from(new Set(vigentesArray.map(r => r.DscModalidadeTarifaria))).sort();

  return {
    statusHttp: 200,
    data: {
      success: true,
      status: vigentesArray.length === 0 ? "warning" : "success",
      dark_mode_compatible: true,
      records: vigentesArray,
      total: cachedData.totalOnServer,
      consultedAt: cachedData.consultedAtIso,
      referenceDate: today,
      isComplete: cachedData.isComplete,
      totalVigentesDistribuidora: vigentesArray.length,
      indeterminadasCount,
      subgruposDisponiveis,
      modalidadesDisponiveis,
      sourceDatasetUrl: SOURCE_DATASET_URL,
    },
  };
}
