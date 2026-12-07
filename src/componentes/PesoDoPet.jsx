import { useEffect, useState } from "react";
import { IoTrashOutline } from "react-icons/io5";
import CampoData from "./CampoData.jsx";
import ListaOpcoes from "./ListaOpcoes.jsx";
import {
  UNIDADES_PESO,
  pesoDigitado,
  adicionarPeso,
  removerPeso,
  pesosEmOrdem,
  emQuilos,
  diferencaPeso,
  textoDiferenca,
  pesosDosUltimosMeses,
} from "../peso.js";
import { hojeISO } from "../lembretes.js";
import { validarData, paraDataISO, deDataISO } from "../formatadores.js";
import { supabase } from "../supabaseClient.js";
import "./pesodopet.css";

// Botões do período do gráfico: [texto, meses] (null = todas as pesagens)
const PERIODOS = [
  ["3 meses", 3],
  ["6 meses", 6],
  ["1 ano", 12],
  ["Tudo", null],
];

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// "8,4 kg" / "350 g"
function textoDoPeso({ peso, unidade }) {
  return `${peso.toLocaleString("pt-BR")} ${unidade}`;
}

// Classe da cor da diferença: verde quando subiu, laranja quando desceu
function classeDiferenca(kg) {
  if (kg > 0) return "peso-sobe";
  if (kg < 0) return "peso-desce";
  return "";
}

