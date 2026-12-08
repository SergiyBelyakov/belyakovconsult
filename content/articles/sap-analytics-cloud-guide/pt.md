---
title: "O que é o SAP Analytics Cloud: para que serve e quando faz sentido"
description: "O SAP Analytics Cloud explicado: BI, planeamento e previsão num serviço SAP. Ligação direta ou importação, licenças e quando escolher o SAC."
date: 2026-12-10
services: [business-intelligence, financial-analytics, data-architecture]
tags: [SAP Analytics Cloud, SAP, BI, planeamento, orçamento, Datasphere, Joule, escolha de plataforma BI]
promo:
  hook: "Plano e real no mesmo modelo?"
  tag: "SAP Analytics Cloud explicado"
  cta: "Onde vive o seu orçamento: no SAP ou no Excel?"
---

O [SAP Analytics Cloud](/pt/glossary/sap-analytics-cloud/) (SAC) é o serviço cloud da SAP onde relatórios, planeamento e análise preditiva funcionam sobre o mesmo modelo de dados. A sua força não está nos gráficos. Está em que o orçamento, o real e o relatório deixam de se dispersar por uma dúzia de ficheiros.

A pergunta que mais ouço: "Usamos SAP e propõem-nos o SAC. É melhor do que o Power BI e precisamos dele?" Abaixo, uma resposta direta: o que o SAC inclui, como se liga aos dados, onde é forte e quando outra ferramenta serve melhor. A comparação geral das plataformas está noutro artigo: [que plataforma BI escolher](/pt/insights/which-bi-platform-to-choose/).

## O que é o SAP Analytics Cloud

O SAC junta três tarefas que outras organizações resolvem com ferramentas diferentes:

- **BI e dashboards.** Stories, aplicações analíticas, relatórios de gestão e consulta em dispositivos móveis.
- **Planeamento.** Orçamentos, previsões, versões e cenários, distribuições, aprovações, comentários aos números. É aqui que o SAC é mais forte.
- **Análise preditiva e IA.** Previsões automáticas de séries temporais, análise de fatores e o assistente Joule, que responde a perguntas em linguagem natural e ajuda a construir relatórios.

A SAP posiciona hoje o SAC como a camada de análise e planeamento do [SAP Business Data Cloud](https://www.sap.com/products/data-cloud/cloud-analytics.html). Ou seja, já não é um produto isolado de "dashboards bonitos", mas a interface para os dados SAP: S/4HANA, BW/4HANA e SAP Datasphere.

<figure class="bc-sac"><svg viewBox="0 0 520 560" role="img" aria-label="SAP Analytics Cloud: BI, planeamento e previsão sobre o mesmo modelo; a ligação direta mantém os dados na origem, a importação copia-os para o SAC" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes saF{to{stroke-dashoffset:-24}}.saf{animation:saF 1.1s linear infinite}@keyframes saP{0%{offset-distance:0%;opacity:0}10%{opacity:1}90%{opacity:1}100%{offset-distance:100%;opacity:0}}@keyframes saH{0%,100%{opacity:.25}33%{opacity:1}66%{opacity:.25}}.sah{animation:saH 6s ease-in-out infinite}}@media (prefers-reduced-motion:no-preference){.sap{opacity:1}}</style><rect x="10" y="20" width="156" height="70" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sah" x="10" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:0s;opacity:0"/><text x="88" y="42" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">BI</text><text x="88" y="64" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">e dashboards</text><path class="saf" d="M88 90 L88 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="182" y="20" width="156" height="70" rx="6" fill="rgba(226,184,92,0.08)" stroke="#E2B85C" stroke-width="1.6"/><rect class="sah" x="182" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:2s;opacity:0"/><text x="260" y="56" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Planeamento</text><path class="saf" d="M260 90 L260 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="354" y="20" width="156" height="70" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sah" x="354" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:4s;opacity:0"/><text x="432" y="42" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Previsão,</text><text x="432" y="64" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Joule</text><path class="saf" d="M432 90 L432 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="60" y="170" width="400" height="70" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2.2"/><text x="260" y="213" fill="#F4F6F8" font-size="22" font-weight="700" text-anchor="middle">Modelo SAC</text><rect x="10" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="65" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">S/4HANA</text><path class="saf" d="M65 400 L170 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M65 400 L170 240');animation:saP 2.2s linear infinite;animation-delay:0.0s;opacity:0" class="sap"/><rect x="140" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="195" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">BW/4HANA</text><path class="saf" d="M195 400 L230 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M195 400 L230 240');animation:saP 2.5s linear infinite;animation-delay:0.4s;opacity:0" class="sap"/><rect x="270" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="325" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Datasphere</text><path class="saf" d="M325 400 L290 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M325 400 L290 240');animation:saP 2.8000000000000003s linear infinite;animation-delay:0.8s;opacity:0" class="sap"/><rect x="400" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="455" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Excel, SQL</text><path class="saf" d="M455 400 L350 240" stroke="#E2B85C" stroke-width="2" stroke-dasharray="3 7" fill="none"/><circle r="5" fill="#E2B85C" style="offset-path:path('M455 400 L350 240');animation:saP 3.1s linear infinite;animation-delay:1.2000000000000002s;opacity:0" class="sap"/><line x1="30" y1="500" x2="80" y2="500" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5"/><text x="92" y="506" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">direta: dados ficam na origem</text><line x1="30" y1="534" x2="80" y2="534" stroke="#E2B85C" stroke-width="2" stroke-dasharray="3 7"/><text x="92" y="540" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">importação: cópia no SAC</text><circle cx="65" cy="392" r="6" fill="#D90429"/></svg><figcaption>Esquema simplificado. As ligações disponíveis dependem da origem: alguns sistemas suportam ligação direta e importação.</figcaption></figure>

