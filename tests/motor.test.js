// Testes do motor (node tests/motor.test.js)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['cenarios.js', 'exame.js', 'motor.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
const { Motor: M, CENARIOS, EXAME } = ctx;
const enf = () => JSON.parse(JSON.stringify(CENARIOS[0]));
const st = () => M.estadoVazio();
M.relogio.agora = () => new Date(2026, 10, 23); // "hoje" fixo: 23/11/2026
let ok = 0; const t = (n, fn) => { fn(); ok++; console.log('ok -', n); };

const PADRAO = 'Encontro paciente em leito de enfermaria, acompanhado. Evolui clínica e hemodinamicamente estável. Sem intercorrências nas últimas 24h. Boa aceitação de dieta VO, sem episódios de náuseas ou vômitos. Diurese e dejeções ditas presentes e sem alterações. Deambula no período. Sem uso de ATB. Ciclo sono-vigília preservado. Sem sinais de gravidade ou instabilidade. Nega queixas.';

t('texto padrão igual à seção 6', () => assert.strictEqual(M.gerar(enf(), {}, 'M').texto, PADRAO));
t('sexo F muda concordância', () => {
  const x = M.gerar(enf(), {}, 'F').texto;
  assert(x.includes('enfermaria, acompanhada. Evolui'));
  const e = { deamb: st() }; e.deamb.sel.g = 'restrito';
  assert(M.gerar(enf(), e, 'F').texto.includes('Restrita ao leito.'));
});
t('campo vazio = __ destacado', () => {
  const e = { dieta: st() }; e.dieta.sel.aceit = 'sne';
  const r = M.gerar(enf(), e, 'M');
  assert(r.texto.includes('Dieta por SNE a __ mL/h,')); assert(r.html.includes('<span class="vazio">__</span>'));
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
t('anúria e hipertenso removem gravidade (R3, R4)', () => {
  const a = { diur: st() }; a.diur.marc.caract = { anuria: true };
  assert(!M.gerar(enf(), a, 'M').texto.includes('Sem sinais de gravidade'));
  const b = { hemo: st() }; b.hemo.sel.g = 'hipertenso';
  assert(!M.gerar(enf(), b, 'M').texto.includes('Sem sinais de gravidade'));
});
t('R5; antibiótico', () => {
  const a = { interc: st() }; a.interc.sel.g = 'com';
  assert(!M.gerar(enf(), a, 'M').texto.includes('Sem sinais de gravidade'));
  const b = { atb: st() }; b.atb.sel.atb = 'com'; b.atb.listas['atb.com.atbs'] = [{ atb: 'ceftriaxona', dia: '3' }];
  assert(M.gerar(enf(), b, 'M').texto.includes(' Em uso de ceftriaxona (D3). '));
});
t('texto livre substitui a frase e põe ponto', () => {
  const e = { deamb: st() }; e.deamb.livre = 'deambula com andador';
  const x = M.gerar(enf(), e, 'M').texto; assert(x.includes('Deambula com andador. Sem uso de ATB')); assert(!x.includes('Deambula no período'));
});
t('conversão ISO-8859-1', () => {
  const e = { interc: st() }; e.interc.livre = '“aspas” ‘x’ — – O₂ ≥ 90… ≤ → • 😀\tnova\nlinha ç ° µ ±';
  const x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('"aspas" \'x\' - - O2 >= 90... <= -> - nova linha ç ° µ ±.'), x);
  for (const ch of x) assert(ch.codePointAt(0) <= 0xFF);
  assert(!/[\r\n]/.test(x));
});
t('6 cenários geram sem erro, M e F, só Latin-1', () => {
  assert.strictEqual(CENARIOS.length, 6);
  for (const c of CENARIOS) for (const s of ['M', 'F']) {
    const x = M.gerar(c, {}, s).texto; assert(x.length > 50);
    for (const ch of x) assert(ch.codePointAt(0) <= 0xFF, c.id);
    console.log('   ', c.id, s, '→', x.slice(0, 110) + '…');
  }
});
t('todas as opções de todos os cenários e do exame geram texto', () => {
  for (const c of [...CENARIOS, EXAME]) for (const it of c.itens) for (const g of it.grupos) {
    for (const o of g.opcoes || []) { const e = { [it.id]: st() }; e[it.id].sel[g.id] = o.id; M.gerar(c, e, 'F'); }
    for (const o of g.caixas || []) { const e = { [it.id]: st() }; e[it.id].marc[g.id] = { [o.id]: true }; M.gerar(c, e, 'F'); }
  }
});
t('frase editada aparece; regra desligada e regra criada', () => {
  const m = enf(); m.itens.find(i => i.id === 'deamb').grupos[0].opcoes[0].frase = 'Deambula sem auxílio pelo corredor.';
  assert(M.gerar(m, {}, 'M').texto.includes('Deambula sem auxílio pelo corredor.'));
  const m2 = enf(); m2.regras.find(r => r.id === 'R3').ativa = false;
  const e = { diur: st() }; e.diur.marc.caract = { anuria: true };
  assert(M.gerar(m2, e, 'M').texto.includes('Sem sinais de gravidade'));
  m2.regras.push({ id: 'R7', ativa: true, se: { tipo: 'opcao', item: 'diur', grupo: 'caract', opcao: 'anuria' }, entao: { tipo: 'trocar', item: 'deamb', grupo: 'g', opcao: 'restrito' } });
  assert(M.gerar(m2, e, 'M').texto.includes('Restrito ao leito.'));
  m2.regras.push({ id: 'R8', ativa: true, se: { tipo: 'opcao', item: 'diur', grupo: 'caract', opcao: 'anuria' }, entao: { tipo: 'ocultar', item: 'sono' } });
  assert(!M.gerar(m2, e, 'M').texto.includes('Ciclo sono'));
});
t('omitir remove o item', () => {
  const e = { deamb: st() }; e.deamb.omitido = true;
  assert(!M.gerar(enf(), e, 'M').texto.includes('Deambula'));
});
t('vários antibióticos, cada um com seu dia de tratamento', () => {
  const e = { atb: st() }; e.atb.sel.atb = 'com';
  e.atb.listas['atb.com.atbs'] = [
    { atb: 'piperacilina-tazobactam', dia: '7' },
    { atb: 'vancomicina', dia: '1' },
    { atb: 'azitromicina', dia: '' }
  ];
  const x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('Em uso de piperacilina-tazobactam (D7), vancomicina (D1) e azitromicina (D__).'), x);
  const v = { atb: st() }; v.atb.sel.atb = 'com';
  assert(M.gerar(enf(), v, 'M').texto.includes('Em uso de __ (D__).'));
});
t('nefrostomia', () => {
  const e = { diur: st() }; e.diur.sel.diurese = 'nefro'; e.diur.campos['diurese.nefro.volume'] = '900';
  assert(M.gerar(enf(), e, 'M').texto.includes('Diurese por nefrostomia, 900 mL/24h. Dejeções ditas presentes e sem alterações.'));
  for (const c of CENARIOS) { const it = c.itens.find(i => i.id === 'diur'); assert(it.grupos[0].opcoes.some(o => o.id === 'nefro'), c.id); }
});
t('diurese e dejeções: novas opções e fralda', () => {
  const e = { diur: st() }; e.diur.sel.dejecoes = 'hematoquezia';
  let x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('Diurese dita presente e sem alterações. Dejeções com hematoquezia.'), x);
  assert(!x.includes('Sem sinais de gravidade')); assert(!x.includes('Nega queixas'));
  const f = { diur: st() }; f.diur.marc.diurese = { fralda: true }; f.diur.sel.dejecoes = 'diarreia';
  f.diur.campos['dejecoes.diarreia.episodios'] = '4'; f.diur.marc.dejecoes = { fralda: true };
  x = M.gerar(enf(), f, 'M').texto;
  assert(x.includes('Diurese espontânea, em fralda. Dejeções diarreicas, 4 episódios/24h, em fralda.'), x);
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
t('sala de emergência', () => {
  const em = () => JSON.parse(JSON.stringify(CENARIOS.find(c => c.id === 'emergencia')));
  const x = M.gerar(em(), {}, 'M').texto;
  assert(x.startsWith('Encontro paciente em sala de emergência, em monitorização multiparamétrica contínua, desacompanhado. Evolui'), x);
  assert(x.includes('Evolui clínica e hemodinamicamente estável. Sem intercorrências desde a última avaliação. Em dieta zero.'), x);
  assert(x.includes('Aguarda vaga em UTI. Nega queixas.'), x);
});
t('acompanhante na frase do local', () => {
  const e = { acomp: st() }; e.acomp.marc.quem = { filha: true, esposo: true }; e.acomp.campos['quem.filha.nome'] = 'Maria';
  assert(M.gerar(enf(), e, 'F').texto.startsWith('Encontro paciente em leito de enfermaria, acompanhada pela filha Maria e pelo esposo. Evolui'));
  const d = { acomp: st() }; d.acomp.sel.acomp = 'desacomp'; d.acomp.marc.quem = { filha: true };
  assert(M.gerar(enf(), d, 'M').texto.startsWith('Encontro paciente em leito de enfermaria, desacompanhado. Evolui'));
  const o = { acomp: st() }; o.acomp.omitido = true;
  assert(M.gerar(enf(), o, 'M').texto.startsWith('Encontro paciente em leito de enfermaria. Evolui'));
  for (const id of ['uti', 'emergencia']) assert(M.gerar(CENARIOS.find(c => c.id === id), {}, 'M').texto.includes(', desacompanhado. '), id);
  for (const c of CENARIOS) assert.strictEqual(c.itens[1].id, 'acomp', c.id);
});
t('diurese: via, alterações, volume e aspecto independentes', () => {
  const e = { diur: st() }; e.diur.sel.diurese = 'svd'; e.diur.campos['diurese.svd.volume'] = '300';
  e.diur.marc.caract = { oliguria: true, hematuria: true }; e.diur.sel.aspecto = 'concentrado';
  let x = M.gerar(enf(), e, 'M').texto;
  assert(x.includes('Diurese por SVD, 300 mL/24h, com oligúria e hematúria, de aspecto concentrado. Dejeções ditas presentes e sem alterações.'), x);
  assert(!x.includes('Nega queixas'));
  const o = { diur: st() }; o.diur.marc.caract = { oliguria: true };
  assert(M.gerar(enf(), o, 'M').texto.includes('Diurese espontânea, com oligúria. Dejeções'));
  const v = { diur: st() }; v.diur.sel.diurese = 'svd';
  assert(M.gerar(enf(), v, 'M').texto.includes('Diurese por SVD. Dejeções'));
  const ps = CENARIOS.find(c => c.id === 'ps');
  assert(M.gerar(ps, {}, 'M').texto.includes(' Diurese presente. '));
  const a = { diur: st() }; a.diur.sel.aspecto = 'outro'; a.diur.campos['aspecto.outro.aspecto'] = 'espumoso';
  assert(M.gerar(ps, a, 'M').texto.includes(' Diurese espontânea, de aspecto espumoso. '));
});
t('avaliação após intercorrências; vazia some', () => {
  for (const c of CENARIOS) { const ids = c.itens.map(i => i.id); assert.strictEqual(ids[ids.indexOf('interc') + 1], 'aval', c.id); }
  const e = { aval: st() }; e.aval.campos['g.texto.texto'] = 'quadro em melhora';
  assert(M.gerar(enf(), e, 'M').texto.includes('Sem intercorrências nas últimas 24h. Quadro em melhora. Boa aceitação'));
});
t('permanência: motivos, vazio some, alta', () => {
  for (const c of CENARIOS) assert.strictEqual(c.itens[c.itens.length - 1].id, 'perm', c.id);
  const e = { perm: st() }; e.perm.marc.motivos = { atb: true, outro: true }; e.perm.campos['motivos.outro.motivo'] = 'ajuste de anticoagulação';
  assert(M.gerar(enf(), e, 'F').texto.endsWith('Nega queixas. Segue internada por antibioticoterapia endovenosa e ajuste de anticoagulação.'));
  const a = { perm: st() }; a.perm.sel.sit = 'alta'; a.perm.marc.motivos = { atb: true };
  assert(M.gerar(enf(), a, 'M').texto.endsWith('Nega queixas. Sem mais pendências, paciente apto para alta hospitalar.'));
});
t('evolução sem itens que estão no exame físico', () => {
  for (const c of CENARIOS) for (const id of ['estado', 'neuro', 'disp', 'resp', 'febre', 'sedacao', 'vent', 'lpp', 'drenos']) assert(!c.itens.some(i => i.id === id), c.id + ' ' + id);
});
const ex = () => JSON.parse(JSON.stringify(EXAME));
const EXAME_PADRAO = [
  '- GERAL: BEG, LOTE, contactuante, colaborativo, corado, hidratado, acianótico, anictérico, afebril, eupneico em AA, sem sinais de desconforto respiratório, sem queixas álgicas no momento.',
  '- NEURO: Glasgow 15 (AO4, RV5, RM6), PIFR, fala preservada, FM 5/5 em MMSS e MMII, sensibilidade preservada, sem déficits focais ou sinais meníngeos.',
  '- AR: Tórax simétrico, sem lesões ou deformidades. MV+ bilateralmente, sem RA. Expansibilidade torácica preservada e simétrica. Sem tiragens ou uso de musculatura acessória.',
  '- ACV: RCR em 2T, BNF, sem sopros ou atritos. TEC < 3 s. Pulsos periféricos palpáveis, simétricos e cheios.',
  '- ABD: Plano, RHA+, flácido, indolor à palpação superficial e profunda, sem VMG, massas palpáveis ou sinais de IP. DB negativa. Murphy e Giordano negativos.',
  '- EXT: MMSS sem edema, lesões ou deformidades, mobilidade preservada, pulsos palpáveis e simétricos. MMII sem edema, panturrilhas livres, sem empastamento ou dor à palpação, pulsos pediosos e tibiais posteriores palpáveis e simétricos, mobilidade preservada. Boa perfusão periférica, sem cianose distal ou alterações tróficas.',
  '- PELE E FÂNEROS: Pele íntegra, normocorada, normotérmica, hidratada, sem lesões aparentes, petéquias, equimoses ou sangramentos ativos.'
].join('\n');
t('exame físico: texto padrão (SSVV vazio some; CABEÇA, PESCOÇO e GU omitidos)', () => {
  const x = M.gerar(ex(), {}, 'M').texto;
  assert.strictEqual(x, EXAME_PADRAO);
  for (const ch of x) assert(ch.codePointAt(0) <= 0xFF);
});
t('exame físico: SSVV some o que está vazio; SpO2 mantém valor ao trocar suporte', () => {
  const e = { ssvv: st() };
  Object.assign(e.ssvv.campos, { 'sv1.v.pa': '120x80', 'sv1.v.fr': '18', 'spo2.spo2': '95', 'sv2.v.hgt': '110' });
  assert(M.gerar(ex(), e, 'M').texto.startsWith('- SSVV: PA 120x80 mmHg | FR 18 irpm | SpO2 95% em AA | HGT 110 mg/dL.\n- GERAL:'));
  e.ssvv.sel.spo2 = 'cn'; e.ssvv.campos['spo2.cn.o2'] = '2';
  assert(M.gerar(ex(), e, 'M').texto.includes('| SpO2 95% em CN a 2 L/min |'));
  const v = { ssvv: st() }; v.ssvv.campos['sv1.v.fc'] = '90';
  assert(M.gerar(ex(), v, 'M').texto.startsWith('- SSVV: FC 90 bpm.\n'));
  v.ssvv.marc.mais = { pam: true, peso: true }; v.ssvv.campos['mais.pam.pam'] = '93'; v.ssvv.campos['mais.peso.peso'] = '70';
  assert(M.gerar(ex(), v, 'M').texto.startsWith('- SSVV: FC 90 bpm | PAM 93 mmHg | Peso 70 kg.\n'));
});
t('exame físico: sexo, Glasgow somado, GU/CABEÇA e omitir', () => {
  const e = { geral: st(), gu: st(), abd: st() };
  e.geral.sel.ict = 'icterico'; e.geral.campos['ict.icterico.cruzes'] = '2';
  e.gu.omitido = false; e.abd.sel.murphy = 'pos';
  const x = M.gerar(ex(), e, 'F').texto;
  assert(x.includes('colaborativa, corada, hidratada, acianótica, ictérica 2+/4+, afebril, eupneica em AA'), x);
  const g = { neuro: st(), cabeca: st() }; g.neuro.sel.glasgow = 'alt'; g.cabeca.omitido = false;
  Object.assign(g.neuro.campos, { 'glasgow.alt.ao': '3', 'glasgow.alt.rv': '4', 'glasgow.alt.rm': '6' });
  const y = M.gerar(ex(), g, 'M').texto;
  assert(y.includes('- NEURO: Glasgow 13 (AO3, RV4, RM6), PIFR'), y); assert(y.includes('\n- CABEÇA: Normocéfalo'));
  assert(x.includes('\n- GU: Genitália externa sem alterações à inspeção. Sem dor à palpação suprapúbica ou globo vesical.\n'));
  assert(x.includes('Murphy positivo, Giordano negativo.'));
  const o = { neuro: st() }; o.neuro.omitido = true;
  assert(!M.gerar(ex(), o, 'M').texto.includes('NEURO'));
});
t('exame físico: dispositivos (vários, colunas opcionais, concordância)', () => {
  const e = { disp: st() };
  e.disp.listas['g.com.disps'] = [
    { disp: 'avp', local: 'MSE', insercao: '2026-12-05', sitio: 'ssf', perm: 'pervio', func: 'func' },
    { disp: 'avp', local: 'MSD' },
    { disp: 'svd', debito: '800', aspecto: 'citrino' },
    { disp: 'sne', perm: 'pervio', func: 'func' },
    { disp: 'cvc', qual: 'duplo lúmen', insercao: '2026-12-01', func: 'nfunc' }
  ];
  const x = M.gerar(ex(), e, 'M').texto;
  assert(x.endsWith('\n- DISPOSITIVOS: AVP em MSE, inserido em 05/12, sem sinais flogísticos, pérvio e funcionante; AVP em MSD; SVD, débito 800 mL/24h de aspecto citrino; SNE, pérvia e funcionante; CVC duplo lúmen, inserido em 01/12, não funcionante.'), x);
  const s = { disp: st() }; s.disp.sel.g = 'sem';
  assert(M.gerar(ex(), s, 'M').texto.endsWith('\n- DISPOSITIVOS: Sem dispositivos invasivos.'));
});
console.log(`\n${ok} testes passaram`);