// Gráfico de linha do peso. Os pesos ficam na unidade da última pesagem
// (kg para um cachorro, g para um hamster). Tocar ou passar o mouse mostra o peso do ponto.
function GraficoPeso({ pesos, unidade }) {
  const [ativo, setAtivo] = useState(null);

  const LARGURA = 320;
  const ALTURA = 180;
  const margem = { esquerda: 36, direita: 12, topo: 12, baixo: 24 };

  const valores = pesos.map((registro) =>
    unidade === "g" ? emQuilos(registro) * 1000 : emQuilos(registro)
  );
  const tempos = pesos.map((registro) => new Date(registro.data).getTime());

  // Linhas de fundo em números "redondos" (ex.: 2, 4, 6, 8 kg), no máximo 5
  let minimo = Math.min(...valores);
  let maximo = Math.max(...valores);
  const passos = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
  const passo = passos.find((p) => (maximo - minimo) / p <= 4) || 1000;
  minimo = Math.floor(minimo / passo) * passo;
  maximo = Math.ceil(maximo / passo) * passo;
  if (minimo === maximo) maximo = minimo + passo;

  const x = (tempo) =>
    margem.esquerda +
    ((tempo - tempos[0]) / (tempos[tempos.length - 1] - tempos[0])) *
      (LARGURA - margem.esquerda - margem.direita);
  const y = (valor) =>
    ALTURA -
    margem.baixo -
    ((valor - minimo) / (maximo - minimo)) * (ALTURA - margem.topo - margem.baixo);

  const linhas = [];
  for (let valor = minimo; valor <= maximo + passo / 1000; valor += passo) {
    linhas.push(Math.round(valor * 1000) / 1000);
  }

  const pontos = pesos.map((registro, i) => ({ x: x(tempos[i]), y: y(valores[i]), registro }));
  const caminho = pontos.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const base = ALTURA - margem.baixo;
  const area = `${caminho} L${pontos[pontos.length - 1].x},${base} L${pontos[0].x},${base} Z`;

  // Nome do mês embaixo: no primeiro, no do meio e no último ponto
  const meio = Math.floor((pontos.length - 1) / 2);
  const rotulosX = [...new Set([0, meio, pontos.length - 1])];

  // Acha o ponto mais perto do dedo/mouse (só na horizontal)
  function mover(evento) {
    const caixa = evento.currentTarget.getBoundingClientRect();
    const posicao = ((evento.clientX - caixa.left) / caixa.width) * LARGURA;
    let maisPerto = 0;
    pontos.forEach((p, i) => {
      if (Math.abs(p.x - posicao) < Math.abs(pontos[maisPerto].x - posicao)) maisPerto = i;
    });
    setAtivo(maisPerto);
  }

  const pontoAtivo = ativo !== null ? pontos[ativo] : null;

  return (
    <div className="peso-grafico">
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        role="img"
        aria-label={`Gráfico do peso de ${deDataISO(pesos[0].data)} a ${deDataISO(pesos[pesos.length - 1].data)}`}
        onPointerMove={mover}
        onPointerDown={mover}
        onPointerLeave={() => setAtivo(null)}
      >
        <defs>
          <linearGradient id="peso-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--roxo)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--roxo)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {linhas.map((valor) => (
          <g key={valor}>
            <line
              x1={margem.esquerda}
              x2={LARGURA - margem.direita}
              y1={y(valor)}
              y2={y(valor)}
              className="peso-grafico-grade"
            />
            <text x={margem.esquerda - 6} y={y(valor) + 4} textAnchor="end" className="peso-grafico-texto">
              {valor.toLocaleString("pt-BR")}
            </text>
          </g>
        ))}

        {rotulosX.map((i) => (
          <text
            key={i}
            x={pontos[i].x}
            y={ALTURA - 6}
            textAnchor={i === 0 ? "start" : i === pontos.length - 1 ? "end" : "middle"}
            className="peso-grafico-texto"
          >
            {MESES[Number(pontos[i].registro.data.slice(5, 7)) - 1]}
          </text>
        ))}

        <path d={area} fill="url(#peso-area)" />
        <path d={caminho} className="peso-grafico-linha" />

        {pontoAtivo && (
          <line
            x1={pontoAtivo.x}
            x2={pontoAtivo.x}
            y1={margem.topo}
            y2={base}
            className="peso-grafico-mira"
          />
        )}

        {/* O último ponto (peso atual) fica cheio; os outros, vazados */}
        {pontos.map((p, i) => (
          <circle
            key={p.registro.data}
            cx={p.x}
            cy={p.y}
            r={i === pontos.length - 1 || i === ativo ? 5.5 : 4}
            className={i === pontos.length - 1 ? "peso-grafico-ponto peso-grafico-ponto-atual" : "peso-grafico-ponto"}
          />
        ))}
      </svg>

      {pontoAtivo && (
        <div
          className="peso-grafico-dica"
          style={{
            // Em % da largura, para acompanhar o tamanho do gráfico na tela
            left: `${Math.min(Math.max((pontoAtivo.x / LARGURA) * 100, 14), 86)}%`,
            top: `${(pontoAtivo.y / ALTURA) * 100}%`,
          }}
        >
          {textoDoPeso(pontoAtivo.registro)}
          <small>{deDataISO(pontoAtivo.registro.data)}</small>
        </div>
      )}
    </div>
  );
}