## Ligação direta ou importação

Quase tudo depende desta escolha: velocidade, segurança, o que o modelo consegue fazer.

**Ligação direta (live).** O SAC envia a consulta à origem e os dados ficam lá: no S/4HANA, BW/4HANA, HANA ou Datasphere. As permissões da origem aplicam-se também no SAC. Serve para dados que não podem ser copiados para a cloud e para modelos já construídos no BW ou no Datasphere.

**Importação.** Os dados são copiados para um modelo do SAC segundo um calendário. É assim que entram Excel, bases SQL e serviços cloud. Um modelo importado permite mais transformações e funcionalidades de planeamento, mas é mais uma cópia dos dados cuja atualidade é preciso vigiar.

Regra prática: dados SAP que já têm modelo no BW ou no Datasphere leem-se em ligação direta; para planeamento e origens não SAP use importação ou planeamento sobre o Datasphere (Seamless Planning, em que os dados do plano ficam no Datasphere e o SAC é a interface). Confirme na documentação da SAP o que o seu tipo de ligação suporta: as capacidades variam conforme a origem.

## Planeamento: a principal razão para escolher o SAC

A maioria das plataformas BI mostra dados. O SAC permite alterá-los: introduzir o plano, distribuir o orçamento pela estrutura, comparar versões, aprovar.

<figure class="bc-sac"><svg viewBox="0 0 520 470" role="img" aria-label="Ciclo de planeamento no SAP Analytics Cloud: real, previsão, versões e cenários, aprovação, plano aprovado e de novo o real" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes scO{from{offset-distance:0%}to{offset-distance:100%}}.sco{animation:scO 10s linear infinite}@keyframes scF{to{stroke-dashoffset:-30}}.scf{animation:scF 1.4s linear infinite}@keyframes scH0{0%,0%{opacity:0}3%,17%{opacity:1}20%,100%{opacity:0}}.sch0{animation:scH0 10s linear infinite}@keyframes scH1{0%,20%{opacity:0}23%,37%{opacity:1}40%,100%{opacity:0}}.sch1{animation:scH1 10s linear infinite}@keyframes scH2{0%,40%{opacity:0}43%,57%{opacity:1}60%,100%{opacity:0}}.sch2{animation:scH2 10s linear infinite}@keyframes scH3{0%,60%{opacity:0}63%,77%{opacity:1}80%,100%{opacity:0}}.sch3{animation:scH3 10s linear infinite}@keyframes scH4{0%,80%{opacity:0}83%,97%{opacity:1}100%,100%{opacity:0}}.sch4{animation:scH4 10s linear infinite}}.sco{display:none}@media (prefers-reduced-motion:no-preference){.sco{display:inline}}</style><path class="scf" d="M260 52 A184 184 0 1 1 259.99 52" fill="none" stroke="#E2B85C" stroke-opacity=".7" stroke-width="2" stroke-dasharray="10 6"/><rect x="162" y="28" width="196" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch0" x="162" y="28" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="260" y="58" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Real do ERP</text><rect x="318" y="155" width="196" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch1" x="318" y="155" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="416" y="185" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Previsão</text><rect x="280" y="361" width="176" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch2" x="280" y="361" width="176" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="368" y="391" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Versões, cenários</text><rect x="64" y="361" width="176" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch3" x="64" y="361" width="176" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="152" y="391" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Aprovação</text><rect x="6" y="155" width="196" height="48" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="1.6"/><rect class="sch4" x="6" y="155" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="104" y="185" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Plano aprovado</text><circle class="sco" r="8" fill="#D90429" style="offset-path:path('M260 52 A184 184 0 1 1 259.99 52')"/><text x="260" y="258" fill="#F4F6F8" font-size="24" font-weight="700" text-anchor="middle">Orçamento 2027</text><text x="260" y="286" fill="#8A93A1" font-size="16" font-weight="400" text-anchor="middle">exemplo fictício</text></svg><figcaption>Exemplo fictício. A força do SAC é que plano, real e relatórios vivem no mesmo modelo e não se dispersam por ficheiros.</figcaption></figure>

