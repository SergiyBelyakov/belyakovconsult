---
title: "Power BI: o que é, para que serve e como trabalhar com ele corretamente"
description: "O que é o Power BI: as suas partes, licenças Pro, PPU e F64, para que serve e 8 passos para relatórios em que se pode confiar."
date: 2026-12-08
services: [business-intelligence, data-architecture, data-governance]
tags: [Power BI, o que é Power BI, BI, modelo semântico, DAX, Power Query, Microsoft Fabric, licenças Power BI]
promo:
  hook: "O que é o Power BI?"
  tag: "Power BI bem feito"
  cta: "Quantos modelos Power BI na sua empresa têm a mesma tabela de vendas?"
---

O Power BI é a plataforma de business intelligence da Microsoft: liga-se aos dados, reúne-os num modelo com medidas e mostra relatórios e dashboards no browser, no Teams e no telemóvel. O [Power BI](/pt/glossary/power-bi/) faz agora parte do [Microsoft Fabric](/pt/glossary/microsoft-fabric/), mas pode ser usado sem o resto do Fabric.

O Power BI é muitas vezes visto como "uma ferramenta para gráficos bonitos". Essa é a parte menos importante. A sua força está no modelo de dados por baixo dos gráficos, e é aí que estão também a maioria dos problemas: dois valores diferentes de receita, relatórios lentos, uma cópia do relatório para cada departamento.

## De que é feito o Power BI

| Parte | Para que serve |
|---|---|
| Power BI Desktop | aplicação gratuita para Windows: ligação aos dados, modelo, relatórios |
| Power Query | preparação de dados na linguagem M: ligar, limpar, combinar |
| Modelo semântico | tabelas, relações, medidas DAX, segurança; um por área de negócio |
| DAX | linguagem de fórmulas para medidas: receita, margem, plano vs real |
| Power BI Service | a nuvem: áreas de trabalho, aplicações, atualização agendada, partilha |
| Power BI Mobile | ver relatórios no telemóvel |
| Power BI Report Server | relatórios nos seus próprios servidores, sem nuvem |
| Copilot | assistente de IA para perguntas sobre os dados e rascunhos de relatórios |

A linha mais importante é a terceira. O [modelo semântico](/pt/glossary/semantic-model/) é onde cada indicador é definido uma única vez. Os relatórios apenas desenham o que lá está.

<figure class="bc-tab"><svg viewBox="0 0 520 616" role="img" aria-label="Percurso dos dados no Power BI: fontes, Power Query, modelo semântico, relatórios e publicação no Power BI Service" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes pP{0%{transform:translateY(0);opacity:0}6%{opacity:1}90%{opacity:1}100%{transform:translateY(476px);opacity:0}}.pp{animation:pP 4.8s linear infinite}@keyframes pG{0%,100%{stroke-opacity:.6}50%{stroke-opacity:1}}.pg{animation:pG 2.4s ease-in-out infinite}}</style><rect x="110" y="16" width="300" height="70" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="46" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Fontes</text><text x="260" y="72" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">Excel · SQL · SharePoint · API</text><path class="ff" d="M260 86 L260 122" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="110" y="122" width="300" height="70" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="152" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Power Query</text><text x="260" y="178" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">ligar e limpar (M)</text><path class="ff" d="M260 192 L260 228" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect class="pg" x="40" y="228" width="440" height="96" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="266" fill="#F4F6F8" font-size="23" font-weight="700" text-anchor="middle">Modelo semântico</text><text x="260" y="296" fill="#E2B85C" font-size="16.5" font-weight="600" text-anchor="middle">tabelas · relações · DAX · RLS</text><path class="ff" d="M260 324 L100 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="30" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="100" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Relatório</text><path class="ff" d="M100 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 324 L260 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="190" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Relatório</text><path class="ff" d="M260 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 324 L420 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="350" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="420" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Excel</text><path class="ff" d="M420 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="70" y="470" width="380" height="72" rx="6" fill="rgba(91,141,239,0.10)" stroke="#5B8DEF" stroke-width="2"/><text x="260" y="500" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Power BI Service</text><text x="260" y="526" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">área de trabalho → aplicação</text><path class="ff" d="M260 542 L260 576" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><text x="260" y="600" fill="#C9CED6" font-size="17" font-weight="600" text-anchor="middle">Utilizadores: browser, Teams, telemóvel</text><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:0.0s"/><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:1.6s"/><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:3.2s"/></svg><figcaption>Como o Power BI se organiza. O centro é um modelo semântico único, em que assentam todos os relatórios.</figcaption></figure>

