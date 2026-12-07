// E-mail sem formato válido (ex.: "oi") não vai para o Supabase, e o Recuperar
// senha avisa quando o e-mail não tem conta. Rodar: npm run e2e
import { test, expect } from "@playwright/test";
import { usarSupabaseFalso } from "./supabaseFalso.js";

// Guarda os pedidos de login e de código, para conferir que não saíram
function vigiarAuth(page) {
  const pedidos = [];
  page.on("request", (pedido) => {
    if (/\/auth\/v1\/(token|recover)/.test(pedido.url())) pedidos.push(pedido.url());
  });
  return pedidos;
}

test("entrar: e-mail sem @ mostra aviso e não tenta logar", async ({ page }) => {
  await usarSupabaseFalso(page, {}, { logada: false });
  const pedidos = vigiarAuth(page);

  await page.goto("/login");
  await page.getByPlaceholder("seuemail@exemplo.com").fill("oi");
  await page.getByPlaceholder("Sua senha").fill("oi");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page.getByText("E-mail inválido. Confira se digitou certo.")).toBeVisible();
  expect(pedidos).toEqual([]);
});

test("recuperar senha: e-mail sem @ mostra aviso e não manda código", async ({ page }) => {
  await usarSupabaseFalso(page, {}, { logada: false });
  const pedidos = vigiarAuth(page);

  await page.goto("/login");
  await page.getByRole("button", { name: "Esqueceu seu e-mail/senha?" }).click();
  await page.getByPlaceholder("seuemail@exemplo.com").fill("oi");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await expect(page.getByText("E-mail inválido. Confira se digitou certo.")).toBeVisible();
  expect(pedidos).toEqual([]);
});

test("recuperar senha: e-mail sem conta avisa e o Criar conta já vem com o e-mail", async ({ page }) => {
  // O Supabase falso responde false para o email_existe: não tem conta
  await usarSupabaseFalso(page, {}, { logada: false });
  const pedidos = vigiarAuth(page);

  await page.goto("/login");
  await page.getByRole("button", { name: "Esqueceu seu e-mail/senha?" }).click();
  await page.getByPlaceholder("seuemail@exemplo.com").fill("nova@teste.com");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await expect(page.getByText("E-mail não cadastrado.")).toBeVisible();
  expect(pedidos).toEqual([]);

  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("ou crie sua conta com e-mail")).toBeVisible();
  await expect(page.getByPlaceholder("seuemail@exemplo.com")).toHaveValue("nova@teste.com");
});
