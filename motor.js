/*
 * Motor de texto: monta o parágrafo a partir do modelo do cenário,
 * do estado dos itens e do sexo. Funções puras, sem DOM.
 */
(function (global) {
  'use strict';

  var MARCA = ''; // campo vazio (vira "__"); fora do ISO-8859-1, nunca sai na cópia

  // ---------- Conversão para ISO-8859-1 ----------
  var MAPA = {
    '“': '"', '”': '"', '„': '"', '‟': '"', '″': '"', '«': '«', '»': '»',
    '‘': "'", '’': "'", '‚': "'", '‛': "'", '′': "'",
    '—': '-', '–': '-', '‒': '-', '‐': '-', '‑': '-', '−': '-', '―': '-',
    '…': '...',
    '≥': '>=', '≤': '<=', '≠': '!=', '≈': '~',
    '→': '->', '←': '<-', '↔': '<->', '⇒': '=>',
    '•': '-', '●': '-', '▪': '-', '‣': '-', '⁃': '-',
    ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ',
    ' ': ' ', ' ': ' ', '\t': ' ', '\n': ' ', '\r': ' ', '\v': ' ', '\f': ' ',
    '­': ''
  };
  // subscritos e sobrescritos fora do Latin-1 -> dígitos normais
  for (var d = 0; d <= 9; d++) {
    MAPA[String.fromCharCode(0x2080 + d)] = String(d);
    if (d !== 1 && d !== 2 && d !== 3) MAPA[String.fromCharCode(0x2070 + d)] = String(d);
  }
  MAPA['₊'] = '+'; MAPA['₋'] = '-'; MAPA['⁺'] = '+'; MAPA['⁻'] = '-';

  function iso(s) {
    s = String(s == null ? '' : s).normalize('NFC');
    var out = '';
    for (var ch of s) {
      if (Object.prototype.hasOwnProperty.call(MAPA, ch)) { out += MAPA[ch]; continue; }
      var c = ch.codePointAt(0);
      if (c > 0xFF) continue;                         // emoji etc.: removido
      if (c < 0x20 || (c >= 0x7F && c < 0xA0)) continue; // controles restantes
      out += ch;
    }
    return out;
  }

  // ---------- Auxiliares de texto ----------
  function limpa(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  function genero(s, sexo) {
    return String(s || '').replace(/\{([^{}|]*)\|([^{}]*)\}/g, function (_, m, f) { return sexo === 'F' ? f : m; });
  }

  function camposDaFrase(frase) {
    var nomes = [], re = /\[([^\[\]]+)\]/g, m;
    while ((m = re.exec(frase || ''))) if (nomes.indexOf(m[1]) < 0) nomes.push(m[1]);
    return nomes;
  }

  function lista(partes) {
    if (partes.length <= 1) return partes.join('');
    return partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1];
  }

  function finaliza(t) {
    t = limpa(t);
    if (!t) return '';
    var primeiro = t.charAt(0);
    t = primeiro.toLocaleUpperCase('pt-BR') + t.slice(1);
    if (!/[.!?]$/.test(t)) t += '.';
    return t;
  }

  // ---------- Datas ----------
  // Relógio substituível (testes). Datas dos campos no formato AAAA-MM-DD.
  var relogio = { agora: function () { return new Date(); } };

  function diaUTC(iso8601) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso8601 || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function dataBR(iso8601) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso8601 || ''));
    return m ? m[3] + '/' + m[2] : '';
  }
  /* Dia de tratamento: o dia de início conta como D1. Data futura ou inválida -> ''. */
  function diaDesde(iso8601) {
    var ini = diaUTC(iso8601);
    if (ini === null) return '';
    var h = relogio.agora();
    var d = Math.round((Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) - ini) / 864e5) + 1;
    return d >= 1 ? String(d) : '';
  }

  // ---------- Campos ----------
  /*
   * Tipos de campo (meta em opcao.campos[nome]):
   *   texto | numero        -> valor digitado
   *   data                  -> AAAA-MM-DD, sai como DD/MM
   *   diaDe (de: 'campo')   -> calculado: dia de tratamento desde a data do campo "de"
   *   lista (frase, campos) -> várias entradas, cada uma montada com a sua frase
   *   textoLongo            -> igual a texto, mas a tela mostra uma caixa maior
   *   escolha (opcoes[])    -> botões dentro de uma lista; guarda o id, sai a frase da opção
   *   sugestoes: [...]      -> texto com sugestões prontas (a tela mostra uma lista ao digitar)
   *   soma (de: [campos])   -> calculado: soma dos campos (ex.: Glasgow = AO + RV + RM)
   *   juntar (de: [a, b], sep) -> calculado: valores lado a lado (ex.: PA = PAS "x" PAD); um vazio vira "__"
   *   pam (de: [pas, pad], manual {grupo, opcao, campo}) -> calculado: (PAS + 2 x PAD) / 3, arredondada;
   *                            se a caixa "manual" estiver marcada, usa o valor digitado nela
   *   soTela: true          -> o campo aparece na tela, mas não sai no texto (ex.: PAM manual)
   *   comum: true           -> o valor é do grupo, não da opção (não se perde ao trocar de opção)
   *   exige: true           -> se este campo estiver vazio, a frase inteira da opção some
   *   antesSe {campo,texto} -> troca o "antes" quando outro campo da mesma frase está preenchido
   *   lista: juntar (separador próprio), generoDe (campo escolha cuja opção tem fem: true ->
   *          concordância {o|a} da entrada pelo dispositivo), opcional (lista vazia some)
   *   opcional: true        -> vazio some do texto (em vez de "__"); "antes" vai antes do valor
   *                            e "depois" vai depois dele (ex.: unidade)
   */
  function acharEscolha(meta, id) {
    var ops = (meta && meta.opcoes) || [];
    for (var i = 0; i < ops.length; i++) if (ops[i].id === id) return ops[i];
    return null;
  }

  function numero(v) { return parseFloat(String(v == null ? '' : v).replace(',', '.')); }

  function textoCampo(meta, obter, nome, sexo, st) {
    if (meta.soTela) return '';
    var bruto = obter(nome);
    if (meta.tipo === 'juntar') {
      var vals = (meta.de || []).map(function (n) { return limpa(iso(obter(n) || '')); });
      if (!vals.some(Boolean)) return meta.opcional ? '' : MARCA;
      return (meta.antes ? iso(genero(meta.antes, sexo)) : '') +
        vals.map(function (v) { return v || MARCA; }).join(meta.sep || '') + (meta.depois ? iso(meta.depois) : '');
    }
    if (meta.tipo === 'pam') {
      var man = meta.manual, marcada = man && st && st.marc[man.grupo] && st.marc[man.grupo][man.opcao];
      if (marcada) {
        bruto = st.campos[man.grupo + '.' + man.opcao + '.' + man.campo];
      } else {
        var s = numero(obter((meta.de || [])[0])), d = numero(obter((meta.de || [])[1]));
        bruto = isNaN(s) || isNaN(d) ? '' : String(Math.round((s + 2 * d) / 3));
      }
    }
    if (meta.tipo === 'escolha') {
      var op = acharEscolha(meta, bruto);
      bruto = op ? genero(op.frase != null ? op.frase : op.rotulo, sexo) : '';
    }
    if (meta.tipo === 'soma') {
      var nums = (meta.de || []).map(function (n) { return numero(obter(n)); });
      bruto = nums.length && nums.every(function (x) { return !isNaN(x); })
        ? String(nums.reduce(function (a, b) { return a + b; }, 0)) : '';
    }
    if (meta.tipo === 'data') bruto = dataBR(bruto);
    else if (meta.tipo === 'diaDe') bruto = diaDesde(obter(meta.de));
    var v = limpa(iso(bruto || ''));
    if (!v) return meta.opcional ? '' : MARCA;
    var antes = meta.antes;
    if (meta.antesSe && limpa(iso(obter(meta.antesSe.campo) || ''))) antes = meta.antesSe.texto;
    return (antes ? iso(genero(antes, sexo)) : '') + v + (meta.depois ? iso(meta.depois) : '');
  }

  function preencher(frase, sexo, metas, obter, st, prefixo) {
    metas = metas || {};
    return iso(genero(frase, sexo)).replace(/\[([^\[\]]+)\]/g, function (_, nome) {
      var meta = metas[nome] || {};
      if (meta.tipo === 'lista') {
        var partes = entradas(st, prefixo + nome).map(function (e) {
          var sx = sexo;
          if (meta.generoDe) {
            var op = acharEscolha((meta.campos || {})[meta.generoDe], e[meta.generoDe]);
            sx = op && op.fem ? 'F' : 'M';
          }
          return limpa(preencher(meta.frase || '', sx, meta.campos, function (n) { return e[n]; }));
        }).filter(Boolean);
        if (!partes.length) return meta.opcional ? '' : MARCA;
        return meta.juntar ? partes.join(meta.juntar) : lista(partes);
      }
      return textoCampo(meta, obter, nome, sexo, st);
    });
  }

  /* Chave do valor de um campo no estado do item: "grupo.opção.campo" (ou "grupo.campo" se comum). */
  function chaveCampo(prefixo, nome, meta) {
    return (meta && meta.comum ? prefixo.replace(/[^.]*\.$/, '') : prefixo) + nome;
  }

  function render(frase, st, prefixo, sexo, metas) {
    metas = metas || {};
    var obter = function (n) { return st.campos[chaveCampo(prefixo, n, metas[n])]; };
    var falta = Object.keys(metas).some(function (n) { return metas[n].exige && !limpa(iso(obter(n) || '')); });
    if (falta) return '';
    return preencher(frase, sexo, metas, obter, st, prefixo);
  }

  /*
   * Frase de uma opção. Opção com "unir": cada campo vira um pedaço; os vazios somem.
   * "abre": texto posto antes dos pedaços (só se houver algum), ex.: "SSVV: ".
   */
  function textoOpcao(g, o, st, sexo) {
    var pref = g.id + '.' + o.id + '.';
    if (o.unir) {
      var juntos = camposDaFrase(o.frase).map(function (n) {
        return limpa(render('[' + n + ']', st, pref, sexo, o.campos));
      }).filter(Boolean).join(o.unir);
      return juntos && o.abre ? iso(o.abre) + juntos : juntos;
    }
    return limpa(render(o.frase, st, pref, sexo, o.campos));
  }

  function entradas(st, chave) {
    var l = st.listas && st.listas[chave];
    return l && l.length ? l : [{}];
  }

  // ---------- Estado ----------
  function estadoVazio() { return { livre: null, omitido: false, sel: {}, marc: {}, campos: {}, listas: {} }; }

  /* Estado ao abrir: item com omitidoPadrao (ex.: GU no exame físico) já vem omitido. */
  function estadoInicial(item) {
    var s = estadoVazio();
    if (item && item.omitidoPadrao) s.omitido = true;
    return s;
  }

  function copiaEstado(s) {
    s = s || estadoVazio();
    var marc = {};
    for (var g in s.marc) marc[g] = Object.assign({}, s.marc[g]);
    return { livre: s.livre, omitido: s.omitido, sel: Object.assign({}, s.sel), marc: marc, campos: s.campos, listas: s.listas || {} };
  }

  function padraoDe(g) {
    var ops = g.opcoes || [];
    for (var i = 0; i < ops.length; i++) if (ops[i].padrao) return ops[i];
    return ops[0] || null;
  }

  function selDe(g, st) {
    var ops = g.opcoes || [], id = st.sel[g.id];
    for (var i = 0; i < ops.length; i++) if (ops[i].id === id) return ops[i];
    return padraoDe(g);
  }

  function marcado(g, st, cx) {
    var v = st.marc[g.id] && st.marc[g.id][cx.id];
    return v === undefined ? !!cx.padrao : !!v;
  }

  /* Campo opcional preenchido (ex.: aspecto) tira a opção do padrão. */
  function opcionalPreenchido(g, o, st) {
    var c = o && o.campos;
    if (!c) return false;
    var pref = g.id + '.' + o.id + '.';
    return Object.keys(c).some(function (n) {
      if (!c[n].opcional) return false;
      if (c[n].tipo === 'lista') {
        return entradas(st, pref + n).some(function (e) {
          return Object.keys(e).some(function (k) { return limpa(iso(e[k] || '')); });
        });
      }
      return limpa(iso(st.campos[chaveCampo(pref, n, c[n])] || ''));
    });
  }

  function grupoPadrao(g, st) {
    if ((g.opcoes || []).length) {
      var o = selDe(g, st);
      if (o !== padraoDe(g) || opcionalPreenchido(g, o, st)) return false;
    }
    return (g.caixas || []).every(function (cx) {
      var on = marcado(g, st, cx);
      return on === !!cx.padrao && !(on && opcionalPreenchido(g, cx, st));
    });
  }

  /* Grupo com mostrarSe { grupo, opcao } só existe quando aquele outro grupo está nessa opção. */
  function grupoVisivel(item, g, st) {
    var c = g.mostrarSe;
    if (!c) return true;
    var ref = acharGrupo(item, c.grupo);
    var o = ref && selDe(ref, st);
    return !!o && o.id === c.opcao;
  }

  function gruposVisiveis(item, st) {
    return item.grupos.filter(function (g) { return grupoVisivel(item, g, st); });
  }

  function gruposPadrao(item, st) {
    return gruposVisiveis(item, st).every(function (g) { return grupoPadrao(g, st); });
  }

  function itemPadrao(item, st) { return st.livre === null && gruposPadrao(item, st); }

  // ---------- Regras ----------
  function acharItem(m, id) {
    for (var i = 0; i < m.itens.length; i++) if (m.itens[i].id === id) return m.itens[i];
    return null;
  }
  function acharGrupo(item, id) {
    if (!item) return null;
    for (var i = 0; i < item.grupos.length; i++) if (item.grupos[i].id === id) return item.grupos[i];
    return null;
  }
  function acharOpcao(g, id) {
    if (!g) return null;
    var todas = (g.opcoes || []).concat(g.caixas || []);
    for (var i = 0; i < todas.length; i++) if (todas[i].id === id) return todas[i];
    return null;
  }

  function regraValida(m, r) {
    if (!r || !r.se || !r.entao) return false;
    var se = r.se, en = r.entao;
    if (se.tipo === 'naoPadrao' && !acharItem(m, se.item)) return false;
    if (se.tipo === 'opcao' && !acharOpcao(acharGrupo(acharItem(m, se.item), se.grupo), se.opcao)) return false;
    if (['sintoma', 'gravidade', 'naoPadrao', 'opcao'].indexOf(se.tipo) < 0) return false;
    if (!acharItem(m, en.item)) return false;
    if (en.tipo === 'trocar') return !!acharOpcao(acharGrupo(acharItem(m, en.item), en.grupo), en.opcao);
    return en.tipo === 'ocultar' || en.tipo === 'ocultarPadrao';
  }

  function itemAtivo(st) { return !st.omitido && st.livre === null; }

  function condicao(m, se, estados) {
    if (se.tipo === 'sintoma' || se.tipo === 'gravidade') {
      var flag = se.tipo;
      return m.itens.some(function (it) {
        var st = estados[it.id];
        if (!itemAtivo(st)) return false;
        return gruposVisiveis(it, st).some(function (g) {
          var o = selDe(g, st);
          if (o && o[flag]) return true;
          return (g.caixas || []).some(function (cx) { return cx[flag] && marcado(g, st, cx); });
        });
      });
    }
    var item = acharItem(m, se.item);
    var st = estados[se.item];
    if (!item || !st) return false;
    if (se.tipo === 'naoPadrao') return !st.omitido && !itemPadrao(item, st);
    if (se.tipo === 'opcao') {
      if (!itemAtivo(st)) return false;
      var g = acharGrupo(item, se.grupo);
      if (!g) return false;
      var o = selDe(g, st);
      if (o && o.id === se.opcao) return true;
      return (g.caixas || []).some(function (cx) { return cx.id === se.opcao && marcado(g, st, cx); });
    }
    return false;
  }

  /*
   * Passo 1 do motor: aplica as regras.
   * 1a) trocas (condição avaliada no estado escolhido pelo usuário);
   * 1b) ocultações (condição avaliada no estado já com as trocas).
   */
  function aplicarRegras(m, estadosUsuario) {
    var usuario = {}, efetivo = {};
    m.itens.forEach(function (it) {
      usuario[it.id] = estadosUsuario[it.id] || estadoInicial(it);
      efetivo[it.id] = copiaEstado(usuario[it.id]);
    });
    var regras = (m.regras || []).filter(function (r) { return r.ativa !== false && regraValida(m, r); });
    var trocados = {}, ocultos = {};

    regras.forEach(function (r) {
      if (r.entao.tipo !== 'trocar' || !condicao(m, r.se, usuario)) return;
      var ef = efetivo[r.entao.item];
      var g = acharGrupo(acharItem(m, r.entao.item), r.entao.grupo);
      ef.livre = null; ef.omitido = false;
      if ((g.caixas || []).some(function (cx) { return cx.id === r.entao.opcao; })) {
        ef.marc[g.id] = ef.marc[g.id] || {};
        ef.marc[g.id][r.entao.opcao] = true;
      } else {
        ef.sel[g.id] = r.entao.opcao;
      }
      (trocados[r.entao.item] = trocados[r.entao.item] || []).push(r.id);
    });

    regras.forEach(function (r) {
      if (r.entao.tipo === 'trocar' || !condicao(m, r.se, efetivo)) return;
      var item = acharItem(m, r.entao.item), ef = efetivo[item.id];
      if (r.entao.tipo === 'ocultar' || itemPadrao(item, ef)) {
        (ocultos[item.id] = ocultos[item.id] || []).push(r.id);
      }
    });
    return { efetivo: efetivo, trocados: trocados, ocultos: ocultos };
  }

  // ---------- Passos 2 a 5: frases ----------
  function textoGrupo(g, st, sexo) {
    var partes = [];
    if ((g.opcoes || []).length) {
      var t = textoOpcao(g, selDe(g, st), st, sexo);
      if (t) partes.push(t);
    }
    if ((g.caixas || []).length) {
      var marcadas = g.caixas
        .filter(function (cx) { return marcado(g, st, cx); })
        .map(function (cx) { return limpa(render(cx.frase, st, g.id + '.' + cx.id + '.', sexo, cx.campos)); })
        .filter(Boolean);
      if (marcadas.length) {
        var sepCx = g.juntar === 'virgula' ? ', ' : g.juntar;
        partes.push(iso(genero(g.prefixo || '', sexo)) + (sepCx ? marcadas.join(sepCx) : lista(marcadas)));
      } else if (g.vazio) {
        var v = limpa(render(g.vazio, st, g.id + '.vazio.', sexo));
        if (v) partes.push(v);
      }
    }
    return partes.join(', ');
  }

  function textoItem(item, st, sexo) {
    if (st.livre !== null) {
      var livre = limpa(iso(st.livre));
      return finaliza(livre || MARCA);
    }
    if (item.fraseQuandoPadrao && gruposPadrao(item, st)) {
      return finaliza(render(item.fraseQuandoPadrao, st, 'item.', sexo));
    }
    /*
     * Grupos com "junto" (texto) continuam a frase do grupo anterior, ligados por esse texto.
     * Um grupo com fraseQuandoPadrao abre um bloco (até o próximo grupo com fraseQuandoPadrao ou
     * o fim da cadeia); se o bloco todo está no padrão, sai só essa frase (ex.: "CHAAA").
     * Grupo "obrigatorio" vazio apaga a cadeia inteira.
     */
    var gs = gruposVisiveis(item, st), partes = [];
    for (var i = 0; i < gs.length; i++) {
      var j = i + 1;
      while (j < gs.length && gs[j].junto != null) j++;
      var cadeia = gs.slice(i, j);
      i = j - 1;
      var t = '', falta = false, k = 0;
      while (k < cadeia.length) {
        var fim = k + 1;
        if (cadeia[k].fraseQuandoPadrao) {
          while (fim < cadeia.length && !cadeia[fim].fraseQuandoPadrao) fim++;
        }
        var bloco = cadeia.slice(k, fim), pecas;
        if (cadeia[k].fraseQuandoPadrao && bloco.every(function (g) { return grupoPadrao(g, st); })) {
          pecas = [{ g: cadeia[k], t: limpa(render(cadeia[k].fraseQuandoPadrao, st, cadeia[k].id + '.padrao.', sexo)) }];
        } else {
          pecas = bloco.map(function (g) { return { g: g, t: textoGrupo(g, st, sexo) }; });
        }
        pecas.forEach(function (p) {
          if (!p.t) { if (p.g.obrigatorio) falta = true; return; }
          t = t ? t + iso(p.g.junto || '') + p.t : p.t;
        });
        k = fim;
      }
      if (t && !falta) partes.push(t);
    }
    if (!partes.length) return '';
    var sep = item.sep == null ? ', ' : item.sep;
    if (sep === 'lista') return finaliza(lista(partes));
    if (sep.trim() === '.') return partes.map(finaliza).join(' ');
    return finaliza(partes.join(sep));
  }

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /*
   * Gera o parágrafo.
   * Retorna { texto (para copiar), html (para a tela), efetivo, ocultos, trocados, partes }.
   */
  function gerar(modelo, estados, sexo) {
    var r = aplicarRegras(modelo, estados || {});
    var partes = [];
    modelo.itens.forEach(function (it) {
      if (r.ocultos[it.id]) return;
      var st = r.efetivo[it.id];
      if (st.omitido) return;
      var t = textoItem(it, st, sexo);
      if (!t) return;
      var p = { item: it.id, titulo: it.titulo, texto: t, alterado: !itemPadrao(it, st), antes: ' ' };
      // item "continua": continua a frase do item anterior (", acompanhado.")
      var ant = partes[partes.length - 1];
      if (it.continua && ant) {
        ant.texto = ant.texto.replace(/\.$/, '');
        if (!/^.\p{Lu}/u.test(t)) p.texto = t.charAt(0).toLocaleLowerCase('pt-BR') + t.slice(1);
        p.antes = ', ';
      }
      partes.push(p);
    });
    if (modelo.linhas) return gerarLinhas(partes, r);
    var bruto = partes.map(function (p, i) { return (i ? p.antes : '') + p.texto; }).join('');
    // Passo 6: saída final só com ISO-8859-1, parágrafo único
    var texto = limpa(iso(bruto.split(MARCA).join('__')));
    var html = partes.map(function (p, i) {
      var h = escHtml(p.texto).split(MARCA).join('<span class="vazio">__</span>');
      return (i ? p.antes : '') + (p.alterado ? '<mark class="alt">' + h + '</mark>' : '<span>' + h + '</span>');
    }).join('');
    return { texto: texto, html: html, efetivo: r.efetivo, ocultos: r.ocultos, trocados: r.trocados, partes: partes };
  }

  /* Modelo com "linhas" (exame físico): uma linha por item, "- TÍTULO: texto". */
  function gerarLinhas(partes, r) {
    var texto = partes.map(function (p) {
      return limpa(iso(('- ' + (p.titulo ? p.titulo + ': ' : '') + p.texto).split(MARCA).join('__')));
    }).join('\n');
    var html = partes.map(function (p) {
      var h = escHtml(p.texto).split(MARCA).join('<span class="vazio">__</span>');
      h = p.alterado ? '<mark class="alt">' + h + '</mark>' : '<span>' + h + '</span>';
      return '<div class="linha">- ' + (p.titulo ? escHtml(p.titulo) + ': ' : '') + h + '</div>';
    }).join('');
    return { texto: texto, html: html, efetivo: r.efetivo, ocultos: r.ocultos, trocados: r.trocados, partes: partes };
  }

  global.Motor = {
    MARCA: MARCA,
    iso: iso,
    genero: genero,
    camposDaFrase: camposDaFrase,
    relogio: relogio,
    diaDesde: diaDesde,
    entradas: entradas,
    estadoVazio: estadoVazio,
    estadoInicial: estadoInicial,
    chaveCampo: chaveCampo,
    acharEscolha: acharEscolha,
    padraoDe: padraoDe,
    selDe: selDe,
    marcado: marcado,
    itemPadrao: itemPadrao,
    grupoVisivel: grupoVisivel,
    textoItem: textoItem,
    regraValida: regraValida,
    acharItem: acharItem,
    acharGrupo: acharGrupo,
    acharOpcao: acharOpcao,
    gerar: gerar
  };
})(typeof window !== 'undefined' ? window : globalThis);
