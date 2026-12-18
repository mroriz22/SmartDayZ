/**
 * Preço do Pro na versão BR (/br), em centavos. É o valor que o site mostra e o que o Checkout do
 * Asaas cobra: mudou o preço, muda só aqui. R$ 14,90 foi a proposta de 18/12/2026; o valor final é
 * da Wanessa.
 */
export const PRO_BR_CENTAVOS = 1490;

/** "R$ 14,90" */
export const PRECO_PRO_BR = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
  .format(PRO_BR_CENTAVOS / 100)
  .replace(/ /g, " ");
