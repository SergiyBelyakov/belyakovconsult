---
title: "O que é o Qlik Sense: o modelo associativo e quando o escolher"
description: "O que é o Qlik Sense e o Qlik Cloud: modelo associativo (verde, branco, cinzento), script de carga e QVD, modelo de dados e quando o escolher."
date: 2026-12-12
services: [business-intelligence, data-architecture]
tags: [Qlik, Qlik Sense, Qlik Cloud, modelo associativo, QVD, script de carga, BI, escolha de plataforma de BI]
promo:
  hook: "O que diz o cinzento?"
  tag: "Qlik Sense: o que é e quando escolher"
  cta: "O seu dashboard mostra o que falta nos dados?"
---

O Qlik Sense é uma plataforma de BI em que selecionar qualquer valor mostra logo o que está relacionado com ele nos dados e o que não está. Outras ferramentas filtram e escondem o resto. O Qlik filtra e mostra o resto a cinzento, e muitas vezes é o cinzento que responde à pergunta.

Uma situação típica: um gestor seleciona uma região e vê as vendas. Mas a pergunta era outra: que produtos esta região não vendeu de todo. Num dashboard comum esses produtos simplesmente desaparecem. No [Qlik](/pt/glossary/qlik/) ficam na lista a cinzento escuro. Abaixo explico como isto funciona, de que é feito o Qlik em 2026, como construir uma aplicação sem surpresas e quando o Qlik é melhor escolha do que o [Power BI](/pt/glossary/power-bi/) ou o [Tableau](/pt/glossary/tableau/).

## O que é o Qlik hoje

O Qlik é uma empresa e uma família de produtos. Quando se diz «Qlik», normalmente fala-se de análise:

| Produto | Para que serve |
|---|---|
| Qlik Cloud Analytics | análise na nuvem: aplicações, dashboards, relatórios, assistente de IA |
| Qlik Sense Enterprise on Windows | o mesmo Qlik Sense nos seus próprios servidores |
| QlikView | o produto mais antigo: ainda tem versões suportadas, mas o novo desenvolvimento vai para o Qlik Sense e o Qlik Cloud |
| Qlik Talend Cloud | integração e qualidade de dados: o Qlik comprou a Talend em 2023 |

Se usa QlikView, não é uma emergência, mas convém ter um plano de migração: o Qlik publica com antecedência a data de fim de suporte de cada versão.

## O modelo associativo: verde, branco, cinzento

O coração do Qlik é o motor associativo. Mantém os dados em memória e conhece todas as ligações entre valores. Quando seleciona um valor, cada lista da folha mostra um de quatro estados:

- **verde**: o valor selecionado;
- **branco**: possível, relacionado com a seleção;
- **cinzento claro**: alternativo, no mesmo campo, pode selecioná-lo em vez do atual;
- **cinzento escuro**: excluído, não há nenhum registo para ele na seleção atual.

<figure class="bc-qlik"><svg viewBox="0 0 520 456" role="img" aria-label="Modelo associativo do Qlik: o utilizador seleciona a região Sul e todas as listas mostram logo o verde selecionado, o branco possível, o cinzento claro alternativo e o cinzento escuro excluído" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes qa{0%,22%{opacity:0}30%,92%{opacity:1}100%{opacity:0}}.qa{animation:qa 7s ease-in-out infinite}@keyframes qc{0%,12%{opacity:0;transform:scale(.4)}20%{opacity:1;transform:scale(1)}30%,100%{opacity:0;transform:scale(1.8)}}.qc{transform-box:fill-box;transform-origin:center;animation:qc 7s ease-out infinite}}</style><text x="14" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Região</text><rect x="10" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Norte</text><g class="qa"><rect x="10" y="46" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Norte</text></g><rect x="10" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Centro</text><g class="qa"><rect x="10" y="98" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Centro</text></g><rect x="10" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Sul</text><g class="qa"><rect x="10" y="150" width="160" height="44" rx="5" fill="#3FB950"/><text x="24" y="178" fill="#06130A" font-size="18" font-weight="600" text-anchor="start">Sul</text><path d="M140 172 l6 6 l12 -12" stroke="#06130A" stroke-width="3" fill="none"/></g><rect x="10" y="202" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Oeste</text><g class="qa"><rect x="10" y="202" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Oeste</text></g><text x="184" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Produto</text><rect x="180" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Portáteis</text><g class="qa"><rect x="180" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Portáteis</text></g><rect x="180" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Telemóveis</text><g class="qa"><rect x="180" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Telemóveis</text></g><rect x="180" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Tablets</text><g class="qa"><rect x="180" y="150" width="160" height="44" rx="5" fill="#5A6270"/><text x="194" y="178" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">Tablets</text></g><rect x="180" y="202" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Acessórios</text><g class="qa"><rect x="180" y="202" width="160" height="44" rx="5" fill="#5A6270"/><text x="194" y="230" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">Acessórios</text></g><text x="354" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Ano</text><rect x="350" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2024</text><g class="qa"><rect x="350" y="46" width="160" height="44" rx="5" fill="#5A6270"/><text x="364" y="74" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">2024</text></g><rect x="350" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2025</text><g class="qa"><rect x="350" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2025</text></g><rect x="350" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2026</text><g class="qa"><rect x="350" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2026</text></g><circle class="qc" cx="106" cy="172.0" r="15" fill="none" stroke="#D90429" stroke-width="3"/><rect x="10" y="270" width="22" height="22" rx="4" fill="#3FB950" stroke="#2A3038"/><text x="42" y="287" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Selecionado</text><rect x="265" y="270" width="22" height="22" rx="4" fill="#F4F6F8" stroke="#2A3038"/><text x="297" y="287" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Possível</text><rect x="10" y="304" width="22" height="22" rx="4" fill="#B9BFC8" stroke="#2A3038"/><text x="42" y="321" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Alternativo</text><rect x="265" y="304" width="22" height="22" rx="4" fill="#5A6270" stroke="#2A3038"/><text x="297" y="321" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Excluído</text><rect x="10" y="350" width="500" height="96" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-opacity=".55"/><text x="26" y="380" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="start">Os valores a cinzento escuro também são resposta:</text><text x="26" y="408" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">o Sul não vendeu tablets nem acessórios</text><text x="26" y="432" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">e não teve vendas em 2024.</text></svg><figcaption>Exemplo fictício. Um clique numa região e cada lista mostra quatro estados: o que está selecionado, o que está relacionado, o que pode escolher em alternativa e o que não existe nesta seleção.</figcaption></figure>

