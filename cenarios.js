/*
 * Cenários padrão (fixos no código). Edições feitas na tela trabalham sobre
 * uma cópia em memória; recarregar a página volta a estes modelos.
 *
 * Marcadores nas frases:
 *   {o|a}   -> concordância pelo sexo (masculino|feminino)
 *   [nome]  -> campo preenchido pelo usuário (vazio aparece como "__")
 *
 * Estrutura:
 *   Cenário  { id, nome, itens[], regras[] }
 *   Item     { id, rotulo, grupos[], textoLivre, omitir, sep, fraseQuandoPadrao, nota,
 *              continua (true: emenda na frase do item anterior, com vírgula),
 *              omitidoPadrao (true: já abre omitido; quem quiser desmarca "Omitir") }
 *   Grupo    { id, rotulo, opcoes[] (botões, escolhe 1), caixas[] (marcar vários),
 *              vazio (texto quando nenhuma caixa marcada), prefixo, juntar,
 *              junto (texto: continua a frase do grupo anterior), fraseQuandoPadrao (no 1º grupo
 *              de uma cadeia "junto": usada se a cadeia toda está no padrão), obrigatorio (vazio
 *              apaga a cadeia), mostrarSe { grupo, opcao } (só existe com aquela opção) }
 *   Opção    { id, rotulo, frase, padrao, sintoma, gravidade, campos{ nome: {tipo, rotulo, unidade} } }
 *   Campo    tipo: 'texto' | 'textoLongo' | 'numero' | 'data' | 'diaDe' (calculado a partir de uma data) |
 *            'lista' (várias entradas, cada uma com sua frase e seus campos);
 *            opcional: true -> vazio não aparece no texto; "antes"/"depois" cercam o valor
 *   Regra    { id, ativa, se{tipo, item, grupo, opcao}, entao{tipo, item, grupo, opcao} }
 */
