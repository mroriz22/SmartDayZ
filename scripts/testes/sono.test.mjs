// Testes da conta do pico pelos horários de sono (src/lib/product/sono.ts), sem navegador.
// Rodar: node --test --no-warnings scripts/testes/sono.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const { lerSono, tipoDoMeio } = await import("../../src/lib/product/sono.ts");

const r = (dias, comp, livre, despertador = false) => ({
  dias,
  dormeCompromisso: comp?.[0] ?? null,
  acordaCompromisso: comp?.[1] ?? null,
  dormeLivre: livre?.[0] ?? null,
  acordaLivre: livre?.[1] ?? null,
  despertador,
});

test("o meio do sono segue a fórmula publicada (MSFsc)", () => {
  // 5 dias das 23h às 7h (8 h) e folga da 1h às 10h (9 h): média 8,2857 h, meio da folga 5h30,
  // menos metade do que passou da média (0,357 h) = 5,143 h
  const s = lerSono(r(5, [23, 7], [1, 10]));
  assert.ok(Math.abs(s.meio - 5.142857) < 1e-5, String(s.meio));
  assert.equal(s.tipo, "tarde");
  assert.equal(s.corrigido, true);
  // 5h30 na folga contra 3h nos outros dias
  assert.equal(s.diferenca, 2.5);
});

test("sem dormir mais na folga não há correção", () => {
  const s = lerSono(r(5, [22.5, 6.5], [23, 6.5]));
  assert.equal(s.corrigido, false);
  assert.ok(Math.abs(s.meio - 2.75) < 1e-9);
  assert.equal(s.tipo, "cedo");
});

test("os cortes são os do estudo de 2018: antes das 4h e depois das 5h", () => {
  assert.deepEqual([3.99, 4, 5, 5.01].map(tipoDoMeio), ["cedo", "meio", "meio", "tarde"]);
});

test("a janela contém o melhor horário medido para cada grupo", () => {
  // horas depois de acordar em que cada grupo foi melhor (raciocínio e reação)
  const cedo = lerSono(r(0, null, [23, 7]));
  assert.deepEqual([cedo.tipo, cedo.pico], ["cedo", { inicio: 8, fim: 13 }]);
  const meio = lerSono(r(0, null, [0.5, 8.5]));
  assert.equal(meio.tipo, "meio");
  for (const h of [4.9, 7.4]) assert.ok(8.5 + h >= meio.pico.inicio - 0.5 && 8.5 + h <= meio.pico.fim, `meio ${h}`);
  const tarde = lerSono(r(0, null, [2.5, 10.5]));
  assert.equal(tarde.tipo, "tarde");
  assert.ok(10.5 + 12.6 >= tarde.pico.inicio && 10.5 + 12.6 <= tarde.pico.fim, JSON.stringify(tarde.pico));
});

test("quem não tem folga, dorme pouco demais ou troca o dia pela noite não recebe um pico inventado", () => {
  assert.equal(lerSono(r(7, [23, 7], null)), "sem-folga");
  assert.equal(lerSono(r(5, [23, 7], [7, 9])), "duracao");
  assert.equal(lerSono(r(5, [23, 7], [23, 15])), "duracao");
  assert.equal(lerSono(r(0, null, [9, 17])), "fora");
  assert.equal(lerSono(null), "respostas");
  assert.equal(lerSono(r(5, null, [23, 7])), "respostas");
  assert.equal(lerSono({ ...r(5, [23, 7], [23, 7]), despertador: null }), "respostas");
});

test("para toda resposta válida o pico cabe no tempo em que a pessoa está acordada", () => {
  let validas = 0;
  for (let dias = 0; dias <= 6; dias++)
    for (let dc = 18; dc < 30; dc += 1.5)
      for (let sc = 4; sc <= 11; sc += 1.5)
        for (let dl = 19; dl < 31; dl += 1.5)
          for (let sl = 4; sl <= 12; sl += 2) {
            const s = lerSono(r(dias, [dc % 24, (dc + sc) % 24], [dl % 24, (dl + sl) % 24]));
            if (typeof s === "string") continue;
            validas++;
            const [dorme, acorda] = dias ? [dc % 24, (dc + sc) % 24] : [dl % 24, (dl + sl) % 24];
            const de = acorda, ate = dorme <= acorda ? dorme + 24 : dorme;
            const { inicio, fim } = s.pico;
            const dentro = [0, 24].some((k) => inicio + k >= de && fim + k <= ate);
            assert.ok(dentro, `${JSON.stringify(s)} acorda ${acorda} dorme ${dorme}`);
            assert.ok(Number.isInteger(inicio) && inicio >= 0 && inicio < 24 && fim > inicio && fim - inicio <= 5);
          }
  assert.ok(validas > 5000, String(validas));
});
