// Testes de src/peso.js: casos que ainda não tinham teste.
// (Os principais estão em testes/peso.test.js)
// Rodar: npm test
import { describe, it, expect, vi, afterEach } from "vitest";

// O peso.js usa o lembretes.js, que importa o Supabase. Aqui ele é FALSO.
vi.mock("./supabaseClient.js", () => ({ supabase: {} }));

import {
  pesoDigitado,
  textoPeso,
  ultimoPeso,
  pesosParaSalvar,
  UNIDADES_PESO,
  adicionarPeso,
  removerPeso,
  pesosEmOrdem,
  emQuilos,
  diferencaPeso,
  textoDiferenca,
  pesosDosUltimosMeses,
} from "./peso.js";

afterEach(() => vi.useRealTimers());

describe("pesoDigitado", () => {
  it("só ',' ou só '.' é peso inválido", () => {
    expect(pesoDigitado(",")).toBe(null);
    expect(pesoDigitado(".")).toBe(null);
  });

  it("aceita 350 (hamster em gramas)", () => {
    expect(pesoDigitado("350")).toBe(350);
  });

  it("aceita ponto também", () => {
    expect(pesoDigitado("4.2")).toBe(4.2);
  });
});

describe("textoPeso", () => {
  it("350 g (hamster)", () => {
    expect(textoPeso([{ peso: 350, unidade: "g", data: "2026-10-24" }])).toBe("350 g");
  });

  it("sem pesos (undefined) mostra 'Não informado'", () => {
    expect(textoPeso(undefined)).toBe("Não informado");
  });
});

describe("pesos guardados", () => {
  it("as unidades são kg e g", () => {
    expect(UNIDADES_PESO).toEqual(["kg", "g"]);
  });

  it("ultimoPeso de lista vazia é null", () => {
    expect(ultimoPeso([])).toBe(null);
    expect(ultimoPeso(undefined)).toBe(null);
  });

  it("peso novo no mesmo dia troca o de hoje (não cria dois no mesmo dia)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 27));
    const antigos = [{ peso: 4, unidade: "kg", data: "2026-10-27", autor: "tutor" }];
    const novos = pesosParaSalvar(antigos, 4.5, "kg");
    expect(novos).toHaveLength(1);
    expect(novos[0].peso).toBe(4.5);
  });

  it("mudar só a unidade (4 kg para 4 g) conta como peso novo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 27));
    const antigos = [{ peso: 4, unidade: "kg", data: "2026-01-10" }];
    expect(pesosParaSalvar(antigos, 4, "g")).toHaveLength(2);
  });

  it("peso novo é marcado como informado pelo tutor", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 27));
    const novos = pesosParaSalvar([], 4.2, "kg");
    expect(novos).toEqual([{ peso: 4.2, unidade: "kg", data: "2026-10-27", autor: "tutor" }]);
  });
});

describe("tela do peso", () => {
  const LUNA = [
    { peso: 7.8, unidade: "kg", data: "2026-10-10", autor: "tutor" },
    { peso: 2.1, unidade: "kg", data: "2026-05-10", autor: "clinica" },
    { peso: 8.4, unidade: "kg", data: "2026-11-12", autor: "tutor" },
  ];

  it("adicionarPeso coloca o peso na data escolhida, marcado como do tutor", () => {
    expect(adicionarPeso(LUNA, 8.6, "kg", "2026-11-18")).toHaveLength(4);
    expect(adicionarPeso([], 8.6, "kg", "2026-11-18")).toEqual([
      { peso: 8.6, unidade: "kg", data: "2026-11-18", autor: "tutor" },
    ]);
  });

  it("adicionarPeso numa data que já tem pesagem troca a de antes", () => {
    const novos = adicionarPeso(LUNA, 8.5, "kg", "2026-11-12");
    expect(novos).toHaveLength(3);
    expect(novos.find((p) => p.data === "2026-11-12").peso).toBe(8.5);
  });

  it("removerPeso tira só a pesagem daquela data", () => {
    expect(removerPeso(LUNA, "2026-10-10").map((p) => p.data)).toEqual(["2026-05-10", "2026-11-12"]);
  });

  it("pesosEmOrdem vai do mais antigo ao mais novo (e aceita undefined)", () => {
    expect(pesosEmOrdem(LUNA).map((p) => p.data)).toEqual(["2026-05-10", "2026-10-10", "2026-11-12"]);
    expect(pesosEmOrdem(undefined)).toEqual([]);
  });

  it("emQuilos: 350 g = 0,35 kg", () => {
    expect(emQuilos({ peso: 350, unidade: "g" })).toBe(0.35);
    expect(emQuilos({ peso: 4.2, unidade: "kg" })).toBe(4.2);
  });

  it("diferencaPeso: 8,4 - 7,8 dá 0,6 certinho; sem anterior dá null", () => {
    expect(diferencaPeso(LUNA[2], LUNA[0])).toBe(0.6);
    expect(diferencaPeso(LUNA[2], undefined)).toBe(null);
  });

  it("diferencaPeso compara kg com g: 1 kg - 800 g = 0,2 kg", () => {
    expect(diferencaPeso({ peso: 1, unidade: "kg" }, { peso: 800, unidade: "g" })).toBe(0.2);
  });

  it("textoDiferenca: seta, gramas abaixo de 1 kg e vírgula", () => {
    expect(textoDiferenca(0.6)).toBe("▲ 600 g");
    expect(textoDiferenca(-1.25)).toBe("▼ 1,25 kg");
    expect(textoDiferenca(5)).toBe("▲ 5 kg");
    expect(textoDiferenca(0)).toBe("= igual");
  });

  it("pesosDosUltimosMeses: 3 meses antes de 18/11/2026 começa em 18/08/2026", () => {
    const pesos = [
      { peso: 1, unidade: "kg", data: "2026-08-17" },
      { peso: 2, unidade: "kg", data: "2026-08-18" },
      { peso: 3, unidade: "kg", data: "2026-11-18" },
    ];
    expect(pesosDosUltimosMeses(pesos, 3, "2026-11-18").map((p) => p.peso)).toEqual([2, 3]);
    expect(pesosDosUltimosMeses(pesos, null, "2026-11-18")).toHaveLength(3);
  });

  it("pesosDosUltimosMeses: 1 ano antes de 18/11/2026 começa em 18/11/2025", () => {
    const pesos = [{ peso: 1, unidade: "kg", data: "2025-11-17" }, { peso: 2, unidade: "kg", data: "2025-11-18" }];
    expect(pesosDosUltimosMeses(pesos, 12, "2026-11-18").map((p) => p.peso)).toEqual([2]);
  });
});
