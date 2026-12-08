---
title: "Looker: o que é e como difere do Looker Studio (agora Data Studio)"
description: "O que é o Looker: camada semântica LookML, consultas diretas ao armazém, agentes Gemini. Diferença para o Looker Studio, agora Data Studio."
date: 2026-12-09
services: [business-intelligence, data-architecture, data-governance]
tags: [Looker, o que é Looker, Looker Studio, Data Studio, LookML, camada semântica, Google Cloud, BigQuery, BI]
promo:
  hook: "Looker ou Data Studio?"
  tag: "Looker em palavras simples"
  cta: "Em quantos dos seus relatórios a margem é calculada com fórmula própria?"
---

O Looker é a plataforma de BI do Google Cloud em que os indicadores são definidos em código na camada semântica LookML, e cada consulta é convertida em SQL e executada diretamente no armazém de dados na nuvem. O [Looker](/pt/glossary/looker/) não guarda cópia própria dos dados.

Os nomes confundem. Havia o Google Data Studio; em 2022 passou a chamar-se Looker Studio; e em abril de 2026 a Google [recuperou o nome Data Studio](https://cloud.google.com/blog/products/data-analytics/looker-studio-is-data-studio) e desenvolve-o separadamente, ao lado do Looker. São dois produtos diferentes.

## Looker e Data Studio

| | Looker | Data Studio (antigo Looker Studio) |
|---|---|---|
| Para quê | BI empresarial e analítica incorporada | relatórios rápidos e self-service |
| Onde vivem os indicadores | uma vez em LookML, código no Git | em cada relatório separadamente |
| Dados | consultas diretas ao armazém | conectores a Google Sheets, BigQuery, Ads, GA4 e outros |
| Governação | funções, acesso a linhas e campos, versões | partilha como no Google Docs |
| Licença | paga, através do Google Cloud | Data Studio gratuito e Data Studio Pro pago |

<figure class="bc-tab"><svg viewBox="0 0 520 540" role="img" aria-label="Comparação: no Data Studio cada relatório pode calcular a margem à sua maneira, no Looker a margem é definida uma vez em LookML" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes bX{0%,100%{opacity:.45}50%{opacity:1}}.bx{animation:bX 1.4s ease-in-out infinite}.bx:nth-of-type(2n){animation-delay:.4s}@keyframes bK{0%,30%{opacity:0}45%,100%{opacity:1}}.bk{animation:bK 3.6s ease-out infinite}}</style><text x="20" y="32" fill="#FF8A9B" font-size="19" font-weight="700" text-anchor="start">Data Studio: cada relatório calcula sozinho</text><rect x="20" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="95" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Relatório 1</text><text x="95" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Margem = A − B</text><text class="bx" x="95" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><rect x="185" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="260" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Relatório 2</text><text x="260" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Margem = A − B − C</text><text class="bx" x="260" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">19,8%</text><rect x="350" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="425" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Relatório 3</text><text x="425" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Margem = (A − B)/A</text><text class="bx" x="425" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">31,0%</text><text x="260" y="196" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">Fórmulas diferentes, números diferentes</text><line x1="20" y1="222" x2="500" y2="222" stroke="#3A4352"/><text x="20" y="258" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="start">Looker: uma medida em LookML</text><rect x="120" y="278" width="280" height="62" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="316" fill="#F4F6F8" font-size="18" font-weight="700" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">measure: margin</text><path class="ff" d="M260 340 L95 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="20" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="95" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Dashboard 1</text><text class="bk" x="95" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><path class="ff" d="M260 340 L260 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="185" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Dashboard 2</text><text class="bk" x="260" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><path class="ff" d="M260 340 L425 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="350" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="425" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Agente</text><text class="bk" x="425" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><text x="260" y="520" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">Uma fórmula, um número</text></svg><figcaption>Exemplo fictício. O Data Studio é prático para relatórios rápidos, mas a definição do indicador vive em cada relatório. O Looker guarda-a num só sítio.</figcaption></figure>

## Como funciona o Looker

O centro do Looker é uma [camada semântica](/pt/glossary/semantic-layer/) em LookML, com view (tabela e campos), dimension (agrupar e filtrar), measure (indicador agregado) e explore (que views se juntam e como). Quando o utilizador clica, o Looker gera SQL a partir destas regras, envia-o ao armazém (BigQuery, Snowflake, Redshift, PostgreSQL e outros) e mostra o resultado. O LookML vive no Git.