Para um analista, é uma forma de encontrar lacunas: clientes sem encomendas, produtos sem vendas numa região, faturas sem contrato. Um filtro comum não mostra isto, porque o vazio simplesmente desaparece.

## O script de carga e o QVD

No Qlik, os dados chegam à aplicação através do **script de carga**. É uma sequência de comandos: ligar, selecionar, renomear, juntar, guardar. Um script pode ser simples ou fazer o trabalho de todo um processo de ETL.

O formato **QVD** tem um papel importante: o ficheiro próprio do Qlik, a partir do qual as tabelas carregam muito depressa. Uma boa prática é manter várias camadas:

1. um script extrai os dados em bruto das fontes para QVD tal como estão;
2. um segundo script limpa-os: chaves, tipos, tabelas de referência, histórico de alterações;
3. a aplicação lê tabelas prontas e constrói o modelo.

<figure class="bc-qlik"><svg viewBox="0 0 520 636" role="img" aria-label="O caminho dos dados no Qlik: fontes, script de carga, camada QVD em bruto, camada QVD limpa, modelo da aplicação em estrela e folhas" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes qf{to{stroke-dashoffset:-22}}.qf{animation:qf 1s linear infinite}@keyframes qp{0%,100%{opacity:.35}50%{opacity:1}}.qp{animation:qp 2.4s ease-in-out infinite}}</style><rect x="96" y="20" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="53" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Fontes</text><text x="116" y="80" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">ERP, CRM, Excel, armazém</text><path class="qf" d="M303 100 V130" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="115.0" r="5" fill="#E2B85C" style="animation-delay:0.0s"/><rect x="96" y="132" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="165" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">QVD: em bruto</text><text x="116" y="192" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">script 1 extrai tal como está</text><path class="qf" d="M303 212 V242" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="227.0" r="5" fill="#E2B85C" style="animation-delay:0.4s"/><rect x="96" y="244" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="277" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">QVD: limpo</text><text x="116" y="304" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">script 2: chaves, tipos, tabelas</text><path class="qf" d="M303 324 V354" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="339.0" r="5" fill="#E2B85C" style="animation-delay:0.8s"/><rect x="96" y="356" width="414" height="78" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-opacity="1" stroke-width="2"/><text x="116" y="389" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Modelo da aplicação</text><text x="116" y="416" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">estrela, uma chave por ligação</text><path class="qf" d="M303 436 V466" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="451.0" r="5" fill="#E2B85C" style="animation-delay:1.2s"/><rect x="96" y="468" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="501" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Folhas</text><text x="116" y="528" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">gráficos e seleção associativa</text><path d="M78 132 H66 V434 H78" stroke="#8A93A1" stroke-width="2" fill="none"/><text x="50" y="283.0" fill="#8A93A1" font-size="16" font-weight="600" text-anchor="middle" transform="rotate(-90 50 283.0)">script de carga</text><rect x="10" y="570" width="242" height="56" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-opacity=".7"/><path d="M24 588 l20 20 M44 588 l-20 20" stroke="#D90429" stroke-width="3"/><text x="54" y="604" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="start">Chaves sintéticas $Syn</text><rect x="268" y="570" width="242" height="56" rx="6" fill="rgba(63,185,80,0.10)" stroke="#3FB950" stroke-opacity=".7"/><path d="M282 598 l8 8 l16 -16" stroke="#3FB950" stroke-width="3" fill="none"/><text x="314" y="595" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="start">Verificar no</text><text x="314" y="615" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="start">visualizador do modelo</text></svg><figcaption>Uma aplicação Qlik típica. O script de carga reúne os dados em camadas QVD e a aplicação lê tabelas já limpas. Chaves sintéticas no visualizador do modelo de dados indicam que as ligações devem ser refeitas.</figcaption></figure>