// Gaveta "Novo peso": peso, unidade e data (vem com hoje)
function GavetaNovoPeso({ nomePet, unidadeInicial, aoSalvar, aoFechar }) {
  const [peso, setPeso] = useState("");
  const [unidade, setUnidade] = useState(unidadeInicial);
  const [data, setData] = useState(deDataISO(hojeISO()));
  const [erros, setErros] = useState({ peso: "", data: "", salvar: "" });
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento) {
    evento.preventDefault();
    if (salvando) return;

    const numero = pesoDigitado(peso);
    let erroData = validarData(data);
    if (!erroData && paraDataISO(data) > hojeISO()) {
      erroData = "A data não pode ser depois de hoje.";
    }
    const novosErros = {
      peso: numero ? "" : "Digite o peso. Ex: 8,6",
      data: erroData,
      salvar: "",
    };
    setErros(novosErros);
    if (novosErros.peso || novosErros.data) return;

    setSalvando(true);
    const deuCerto = await aoSalvar(numero, unidade, paraDataISO(data));
    if (!deuCerto) {
      setErros({ ...novosErros, salvar: "Não foi possível salvar. Tente de novo." });
      setSalvando(false);
    }
  }

  return (
    <div
      className="peso-gaveta-fundo"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoFechar();
      }}
    >
      <form className="peso-gaveta" onSubmit={salvar} noValidate>
        <span className="peso-gaveta-alca" />
        <h2 className="peso-gaveta-titulo">Novo peso {nomePet}</h2>

        <div className="peso-gaveta-campo">
          <label className="peso-gaveta-rotulo" htmlFor="novo-peso">
            Peso
          </label>
          <div className="peso-gaveta-linha">
            <input
              id="novo-peso"
              type="text"
              inputMode="decimal"
              placeholder="Ex: 8,6"
              className={erros.peso ? "peso-gaveta-numero campo-invalido" : "peso-gaveta-numero"}
              value={peso}
              maxLength={6}
              onChange={(evento) =>
                // Só números e uma vírgula
                setPeso(evento.target.value.replace(/[^\d,]/g, "").replace(/(,.*),/g, "$1"))
              }
            />
            <ListaOpcoes opcoes={UNIDADES_PESO} valor={unidade} aoMudar={setUnidade} />
          </div>
          {erros.peso && <span className="peso-erro">{erros.peso}</span>}
        </div>

        <div className="peso-gaveta-campo">
          <span className="peso-gaveta-rotulo">Data da pesagem</span>
          <CampoData valor={data} aoMudar={setData} />
          {erros.data && <span className="peso-erro">{erros.data}</span>}
        </div>

        {erros.salvar && <span className="peso-erro">{erros.salvar}</span>}

        <button type="submit" className="peso-botao" disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar peso"}
        </button>
        <button type="button" className="peso-cancelar" onClick={aoFechar}>
          Cancelar
        </button>
      </form>
    </div>
  );
}