## Para que serve o Power BI

- **Relatórios de gestão regulares.** Plano vs real, vendas, finanças, recursos humanos, indicadores de programas.
- **Uma só versão dos números.** Um modelo partilhado com medidas DAX, usado por dezenas de relatórios.
- **O ecossistema Microsoft.** Excel, Teams, SharePoint, SQL Server, Azure, Entra ID.
- **Self-service.** Analistas de negócio criam os seus relatórios sobre um modelo de confiança.

Onde o Power BI é mais fraco: exploração visual interativa complexa (o Tableau é mais forte), volumes muito grandes em tempo real sem um armazém preparado, e desenvolvimento sem Windows. Como escolher: [que plataforma de BI escolher](/pt/insights/which-bi-platform-to-choose/).

## Licenças: quem pode publicar e quem pode ver

- **Free.** Criar relatórios para si. Sem partilha.
- **Pro.** Publicar, partilhar e ver conteúdo publicado por outros.
- **Premium Per User (PPU).** Tudo o que o Pro tem, mais a maioria das funcionalidades de capacidade.
- **Capacidade Fabric (F SKU) ou Power BI Premium (P SKU).** Recursos de computação para as áreas de trabalho da organização. A Microsoft já não vende novas capacidades P; as [capacidades F](/pt/glossary/fabric-capacity/) substituem-nas.

A regra principal: utilizadores com licença gratuita só veem relatórios em áreas de trabalho com capacidade F64 ou superior (ou Premium P). Nos outros casos, cada leitor precisa de Pro ou PPU.

<figure class="bc-tab"><svg viewBox="0 0 520 640" role="img" aria-label="Quem pode ver relatórios: numa área de trabalho Pro os leitores precisam de Pro, em capacidade F64 ou superior também os utilizadores gratuitos" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes vK{0%,20%{opacity:0}35%,100%{opacity:1}}.vk{animation:vK 4s ease-out infinite}@keyframes vX{0%,30%{opacity:0}40%,60%{opacity:1}70%{opacity:.4}80%,100%{opacity:1}}.vx{animation:vX 4s ease-out infinite}}</style><rect x="10" y="10" width="500" height="300" rx="6" fill="rgba(255,255,255,0.025)" stroke="#C9CED6" stroke-width="1.6"/><text x="260" y="44" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Área de trabalho Pro</text><rect x="160" y="70" width="200" height="48" rx="6" fill="rgba(34,211,238,0.10)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="101" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Autor: Pro</text><path class="ff" d="M260 118 L145 168" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 118 L375 168" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="40" y="168" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="70" cy="200" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M54 230 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="165" y="206" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Leitor Pro</text><g class="vk"><circle cx="112" cy="234" r="10" fill="#E2B85C"/><path d="M106 234 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="180" y="240" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">vê</text></g><rect x="270" y="168" width="210" height="92" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-width="2"/><circle cx="300" cy="200" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M284 230 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="395" y="206" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Leitor Free</text><g class="vx"><circle cx="342" cy="234" r="10" fill="#D90429"/><path d="M337 229 l10 10 M347 229 l-10 10" stroke="#fff" stroke-width="2.4"/><text x="410" y="240" fill="#FF8A9B" font-size="17" font-weight="700" text-anchor="middle">não vê</text></g><rect x="10" y="330" width="500" height="300" rx="6" fill="rgba(255,255,255,0.025)" stroke="#5B8DEF" stroke-width="1.6"/><text x="260" y="364" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Área de trabalho em capacidade F64+ (ou</text><text x="260" y="388" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Premium P)</text><rect x="160" y="414" width="200" height="48" rx="6" fill="rgba(34,211,238,0.10)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="445" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Autor: Pro</text><path class="ff" d="M260 462 L145 512" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 462 L375 512" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="40" y="512" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="70" cy="544" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M54 574 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="165" y="550" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Leitor Pro</text><g class="vk"><circle cx="112" cy="578" r="10" fill="#E2B85C"/><path d="M106 578 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="180" y="584" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">vê</text></g><rect x="270" y="512" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="300" cy="544" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M284 574 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="395" y="550" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Leitor Free</text><g class="vk"><circle cx="342" cy="578" r="10" fill="#E2B85C"/><path d="M336 578 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="410" y="584" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">vê</text></g></svg><figcaption>Licenciamento simplificado. Publicar exige sempre Pro ou PPU. Utilizadores gratuitos só veem conteúdo em áreas de trabalho com capacidade Fabric F64 ou superior, ou Power BI Premium.</figcaption></figure>

