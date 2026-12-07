import { hojeISO } from "./lembretes.js";

export const UNIDADES_PESO = ["kg", "g"];

// O peso mais recente do pet (ou null)
export function ultimoPeso(pesos) {
  if (!pesos?.length) return null;
  return [...pesos].sort((a, b) => b.data.localeCompare(a.data))[0];
}

// No perfil do pet: "4,2 kg"
export function textoPeso(pesos) {
  const ultimo = ultimoPeso(pesos);
  if (!ultimo) return "Não informado";
  return `${ultimo.peso.toLocaleString("pt-BR")} ${ultimo.unidade}`;
}

// "4,2" → 4.2 (vazio ou zero → null)
export function pesoDigitado(texto) {
  const numero = Number(texto.replace(",", "."));
  return texto && Number.isFinite(numero) && numero > 0 ? numero : null;
}

// O tutor só vê um campo, mas o banco guarda cada peso com a data
// (para o veterinário acompanhar depois). Peso igual ao último: não muda nada.
// Peso novo: entra com a data de hoje (se já tinha um de hoje, troca).
export function pesosParaSalvar(pesos, peso, unidade) {
  const ultimo = ultimoPeso(pesos);
  if (ultimo && ultimo.peso === peso && ultimo.unidade === unidade) return pesos;
  return adicionarPeso(pesos, peso, unidade, hojeISO());
}

// ---------- Tela do peso (gráfico e lista de pesagens) ----------

// Guarda um peso numa data ("2026-11-12"). Se já tinha um nessa data, troca.
export function adicionarPeso(pesos, peso, unidade, data) {
  return [
    ...pesos.filter((registro) => registro.data !== data),
    { peso, unidade, data, autor: "tutor" },
  ];
}

// Tira a pesagem daquela data
export function removerPeso(pesos, data) {
  return pesos.filter((registro) => registro.data !== data);
}

// Do mais antigo ao mais novo
export function pesosEmOrdem(pesos) {
  return [...(pesos || [])].sort((a, b) => a.data.localeCompare(b.data));
}

// Em kg, para comparar um peso em g com um em kg: 350 g → 0.35
export function emQuilos({ peso, unidade }) {
  return unidade === "g" ? peso / 1000 : peso;
}

// Quanto mudou de um peso para outro, em kg (ex.: 0.6). Sem anterior: null.
// Arredonda para o grama, para 8,4 - 7,8 dar 0.6 e não 0.6000000000000005
export function diferencaPeso(atual, anterior) {
  if (!atual || !anterior) return null;
  return Math.round((emQuilos(atual) - emQuilos(anterior)) * 1000) / 1000;
}

// 0.6 → "▲ 600 g"; -1.2 → "▼ 1,2 kg"; 0 → "= igual". Abaixo de 1 kg mostra em gramas.
export function textoDiferenca(kg) {
  if (kg === 0) return "= igual";
  const tamanho = Math.abs(kg);
  const valor =
    tamanho < 1
      ? `${Math.round(tamanho * 1000).toLocaleString("pt-BR")} g`
      : `${tamanho.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
  return `${kg > 0 ? "▲" : "▼"} ${valor}`;
}

// Só os pesos dos últimos "meses" meses, contando de hoje. meses = null: todos.
export function pesosDosUltimosMeses(pesos, meses, hoje = hojeISO()) {
  if (!meses) return pesos;
  const [ano, mes, dia] = hoje.split("-").map(Number);
  const corte = new Date(ano, mes - 1 - meses, dia);
  const corteISO = `${corte.getFullYear()}-${String(corte.getMonth() + 1).padStart(2, "0")}-${String(corte.getDate()).padStart(2, "0")}`;
  return pesos.filter((registro) => registro.data >= corteISO);
}
