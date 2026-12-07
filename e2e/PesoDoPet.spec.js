// Perfil do pet > Peso: tela com o gráfico, a lista de pesagens,
// "Registrar novo peso" e apagar pesagem. Rodar: npm run e2e
import { test, expect } from "@playwright/test";
import { usarSupabaseFalso, DADOS_ANA } from "./supabaseFalso.js";

// Hoje no formato da tela: "18/11/2026"
function hojeNaTela() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

// Luna com três pesagens (a última: 8,4 kg em 12/11/2026)
function dadosDaLuna() {
  const luna = {
    ...DADOS_ANA.pets[0],
    sexo: "Fêmea",
    pesos: [
      { peso: 2.1, unidade: "kg", data: "2026-05-10", autor: "clinica" },
      { peso: 7.8, unidade: "kg", data: "2026-10-10", autor: "tutor" },
      { peso: 8.4, unidade: "kg", data: "2026-11-12", autor: "tutor" },
    ],
  };
  return { ...DADOS_ANA, pets: [luna] };
}

// Abre a tela do peso. Devolve a lista de corpos dos pedidos de salvar no pet.
// O pedido de salvar responde com a linha alterada e muda a Luna "no banco",
// para a tela recarregar com o peso novo.
async function abrirTelaDoPeso(page) {
  const dados = dadosDaLuna();
  await usarSupabaseFalso(page, dados);
  const salvos = [];
  await page.route("http://supabase-falso.test/rest/v1/pets**", (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    const corpo = route.request().postDataJSON();
    salvos.push(corpo);
    Object.assign(dados.pets[0], corpo);
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ id: "pet-luna" }]) });
  });

  await page.goto("/pet/pet-luna");
  await page.getByRole("button", { name: "Ver o peso da Luna" }).click();
  await expect(page.getByRole("heading", { name: "Peso da Luna" })).toBeVisible();
  return salvos;
}

test("perfil: a linha Peso mostra o último peso e quanto mudou", async ({ page }) => {
  await usarSupabaseFalso(page, dadosDaLuna());
  await page.goto("/pet/pet-luna");
  const linha = page.getByRole("button", { name: "Ver o peso da Luna" });
  await expect(linha).toContainText("8,4 kg");
  await expect(linha).toContainText("▲ 600 g");
});

test("tela do peso: peso atual, variações, gráfico e lista do mais novo ao mais antigo", async ({ page }) => {
  await abrirTelaDoPeso(page);

  await expect(page.getByText("Peso atual · 12/11/2026")).toBeVisible();
  await expect(page.getByText("▲ 600 g desde 10/10")).toBeVisible();
  await expect(page.getByText("▲ 6,3 kg desde mai/26")).toBeVisible();
  await expect(page.getByRole("img", { name: /Gráfico do peso/ })).toBeVisible();
  await expect(page.getByText("3 registros")).toBeVisible();

  const itens = page.locator(".peso-item strong");
  await expect(itens).toHaveText(["8,4 kg", "7,8 kg", "2,1 kg"]);
  await expect(page.locator(".peso-item").last()).toContainText("primeira");
  await expect(page.locator(".peso-item").last()).toContainText("Clínica");

  // Período de 3 meses: só sobram 2 pesagens, o gráfico continua
  await page.getByRole("button", { name: "3 meses" }).click();
  await expect(page.getByRole("img", { name: "Gráfico do peso de 10/10/2026 a 12/11/2026" })).toBeVisible();

  // A seta volta para o perfil
  await page.getByRole("button", { name: /voltar/i }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Luna", exact: true })).toBeVisible();
});

test("registrar novo peso: vem com a data de hoje e salva junto com os antigos", async ({ page }) => {
  const salvos = await abrirTelaDoPeso(page);

  await page.getByRole("button", { name: "+ Registrar novo peso" }).click();
  await expect(page.getByRole("heading", { name: "Novo peso da Luna" })).toBeVisible();
  await expect(page.getByPlaceholder("DD/MM/AAAA")).toHaveValue(hojeNaTela());

  // Só números e uma vírgula
  await page.getByRole("textbox", { name: "Peso" }).pressSequentially("8a,6,");
  await expect(page.getByRole("textbox", { name: "Peso" })).toHaveValue("8,6");
  await page.getByRole("button", { name: "Salvar peso" }).click();

  await expect(page.getByText("Peso salvo no histórico.")).toBeVisible();
  expect(salvos).toHaveLength(1);
  expect(salvos[0].pesos).toHaveLength(4);
  const [dia, mes, ano] = hojeNaTela().split("/");
  expect(salvos[0].pesos).toContainEqual({ peso: 8.6, unidade: "kg", data: `${ano}-${mes}-${dia}`, autor: "tutor" });
  // A tela recarrega com o peso novo
  await expect(page.locator(".peso-item strong").first()).toHaveText("8,6 kg");
});

test("registrar novo peso: avisa peso vazio e data depois de hoje, sem salvar", async ({ page }) => {
  const salvos = await abrirTelaDoPeso(page);
  await page.getByRole("button", { name: "+ Registrar novo peso" }).click();

  await page.getByRole("button", { name: "Salvar peso" }).click();
  await expect(page.getByText("Digite o peso. Ex: 8,6")).toBeVisible();

  await page.getByRole("textbox", { name: "Peso" }).fill("9");
  await page.getByPlaceholder("DD/MM/AAAA").fill(`31/12/${new Date().getFullYear()}`);
  await page.getByRole("button", { name: "Salvar peso" }).click();
  await expect(page.getByText("A data não pode ser depois de hoje.")).toBeVisible();
  expect(salvos).toHaveLength(0);

  // Cancelar fecha a gaveta
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("heading", { name: "Novo peso da Luna" })).toHaveCount(0);
});

test("apagar pesagem: pede confirmação e tira só aquela data", async ({ page }) => {
  const salvos = await abrirTelaDoPeso(page);

  await page.locator(".peso-item", { hasText: "7,8 kg" }).click();
  let frase = "";
  page.once("dialog", (janela) => {
    frase = janela.message();
    janela.accept();
  });
  await page.getByRole("button", { name: "Apagar pesagem" }).click();

  await expect(page.getByText("Pesagem apagada.")).toBeVisible();
  expect(frase).toBe("Apagar a pesagem de 10/10/2026 (7,8 kg)?");
  expect(salvos[0].pesos.map((p) => p.data)).toEqual(["2026-05-10", "2026-11-12"]);
  await expect(page.locator(".peso-item strong")).toHaveText(["8,4 kg", "2,1 kg"]);
});