// Tela "Peso da Luna": peso atual, gráfico, lista de pesagens e "Registrar novo peso".
// nomePet: "da Luna" / "do Thor" (já com o "da/do")
// aoAtualizar: recarrega o pet depois de salvar ou apagar
export default function PesoDoPet({ pet, tutorId, nomePet, aoAtualizar }) {
  const [meses, setMeses] = useState(null);
  const [gavetaAberta, setGavetaAberta] = useState(false);
  // Pesagem tocada na lista: mostra a lixeira dela
  const [selecionada, setSelecionada] = useState(null);
  const [aviso, setAviso] = useState("");

  // O aviso "Peso salvo" some sozinho depois de 3 segundos
  useEffect(() => {
    if (!aviso) return;
    const tempo = setTimeout(() => setAviso(""), 3000);
    return () => clearTimeout(tempo);
  }, [aviso]);

  const pesos = pesosEmOrdem(pet.pesos);
  const atual = pesos[pesos.length - 1];
  const anterior = pesos[pesos.length - 2];
  const primeiro = pesos[0];
  const noPeriodo = pesosDosUltimosMeses(pesos, meses);

  // Grava a lista nova de pesos no pet. Devolve true se deu certo.
  async function gravar(novos) {
    const { data: alterados, error } = await supabase
      .from("pets")
      .update({ pesos: novos })
      .eq("id", pet.id)
      .eq("tutor_id", tutorId)
      .select("id");

    // Sem erro mas sem linha alterada = o banco bloqueou (regra de segurança)
    if (error || !alterados?.length) {
      if (error) console.error(error);
      return false;
    }
    await aoAtualizar();
    return true;
  }

  async function salvarNovo(peso, unidade, data) {
    const deuCerto = await gravar(adicionarPeso(pet.pesos || [], peso, unidade, data));
    if (deuCerto) {
      setGavetaAberta(false);
      setAviso("Peso salvo no histórico.");
    }
    return deuCerto;
  }

  async function apagar(registro) {
    if (!window.confirm(`Apagar a pesagem de ${deDataISO(registro.data)} (${textoDoPeso(registro)})?`)) {
      return;
    }
    const deuCerto = await gravar(removerPeso(pet.pesos || [], registro.data));
    setSelecionada(null);
    setAviso(deuCerto ? "Pesagem apagada." : "Não foi possível apagar. Tente de novo.");
  }

  const diferencaAnterior = diferencaPeso(atual, anterior);
  const diferencaPrimeiro = pesos.length > 2 ? diferencaPeso(atual, primeiro) : null;

  return (
    <div className="peso-tela">
      {atual ? (
        <div className="peso-resumo">
          <span className="peso-resumo-rotulo">Peso atual · {deDataISO(atual.data)}</span>
          <span className="peso-resumo-valor">
            {atual.peso.toLocaleString("pt-BR")}
            <small>{atual.unidade}</small>
          </span>
          <div className="peso-resumo-variacoes">
            {diferencaAnterior !== null && (
              <span className={`peso-chip ${classeDiferenca(diferencaAnterior)}`}>
                {textoDiferenca(diferencaAnterior)} desde {deDataISO(anterior.data).slice(0, 5)}
              </span>
            )}
            {diferencaPrimeiro !== null && (
              <span className={`peso-chip ${classeDiferenca(diferencaPrimeiro)}`}>
                {textoDiferenca(diferencaPrimeiro)} desde {MESES[Number(primeiro.data.slice(5, 7)) - 1]}/
                {primeiro.data.slice(2, 4)}
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="peso-vazio">
          Nenhum peso registrado ainda. Registre o peso sempre que pesar o pet para acompanhar a
          evolução.
        </p>
      )}

      {pesos.length > 0 && (
        <>
          <div className="peso-periodos" role="group" aria-label="Período do gráfico">
            {PERIODOS.map(([texto, valor]) => (
              <button
                key={texto}
                type="button"
                aria-pressed={meses === valor}
                onClick={() => setMeses(valor)}
              >
                {texto}
              </button>
            ))}
          </div>

          {noPeriodo.length >= 2 ? (
            <GraficoPeso pesos={noPeriodo} unidade={atual.unidade} />
          ) : (
            <p className="peso-grafico-vazio">
              Registre pelo menos dois pesos neste período para ver o gráfico.
            </p>
          )}

          <div className="peso-lista-topo">
            <h2 className="peso-lista-titulo">Pesagens</h2>
            <span>
              {pesos.length} {pesos.length === 1 ? "registro" : "registros"}
            </span>
          </div>

          {/* Do mais novo ao mais antigo. Tocar numa pesagem mostra a lixeira */}
          <ul className="peso-lista">
            {[...pesos].reverse().map((registro, i, lista) => {
              const diferenca = diferencaPeso(registro, lista[i + 1]);
              const aberta = selecionada === registro.data;
              return (
                <li key={registro.data}>
                  <button
                    type="button"
                    className="peso-item"
                    aria-expanded={aberta}
                    onClick={() => setSelecionada(aberta ? null : registro.data)}
                  >
                    <strong>{textoDoPeso(registro)}</strong>
                    <span className={`peso-item-diferenca ${classeDiferenca(diferenca)}`}>
                      {diferenca === null ? "primeira" : textoDiferenca(diferenca)}
                    </span>
                    <span className="peso-item-data">{deDataISO(registro.data)}</span>
                    <span className="peso-item-quem">
                      {registro.autor === "tutor" ? "Você" : "Clínica"}
                    </span>
                  </button>
                  {aberta && (
                    <button
                      type="button"
                      className="peso-apagar"
                      onClick={() => apagar(registro)}
                    >
                      <IoTrashOutline /> Apagar pesagem
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {aviso && (
        <p className="peso-aviso" role="status">
          {aviso}
        </p>
      )}

      <div className="peso-rodape">
        <button type="button" className="peso-botao" onClick={() => setGavetaAberta(true)}>
          + Registrar novo peso
        </button>
      </div>

      {gavetaAberta && (
        <GavetaNovoPeso
          nomePet={nomePet}
          unidadeInicial={atual?.unidade || "kg"}
          aoSalvar={salvarNovo}
          aoFechar={() => setGavetaAberta(false)}
        />
      )}
    </div>
  );
}
