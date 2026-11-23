// Testes do motor (node tests/motor.test.js)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['cenarios.js', 'motor.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
const { Motor: M, CENARIOS } = ctx;
const enf = () => JSON.parse(JSON.stringify(CENARIOS[0]));
const st = () => M.estadoVazio();
M.relogio.agora = () => new Date(2026, 10, 23); // "hoje" fixo: 23/11/2026
let ok = 0; const t = (n, fn) => { fn(); ok++; console.log('ok -', n); };

const PADRAO = 'Encontro paciente em leito de enfermaria. Acordado, corado, hidratado, acianótico, anictérico, contactuante e colaborativo. Evolui clínica e hemodinamicamente estável. Respira confortavelmente em AA, sem necessidade de suporte respiratório. Boa aceitação de dieta VO, sem episódios de náuseas ou vômitos. Diurese e dejeções ditas presentes e sem alterações. Deambula no período. Afebril, sem uso de ATB. Ciclo sono-vigília preservado. Sem intercorrências nas últimas 24h. Sem sinais de gravidade ou instabilidade. Nega queixas.';

t('texto padrão igual à seção 6', () => assert.strictEqual(M.gerar(enf(), {}, 'M').texto, PADRAO));
t('sexo F muda concordância', () => {
  const x = M.gerar(enf(), {}, 'F').texto;
  assert(x.includes('Acordada, corada, hidratada, acianótica, anictérica, contactuante e colaborativa.'));
  const e = { deamb: st() }; e.deamb.sel.g = 'restrito';
  assert(M.gerar(enf(), e, 'F').texto.includes('Restrita ao leito.'));
});
t('CN com 2 L/min', () => {
  const e = { resp: st() }; e.resp.sel.g = 'cn'; e.resp.campos['g.cn.o2'] = '2';
  assert(M.gerar(enf(), e, 'M').texto.includes('Em uso de O2 por CN a 2 L/min.'));
});
t('campo vazio = __ destacado', () => {
  const e = { resp: st() }; e.resp.sel.g = 'cn';
  const r = M.gerar(enf(), e, 'M');
  assert(r.texto.includes('CN a __ L/min.')); assert(r.html.includes('<span class="vazio">__</span>'));
});
t('queixa troca Nega queixas', () => {
  const e = { queixas: st() }; e.queixas.sel.g = 'refere'; e.queixas.campos['g.refere.queixa'] = 'cefaleia leve';
  const x = M.gerar(enf(), e, 'M').texto; assert(x.endsWith('Refere cefaleia leve.')); assert(!x.includes('Nega queixas'));
});
t('vômitos remove Nega queixas (R1)', () => {
  const e = { dieta: st() }; e.dieta.marc.gi = { vomitos: true }; e.dieta.campos['gi.vomitos.vomitos'] = '2';
  const x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('Boa aceitação de dieta VO, com 2 episódio(s) de vômito.')); assert(!x.includes('Nega queixas'));
});
t('VNI e instável removem gravidade (R3, R4)', () => {
  const a = { resp: st() }; a.resp.sel.g = 'vni';
  assert(!M.gerar(enf(), a, 'M').texto.includes('Sem sinais de gravidade'));
  const b = { hemo: st() }; b.hemo.sel.g = 'hipertenso';
  assert(!M.gerar(enf(), b, 'M').texto.includes('Sem sinais de gravidade'));
});
t('R5 e R6', () => {
  const a = { interc: st() }; a.interc.sel.g = 'com';
  assert(!M.gerar(enf(), a, 'M').texto.includes('Sem sinais de gravidade'));
  const b = { febre: st() }; b.febre.sel.febre = 'febril'; b.febre.campos['febre.febril.pico'] = '38,5';
  b.febre.sel.atb = 'com'; b.febre.listas['atb.com.atbs'] = [{ atb: 'ceftriaxona', inicio: '2026-11-21', duracao: '7' }];
  const x = M.gerar(enf(), b, 'M').texto;
  assert(x.includes('Febril no período, pico de 38,5 °C, em uso de ceftriaxona (D3/7, início em 21/11).'), x); assert(!x.includes('Sem sinais de gravidade'));
});
t('texto livre substitui a frase e põe ponto', () => {
  const e = { deamb: st() }; e.deamb.livre = 'deambula com andador';
  const x = M.gerar(enf(), e, 'M').texto; assert(x.includes('Deambula com andador. Afebril')); assert(!x.includes('Deambula no período'));
});
t('conversão ISO-8859-1', () => {
  const e = { interc: st() }; e.interc.livre = '“aspas” ‘x’ — – O₂ ≥ 90… ≤ → • 😀\tnova\nlinha ç ° µ ±';
  const x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('"aspas" \'x\' - - O2 >= 90... <= -> - nova linha ç ° µ ±.'), x);
  for (const ch of x) assert(ch.codePointAt(0) <= 0xFF);
  assert(!/[\r\n]/.test(x));
});
t('5 cenários geram sem erro, M e F, só Latin-1', () => {
  assert.strictEqual(CENARIOS.length, 5);
  for (const c of CENARIOS) for (const s of ['M', 'F']) {
    const x = M.gerar(c, {}, s).texto; assert(x.length > 50);
    for (const ch of x) assert(ch.codePointAt(0) <= 0xFF, c.id);
    console.log('   ', c.id, s, '→', x.slice(0, 110) + '…');
  }
});
t('todas as opções de todos os cenários geram texto', () => {
  for (const c of CENARIOS) for (const it of c.itens) for (const g of it.grupos) {
    for (const o of g.opcoes || []) { const e = { [it.id]: st() }; e[it.id].sel[g.id] = o.id; M.gerar(c, e, 'F'); }
    for (const o of g.caixas || []) { const e = { [it.id]: st() }; e[it.id].marc[g.id] = { [o.id]: true }; M.gerar(c, e, 'F'); }
  }
});
t('frase editada aparece; regra desligada e regra criada', () => {
  const m = enf(); m.itens.find(i => i.id === 'deamb').grupos[0].opcoes[0].frase = 'Deambula sem auxílio pelo corredor.';
  assert(M.gerar(m, {}, 'M').texto.includes('Deambula sem auxílio pelo corredor.'));
  const m2 = enf(); m2.regras.find(r => r.id === 'R3').ativa = false;
  const e = { resp: st() }; e.resp.sel.g = 'vni';
  assert(M.gerar(m2, e, 'M').texto.includes('Sem sinais de gravidade'));
  m2.regras.push({ id: 'R7', ativa: true, se: { tipo: 'opcao', item: 'resp', grupo: 'g', opcao: 'vni' }, entao: { tipo: 'trocar', item: 'deamb', grupo: 'g', opcao: 'restrito' } });
  assert(M.gerar(m2, e, 'M').texto.includes('Restrito ao leito.'));
  m2.regras.push({ id: 'R8', ativa: true, se: { tipo: 'opcao', item: 'resp', grupo: 'g', opcao: 'vni' }, entao: { tipo: 'ocultar', item: 'sono' } });
  assert(!M.gerar(m2, e, 'M').texto.includes('Ciclo sono'));
});
t('omitir remove o item', () => {
  const e = { deamb: st() }; e.deamb.omitido = true;
  assert(!M.gerar(enf(), e, 'M').texto.includes('Deambula'));
});
t('vários antibióticos, cada um com início e tempo próprios', () => {
  const e = { febre: st() }; e.febre.sel.atb = 'com';
  e.febre.listas['atb.com.atbs'] = [
    { atb: 'piperacilina-tazobactam', inicio: '2026-11-17', duracao: '10' },
    { atb: 'vancomicina', inicio: '2026-11-23', duracao: '14' },
    { atb: 'azitromicina', inicio: '2026-11-22', duracao: '' }
  ];
  const x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('Afebril, em uso de piperacilina-tazobactam (D7/10, início em 17/11), vancomicina (D1/14, início em 23/11) e azitromicina (D2/__, início em 22/11).'), x);
  const v = { febre: st() }; v.febre.sel.atb = 'com';
  assert(M.gerar(enf(), v, 'M').texto.includes('em uso de __ (D__/__, início em __).'));
});
t('diurese e dejeções: novas opções e fralda', () => {
  const e = { diur: st() }; e.diur.sel.dejecoes = 'hematoquezia';
  let x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('Diurese dita presente e sem alterações. Dejeções com hematoquezia.'), x);
  assert(!x.includes('Sem sinais de gravidade')); assert(!x.includes('Nega queixas'));
  const f = { diur: st() }; f.diur.marc.diurese = { fralda: true }; f.diur.sel.dejecoes = 'diarreia';
  f.diur.campos['dejecoes.diarreia.episodios'] = '4'; f.diur.marc.dejecoes = { fralda: true };
  x = M.gerar(enf(), f, 'M').texto;
  assert(x.includes('Diurese dita presente e sem alterações, em fralda. Dejeções diarreicas, 4 episódios/24h, em fralda.'), x);
  const c = { diur: st() }; c.diur.sel.dejecoes = 'constipacao';
  assert(M.gerar(enf(), c, 'M').texto.includes('Diurese dita presente e sem alterações. Constipação intestinal.'));
  const pal = CENARIOS.find(c => c.id === 'paliativo');
  assert(M.gerar(pal, {}, 'M').texto.includes('Diurese e dejeções ditas presentes.'));
  const m = { diur: st() }; m.diur.sel.dejecoes = 'melena';
  assert(M.gerar(pal, m, 'M').texto.includes('Diurese presente. Dejeções com melena.'));
});
t('aspecto de vômitos e dejeções (opcional)', () => {
  const e = { dieta: st() }; e.dieta.marc.gi = { vomitos: true }; e.dieta.campos['gi.vomitos.vomitos'] = '2';
  e.dieta.campos['gi.vomitos.aspecto'] = 'bilioso';
  assert(M.gerar(enf(), e, 'M').texto.includes('com 2 episódio(s) de vômito, de aspecto bilioso.'));
  const d = { diur: st() }; d.diur.campos['dejecoes.presentes.aspecto'] = 'pastoso';
  const r = M.gerar(enf(), d, 'M');
  assert(r.texto.includes('Diurese dita presente e sem alterações. Dejeções ditas presentes e sem alterações, de aspecto pastoso.'), r.texto);
  assert(!M.itemPadrao(enf().itens.find(i => i.id === 'diur'), d.diur));
  const pal = CENARIOS.find(c => c.id === 'paliativo');
  const n = { nauseas: st() }; n.nauseas.sel.g = 'vomitos';
  assert(M.gerar(pal, n, 'M').texto.includes('Com náuseas e vômitos.'));
  n.nauseas.campos['g.vomitos.aspecto'] = 'em borra de café';
  assert(M.gerar(pal, n, 'M').texto.includes('Com náuseas e vômitos, de aspecto em borra de café.'));
});
console.log(`\n${ok} testes passaram`);