Na prática (exemplo fictício):

1. O real do ano anterior chega do ERP ao modelo de planeamento.
2. Uma previsão automática cria a versão inicial do ano seguinte.
3. Os departamentos introduzem os seus números e as finanças montam cenários: base, otimista, de stress.
4. A aprovação acontece no próprio SAC, com comentários em células concretas.
5. A versão aprovada torna-se o plano, e o plano versus real nos relatórios é calculado no mesmo modelo.

Se hoje o orçamento vive em 40 ficheiros Excel recolhidos por e-mail, é aqui que o SAC compensa mais. Escrevo sobre como reunir indicadores financeiros numa só lógica na página [análise financeira](/pt/financial-analytics/).

## Quando o SAC faz sentido e quando não

| Situação | SAC | O que considerar em alternativa |
|---|---|---|
| Empresa com S/4HANA ou BW, precisa de relatórios e planeamento | boa escolha | |
| O orçamento em Excel é a principal dor | escolha forte | |
| Dados já no Datasphere ou no Business Data Cloud | escolha natural | |
| Pouco SAP, muitas origens diferentes | escolha fraca | [Power BI](/pt/glossary/power-bi/), Tableau, Qlik |
| Análise self-service profunda para muitos analistas | em parte | Power BI, Tableau |
| Equipa pequena e orçamento limitado | muitas vezes caro demais | Power BI |

## Licenças: o que saber antes

A SAP publica os preços no seu site e acorda-os no contrato, por isso aqui fica só a lógica. As licenças do SAC diferem por função: uma para relatórios (BI) e outra para planeamento, e o planeamento tem níveis (de participar no planeamento até configurar modelos). As funcionalidades preditivas e de IA dependem da edição. Antes de comprar, conte as funções: quem só consulta, quem introduz o plano, quem constrói modelos. O erro mais comum é comprar planeamento "para todos" quando, por exemplo, só 20 de 300 pessoas introduzem dados.

## Como implementar o SAC: 6 passos

1. **Comece pelo processo, não pelos dashboards.** Descreva o ciclo de reporte ou orçamento: quem introduz e aprova o quê, e quando.
2. **Decida onde vivem os dados.** Ligação direta ao BW ou ao Datasphere, importação ou Seamless Planning. Um modelo por área de negócio.
3. **Acorde os indicadores.** As definições de receita, margem e custo têm de ser as mesmas no plano e no real. Caso contrário, plano versus real nunca bate certo.
4. **Segurança.** Permissões da origem na ligação direta, funções e restrições de acesso nos modelos do SAC na importação. O princípio é o mesmo do artigo sobre [segurança ao nível da linha](/pt/insights/row-level-security/).
5. **Piloto num ciclo.** Por exemplo, o orçamento de uma área ou o relatório mensal da direção.
6. **Reconciliação e formação.** Confira os números-chave com o ERP, forme quem introduz o plano e só depois alargue.

## Erros comuns

- Comprar o SAC "como um Power BI" e não usar o planeamento, que é, no fundo, o que se paga.
- Importar os mesmos dados SAP para vários modelos em vez de um modelo comum.
- Definições diferentes dos indicadores no plano e no real.
- Ligação direta a um sistema transacional sem modelo analítico, e relatórios lentos.
- Licenças de planeamento para todos os utilizadores.

## Checklist

- O processo de reporte ou orçamento a levar para o SAC está descrito.
- As origens SAP e não SAP são conhecidas, com o tipo de ligação escolhido para cada uma.
- Um modelo por área, sem duplicados.
- Os indicadores do plano e do real têm uma só definição.
- As funções de licença foram contadas com base em tarefas reais.
- A segurança foi testada como utilizador.
- Os números-chave foram reconciliados com o ERP.

Posso ajudar a avaliar se precisa do SAC e a planear a implementação sem licenças a mais: [business intelligence](/pt/business-intelligence/), [arquitetura de dados](/pt/data-architecture/).
