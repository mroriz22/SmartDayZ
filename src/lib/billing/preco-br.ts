/**
 * Preço do Pro na versão BR (/br), em centavos. É o valor que o site mostra e o que o Checkout do
 * Asaas cobra: mudou o preço, muda só aqui. R$ 19,90 por mês, decisão da Wanessa em 18/12/2026.
 */
export const PRO_BR_CENTAVOS = 1990;

/** "R$ 19,90" */
export const PRECO_PRO_BR = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
  .format(PRO_BR_CENTAVOS / 100)
  .replace(/ /g, " ");
