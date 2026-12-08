/*
 * Exame físico (aba própria). Usa a mesma estrutura dos cenários (ver cenarios.js) e o mesmo
 * motor; "linhas: true" faz a saída sair uma linha por sistema: "TÍTULO: texto".
 * Item: titulo (prefixo da linha), omitidoPadrao (já vem omitido, ex.: GU).
 */
(function (global) {
  'use strict';

  function O(id, rotulo, frase, extra) {
    return Object.assign({ id: id, rotulo: rotulo, frase: frase }, extra || {});
  }
  function mix() {
    return Object.assign.apply(null, [{}].concat([].slice.call(arguments)));
  }
  var P = { padrao: true };
  function campos(c) { return { campos: c }; }
  function num(rotulo, unidade) { return { tipo: 'numero', rotulo: rotulo, unidade: unidade || '' }; }
  function txt(rotulo, unidade) { return { tipo: 'texto', rotulo: rotulo, unidade: unidade || '' }; }
  /* opcional: vazio some do texto */
  function onum(rotulo, unidade, antes, depois) {
    return { tipo: 'numero', rotulo: rotulo, unidade: unidade || '', opcional: true, antes: antes || '', depois: depois || '' };
  }
  function otxt(rotulo, antes, depois, sugestoes) {
    return { tipo: 'texto', rotulo: rotulo, unidade: '', opcional: true, antes: antes || '', depois: depois || '', sugestoes: sugestoes };
  }
  function cruzes() { return campos({ cruzes: num('Cruzes', '+/4+') }); }
  var ONDE = function (antes) { return otxt('Onde', antes == null ? ' em ' : antes); };

  /* Grupo de botões. "junto": continua a frase do grupo anterior. */
  function G(id, rotulo, opcoes, extra) { return Object.assign({ id: id, rotulo: rotulo, opcoes: opcoes }, extra || {}); }
  function J(id, rotulo, opcoes, extra) { return G(id, rotulo, opcoes, Object.assign({ junto: ', ' }, extra || {})); }
  function sistema(id, rotulo, titulo, grupos, extra) {
    return Object.assign({ id: id, rotulo: rotulo, titulo: titulo, textoLivre: true, omitir: true, grupos: grupos, sep: ', ' }, extra || {});
  }

  // ---------- SSVV ----------
  var SPO2 = { tipo: 'numero', rotulo: 'SpO2', unidade: '%', comum: true, exige: true };
  function sat(id, rotulo, frase, mais) {
    return O(id, rotulo, 'SpO2 [spo2]% ' + frase, mix(id === 'aa' ? P : {}, campos(Object.assign({ spo2: SPO2 }, mais || {}))));
  }
  var ssvv = sistema('ssvv', 'Sinais vitais', 'SSVV', [
    G('sv1', 'PA / FC / FR', [
      O('v', 'Sinais', '[pa][fc][fr]', mix(P, { unir: ' | ' }, campos({
        pa: otxt('PA', 'PA ', ' mmHg'),
        fc: onum('FC', 'bpm', 'FC ', ' bpm'),
        fr: onum('FR', 'irpm', 'FR ', ' irpm')
      })))
    ]),
    G('spo2', 'SpO2', [
      sat('aa', 'AA', 'em AA'),
      sat('cn', 'Cânula nasal', 'em CN a [o2] L/min', { o2: num('O2', 'L/min') }),
      sat('venturi', 'Venturi', 'em máscara de Venturi a [fio2]%', { fio2: num('FiO2', '%') }),
      sat('mnr', 'Não reinalante', 'em máscara não reinalante a [o2] L/min', { o2: num('O2', 'L/min') }),
      sat('cnaf', 'CNAF', 'em CNAF, FiO2 [fio2]%, fluxo [fluxo] L/min', { fio2: num('FiO2', '%'), fluxo: num('Fluxo', 'L/min') }),
      sat('vni', 'VNI', 'em VNI, FiO2 [fio2]%', { fio2: num('FiO2', '%') }),
      sat('vm', 'VM', 'em VM, FiO2 [fio2]%', { fio2: num('FiO2', '%') })
    ], { junto: ' | ' }),
    G('sv2', 'Tax / HGT', [
      O('v', 'Sinais', '[tax][hgt]', mix(P, { unir: ' | ' }, campos({
        tax: onum('Tax', '°C', 'Tax ', ' °C'),
        hgt: onum('HGT', 'mg/dL', 'HGT ', ' mg/dL')
      })))
    ], { junto: ' | ' }),
    // só entram se marcados
    { id: 'mais', rotulo: 'Adicionar', junto: ' | ', juntar: ' | ', caixas: [
      O('pam', 'PAM', 'PAM [pam] mmHg', campos({ pam: num('PAM', 'mmHg') })),
      O('eva', 'EVA', 'EVA [eva]/10', campos({ eva: num('EVA', '/10') })),
      O('peso', 'Peso', 'Peso [peso] kg', campos({ peso: num('Peso', 'kg') }))
    ] }
  ]);

  // ---------- GERAL ----------
  var geral = sistema('geral', 'Geral', 'GERAL', [
    G('estado', 'Estado geral', [
      O('beg', 'BEG', 'BEG', P), O('reg', 'REG', 'REG'), O('meg', 'MEG', 'MEG')
    ]),
    G('consc', 'Consciência', [
      O('lote', 'LOTE', 'LOTE', P),
      O('tempo', 'Desorientado no tempo', 'lúcid{o|a}, desorientad{o|a} no tempo'),
      O('espaco', 'Desorientado no espaço', 'lúcid{o|a}, desorientad{o|a} no espaço'),
      O('te', 'Desorientado T/E', 'lúcid{o|a}, desorientad{o|a} em tempo e espaço'),
      O('confuso', 'Confuso', 'confus{o|a}'),
      O('sonolento', 'Sonolento', 'sonolent{o|a}'),
      O('torporoso', 'Torporoso', 'torporos{o|a}'),
      O('comatoso', 'Comatoso', 'comatos{o|a}'),
      O('sedado', 'Sedado', 'sedad{o|a}')
    ]),
    G('contato', 'Contato', [
      O('sim', 'Contactuante', 'contactuante', P),
      O('pouco', 'Pouco contactuante', 'pouco contactuante'),
      O('nao', 'Não contactuante', 'não contactuante')
    ]),
    G('comport', 'Comportamento', [
      O('colab', 'Colaborativo', 'colaborativ{o|a}', P),
      O('pouco', 'Pouco colaborativo', 'pouco colaborativ{o|a}'),
      O('nao', 'Não colaborativo', 'não colaborativ{o|a}'),
      O('agitado', 'Agitado', 'agitad{o|a}')
    ]),
    G('cor', 'Cor', [
      O('corado', 'Corado', 'corad{o|a}', P),
      O('hipo', 'Hipocorado', 'hipocorad{o|a} [cruzes]+/4+', cruzes())
    ]),
    J('hidr', 'Hidratação', [
      O('hidratado', 'Hidratado', 'hidratad{o|a}', P),
      O('desidratado', 'Desidratado', 'desidratad{o|a} [cruzes]+/4+', cruzes())
    ]),
    J('cian', 'Cianose', [
      O('acianotico', 'Acianótico', 'acianótic{o|a}', P),
      O('cianotico', 'Cianótico', 'cianótic{o|a}')
    ]),
    J('ict', 'Icterícia', [
      O('anicterico', 'Anictérico', 'anictéric{o|a}', P),
      O('icterico', 'Ictérico', 'ictéric{o|a} [cruzes]+/4+', cruzes())
    ]),
    J('febre', 'Febre', [
      O('afebril', 'Afebril', 'afebril', P),
      O('febril', 'Febril', 'febril')
    ]),
    G('resp', 'Respiração', [
      O('eupneico', 'Eupneico', 'eupneic{o|a}', P),
      O('dispneico', 'Dispneico', 'dispneic{o|a}'),
      O('taquipneico', 'Taquipneico', 'taquipneic{o|a}'),
      O('bradipneico', 'Bradipneico', 'bradipneic{o|a}')
    ]),
    G('suporte', 'Suporte', [
      O('aa', 'AA', 'em AA', P),
      O('cn', 'Cânula nasal', 'em uso de CN a [o2] L/min', campos({ o2: num('O2', 'L/min') })),
      O('venturi', 'Venturi', 'em uso de máscara de Venturi a [fio2]%', campos({ fio2: num('FiO2', '%') })),
      O('mnr', 'Não reinalante', 'em uso de máscara não reinalante a [o2] L/min', campos({ o2: num('O2', 'L/min') })),
      O('cnaf', 'CNAF', 'em CNAF'),
      O('vni', 'VNI', 'em VNI'),
      O('vm', 'VM', 'em VM via [via][modo][fio2][peep]', campos({
        via: txt('Via (TOT/TQT)'), modo: otxt('Modo', ', modo '),
        fio2: onum('FiO2', '%', ', FiO2 ', '%'), peep: onum('PEEP', 'cmH2O', ', PEEP ', ' cmH2O')
      }))
    ], { junto: ' ' }),
    G('desconf', 'Desconforto resp.', [
      O('sem', 'Sem desconforto', 'sem sinais de desconforto respiratório', P),
      O('com', 'Com desconforto', 'com sinais de desconforto respiratório')
    ]),
    G('dor', 'Dor', [
      O('sem', 'Sem dor', 'sem queixas álgicas no momento', P),
      O('com', 'Com dor', 'com dor em [local][eva]', campos({ local: txt('Local'), eva: onum('EVA', '/10', ', EVA ', '/10') }))
    ])
  ]);

  // ---------- NEURO ----------
  var neuro = sistema('neuro', 'Neurológico', 'NEURO', [
    G('glasgow', 'Glasgow', [
      O('g15', 'Glasgow 15', 'Glasgow 15 (AO4, RV5, RM6)', P),
      O('alt', 'Glasgow alterado', 'Glasgow [total] (AO[ao], RV[rv], RM[rm])',
        campos({ ao: num('AO'), rv: num('RV'), rm: num('RM'), total: { tipo: 'soma', de: ['ao', 'rv', 'rm'] } })),
      O('sedado', 'Sedado', 'sob sedação[farmacos], RASS [rass]', campos({ farmacos: otxt('Fármacos', ' com '), rass: num('RASS') }))
    ]),
    G('pupilas', 'Pupilas', [
      O('pifr', 'PIFR', 'PIFR', P),
      O('aniso', 'Anisocóricas', 'pupilas anisocóricas[qual]', campos({ qual: otxt('Qual maior (ex.: D > E)', ', ') })),
      O('mioticas', 'Mióticas', 'pupilas mióticas'),
      O('midriaticas', 'Midriáticas', 'pupilas midriáticas'),
      O('nfr', 'Não fotorreagentes', 'pupilas não fotorreagentes'),
      O('outro', 'Outro', 'pupilas [desc]', campos({ desc: txt('Pupilas') }))
    ]),
    G('fala', 'Fala', [
      O('preservada', 'Preservada', 'fala preservada', P),
      O('disartria', 'Disartria', 'disartria'),
      O('afasia', 'Afasia', 'afasia[tipo]', campos({ tipo: otxt('Tipo', ' ') })),
      O('na', 'Não avaliável', 'fala não avaliável')
    ]),
    G('forca', 'Força', [
      O('normal', 'FM 5/5', 'FM 5/5 em MMSS e MMII', P),
      O('alt', 'Alterada', 'FM: MSD [msd]/5, MSE [mse]/5, MID [mid]/5, MIE [mie]/5',
        campos({ msd: num('MSD', '/5'), mse: num('MSE', '/5'), mid: num('MID', '/5'), mie: num('MIE', '/5') })),
      O('na', 'Não avaliável', 'FM não avaliável')
    ]),
    G('sens', 'Sensibilidade', [
      O('preservada', 'Preservada', 'sensibilidade preservada', P),
      O('alterada', 'Alterada', 'sensibilidade alterada[onde]', campos({ onde: ONDE() })),
      O('na', 'Não avaliável', 'sensibilidade não avaliável')
    ]),
    G('deficit', 'Déficit focal', [
      O('sem', 'Sem déficit', 'sem déficits focais', P),
      O('com', 'Com déficit', 'déficit focal: [desc]', campos({ desc: txt('Déficit') }))
    ], { fraseQuandoPadrao: 'sem déficits focais ou sinais meníngeos' }),
    J('meningeos', 'Sinais meníngeos', [
      O('sem', 'Ausentes', 'sem sinais meníngeos', P),
      O('com', 'Presentes', 'com sinais meníngeos[quais]', campos({ quais: otxt('Quais', ' (', ')') }))
    ])
  ]);

  // ---------- CABEÇA ----------
  var cabeca = sistema('cabeca', 'Cabeça', 'CABEÇA', [
    G('cranio', 'Crânio', [
      O('normal', 'Normal', 'normocéfal{o|a}, sem lesões ou deformidades', P),
      O('alt', 'Alterado', '[desc]', campos({ desc: txt('Achado') }))
    ]),
    G('conj', 'Conjuntivas', [
      O('coradas', 'Coradas', 'conjuntivas coradas', P),
      O('hipo', 'Hipocoradas', 'conjuntivas hipocoradas [cruzes]+/4+', cruzes())
    ]),
    J('escl', 'Escleras', [
      O('anict', 'Anictéricas', 'escleras anictéricas', P),
      O('ict', 'Ictéricas', 'escleras ictéricas [cruzes]+/4+', cruzes())
    ]),
    J('mucosas', 'Mucosas', [
      O('umidas', 'Úmidas', 'mucosas úmidas', P),
      O('secas', 'Secas', 'mucosas secas'),
      O('hipo', 'Hipocoradas', 'mucosas hipocoradas')
    ]),
    G('oro', 'Orofaringe', [
      O('normal', 'Normal', 'orofaringe sem hiperemia, exsudatos ou lesões', P),
      O('hiperemia', 'Hiperemia', 'orofaringe hiperemiada'),
      O('exsudato', 'Exsudato', 'orofaringe com exsudato[desc]', campos({ desc: otxt('Detalhe', ' ') })),
      O('lesoes', 'Lesões', 'orofaringe com [desc]', campos({ desc: txt('Lesão') })),
      O('na', 'Não avaliada', 'orofaringe não avaliada')
    ])
  ], { sep: '. ', omitidoPadrao: true });

  // ---------- PESCOÇO ----------
  var pescoco = sistema('pescoco', 'Pescoço', 'PESCOÇO', [
    G('lnm', 'Linfonodos', [
      O('sem', 'Sem LNM', 'sem LNM', P),
      O('com', 'LNM', 'LNM[onde]', campos({ onde: ONDE() }))
    ], { fraseQuandoPadrao: 'sem LNM, TJ ou rigidez de nuca' }),
    J('tj', 'Turgência jugular', [
      O('sem', 'Sem TJ', 'sem TJ', P),
      O('com', 'TJ patológica', 'TJ patológica[grau]', campos({ grau: otxt('Grau', ' a ') }))
    ]),
    J('rigidez', 'Rigidez de nuca', [
      O('sem', 'Ausente', 'sem rigidez de nuca', P),
      O('com', 'Presente', 'rigidez de nuca presente')
    ]),
    G('traqueia', 'Traqueia', [
      O('central', 'Centralizada', 'traqueia centralizada', P),
      O('desviada', 'Desviada', 'traqueia desviada[lado]', campos({ lado: otxt('Para', ' para ') }))
    ]),
    G('tireoide', 'Tireoide', [
      O('normal', 'Sem alterações', 'tireoide sem alterações à palpação', P),
      O('aumentada', 'Aumentada', 'tireoide aumentada à palpação'),
      O('nodulo', 'Nódulo', 'nódulo tireoidiano palpável[desc]', campos({ desc: otxt('Detalhe', ', ') }))
    ])
  ], { sep: '. ', omitidoPadrao: true });

  // ---------- AR ----------
  var ar = sistema('ar', 'Respiratório', 'AR', [
    G('torax', 'Tórax', [
      O('sim', 'Simétrico', 'tórax simétrico', P),
      O('assim', 'Assimétrico', 'tórax assimétrico')
    ]),
    J('lesoes', 'Lesões no tórax', [
      O('sem', 'Sem lesões', 'sem lesões ou deformidades', P),
      O('com', 'Com lesões', 'com [desc]', campos({ desc: txt('Lesão/deformidade') }))
    ]),
    G('mv', 'MV', [
      O('mv', 'MV+ bilateral', 'MV+ bilateralmente', P),
      O('dim', 'Diminuído', 'MV diminuído[onde]', campos({ onde: ONDE() })),
      O('abolido', 'Abolido', 'MV abolido[onde]', campos({ onde: ONDE() }))
    ]),
    { id: 'ra', rotulo: 'Ruídos adventícios', junto: ', ', prefixo: 'com ', vazio: 'sem RA', caixas: [
      O('crep', 'Crepitantes', 'estertores crepitantes[onde]', campos({ onde: ONDE() })),
      O('subcrep', 'Subcrepitantes', 'estertores subcrepitantes[onde]', campos({ onde: ONDE() })),
      O('sibilos', 'Sibilos', 'sibilos[onde]', campos({ onde: ONDE() })),
      O('roncos', 'Roncos', 'roncos[onde]', campos({ onde: ONDE() })),
      O('outro', 'Outro', '[desc]', campos({ desc: txt('Ruído') }))
    ] },
    G('expans', 'Expansibilidade', [
      O('normal', 'Preservada', 'expansibilidade torácica preservada e simétrica', P),
      O('reduzida', 'Reduzida', 'expansibilidade torácica reduzida[onde]', campos({ onde: ONDE() }))
    ]),
    { id: 'tiragem', rotulo: 'Esforço', prefixo: 'com ', vazio: 'sem tiragens ou uso de musculatura acessória', caixas: [
      O('tiragem', 'Tiragem', 'tiragem[tipo]', campos({ tipo: otxt('Tipo', ' ') })),
      O('acessoria', 'Musculatura acessória', 'uso de musculatura acessória'),
      O('ban', 'Batimento de asa nasal', 'batimento de asa nasal')
    ] }
  ], { sep: '. ' });

  // ---------- ACV ----------
  var acv = sistema('acv', 'Cardiovascular', 'ACV', [
    G('ritmo', 'Ritmo', [
      O('rcr', 'RCR', 'RCR', P),
      O('rci', 'RCI', 'RCI')
    ]),
    G('tempos', 'Tempos', [
      O('2t', '2T', '2T', P),
      O('3t', '3T', '3T'),
      O('4t', '4T', '4T')
    ], { junto: ' em ' }),
    J('bulhas', 'Bulhas', [
      O('bnf', 'BNF', 'BNF', P),
      O('hipo', 'Hipofonéticas', 'bulhas hipofonéticas'),
      O('hiper', 'Hiperfonéticas', 'bulhas hiperfonéticas')
    ]),
    { id: 'sopros', rotulo: 'Sopros/atritos', junto: ', ', prefixo: 'com ', vazio: 'sem sopros ou atritos', caixas: [
      O('sopro', 'Sopro', 'sopro [tipo] [grau]+/6+[foco]',
        campos({ tipo: txt('Tipo (sistólico/diastólico)'), grau: num('Grau', '+/6+'), foco: otxt('Foco', ' em foco ') })),
      O('atrito', 'Atrito', 'atrito pericárdico')
    ] },
    G('tec', 'TEC', [
      O('normal', '< 3 s', 'TEC < 3 s', P),
      O('lento', 'Lentificado', 'TEC de [tec] s', campos({ tec: num('TEC', 's') }))
    ]),
    G('pulsos', 'Pulsos', [
      O('normal', 'Normais', 'pulsos periféricos palpáveis, simétricos e cheios', P),
      O('finos', 'Finos', 'pulsos periféricos finos'),
      O('assim', 'Assimétricos', 'pulsos periféricos assimétricos[desc]', campos({ desc: otxt('Detalhe', ', ') })),
      O('ausentes', 'Ausentes', 'pulsos periféricos ausentes[onde]', campos({ onde: ONDE() }))
    ])
  ], { sep: '. ' });

  // ---------- ABD ----------
  var abd = sistema('abd', 'Abdome', 'ABD', [
    G('forma', 'Forma', [
      O('plano', 'Plano', 'plano', P),
      O('globoso', 'Globoso', 'globoso'),
      O('escavado', 'Escavado', 'escavado'),
      O('distendido', 'Distendido', 'distendido')
    ]),
    J('rha', 'RHA', [
      O('mais', 'RHA+', 'RHA+', P),
      O('aum', 'Aumentados', 'RHA aumentados'),
      O('dim', 'Diminuídos', 'RHA diminuídos'),
      O('aus', 'Ausentes', 'RHA ausentes')
    ]),
    J('tonus', 'Tônus', [
      O('flacido', 'Flácido', 'flácido', P),
      O('tenso', 'Tenso', 'tenso'),
      O('tabua', 'Em tábua', 'em tábua')
    ]),
    J('dor', 'Dor', [
      O('indolor', 'Indolor', 'indolor à palpação superficial e profunda', P),
      O('dor', 'Doloroso', 'doloroso à palpação[onde]', campos({ onde: ONDE() }))
    ]),
    { id: 'extras', rotulo: 'Outros achados', junto: ', ', caixas: [
      O('ascite', 'Ascite', 'com ascite[desc]', campos({ desc: otxt('Detalhe (ex.: piparote positivo)', ', ') })),
      O('hernia', 'Hérnia', 'hérnia[onde]', campos({ onde: ONDE() })),
      O('fo', 'Ferida operatória', 'FO [desc]', campos({ desc: txt('FO (ex.: limpa e seca)') }))
    ] },
    J('vmg', 'VMG', [
      O('sem', 'Sem VMG', 'sem VMG', P),
      O('hepato', 'Hepatomegalia', 'hepatomegalia[desc]', campos({ desc: otxt('Detalhe', ' ') })),
      O('espleno', 'Esplenomegalia', 'esplenomegalia[desc]', campos({ desc: otxt('Detalhe', ' ') })),
      O('hepatoespleno', 'Hepatoesplenomegalia', 'hepatoesplenomegalia')
    ], { fraseQuandoPadrao: 'sem VMG, massas palpáveis ou sinais de IP' }),
    J('massas', 'Massas', [
      O('sem', 'Sem massas', 'sem massas palpáveis', P),
      O('com', 'Massa palpável', 'massa palpável[onde]', campos({ onde: ONDE() }))
    ]),
    J('ip', 'Irritação peritoneal', [
      O('sem', 'Sem sinais de IP', 'sem sinais de IP', P),
      O('com', 'Com sinais de IP', 'com sinais de IP')
    ]),
    G('db', 'Descompressão brusca', [
      O('neg', 'DB negativa', 'DB negativa', P),
      O('pos', 'DB positiva', 'DB positiva')
    ]),
    G('murphy', 'Murphy', [
      O('neg', 'Negativo', 'Murphy negativo', P),
      O('pos', 'Positivo', 'Murphy positivo')
    ], { fraseQuandoPadrao: 'Murphy e Giordano negativos' }),
    J('giordano', 'Giordano', [
      O('neg', 'Negativo', 'Giordano negativo', P),
      O('d', 'Positivo à D', 'Giordano positivo à direita'),
      O('e', 'Positivo à E', 'Giordano positivo à esquerda'),
      O('bi', 'Positivo bilateral', 'Giordano positivo bilateralmente')
    ])
  ], { sep: '. ' });

  // ---------- GU ----------
  var gu = sistema('gu', 'Geniturinário', 'GU', [
    G('genitalia', 'Genitália', [
      O('normal', 'Sem alterações', 'genitália externa sem alterações à inspeção', P),
      O('alt', 'Alterada', 'genitália externa com [desc]', campos({ desc: txt('Achado') }))
    ]),
    G('supra', 'Dor suprapúbica', [
      O('sem', 'Sem dor', 'sem dor à palpação suprapúbica', P),
      O('com', 'Com dor', 'dor à palpação suprapúbica')
    ], { fraseQuandoPadrao: 'sem dor à palpação suprapúbica ou globo vesical' }),
    J('globo', 'Globo vesical', [
      O('sem', 'Ausente', 'sem globo vesical', P),
      O('com', 'Presente', 'globo vesical palpável')
    ])
  ], { sep: '. ', omitidoPadrao: true });

  // ---------- EXT (MMSS + MMII + perfusão) ----------
  function edema(membro) {
    return [
      O('sem', 'Sem edema', membro + ' sem edema', P),
      O('com', 'Edema', membro + ' com edema [cruzes]+/4+[onde]', campos({ cruzes: num('Cruzes', '+/4+'), onde: ONDE() }))
    ];
  }
  function mobilidade() {
    return [
      O('preservada', 'Preservada', 'mobilidade preservada', P),
      O('reduzida', 'Reduzida', 'mobilidade reduzida[onde]', campos({ onde: ONDE() }))
    ];
  }
  var ext = sistema('ext', 'Extremidades', 'EXT', [
    G('ss_edema', 'MMSS: edema', edema('MMSS'), { fraseQuandoPadrao: 'MMSS sem edema, lesões ou deformidades' }),
    J('ss_lesoes', 'MMSS: lesões', [
      O('sem', 'Sem lesões', 'sem lesões ou deformidades', P),
      O('com', 'Com lesões', 'com [desc]', campos({ desc: txt('Lesão/deformidade') }))
    ]),
    J('ss_mob', 'MMSS: mobilidade', mobilidade(), { fraseQuandoPadrao: 'mobilidade preservada, pulsos palpáveis e simétricos' }),
    J('ss_pulsos', 'MMSS: pulsos', [
      O('normal', 'Normais', 'pulsos palpáveis e simétricos', P),
      O('dim', 'Diminuídos', 'pulsos diminuídos[onde]', campos({ onde: ONDE() })),
      O('aus', 'Ausentes', 'pulsos ausentes[onde]', campos({ onde: ONDE() }))
    ]),
    G('ii_edema', 'MMII: edema', edema('MMII')),
    J('ii_pant', 'MMII: panturrilhas', [
      O('livres', 'Livres', 'panturrilhas livres, sem empastamento ou dor à palpação', P),
      O('empast', 'Empastamento', 'empastamento de panturrilha[onde]', campos({ onde: otxt('Lado', ' ') })),
      O('dor', 'Dor', 'dor à palpação de panturrilha[onde]', campos({ onde: otxt('Lado', ' ') }))
    ]),
    J('ii_pulsos', 'MMII: pulsos', [
      O('normal', 'Normais', 'pulsos pediosos e tibiais posteriores palpáveis e simétricos', P),
      O('dim', 'Diminuídos', 'pulsos diminuídos[onde]', campos({ onde: ONDE() })),
      O('aus', 'Ausentes', 'pulsos ausentes[onde]', campos({ onde: ONDE() }))
    ]),
    J('ii_mob', 'MMII: mobilidade', mobilidade()),
    G('perfusao', 'Perfusão', [
      O('boa', 'Boa', 'boa perfusão periférica', P),
      O('lenta', 'Lentificada', 'perfusão periférica lentificada'),
      O('ma', 'Má perfusão', 'má perfusão periférica')
    ]),
    J('cianose', 'Cianose distal', [
      O('sem', 'Sem cianose', 'sem cianose distal', P),
      O('com', 'Com cianose', 'com cianose distal')
    ], { fraseQuandoPadrao: 'sem cianose distal ou alterações tróficas' }),
    J('troficas', 'Alterações tróficas', [
      O('sem', 'Sem', 'sem alterações tróficas', P),
      O('com', 'Com', 'com alterações tróficas[desc]', campos({ desc: otxt('Detalhe', ' ') }))
    ])
  ], { sep: '. ' });

  // ---------- PELE ----------
  var pele = sistema('pele', 'Pele e fâneros', 'PELE E FÂNEROS', [
    G('integra', 'Integridade', [
      O('sim', 'Íntegra', 'pele íntegra', P),
      O('nao', 'Não íntegra', 'pele não íntegra')
    ]),
    J('cor', 'Cor', [
      O('normo', 'Normocorada', 'normocorada', P),
      O('hipo', 'Hipocorada', 'hipocorada'),
      O('palida', 'Pálida', 'pálida'),
      O('icterica', 'Ictérica', 'ictérica')
    ]),
    J('temp', 'Temperatura', [
      O('normo', 'Normotérmica', 'normotérmica', P),
      O('fria', 'Fria', 'fria'),
      O('quente', 'Quente', 'quente')
    ]),
    J('hidr', 'Hidratação', [
      O('hidratada', 'Hidratada', 'hidratada', P),
      O('desidratada', 'Desidratada', 'desidratada'),
      O('ressecada', 'Ressecada', 'ressecada')
    ]),
    { id: 'lesoes', rotulo: 'Lesões', junto: ', ', prefixo: 'com ', fraseQuandoPadrao: 'sem lesões aparentes, petéquias, equimoses ou sangramentos ativos', caixas: [
      O('lpp', 'LPP', 'LPP estágio [estagio] em [local]', campos({ estagio: num('Estágio'), local: txt('Local') })),
      O('petequias', 'Petéquias', 'petéquias[onde]', campos({ onde: ONDE() })),
      O('equimoses', 'Equimoses', 'equimoses[onde]', campos({ onde: ONDE() })),
      O('sangramento', 'Sangramento ativo', 'sangramento ativo[onde]', campos({ onde: ONDE() })),
      O('outra', 'Outra lesão', '[desc]', campos({ desc: txt('Lesão') }))
    ] }
  ]);

  // ---------- DISPOSITIVOS ----------
  /* Cada dispositivo é uma entrada da lista; todas as colunas são opcionais. fem: concordância (pérvia). */
  function D(id, rotulo, frase, fem) { return { id: id, rotulo: rotulo, frase: frase, fem: !!fem }; }
  function E(id, rotulo, frase) { return { id: id, rotulo: rotulo, frase: frase }; }
  var dispositivos = sistema('disp', 'Dispositivos', 'DISPOSITIVOS', [
    G('g', '', [
      O('com', 'Com dispositivos', '[disps]', mix(P, campos({ disps: {
        tipo: 'lista', rotulo: 'Dispositivo', novo: '+ Dispositivo', juntar: '; ', opcional: true, generoDe: 'disp',
        frase: '[disp][qual][local][insercao][sitio][perm][func][debito][aspecto]',
        campos: {
          disp: { tipo: 'escolha', rotulo: 'Dispositivo', opcional: true, opcoes: [
            D('avp', 'AVP', 'AVP'), D('cvc', 'CVC', 'CVC'), D('picc', 'PICC', 'PICC'), D('pai', 'PAI', 'PAI'),
            D('cdl', 'Cateter de HD', 'cateter de hemodiálise'),
            D('svd', 'SVD', 'SVD', true), D('sne', 'SNE', 'SNE', true), D('sng', 'SNG', 'SNG', true),
            D('gtt', 'GTT', 'GTT', true), D('tot', 'TOT', 'TOT'), D('tqt', 'TQT', 'TQT', true),
            D('dreno', 'Dreno', 'dreno'), D('nefro', 'Nefrostomia', 'nefrostomia', true),
            D('cisto', 'Cistostomia', 'cistostomia', true), D('colo', 'Colostomia', 'colostomia', true),
            D('ileo', 'Ileostomia', 'ileostomia', true)
          ] },
          qual: otxt('Complemento / outro', ' ', '', ['de tórax', 'abdominal', 'tubular', 'Blake', 'Penrose', 'duplo lúmen', 'triplo lúmen', 'Shilley', 'Permcath', 'Port-a-cath']),
          local: otxt('Localização', ' em ', '', ['MSD', 'MSE', 'jugular interna D', 'jugular interna E', 'subclávia D', 'subclávia E', 'femoral D', 'femoral E', 'radial D', 'radial E', 'hemitórax D', 'hemitórax E']),
          insercao: { tipo: 'data', rotulo: 'Inserção', opcional: true, antes: ', inserid{o|a} em ' },
          sitio: { tipo: 'escolha', rotulo: 'Aspecto do sítio', opcional: true, antes: ', ', opcoes: [
            E('ssf', 'Sem sinais flogísticos', 'sem sinais flogísticos'),
            E('hiperemia', 'Hiperemia', 'com hiperemia no sítio'),
            E('secrecao', 'Secreção', 'com secreção no sítio'),
            E('limpo', 'Curativo limpo e seco', 'curativo limpo e seco'),
            E('sujo', 'Curativo sujo', 'curativo sujo')
          ] },
          perm: { tipo: 'escolha', rotulo: 'Permeabilidade', opcional: true, antes: ', ', opcoes: [
            E('pervio', 'Pérvio', 'pérvi{o|a}'),
            E('obstruido', 'Obstruído', 'obstruíd{o|a}'),
            E('nt', 'Não testado', 'permeabilidade não testada')
          ] },
          func: { tipo: 'escolha', rotulo: 'Funcionalidade', opcional: true, antes: ', ', antesSe: { campo: 'perm', texto: ' e ' }, opcoes: [
            E('func', 'Funcionante', 'funcionante'),
            E('nfunc', 'Não funcionante', 'não funcionante')
          ] },
          debito: onum('Débito', 'mL/24h', ', débito ', ' mL/24h'),
          aspecto: otxt('Aspecto do débito', ' de aspecto ', '', ['citrino', 'seroso', 'serossanguinolento', 'hemático', 'purulento', 'bilioso', 'fecaloide', 'entérico'])
        }
      } }))),
      O('sem', 'Sem dispositivos', 'sem dispositivos invasivos')
    ])
  ]);

  global.EXAME = {
    id: 'exame', nome: 'Exame físico', linhas: true,
    itens: [ssvv, geral, neuro, cabeca, pescoco, ar, acv, abd, gu, ext, pele, dispositivos],
    regras: []
  };
})(typeof window !== 'undefined' ? window : globalThis);