O Copilot no Power BI também depende da capacidade: segundo a documentação da Microsoft, a área de trabalho tem de estar numa capacidade Fabric paga (F2 ou superior) ou Premium (P1 ou superior). Preços e condições mudam; confirme na página atual da Microsoft antes de comprar.

## Conceitos essenciais

**Modo de armazenamento.** Em [Import](/pt/glossary/import-mode/) os dados são copiados para um modelo comprimido em memória: a opção mais rápida e completa. [DirectQuery](/pt/glossary/directquery/) consulta a fonte a cada interação. [Direct Lake](/pt/glossary/direct-lake/) no Fabric lê tabelas Delta diretamente do OneLake.

**Esquema em estrela.** Tabelas de factos e dimensões ligadas de um para muitos, numa só direção: [esquema em estrela](/pt/insights/star-schema/).

**Medida vs coluna calculada.** Uma [medida](/pt/glossary/measure/) é calculada no momento da consulta e respeita os filtros. Os indicadores escrevem-se como medidas.

**Contexto de filtro.** A mesma medida dá números diferentes numa linha, no total e num cartão, porque cada célula tem os seus filtros.

**Tabela de datas.** Um calendário separado, sem falhas, para comparações com o ano anterior e totais acumulados.

## Como trabalhar corretamente: 8 passos

1. **Perguntas e glossário de indicadores primeiro:** 3 a 5 perguntas, os utilizadores e uma definição por indicador.
2. **Dados de uma fonte preparada:** transformações pesadas antes do Power BI; [Power Query](/pt/glossary/power-query/) só para passos leves.
3. **Esquema em estrela, relações numa direção:** factos num único grão, dimensões com chaves únicas.
4. **Indicadores como medidas num modelo partilhado:** relatórios [finos](/pt/glossary/thin-report/) ligados a esse modelo.
5. **Modo e atualização ajustados:** Import por defeito, [atualização incremental](/pt/glossary/incremental-refresh/) para tabelas grandes.
6. **Relatório legível:** o número principal em cima à esquerda, no máximo 6 a 8 visuais por página.
7. **Segurança e ordem no Service:** [segurança ao nível da linha](/pt/insights/row-level-security/), áreas de desenvolvimento, teste e produção, modelo no Git.
8. **Verificação antes de publicar:** números reconciliados com a fonte, teste por função RLS, Performance Analyzer e Best Practice Analyzer.

## Erros comuns

- Um modelo separado com a mesma tabela de vendas em cada relatório.
- Transformações pesadas no Power Query e atualizações de uma hora.
- Relações bidirecionais "para funcionar" e totais duplicados.
- Colunas calculadas em vez de medidas.
- Uma cópia do relatório por departamento em vez de RLS.
- Comprar Pro para cem leitores quando a capacidade sairia mais barata, ou o contrário.

## Por onde começar

Abra a lista de modelos semânticos no Service e conte em quantos está a mesma tabela de vendas ou pagamentos. Cada cópia extra é uma possível segunda versão do número. Mais sobre o tema: [o modelo semântico](/pt/insights/semantic-model-guide/), [o modelo semântico passo a passo](/pt/insights/semantic-model-step-by-step/). Posso ajudar: [business intelligence](/pt/business-intelligence/), [arquitetura de dados](/pt/data-architecture/).

Quantos modelos Power BI na sua empresa têm a mesma tabela de vendas?