(function (global) {
  'use strict';

  // ---------- auxiliares ----------
  function O(id, rotulo, frase, extra) {
    return Object.assign({ id: id, rotulo: rotulo, frase: frase }, extra || {});
  }
  function mix() {
    return Object.assign.apply(null, [{}].concat([].slice.call(arguments)));
  }
  var P = { padrao: true };
  var S = { sintoma: true };
  var G = { gravidade: true };
  var SG = { sintoma: true, gravidade: true };
  function num(rotulo, unidade) { return { tipo: 'numero', rotulo: rotulo, unidade: unidade || '' }; }
  function txt(rotulo, unidade) { return { tipo: 'texto', rotulo: rotulo, unidade: unidade || '' }; }
  function opc(rotulo, antes) { return { tipo: 'texto', rotulo: rotulo, unidade: '', opcional: true, antes: antes }; }
  function campos(c) { return { campos: c }; }
  var ASPECTO = function () { return opc('Aspecto', ', de aspecto '); };

  function simples(id, rotulo, opcoes, extra) {
    return Object.assign({
      id: id, rotulo: rotulo, textoLivre: true, omitir: true,
      grupos: [{ id: 'g', rotulo: '', opcoes: opcoes }]
    }, extra || {});
  }
  function composto(id, rotulo, grupos, extra) {
    return Object.assign({ id: id, rotulo: rotulo, textoLivre: true, omitir: true, grupos: grupos }, extra || {});
  }

  // ---------- itens compartilhados ----------
  /* Logo após o Local, na mesma frase: "..., acompanhado pela filha Maria e pelo esposo." */
  function acompanhante(desacompanhado) {
    function q(id, rotulo, frase) {
      return O(id, rotulo, frase + '[nome]', campos({ nome: opc('Nome', ' ') }));
    }
    return composto('acomp', 'Acompanhante', [
      { id: 'acomp', rotulo: 'Acompanhante', opcoes: [
        O('acomp', 'Acompanhado', 'acompanhad{o|a}', desacompanhado ? {} : P),
        O('desacomp', 'Desacompanhado', 'desacompanhad{o|a}', desacompanhado ? P : {})
      ] },
      { id: 'quem', rotulo: 'Por quem', junto: ' ', mostrarSe: { grupo: 'acomp', opcao: 'acomp' }, caixas: [
        q('filha', 'Filha', 'pela filha'),
        q('filho', 'Filho', 'pelo filho'),
        q('esposa', 'Esposa', 'pela esposa'),
        q('esposo', 'Esposo', 'pelo esposo'),
        q('mae', 'Mãe', 'pela mãe'),
        q('pai', 'Pai', 'pelo pai'),
        q('irma', 'Irmã', 'pela irmã'),
        q('irmao', 'Irmão', 'pelo irmão'),
        q('neta', 'Neta', 'pela neta'),
        q('neto', 'Neto', 'pelo neto'),
        q('cuidadora', 'Cuidadora', 'pela cuidadora'),
        q('cuidador', 'Cuidador', 'pelo cuidador'),
        O('outro', 'Outro', '[outro]', campos({ outro: txt('Quem (ex.: pela vizinha)') }))
      ] }
    ], { continua: true });
  }

  /*
   * Diurese: via (1 opção) + alterações (várias) + aspecto, na mesma frase:
   * "Diurese por SVD, 300 mL/24h, com oligúria e hematúria, de aspecto concentrado."
   * frasePadrao: usada quando via, alterações e aspecto estão todos no padrão.
   */
  function gruposDiurese(padraoVia, frasePadrao) {
    function vol(antes) {
      return { tipo: 'numero', rotulo: 'Volume', unidade: 'mL/24h', opcional: true, antes: antes || ', ', depois: ' mL/24h' };
    }
    function via(id, rotulo, frase, mais, antesVol) {
      return O(id, rotulo, frase + '[volume]', mix(id === padraoVia ? P : {},
        campos(Object.assign({}, mais || {}, { volume: vol(antesVol) }))));
    }
    return [
      { id: 'diurese', rotulo: 'Diurese', fraseQuandoPadrao: frasePadrao, opcoes: [
        via('espontanea', 'Espontânea', 'diurese espontânea'),
        via('svd', 'SVD', 'diurese por SVD'),
        via('alivio', 'Sondagem de alívio', 'diurese por sondagem vesical de alívio'),
        via('nefro', 'Nefrostomia', 'diurese por nefrostomia[lado]', { lado: opc('Lado', ' ') }),
        via('cisto', 'Cistostomia', 'diurese por cistostomia'),
        via('hd', 'Hemodiálise', 'em hemodiálise', null, ', diurese residual de ')
      ], caixas: [
        O('fralda', 'Em fralda', 'em fralda')
      ] },
      { id: 'caract', rotulo: 'Alterações', junto: ', ', prefixo: 'com ', caixas: [
        O('oliguria', 'Oligúria', 'oligúria'),
        O('anuria', 'Anúria', 'anúria', G),
        O('poliuria', 'Poliúria', 'poliúria'),
        O('disuria', 'Disúria', 'disúria', S),
        O('hematuria', 'Hematúria', 'hematúria', S),
        O('coluria', 'Colúria', 'colúria'),
        O('retencao', 'Retenção', 'retenção urinária', S),
        O('outra', 'Outra', '[outra]', campos({ outra: txt('Alteração') }))
      ] },
      { id: 'aspecto', rotulo: 'Aspecto', junto: ', ', opcoes: [
        O('nao', 'Não citar', '', P),
        O('claro', 'Clara', 'de aspecto claro'),
        O('concentrado', 'Concentrada', 'de aspecto concentrado'),
        O('turvo', 'Turva', 'de aspecto turvo'),
        O('hematurico', 'Hematúrica', 'de aspecto hematúrico'),
        O('colurico', 'Colúrica', 'de aspecto colúrico'),
        O('outro', 'Outro', 'de aspecto [aspecto]', campos({ aspecto: txt('Aspecto') }))
      ] }
    ];
  }

  /* Texto livre logo após as intercorrências; vazio some do texto. */
  function avaliacao() {
    return simples('aval', 'Avaliação', [
      O('texto', 'Avaliação', '[texto]', mix(P, campos({ texto: { tipo: 'textoLongo', rotulo: '', opcional: true } })))
    ], { textoLivre: false, omitir: false });
  }

  /* Último item: "Segue internado por ..." (some se nenhum motivo) ou frase de alta. */
  function permanencia() {
    return composto('perm', 'Permanência / alta', [
      { id: 'sit', rotulo: 'Situação', opcoes: [
        O('segue', 'Segue internado', 'segue internad{o|a}', P),
        O('alta', 'Apto para alta', 'sem mais pendências, paciente apt{o|a} para alta hospitalar')
      ] },
      { id: 'motivos', rotulo: 'Motivo', junto: ' por ', obrigatorio: true, mostrarSe: { grupo: 'sit', opcao: 'segue' }, caixas: [
        O('atb', 'ATB EV', 'antibioticoterapia endovenosa'),
        O('compensacao', 'Compensação clínica', 'compensação clínica'),
        O('dor', 'Controle álgico', 'controle álgico'),
        O('investigacao', 'Investigação', 'investigação diagnóstica'),
        O('exames', 'Pendência de exames', 'pendência de exames'),
        O('procedimento', 'Pendência de procedimento', 'pendência de procedimento'),
        O('parecer', 'Pendência de parecer', 'pendência de parecer de [especialidade]', campos({ especialidade: txt('Especialidade') })),
        O('social', 'Pendência social', 'pendência social'),
        O('outro', 'Outro', '[motivo]', campos({ motivo: txt('Motivo') }))
      ] }
    ], { textoLivre: true, omitir: true });
  }

  function hemodinamica() {
    return simples('hemo', 'Hemodinâmica', [
      O('estavel', 'Estável', 'Evolui clínica e hemodinamicamente estável.', P),
      O('instavel', 'Instável c/ DVA', 'Evolui hemodinamicamente instável, em uso de [dva].', mix(G, campos({ dva: txt('DVA') }))),
      O('hipotensao', 'Hipotensão', 'Evolui com hipotensão, responsiva a volume.', G),
      O('hipertenso', 'Hipertenso', 'Evolui hipertens{o|a}, em ajuste de anti-hipertensivos.')
    ]);
  }

  /* Logo após a Hemodinâmica: "Eupneico em ar ambiente." Os detalhes ficam no exame físico. */
  function respiratorio() {
    return composto('resp', 'Respiratório', [
      { id: 'padrao', rotulo: 'Padrão', opcoes: [
        O('eupneico', 'Eupneico', 'eupneic{o|a}', P),
        O('dispneico', 'Dispneico', 'dispneic{o|a}', S),
        O('taquipneico', 'Taquipneico', 'taquipneic{o|a}')
      ] },
      { id: 'suporte', rotulo: 'Suporte', junto: ' ', opcoes: [
        O('aa', 'Ar ambiente', 'em ar ambiente', P),
        O('cn', 'Cânula nasal', 'em uso de cânula nasal a [o2] L/min', campos({ o2: num('O2', 'L/min') })),
        O('venturi', 'Venturi', 'em uso de máscara de Venturi a [fio2]%', campos({ fio2: num('FiO2', '%') })),
        O('mnr', 'Não reinalante', 'em uso de máscara não reinalante a [o2] L/min', campos({ o2: num('O2', 'L/min') })),
        O('cnaf', 'CNAF', 'em uso de CNAF'),
        O('vni', 'VNI', 'em uso de VNI'),
        O('vm', 'VM', 'em VM via [via]', campos({ via: { tipo: 'texto', rotulo: 'Via', unidade: '', sugestoes: ['TOT', 'TQT'] } }))
      ] }
    ]);
  }

  /* Sinais vitais em uma frase (Sala de emergência, último item, já vem omitido). PAM calculada de PAS/PAD. */
  function sinaisVitais() {
    function n(rotulo, unidade, antes, depois) {
      return { tipo: 'numero', rotulo: rotulo, unidade: unidade, opcional: true, antes: antes || '', depois: depois || '' };
    }
    return composto('ssvv', 'Sinais vitais', [
      { id: 'sv', rotulo: 'Sinais', opcoes: [
        O('v', 'Sinais', '[pa][pam][fc][fr][spo2][tax][hgt]', mix(P, { unir: ', ', abre: 'SSVV: ' }, campos({
          pas: n('PAS', 'mmHg'),
          pad: n('PAD', 'mmHg'),
          pa: { tipo: 'juntar', de: ['pas', 'pad'], sep: 'x', opcional: true, antes: 'PA ', depois: ' mmHg' },
          pam: { tipo: 'pam', de: ['pas', 'pad'], opcional: true, antes: 'PAM ', depois: ' mmHg',
            manual: { grupo: 'mais', opcao: 'pam', campo: 'pam' } },
          fc: n('FC', 'bpm', 'FC ', ' bpm'),
          fr: n('FR', 'irpm', 'FR ', ' irpm'),
          spo2: n('SpO2', '%', 'SpO2 ', '%'),
          tax: n('Tax', '°C', 'Tax ', ' °C'),
          hgt: n('HGT', 'mg/dL', 'HGT ', ' mg/dL')
        })))
      ] },
      { id: 'mais', rotulo: 'PAM manual', caixas: [
        O('pam', 'PAM manual', '[pam]', campos({ pam: { tipo: 'numero', rotulo: 'PAM', unidade: 'mmHg', soTela: true } }))
      ] }
    ], { omitidoPadrao: true });
  }

  function nauseasVomitos(vazio) {
    return {
      id: 'gi', rotulo: 'Náuseas/vômitos', vazio: vazio, caixas: [
        O('nauseas', 'Com náuseas', 'com náuseas', S),
        O('vomitos', 'Com vômitos', 'com [vomitos] episódio(s) de vômito[aspecto]', mix(S, campos({ vomitos: num('Episódios'), aspecto: ASPECTO() })))
      ]
    };
  }

  /* Já vem omitida; quem quiser desmarca "Omitir". */
  function deambulacao() {
    return simples('deamb', 'Deambulação', [
      O('deambula', 'Deambula', 'Deambula no período.', P),
      O('auxilio', 'Com auxílio', 'Deambula com auxílio.'),
      O('poltrona', 'Leito → poltrona', 'Sai do leito para poltrona.'),
      O('restrito', 'Restrito ao leito', 'Restrit{o|a} ao leito.')
    ], { omitidoPadrao: true });
  }

  /* Febre saiu da evolução (está no exame físico); fica só o antibiótico. Já vem omitido. */
  function antibioticos() {
    return composto('atb', 'Antibióticos', [
      { id: 'atb', rotulo: 'ATB', opcoes: [
        O('sem', 'Sem ATB', 'sem uso de ATB', P),
        O('com', 'Em uso', 'em uso de [atbs]', campos({ atbs: {
          tipo: 'lista', rotulo: 'Antibiótico', novo: '+ Antibiótico',
          frase: '[atb] (D[dia])',
          campos: {
            atb: txt('Antibiótico'),
            dia: num('Dia nº')
          }
        } }))
      ] }
    ], { omitidoPadrao: true });
  }

  function sono() {
    return simples('sono', 'Sono', [
      O('preservado', 'Preservado', 'Ciclo sono-vigília preservado.', P),
      O('insonia', 'Insônia', 'Refere insônia.', S),
      O('sonolencia', 'Sonolência diurna', 'Sonolência diurna.'),
      O('agitacao', 'Agitação noturna', 'Episódio de agitação noturna.')
    ]);
  }

  function intercorrencias(periodo) {
    return simples('interc', 'Intercorrências', [
      O('sem', 'Sem intercorrências', 'Sem intercorrências ' + periodo + '.', P),
      O('com', 'Com intercorrência', 'Intercorrência ' + periodo + ': [descricao].', campos({ descricao: txt('Descrição') }))
    ]);
  }

  function queixas() {
    return simples('queixas', 'Queixas', [
      O('nega', 'Nega queixas', 'Nega queixas.', P),
      O('refere', 'Refere', 'Refere [queixa].', campos({ queixa: txt('Queixa') }))
    ]);
  }

  function diureseSimples() {
    return composto('diur', 'Diurese', gruposDiurese('espontanea', 'diurese presente'));
  }

  // ---------- regras ----------
  function R(id, se, entao) { return { id: id, ativa: true, se: se, entao: entao }; }
  var R1 = function () { return R('R1', { tipo: 'sintoma' }, { tipo: 'ocultarPadrao', item: 'queixas' }); };

  // ---------- cenários ----------
  var enfermaria = {
    id: 'enfermaria', nome: 'Enfermaria',
    itens: [
      simples('local', 'Local', [
        O('leito', 'Leito', 'Encontro paciente em leito de enfermaria.', P),
        O('poltrona', 'Poltrona', 'Encontro paciente em poltrona.'),
        O('isolamento', 'Isolamento', 'Encontro paciente em leito de isolamento.')
      ]),
      acompanhante(),
      hemodinamica(),
      respiratorio(),
      intercorrencias('nas últimas 24h'),
      avaliacao(),
      composto('dieta', 'Dieta', [
        { id: 'aceit', rotulo: 'Dieta', opcoes: [
          O('boa', 'Boa aceitação VO', 'Boa aceitação de dieta VO', P),
          O('parcial', 'Parcial', 'Aceitação parcial de dieta VO'),
          O('baixa', 'Baixa', 'Baixa aceitação de dieta VO'),
          O('zero', 'Dieta zero', 'Em dieta zero ([motivo])', campos({ motivo: txt('Motivo') })),
          O('sne', 'SNE', 'Dieta por SNE a [vazao] mL/h', campos({ vazao: num('Vazão', 'mL/h') }))
        ] },
        nauseasVomitos('')
      ], { sep: ', ' }),
      composto('diur', 'Diurese e dejeções', [].concat(gruposDiurese('espontanea', 'diurese dita presente e sem alterações'), [
        { id: 'dejecoes', rotulo: 'Dejeções', opcoes: [
          O('presentes', 'Presentes', 'dejeções ditas presentes e sem alterações[aspecto]', mix(P, campos({ aspecto: ASPECTO() }))),
          O('ausentes', 'Ausentes', 'dejeções ausentes há [dias] dias', campos({ dias: num('Dias') })),
          O('diarreia', 'Diarreia', 'dejeções diarreicas, [episodios] episódios/24h[aspecto]', mix(S, campos({ episodios: num('Episódios', '/24h'), aspecto: ASPECTO() }))),
          O('melena', 'Melena', 'dejeções com melena[aspecto]', mix(SG, campos({ aspecto: ASPECTO() }))),
          O('hematoquezia', 'Hematoquezia', 'dejeções com hematoquezia[aspecto]', mix(SG, campos({ aspecto: ASPECTO() }))),
          O('constipacao', 'Constipação', 'constipação intestinal', S)
        ], caixas: [
          O('fralda', 'Em fralda', 'em fralda')
        ] }
      ]), { sep: '. ', fraseQuandoPadrao: 'Diurese e dejeções ditas presentes e sem alterações.' }),
      deambulacao(),
      antibioticos(),
      sono(),
      queixas(),
      permanencia()
    ],
    regras: [R1()]
  };

  var uti = {
    id: 'uti', nome: 'UTI',
    itens: [
      simples('local', 'Local', [O('uti', 'Leito de UTI', 'Encontro paciente em leito de UTI.', P)]),
      acompanhante(true),
      simples('hemo', 'Hemodinâmica/DVA', [
        O('semdva', 'Sem DVA', 'Sem DVA.', P),
        O('nora', 'Noradrenalina', 'Em uso de noradrenalina a [dose] mcg/kg/min.', mix(G, campos({ dose: num('Dose', 'mcg/kg/min') }))),
        O('outra', 'Outra DVA', 'Em uso de [dva] a [dose] [unidade].', mix(G, campos({ dva: txt('DVA'), dose: num('Dose'), unidade: txt('Unidade') }))),
        O('desmame', 'DVA em desmame', 'DVA em desmame.')
      ]),
      respiratorio(),
      simples('dieta', 'Dieta', [
        O('sne', 'SNE', 'Dieta enteral por SNE a [vazao] mL/h, com boa tolerância.', mix(P, campos({ vazao: num('Vazão', 'mL/h') }))),
        O('npt', 'NPT', 'Em NPT.'),
        O('vo', 'VO', 'Em dieta VO, com boa aceitação.'),
        O('zero', 'Zero', 'Em dieta zero ([motivo]).', campos({ motivo: txt('Motivo') }))
      ]),
      simples('glicemia', 'Glicemia/insulina', [
        O('sem', 'Sem insulina', 'Glicemias controladas, sem necessidade de insulina.', P),
        O('protocolo', 'Insulina protocolo', 'Glicemias em controle com insulina regular conforme protocolo.'),
        O('continua', 'Insulina contínua', 'Em insulina contínua a [dose] UI/h.', campos({ dose: num('Dose', 'UI/h') }))
      ]),
      composto('diur', 'Diurese e BH', gruposDiurese('svd').concat([
        { id: 'bh', rotulo: 'BH', opcoes: [
          O('bh', 'BH', 'BH [bh] mL/24h', mix(P, campos({ bh: txt('BH (+/-)', 'mL/24h') }))),
          O('nao', 'Não citar', '')
        ] }
      ]), { sep: ', ' }),
      antibioticos(),
      composto('profilaxia', 'Profilaxias', [
        { id: 'tev', rotulo: 'TEV', opcoes: [
          O('farmaco', 'Farmacológica', 'profilaxia de TEV com [farmaco]', mix(P, campos({ farmaco: txt('Fármaco TEV') }))),
          O('mecanica', 'Mecânica', 'profilaxia de TEV mecânica'),
          O('contra', 'Contraindicada', 'profilaxia de TEV contraindicada')
        ] },
        { id: 'ue', rotulo: 'Úlcera de estresse', opcoes: [
          O('farmaco', 'Com fármaco', 'de úlcera de estresse com [farmaco]', mix(P, campos({ farmaco: txt('Fármaco UE') }))),
          O('sem', 'Sem', 'sem profilaxia de úlcera de estresse')
        ] }
      ], { sep: ' e ' }),
      simples('delirium', 'Delirium', [
        O('neg', 'CAM-ICU negativo', 'CAM-ICU negativo.', P),
        O('pos', 'CAM-ICU positivo', 'CAM-ICU positivo.', S),
        O('na', 'Não aplicável', 'CAM-ICU não aplicável (RASS ≤ -4).')
      ]),
      intercorrencias('nas últimas 24h'),
      avaliacao(),
      permanencia()
    ],
    regras: []
  };

  var ps = {
    id: 'ps', nome: 'Pronto-socorro',
    itens: [
      simples('local', 'Local', [
        O('amarela', 'Sala amarela', 'Encontro paciente em sala amarela do PS.', P),
        O('vermelha', 'Sala vermelha', 'Encontro paciente em sala vermelha do PS.'),
        O('corredor', 'Corredor', 'Encontro paciente em corredor do PS.'),
        O('maca', 'Maca', 'Encontro paciente em maca do PS.')
      ]),
      acompanhante(),
      hemodinamica(),
      respiratorio(),
      intercorrencias('desde a última avaliação'),
      avaliacao(),
      composto('dieta', 'Dieta', [
        { id: 'tipo', rotulo: 'Dieta', opcoes: [
          O('vo', 'VO liberada', 'Em dieta VO liberada', P),
          O('zero', 'Dieta zero', 'Em dieta zero ([motivo])', campos({ motivo: txt('Motivo') })),
          O('sne', 'SNE', 'Dieta por SNE a [vazao] mL/h', campos({ vazao: num('Vazão', 'mL/h') }))
        ] },
        nauseasVomitos('')
      ], { sep: ', ' }),
      diureseSimples(),
      simples('evolucao', 'Evolução da queixa', [
        O('melhora', 'Melhora', 'Refere melhora da queixa inicial.', P),
        O('igual', 'Sem mudança', 'Sem mudança da queixa inicial.'),
        O('piora', 'Piora', 'Refere piora da queixa inicial.', S)
      ]),
      composto('situacao', 'Situação', [
        { id: 'aguarda', rotulo: 'Aguarda', prefixo: 'Aguarda ', vazio: '', caixas: [
          O('exames', 'Exames', 'resultado de exames'),
          O('parecer', 'Parecer', 'parecer de [especialidade]', campos({ especialidade: txt('Especialidade') })),
          O('vaga', 'Vaga em enfermaria', 'vaga em enfermaria', P),
          O('vagauti', 'Vaga em UTI', 'vaga em UTI')
        ] }
      ]),
      permanencia()
    ],
    regras: []
  };

  var emergencia = {
    id: 'emergencia', nome: 'Sala de emergência',
    itens: [
      simples('local', 'Local', [
        O('monit', 'Sala de emergência', 'Encontro paciente em sala de emergência, em monitorização multiparamétrica contínua.', P),
        O('sem', 'Sem monitor', 'Encontro paciente em sala de emergência.')
      ]),
      acompanhante(true),
      hemodinamica(),
      respiratorio(),
      intercorrencias('desde a última avaliação'),
      avaliacao(),
      simples('dieta', 'Dieta', [
        O('zero', 'Dieta zero', 'Em dieta zero.', P),
        O('vo', 'VO liberada', 'Em dieta VO liberada.'),
        O('sne', 'SNE', 'Dieta por SNE a [vazao] mL/h.', campos({ vazao: num('Vazão', 'mL/h') }))
      ]),
      diureseSimples(),
      antibioticos(),
      composto('situacao', 'Situação', [
        { id: 'aguarda', rotulo: 'Aguarda', prefixo: 'Aguarda ', vazio: '', caixas: [
          O('vagauti', 'Vaga em UTI', 'vaga em UTI', P),
          O('exames', 'Exames', 'resultado de exames'),
          O('parecer', 'Parecer', 'parecer de [especialidade]', campos({ especialidade: txt('Especialidade') })),
          O('cc', 'Centro cirúrgico', 'centro cirúrgico'),
          O('vaga', 'Vaga em enfermaria', 'vaga em enfermaria')
        ] }
      ]),
      queixas(),
      permanencia(),
      sinaisVitais()
    ],
    regras: [R1()]
  };

  var posop = {
    id: 'posop', nome: 'Pós-operatório',
    itens: [
      simples('dpo', 'DPO e cirurgia', [
        O('dpo', 'DPO', 'Encontro paciente em [dpo]º DPO de [cirurgia].', mix(P, campos({ dpo: num('DPO', 'º'), cirurgia: txt('Cirurgia') })))
      ]),
      acompanhante(),
      hemodinamica(),
      respiratorio(),
      intercorrencias('nas últimas 24h'),
      avaliacao(),
      simples('dor', 'Dor', [
        O('controlada', 'Controlada', 'Dor controlada com analgesia prescrita.', P),
        O('parcial', 'Parcial', 'Dor parcialmente controlada com analgesia prescrita.', S),
        O('eva', 'EVA', 'Refere dor, EVA [eva]/10.', mix(S, campos({ eva: num('EVA', '/10') })))
      ]),
      simples('fo', 'Ferida operatória', [
        O('limpa', 'Limpa e seca', 'FO limpa e seca, sem sinais flogísticos.', P),
        O('hiperemia', 'Hiperemia', 'FO com hiperemia perincisional.'),
        O('secrecao', 'Secreção', 'FO com secreção [aspecto].', campos({ aspecto: txt('Aspecto') })),
        O('deiscencia', 'Deiscência', 'FO com deiscência.', G)
      ]),
      composto('dieta', 'Dieta', [
        { id: 'aceit', rotulo: 'Dieta', opcoes: [
          O('boa', 'Boa aceitação VO', 'Boa aceitação de dieta VO', P),
          O('parcial', 'Parcial', 'Aceitação parcial de dieta VO'),
          O('baixa', 'Baixa', 'Baixa aceitação de dieta VO'),
          O('zero', 'Dieta zero', 'Em dieta zero ([motivo])', campos({ motivo: txt('Motivo') }))
        ] },
        nauseasVomitos('')
      ], { sep: ', ' }),
      simples('transito', 'Trânsito intestinal', [
        O('flatos', 'Flatos', 'Flatos presentes.', P),
        O('evacuacao', 'Flatos e evacuação', 'Flatos e evacuação presentes.'),
        O('ausente', 'Ausente', 'Trânsito intestinal ausente.')
      ]),
      diureseSimples(),
      deambulacao(),
      antibioticos(),
      simples('tev', 'Profilaxia de TEV', [
        O('nao', 'Não citar', '', P),
        O('farmaco', 'Farmacológica', 'Profilaxia de TEV com [farmaco].', campos({ farmaco: txt('Fármaco') })),
        O('mecanica', 'Mecânica', 'Profilaxia de TEV mecânica.')
      ]),
      queixas(),
      permanencia()
    ],
    regras: [R1()]
  };

  var paliativo = {
    id: 'paliativo', nome: 'Cuidados paliativos',
    itens: [
      simples('local', 'Local', [
        O('exclusivos', 'Paliativos exclusivos', 'Encontro paciente em leito de enfermaria, em cuidados paliativos exclusivos.', P),
        O('nexclusivos', 'Paliativos', 'Encontro paciente em leito de enfermaria, em cuidados paliativos.')
      ]),
      acompanhante(),
      respiratorio(),
      simples('conforto', 'Conforto', [
        O('confortavel', 'Confortável', 'Confortável no leito.', P),
        O('desconfortavel', 'Desconfortável', 'Desconfortável no leito.', S),
        O('inquieto', 'Inquieto', 'Inquiet{o|a} no leito.', S)
      ]),
      simples('dor', 'Dor', [
        O('controlada', 'Controlada', 'Dor controlada com [farmaco].', mix(P, campos({ farmaco: txt('Fármaco') }))),
        O('parcial', 'Parcial', 'Dor parcialmente controlada com [farmaco], EVA [eva]/10.', mix(S, campos({ farmaco: txt('Fármaco'), eva: num('EVA', '/10') }))),
        O('nao', 'Não controlada', 'Dor não controlada, EVA [eva]/10.', mix(S, campos({ eva: num('EVA', '/10') })))
      ]),
      simples('dispneia', 'Dispneia', [
        O('sem', 'Sem dispneia', 'Sem dispneia.', P),
        O('com', 'Com dispneia', 'Com dispneia, em uso de [medida].', mix(S, campos({ medida: txt('Medida') })))
      ]),
      simples('nauseas', 'Náuseas', [
        O('sem', 'Sem náuseas', 'Sem náuseas.', P),
        O('com', 'Com náuseas', 'Com náuseas.', S),
        O('vomitos', 'Náuseas e vômitos', 'Com náuseas e vômitos[aspecto].', mix(S, campos({ aspecto: ASPECTO() })))
      ]),
      simples('vas', 'Secreção/ruídos de VAS', [
        O('sem', 'Sem ruídos', 'Sem ruídos de vias aéreas superiores.', P),
        O('com', 'Com ruídos', 'Com ruídos de vias aéreas superiores, em uso de [medida].', mix(S, campos({ medida: txt('Medida') })))
      ]),
      simples('dieta', 'Dieta', [
        O('boa', 'Boa aceitação', 'Boa aceitação de dieta VO.', P),
        O('conforto', 'Por conforto', 'Aceitação de dieta por conforto.'),
        O('sem', 'Sem aceitação', 'Sem aceitação de dieta.'),
        O('sne', 'SNE', 'Em dieta por SNE a [vazao] mL/h.', campos({ vazao: num('Vazão', 'mL/h') }))
      ]),
      composto('diur', 'Diurese e dejeções', [].concat(gruposDiurese('espontanea', 'diurese presente'), [
        { id: 'dejecoes', rotulo: 'Dejeções', opcoes: [
          O('presentes', 'Presentes', 'dejeções presentes[aspecto]', mix(P, campos({ aspecto: ASPECTO() }))),
          O('ausentes', 'Ausentes', 'dejeções ausentes há [dias] dias', campos({ dias: num('Dias') })),
          O('diarreia', 'Diarreia', 'dejeções diarreicas, [episodios] episódios/24h[aspecto]', mix(S, campos({ episodios: num('Episódios', '/24h'), aspecto: ASPECTO() }))),
          O('melena', 'Melena', 'dejeções com melena[aspecto]', mix(SG, campos({ aspecto: ASPECTO() }))),
          O('hematoquezia', 'Hematoquezia', 'dejeções com hematoquezia[aspecto]', mix(SG, campos({ aspecto: ASPECTO() }))),
          O('constipacao', 'Constipação', 'constipação intestinal', S)
        ], caixas: [
          O('fralda', 'Em fralda', 'em fralda')
        ] }
      ]), { sep: '. ', fraseQuandoPadrao: 'Diurese e dejeções ditas presentes.' }),
      simples('delirium', 'Delirium/agitação', [
        O('sem', 'Sem delirium', 'Sem sinais de delirium.', P),
        O('hipoativo', 'Hipoativo', 'Com sinais de delirium hipoativo.', S),
        O('agitacao', 'Agitação', 'Com episódios de agitação.', S)
      ]),
      sono(),
      simples('familia', 'Família', [
        O('presente', 'Presente', 'Família presente.', P),
        O('ausente', 'Ausente', 'Família ausente no período.'),
        O('ciente', 'Ciente do prognóstico', 'Família presente e ciente do prognóstico.')
      ]),
      intercorrencias('nas últimas 24h'),
      avaliacao(),
      permanencia()
    ],
    regras: []
  };

  global.CENARIOS = [enfermaria, uti, ps, emergencia, posop, paliativo];
})(typeof window !== 'undefined' ? window : globalThis);
