// Testes do motor de cálculo da Terapia Fiscal.
// Rodar com: node --test impostos-psicologia/tests/*.test.js
// O motor fica dentro do index.html (<script id="motor">) para a página continuar
// sendo um arquivo único; aqui ele é extraído e executado num contexto isolado.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const codigo = html.match(/<script id="motor">([\s\S]*?)<\/script>/)[1];
// roda no mesmo contexto do teste para que arrays e objetos possam ser comparados
const modulo = { exports: {} };
new Function('module', codigo)(modulo);
const Calc = modulo.exports;

const perto = (real, esperado, tol = 0.01) =>
  assert.ok(Math.abs(real - esperado) <= tol, `esperado ≈ ${esperado}, veio ${real}`);

const entrada = (extra = {}) => ({
  fat: 15000, desp: 2500, cont: 400, func: 0, iss: 2, ano: 2027, saude: true,
  proLabore: 1621, auto: true, ...extra,
});

test('IR: isento até R$ 5 mil (Lei 15.270/2025)', () => {
  assert.equal(Calc.irMensal(5000, 607.20), 0);
});

test('IR: redução parcial entre R$ 5 mil e R$ 7.350', () => {
  // base 6000 − 660 = 5340 → 27,5% − 908,73 = 559,77; redução 978,62 − 0,133145 × 6000 = 179,75
  perto(Calc.irMensal(6000, 660), 380.02);
});

test('IR: acima de R$ 7.350 vale a tabela cheia', () => {
  perto(Calc.irMensal(10000, 0), 10000 * 0.275 - 908.73);
});

test('Simples: alíquotas efetivas por faixa', () => {
  assert.equal(Calc.aliquotaEfetiva('III', 180000), 0.06);
  assert.equal(Calc.aliquotaEfetiva('V', 180000), 0.155);
  perto(Calc.aliquotaEfetiva('III', 300000), (300000 * 0.112 - 9360) / 300000, 1e-9);
  assert.equal(Calc.aliquotaEfetiva('III', 5e6), null, 'acima de R$ 4,8 milhões sai do Simples');
});

test('Fator R: 28% leva ao Anexo III; abaixo, Anexo V', () => {
  const e = { fat: 15000, despesas: 2900, func: 0 };
  assert.equal(Calc.simples(e, 4200, 'x', 'x').anexo, 'III');
  assert.equal(Calc.simples(e, 4190, 'x', 'x').anexo, 'V');
});

test('Fator R: salário de funcionário conta na folha', () => {
  const e = { fat: 15000, despesas: 2900, func: 2000 };
  // folha = 2.000 × 1,08 = 2.160 → falta 2.040 de pró-labore para 28%
  assert.equal(Calc.simples(e, 2040, 'x', 'x').anexo, 'III');
});

test('Pró-labore nunca fica abaixo do salário mínimo', () => {
  const op = Calc.simples({ fat: 3000, despesas: 0, func: 0 }, 500, 'x', 'x');
  assert.equal(op.proLabore, Calc.REGRAS.salarioMinimo);
});

test('Otimizador: em R$ 15 mil escolhe o mínimo que dá Fator R de 28%', () => {
  const r = Calc.simular(entrada());
  assert.equal(r.otimo.proLabore, 4200);
  assert.equal(r.otimo.anexo, 'III');
  assert.equal(r.melhor.chave, 's3');
});

test('Otimizador: nenhum pró-labore testado deixa mais dinheiro que o escolhido', () => {
  for (const fat of [8000, 15000, 25000, 60000, 150000]) {
    const e = { fat, despesas: 2900, func: 0 };
    const otimo = Calc.proLaboreOtimo(e);
    for (let pl = 1621; pl <= fat; pl += Math.max(10, Math.round(fat / 500))) {
      const op = Calc.simples(e, pl, 'x', 'x');
      assert.ok(op.liquido <= otimo.liquido + 0.5, `R$ ${fat}: pró-labore ${pl} rende mais que o ótimo`);
    }
  }
});