Assim, cada aplicação não consulta o sistema de origem separadamente, e as atualizações podem ser incrementais: ler só os registos novos.

## Modelo de dados: estrela e nenhuma chave sintética

O Qlik liga as tabelas sozinho pelos campos com o **mesmo nome**. Isto é cómodo e perigoso ao mesmo tempo. Se duas tabelas partilham dois campos, o Qlik cria uma chave sintética ($Syn). Se as ligações formam um ciclo, surge uma referência circular, e o Qlik quebra-a sozinho, nem sempre onde precisa.

Regras que ajudam:

- um modelo em [estrela](/pt/glossary/star-schema/): uma tabela de factos com as tabelas de referência à volta, como noutras plataformas de BI;
- um campo partilhado por ligação, renomear os restantes;
- juntar várias tabelas de factos numa só ou ligá-las por uma tabela de ligação (link table);
- após cada carga, ver o visualizador do modelo de dados: não deve haver chaves sintéticas nem ciclos.

Mais sobre o esquema e porque funciona: [esquema em estrela](/pt/insights/star-schema/).

## Cálculos: itens mestre e análise de conjuntos

**Itens mestre (master items).** Dimensões e medidas guardadas na biblioteca da aplicação com nome, descrição e formato. Os autores das folhas usam-nas daí em vez de escrever de novo a fórmula da margem. É o mesmo princípio do [modelo semântico](/pt/insights/semantic-model-step-by-step/): uma definição por medida.

**Análise de conjuntos (set analysis).** Uma forma de calcular uma medida para outro conjunto de dados que não a seleção atual. Por exemplo, as vendas do ano anterior ao lado do ano atual:

`Sum({<Ano = {2025}>} Valor)`

A fórmula ignora o ano selecionado e usa 2025. Os conjuntos são poderosos, mas facilmente ficam ilegíveis. Guarde-os em itens mestre com uma explicação.

## Como construir uma aplicação fiável

1. **Perguntas e utilizadores.** Escreva 3 a 5 perguntas a que a aplicação responde e quem a vai usar.
2. **Camadas QVD.** Dados em bruto, dados limpos, aplicação. Nenhuma consulta direta das folhas ao sistema de origem.
3. **Modelo em estrela.** Uma chave por ligação, sem chaves sintéticas nem ciclos.
4. **Itens mestre.** Todas as medidas na biblioteca com descrição. Fórmulas nas folhas só como exceção.
5. **Segurança no script.** O Section Access restringe linhas e campos para cada utilizador. A lógica é a mesma do artigo sobre [segurança ao nível das linhas](/pt/insights/row-level-security/). Teste-o com uma conta de acesso restrito: um erro no Section Access pode bloquear a aplicação até para o autor.
6. **Atualização.** Um calendário de atualização ajustado ao negócio, cargas incrementais para tabelas grandes.
7. **Reconciliação.** Confira 3 a 5 números-chave com relatórios assinados ou com a fonte antes de publicar.

## Quando escolher o Qlik

Vale a pena considerar o Qlik se:

- os utilizadores precisam de explorar os dados livremente, não só ler relatórios prontos;
- precisa de ver não só «o que existe», mas também «o que falta»;
- grande parte da preparação de dados já é feita em scripts, e a equipa conhece-os;
- a empresa já tem Qlik e pessoas com experiência.

O Power BI é normalmente a escolha mais simples se a empresa vive no Microsoft 365, precisa de um modelo semântico para muitos relatórios e dá importância ao custo das licenças para muitos utilizadores. O Tableau é mais forte na visualização detalhada. A comparação em dez critérios está no artigo [que plataforma de BI escolher](/pt/insights/which-bi-platform-to-choose/).

## Erros comuns

- Um modelo com chaves sintéticas que «obviamente funciona na mesma».
- Cada aplicação lê diretamente o sistema de origem em vez de uma camada QVD.
- Fórmulas de margem em cada folha em vez de itens mestre.
- Expressões longas de análise de conjuntos sem explicação, que só o autor entende.
- Section Access nunca testado como utilizador.
- Um dashboard igual ao de qualquer outra ferramenta, sem listas nem seleções: o modelo associativo fica por usar.

## Lista de verificação

- As perguntas e os utilizadores da aplicação estão escritos.
- Os dados passam por camadas QVD, as tabelas grandes atualizam-se de forma incremental.
- Modelo em estrela, sem chaves sintéticas nem referências circulares.
- Medidas em itens mestre com nome, descrição e formato.
- Análise de conjuntos explicada e guardada em itens mestre.
- Section Access testado com um utilizador de acesso restrito.
- Números-chave reconciliados com a fonte.

## Por onde começar

Se já tem Qlik, abra o visualizador do modelo de dados da sua aplicação principal. Chaves sintéticas ou referências circulares aí são a explicação mais rápida para totais «estranhos».

Posso ajudar a pôr ordem nas aplicações Qlik ou a escolher uma plataforma: [business intelligence](/pt/business-intelligence/), [arquitetura de dados](/pt/data-architecture/).

O seu dashboard mostra o que falta nos dados?
