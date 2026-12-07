// No iPhone, tocar num campo com letra menor que 16px faz o Safari dar zoom
// na tela, e aí dá para arrastar a página para os lados. Este teste confere
// a letra de todos os campos de digitar, no tamanho do iPhone 15.
// Rodar: npm run e2e
import { test, expect } from "@playwright/test";
import { usarSupabaseFalso, DADOS_ANA } from "./supabaseFalso.js";
import { MOSTRAR_BUSCAR } from "../src/recursos.js";

test.use({ viewport: { width: 393, height: 852 } });

// Devolve os campos visíveis com letra menor que 16px. Ex.: ['"Sua senha" = 15px']
async function camposComLetraPequena(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("input, select, textarea")]
      .filter((campo) => campo.offsetParent !== null)
      .filter((campo) => parseFloat(getComputedStyle(campo).fontSize) < 16)
      .map((campo) => `"${campo.placeholder || campo.type}" = ${getComputedStyle(campo).fontSize}`)
  );
}

test("login e criar conta: nenhum campo com letra menor que 16px", async ({ page }) => {
  await usarSupabaseFalso(page, {}, { logada: false });
  await page.goto("/login");
  await expect(page.getByPlaceholder("Sua senha")).toBeVisible();
  expect(await camposComLetraPequena(page)).toEqual([]);

  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByPlaceholder("Crie uma senha")).toBeVisible();
  expect(await camposComLetraPequena(page)).toEqual([]);
});

test("buscar e meu perfil: nenhum campo com letra menor que 16px", async ({ page }) => {
  await usarSupabaseFalso(page, DADOS_ANA);

  if (MOSTRAR_BUSCAR) {
    await page.goto("/buscar");
    await expect(page.getByPlaceholder("Escolha a cidade")).toBeVisible();
    expect(await camposComLetraPequena(page)).toEqual([]);
  }

  await page.goto("/meu-perfil");
  // O primeiro input é o da foto, que fica escondido
  await expect(page.locator("input:visible").first()).toBeVisible();
  expect(await camposComLetraPequena(page)).toEqual([]);
});

test("cadastro do pet e agenda: nenhum campo com letra menor que 16px", async ({ page }) => {
  await usarSupabaseFalso(page, DADOS_ANA);

  await page.goto("/meus-animais");
  await page.getByRole("button", { name: "Cadastrar pet" }).click();
  await expect(page.locator("input:visible").first()).toBeVisible();
  expect(await camposComLetraPequena(page)).toEqual([]);

  await page.goto("/agenda");
  await page.getByRole("button", { name: "Adicionar na agenda" }).click();
  await page.getByRole("button", { name: "Consulta" }).click();
  await expect(page.locator(".add-tela input").first()).toBeVisible();
  expect(await camposComLetraPequena(page)).toEqual([]);
});