test('Autônoma com INSS simplificado fica abaixo de 6% até uns R$ 5 mil', () => {
  const r = Calc.simular(entrada({ fat: 4500, desp: 800 }));
  assert.equal(r.melhor.chave, 'pf');
  assert.ok(r.carga < 0.06);
});

test('Modo manual mostra o pró-labore da pessoa ao lado do ótimo', () => {
  const r = Calc.simular(entrada({ auto: false, proLabore: 2000 }));
  assert.equal(r.manual.anexo, 'V');
  assert.ok(r.manual.liquido < r.otimo.liquido);
  assert.equal(Calc.diagnostico(r).tom, 'vermelho');
});

test('Presumido: transição de 2026 a 2033', () => {
  const linhas = ano => Calc.tributosConsumo(10000, { ano, iss: 2, saude: true }).map(([k]) => k.split(' ')[1]);
  assert.deepEqual(linhas(2026), ['PIS']);
  assert.deepEqual(linhas(2027), ['CBS', 'ISS']);
  assert.deepEqual(linhas(2029), ['CBS', 'IBS', 'ISS']);
  assert.deepEqual(linhas(2033), ['CBS', 'IBS']);
});

test('Presumido: redução de 60% da saúde na CBS', () => {
  const [[, com]] = Calc.tributosConsumo(10000, { ano: 2027, iss: 0, saude: true });
  const [[, sem]] = Calc.tributosConsumo(10000, { ano: 2027, iss: 0, saude: false });
  perto(com, sem * 0.4);
});

test('Lucros acima de R$ 50 mil no mês têm retenção de 10%', () => {
  const op = Calc.simples({ fat: 100000, despesas: 2900, func: 0 }, 28000, 'x', 'x');
  perto(op.retencao, (100000 - op.das - 2900 - 28000) * 0.10);
});

test('Otimizador sobe o pró-labore para escapar da retenção quando compensa', () => {
  const r = Calc.simular(entrada({ fat: 100000 }));
  assert.equal(r.otimo.retencao, 0);
  assert.ok(r.otimo.proLabore > Calc.proLaboreMinimoFatorR(100000, 0));
  const texto = Calc.planoDeAcao(r).map(([, t]) => t).join(' ');
  assert.match(texto, /escapar da retenção/);
});

test('Sem faturamento não há simulação', () => {
  assert.equal(Calc.simular(entrada({ fat: 0 })), null);
});

test('Máscara: pontua milhar e limita a 2 casas decimais', () => {
  assert.equal(Calc.mascararNumero('1234567,891', 11, true).texto, '1.234.567,89');
  assert.equal(Calc.mascararNumero('0005', 4, true).texto, '5');
});

test('Máscara: mantém o cursor depois do dígito inserido', () => {
  // usuária digita "0" depois do "1" em "15.000"
  const m = Calc.mascararNumero('105.000', 2, true);
  assert.equal(m.texto, '105.000');
  assert.equal(m.cursor, 2);
});

test('Máscara de porcentagem: ponto vira vírgula decimal', () => {
  assert.equal(Calc.mascararNumero('2.5', 3, false).texto, '2,5');
  assert.equal(Calc.lerNumero('2,5'), 2.5);
});

test('Leitura de número aceita pontuação brasileira e texto inválido', () => {
  assert.equal(Calc.lerNumero('1.234,56'), 1234.56);
  assert.equal(Calc.lerNumero('R$ 15.000'), 15000);
  assert.equal(Calc.lerNumero(''), 0);
  assert.equal(Calc.lerNumero('-50'), 50);
});

test('Formatação de moeda sem centavos', () => {
  assert.equal(Calc.brl(10738.4).replace(/\s/g, ' '), 'R$ 10.738');
});

test('Escapar impede HTML injetado', () => {
  assert.equal(Calc.escapar('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

test('Acima do limite do Simples, ele sai da comparação com aviso', () => {
  const r = Calc.simular(entrada({ fat: 600000 }));
  assert.equal(r.otimo, null);
  assert.ok(r.opcoes.every(o => o.chave !== 's3'));
  assert.match(Calc.planoDeAcao(r).map(([, t]) => t).join(' '), /não é possível ficar no Simples/);
});