<figure class="bc-tab"><svg viewBox="0 0 520 540" role="img" aria-label="Como o Looker responde a uma pergunta: o pedido passa pela camada semântica LookML, o Looker gera SQL e executa-o no armazém na nuvem" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes lD{0%{transform:translateY(0);fill:#22D3EE;opacity:0}5%{opacity:1}45%{transform:translateY(396px);fill:#22D3EE}55%{transform:translateY(396px);fill:#E2B85C}95%{transform:translateY(0);fill:#E2B85C;opacity:1}100%{opacity:0}}.ld{animation:lD 5s ease-in-out infinite}@keyframes qS{0%,30%,70%,100%{fill-opacity:.08}45%,55%{fill-opacity:.3}}.qs{animation:qS 5s ease-in-out infinite}}</style><rect x="90" y="16" width="340" height="72" rx="6" fill="rgba(91,141,239,0.10)" stroke="#5B8DEF" stroke-width="2"/><text x="260" y="46" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Pergunta</text><text x="260" y="72" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">dashboard · Explore · agente Gemini</text><path class="ff" d="M260 88 L260 128" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="30" y="128" width="460" height="118" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="162" fill="#F4F6F8" font-size="23" font-weight="700" text-anchor="middle">LookML</text><text x="260" y="190" fill="#E2B85C" font-size="16" font-weight="600" text-anchor="middle">view · dimension · measure · explore</text><rect x="50" y="204" width="420" height="30" rx="4" fill="rgba(0,0,0,0.35)"/><text x="260" y="225" fill="#F4F6F8" font-size="14.5" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">measure: margin { sql: ${revenue} - ${cost} }</text><path class="ff" d="M260 246 L260 286" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect class="qs" x="30" y="286" width="460" height="84" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="316" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">O Looker escreve SQL</text><text x="260" y="350" fill="#22D3EE" font-size="15" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">SELECT region, SUM(revenue - cost) …</text><path class="ff" d="M260 370 L260 410" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="50" y="410" width="420" height="78" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="442" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Armazém na nuvem</text><text x="260" y="468" fill="#C9CED6" font-size="15" font-weight="400" text-anchor="middle">BigQuery · Snowflake · Redshift · Postgres</text><text x="260" y="518" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">o resultado volta pelo mesmo caminho</text><circle class="ld" cx="260" cy="52" r="7" fill="#22D3EE"/></svg><figcaption>O Looker não guarda cópia dos dados. Traduz a pergunta em SQL segundo as regras LookML e executa-a diretamente no armazém.</figcaption></figure>

Em 2026 a Google apresenta o Looker como BI "agêntica": Conversational Analytics com Gemini, agentes em dashboards e um servidor MCP funcionam sobre a mesma camada semântica, para que a IA responda com definições verificadas.

## Para que serve

- Dados já num armazém na nuvem, sobretudo BigQuery.
- Um só indicador para dashboards, Sheets, outras ferramentas e agentes de IA.
- Analítica incorporada em produtos e portais.
- Equipas com SQL e Git.

Quando os dados não estão num armazém ou ninguém vai escrever LookML, o Data Studio, o Power BI ou o Tableau são mais simples: [que plataforma de BI escolher](/pt/insights/which-bi-platform-to-choose/), [Power BI: como trabalhar corretamente](/pt/insights/power-bi-practical-guide/).

## Como trabalhar corretamente: 7 passos

1. Glossário de indicadores antes da primeira linha de LookML.
2. Tabelas preparadas no armazém, em [esquema em estrela](/pt/insights/star-schema/).
3. Explores por grupo de perguntas, com chaves e relações corretas.
4. Indicadores definidos uma vez como measure, com descrição.
5. Segurança no modelo: access_filter para linhas, access_grant para campos ([segurança ao nível da linha](/pt/insights/row-level-security/)).
6. Custo e velocidade: cache (datagroups), tabelas agregadas, filtros de data por defeito.
7. Desenvolvimento no Git, revisão, validador LookML e reconciliação com o armazém.

## Erros comuns

- Escolher o Data Studio como BI empresarial e ter a margem calculada de forma diferente em cada relatório.
- Comprar o Looker e continuar a definir indicadores em cada dashboard.
- Um explore gigante e totais duplicados.
- Toda a transformação em tabelas derivadas LookML.
- Sem cache nem agregados, e a fatura do armazém a crescer.

## Por onde começar

Se já usa o Data Studio, conte em quantos relatórios existe um campo calculado próprio para a mesma métrica, por exemplo a margem. Se forem mais de três, precisa de uma camada semântica partilhada. Posso ajudar: [business intelligence](/pt/business-intelligence/), [arquitetura de dados](/pt/data-architecture/).

Em quantos dos seus relatórios a margem é calculada com fórmula própria?
