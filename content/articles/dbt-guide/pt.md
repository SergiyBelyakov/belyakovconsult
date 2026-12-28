---
title: "dbt: o que é, para que serve e como trabalhar com ele"
description: "O que é o dbt, de que é feito um projeto, como são modelos, testes e cargas incrementais, quando faz falta e que erros evitar."
date: 2026-12-28
services: [data-architecture, business-intelligence, data-quality]
tags: [dbt, ELT, data warehouse, SQL, testes de dados, analytics engineering, arquitetura de dados]
promo:
  hook: "Onde vive a lógica dos seus indicadores?"
  tag: "dbt: o que é e como trabalhar"
  cta: "Quantas fórmulas diferentes de receita existem nos seus relatórios e vistas?"
---

Na maioria das empresas a lógica dos indicadores está espalhada: parte em vistas SQL no warehouse, parte em procedimentos armazenados, parte em medidas do Power BI e mais um pouco nas fórmulas do Excel onde tudo começou. Quando o diretor financeiro pergunta porque é que a receita difere entre dois relatórios, a resposta leva dias. O dbt surgiu precisamente como resposta a este caos: transforma a transformação de dados em código que se pode ler, testar e reproduzir.

## O que é o dbt

O **[dbt](/pt/glossary/dbt/)** (data build tool) é uma ferramenta para transformar dados dentro do warehouse. Trata do T do [ELT](/pt/glossary/elt/): os dados já estão carregados no Snowflake, BigQuery, Databricks, Microsoft Fabric, PostgreSQL ou outro warehouse, e o dbt transforma-os em tabelas limpas e marts para relatórios.

O dbt não vai buscar dados às fontes nem constrói dashboards. O seu trabalho fica no meio: pegar nas tabelas brutas que um conector ou pipeline trouxe e, seguindo os modelos SQL que a equipa escreve, construir aquilo que o BI lê. Como os dados chegam ao warehouse está explicado noutro artigo: [ETL e ELT: tipos e como são na prática](/pt/insights/etl-vs-elt/).

Cada modelo dbt é um ficheiro com uma consulta `SELECT`. Não se escreve `CREATE TABLE` nem `INSERT`: o dbt envolve a consulta nos comandos certos, define a ordem de execução e verifica o resultado.

O dbt é desenvolvido pela dbt Labs, que se fundiu com a Fivetran. Hoje há duas versões do motor: o dbt v1, o dbt Core clássico em Python, e o dbt v2, um novo motor em Rust que nasceu do dbt Fusion e ficou disponível para todos em setembro de 2026. Analisa projetos grandes muito mais depressa e mostra erros antes de qualquer execução. O serviço na nuvem, com editor, agendamento e verificação de alterações, chama-se dbt platform (antes dbt Cloud). A forma de trabalhar descrita abaixo é igual em todos.

## Para que serve

- **Uma só lógica para todos os relatórios.** O indicador é calculado num modelo e todos os relatórios leem o resultado. A fórmula da receita deixa de viver em cinco sítios.
- **Ordem de execução sem trabalho manual.** Os modelos referem-se uns aos outros com `ref()`, e o dbt constrói o grafo de dependências. "Tudo aquilo de que este mart depende" corre com um comando.
- **Testes de dados.** Unicidade de chaves, valores em falta, valores permitidos e relações entre tabelas são verificados depois de cada execução.
- **Documentação e linhagem.** A descrição de cada tabela e coluna fica junto ao código, e o grafo mostra de que fontes é feito cada indicador.
- **Trabalhar como programadores.** Código no Git, alterações por pull request, verificações automáticas antes da produção, um ambiente separado para cada programador.

## Como funciona

<figure class="bc-dbt"><svg viewBox="0 0 600 280" role="img" aria-label="Um grafo de dependências dbt: tabelas brutas das fontes, modelos staging, um modelo intermédio e marts. O dbt build corre-os por ordem, das fontes aos marts." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes daf{to{stroke-dashoffset:-20}}@keyframes dah0{0%,8%{opacity:0}12%,90%{opacity:1}100%{opacity:0}}@keyframes dah1{0%,26%{opacity:0}30%,90%{opacity:1}100%{opacity:0}}@keyframes dah2{0%,44%{opacity:0}48%,90%{opacity:1}100%{opacity:0}}@keyframes dah3{0%,62%{opacity:0}66%,90%{opacity:1}100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.da-e{animation:daf 1.2s linear infinite}.dah0{animation:dah0 9s linear infinite}.dah1{animation:dah1 9s linear infinite}.dah2{animation:dah2 9s linear infinite}.dah3{animation:dah3 9s linear infinite}}.dah0,.dah1,.dah2,.dah3{opacity:0}</style><text x="81.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">fontes</text><text x="227.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">staging</text><text x="373.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">intermediate</text><text x="519.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">marts</text><path class="da-e" d="M146 90 C154.0 90 154.0 90 160 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M146 210 C154.0 210 154.0 210 160 210" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 90 C300.0 90 300.0 90 306 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 210 C300.0 210 300.0 90 306 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M438 90 C446.0 90 446.0 90 452 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 210 C373.0 210 373.0 210 452 210" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><rect x="16" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah0" x="16" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="81.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">raw.orders</text><text class="dah0" x="136" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="16" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah0" x="16" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="81.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">raw.customers</text><text class="dah0" x="136" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="162" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah1" x="162" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="227.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_orders</text><text class="dah1" x="282" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="162" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah1" x="162" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="227.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_customers</text><text class="dah1" x="282" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="308" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah2" x="308" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="373.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">int_orders</text><text class="dah2" x="428" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="454" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah3" x="454" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="519.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">fct_orders</text><text class="dah3" x="574" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="454" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah3" x="454" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="519.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">dim_customers</text><text class="dah3" x="574" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><text x="300" y="266" fill="#C9CED6" font-size="13" text-anchor="middle">dbt build: os modelos correm pela ordem das dependências</text></svg><figcaption>O dbt constrói sozinho o grafo a partir de ref() e source() e corre os modelos pela ordem certa. Ninguém escreve a ordem à mão.</figcaption></figure>

Os conceitos principais com que o dbt trabalha:

| Conceito | O que é | Exemplo |
|---|---|---|
| Modelo | ficheiro SQL com um `SELECT` a partir do qual o dbt constrói uma tabela ou vista | `fct_orders.sql` |
| `source()` | referência a uma tabela bruta carregada por um conector | `{{ source('crm', 'orders') }}` |
| `ref()` | referência a outro modelo; o grafo é construído a partir destas | `{{ ref('stg_crm__orders') }}` |
| Materialização | como guardar o resultado: vista, tabela, tabela incremental | `materialized='incremental'` |
| Teste | verificação que tem de devolver zero linhas | `unique`, `not_null`, `relationships` |
| Seed | pequena tabela de referência em CSV guardada no repositório | câmbios, mapeamento de regiões |
| Snapshot | histórico de alterações das linhas (SCD2) | mudanças de segmento do cliente |
| Macro | pedaço reutilizável de SQL em Jinja | converter cêntimos em unidades de moeda |
| Pacote | macros e testes prontos da comunidade | `dbt_utils`, `dbt_expectations` |

Os modelos escrevem-se em SQL com a linguagem de templates Jinja, que dá `ref()`, condições e ciclos. Antes de correr, o dbt compila o template em SQL normal para um warehouse e ambiente concretos:

<figure class="bc-dbt"><svg viewBox="0 0 600 250" role="img" aria-label="Na compilação o dbt substitui ref('stg_orders') pelo nome completo da tabela: em desenvolvimento é o esquema pessoal do programador, em produção o esquema de produção." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes dbd{0%,46%{opacity:1}50%,96%{opacity:0}100%{opacity:1}}@keyframes dbp{0%,46%{opacity:0}50%,96%{opacity:1}100%{opacity:0}}@keyframes dbk{0%,4%{opacity:0}10%,40%{opacity:1}46%,54%{opacity:0}60%,90%{opacity:1}96%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.db-d{animation:dbd 8s linear infinite}.db-p{animation:dbp 8s linear infinite}.db-k{animation:dbk 8s linear infinite}}.db-p{opacity:0}</style><text x="16" y="26" fill="#FF8A9B" font-size="13.5" font-weight="600">Código do modelo</text><rect x="10" y="38" width="580" height="50" rx="8" fill="rgba(5,8,12,0.8)" stroke="#8A93A1" stroke-width="1"/><text x="26" y="69" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> </tspan><tspan fill="#FF8A9B" font-weight="700">{{ ref('stg_orders') }}</tspan></text><line x1="300" y1="96" x2="300" y2="136" stroke="#8A93A1" stroke-width="1.5"/><path d="M294 128 L300 137 L306 128" fill="none" stroke="#8A93A1" stroke-width="1.5"/><text x="312" y="121" fill="#C9CED6" font-size="12.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">dbt compile</text><text x="16" y="160" fill="#FF8A9B" font-size="13.5" font-weight="600">O que o warehouse recebe</text><rect x="10" y="172" width="580" height="50" rx="8" fill="rgba(5,8,12,0.8)" stroke="#8A93A1" stroke-width="1"/><g class="db-d"><text x="26" y="203" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> "dwh".</tspan><tspan fill="#FF8A9B" font-weight="700">"dbt_serhii"</tspan><tspan fill="#F4F6F8">."stg_orders"</tspan></text><rect x="438" y="10" width="150" height="22" rx="11" fill="rgba(217,4,41,0.16)" stroke="#D90429"/><text x="513" y="25" fill="#F4F6F8" font-size="12" text-anchor="middle">ambiente: dev</text></g><g class="db-p"><text x="26" y="203" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> "dwh".</tspan><tspan fill="#FF8A9B" font-weight="700">"analytics"</tspan><tspan fill="#F4F6F8">."stg_orders"</tspan></text><rect x="438" y="10" width="150" height="22" rx="11" fill="rgba(217,4,41,0.16)" stroke="#D90429"/><text x="513" y="25" fill="#F4F6F8" font-size="12" text-anchor="middle">ambiente: prod</text></g><rect class="db-k" x="22" y="180" width="560" height="34" rx="6" fill="none" stroke="#FF8A9B" stroke-width="1.4" stroke-dasharray="4 4"/></svg><figcaption>O mesmo código corre no esquema pessoal do programador e em produção: o dbt põe os nomes certos na compilação.</figcaption></figure>

## Estrutura do projeto

Um projeto típico divide-se em três camadas. Correspondem facilmente à [arquitetura medalhão](/pt/glossary/medallion-architecture/): staging corresponde a bronze e prata, marts a ouro.

```text
my_dwh/
├── dbt_project.yml
├── models/
│   ├── staging/          # 1:1 com as fontes: nomes, tipos, limpeza
│   │   └── crm/
│   │       ├── _crm__sources.yml
│   │       ├── stg_crm__orders.sql
│   │       └── stg_crm__customers.sql
│   ├── intermediate/     # junções e cálculos intermédios
│   └── marts/            # marts para BI: factos e dimensões
│       └── sales/
│           ├── fct_orders.sql
│           ├── dim_customers.sql
│           └── _sales__models.yml
├── seeds/                # pequenas tabelas de referência em CSV
├── snapshots/            # histórico de alterações (SCD2)
├── macros/               # pedaços reutilizáveis de SQL
└── tests/                # verificações SQL avulsas
```

## Como é o código

### Fontes

Primeiro descrevem-se as tabelas brutas e a regra de frescura: se o conector não trouxer dados há mais de um dia, o dbt avisa.

```yaml
# models/staging/crm/_crm__sources.yml
sources:
  - name: crm
    schema: raw_crm
    tables:
      - name: orders
        config:
          loaded_at_field: _loaded_at
          freshness:
            warn_after: {count: 6, period: hour}
            error_after: {count: 24, period: hour}
      - name: customers
```

### Um modelo staging

Um ficheiro por tabela da fonte: nomes de colunas claros, tipos certos, lixo removido. Sem junções e sem lógica de negócio.

```sql
-- models/staging/crm/stg_crm__orders.sql
with source as (
    select * from {{ source('crm', 'orders') }}
)

select
    id                              as order_id,
    customer_id,
    cast(created_at as timestamp)   as ordered_at,
    cast(updated_at as timestamp)   as updated_at,
    lower(status)                   as status,
    {{ cents_to_uah('total_cents') }} as amount_uah
from source
where status <> 'TEST'
```

`cents_to_uah` é aqui uma macro definida uma vez e usada onde quer que os valores cheguem em cêntimos:

```sql
-- macros/cents_to_uah.sql
{% macro cents_to_uah(column) %}
    round(cast({{ column }} as numeric(14, 2)) / 100, 2)
{% endmacro %}
```

### Um mart

O mart refere-se a outros modelos só através de `ref()`. É assim que o dbt sabe que `fct_orders` tem de ser construído depois de `stg_crm__orders` e de `dim_customers`.

```sql
-- models/marts/sales/fct_orders.sql
{{ config(materialized='table') }}

select
    o.order_id,
    o.ordered_at,
    o.customer_id,
    c.segment,
    o.amount_uah
from {{ ref('stg_crm__orders') }} as o
left join {{ ref('dim_customers') }} as c
    on c.customer_id = o.customer_id
where o.status <> 'cancelled'
```

### Testes e documentação

Os testes e as descrições ficam em YAML junto aos modelos. Cada teste é uma consulta que procura violações: se devolver uma linha que seja, o teste falha.

```yaml
# models/marts/sales/_sales__models.yml
models:
  - name: fct_orders
    description: "Uma encomenda por linha, sem encomendas de teste nem canceladas."
    columns:
      - name: order_id
        description: "Chave da encomenda no CRM."
        data_tests:
          - unique
          - not_null
      - name: customer_id
        data_tests:
          - relationships:
              arguments:
                to: ref('dim_customers')
                field: customer_id
      - name: segment
        data_tests:
          - accepted_values:
              arguments:
                values: ['b2b', 'b2c', 'gov']
```

O teste `relationships` apanha [registos órfãos](/pt/glossary/orphan-record/): encomendas cujo cliente não existe na dimensão. Para regras mais complexas há testes SQL avulsos na pasta `tests/` e testes unitários que verificam a lógica de um modelo com algumas linhas de dados inventados.

<figure class="bc-dbt"><svg viewBox="0 0 600 250" role="img" aria-label="Um teste unique verifica stg_orders. Quando passa, os dados seguem para fct_orders e para o Power BI. Quando aparecem duplicados, o teste falha e os modelos dependentes são saltados." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes dcg{0%,8%{opacity:0}12%,44%{opacity:1}48%,100%{opacity:0}}@keyframes dcr{0%,56%{opacity:0}60%,92%{opacity:1}96%,100%{opacity:0}}@keyframes dct1{0%,2%{transform:translateX(0);opacity:0}5%{opacity:1}40%{transform:translateX(420px);opacity:1}44%,100%{transform:translateX(420px);opacity:0}}@keyframes dct2{0%,50%{transform:translateX(0);opacity:0}53%{opacity:1}62%,90%{transform:translateX(140px);opacity:1}94%,100%{transform:translateX(140px);opacity:0}}@keyframes dcb{0%,18%{opacity:0}24%,44%{opacity:1}48%,100%{opacity:0}}@keyframes dcs{0%,60%{opacity:0}64%,92%{opacity:1}96%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.dc-g,.dc-g2{animation:dcg 10s linear infinite}.dc-r{animation:dcr 10s linear infinite}.dc-t1{animation:dct1 10s ease-in-out infinite}.dc-t2{animation:dct2 10s ease-in-out infinite}.dc-b{animation:dcb 10s linear infinite}.dc-s{animation:dcs 10s linear infinite}}.dc-r,.dc-t1,.dc-t2,.dc-b,.dc-s{opacity:0}</style><line x1="126" y1="100" x2="148" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M141 95 L149 100 L141 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><line x1="326" y1="100" x2="350" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M343 95 L351 100 L343 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><line x1="468" y1="100" x2="490" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M483 95 L491 100 L483 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><rect x="10" y="80" width="116" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="68.0" y="105" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_orders</text><rect x="150" y="72" width="176" height="56" rx="28" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="238.0" y="105" fill="#F4F6F8" font-size="12.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">teste: unique(order_id)</text><rect class="dc-g" x="150" y="72" width="176" height="56" rx="28" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-width="2"/><rect class="dc-r" x="150" y="72" width="176" height="56" rx="28" fill="rgba(255,107,107,0.14)" stroke="#FF6B6B" stroke-width="2"/><text class="dc-g2" x="238.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ passou</text><text class="dc-r" x="238.0" y="152" fill="#FFC9C9" font-size="13" text-anchor="middle">✗ 2 duplicados</text><rect x="352" y="80" width="116" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="410.0" y="105" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">fct_orders</text><text class="dc-b" x="410.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ atualizado</text><g class="dc-s"><rect x="352" y="80" width="116" height="40" rx="7" fill="rgba(7,9,13,0.72)" stroke="#8A93A1" stroke-dasharray="4 4"/><text x="410.0" y="152" fill="#C9CED6" font-size="13" text-anchor="middle">saltado</text></g><rect x="492" y="80" width="98" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="541.0" y="105" fill="#F4F6F8" font-size="13" font-family="Inter,Arial,sans-serif" text-anchor="middle">Power BI</text><text class="dc-b" x="541.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ atualizado</text><g class="dc-s"><rect x="492" y="80" width="98" height="40" rx="7" fill="rgba(7,9,13,0.72)" stroke="#8A93A1" stroke-dasharray="4 4"/><text x="541.0" y="152" fill="#C9CED6" font-size="13" text-anchor="middle">saltado</text></g><g class="dc-t1"><rect x="40" y="186" width="62" height="16" rx="4" fill="rgba(201,206,214,0.3)" stroke="#C9CED6"/></g><g class="dc-t2"><rect x="40" y="186" width="30" height="16" rx="4" fill="rgba(255,107,107,0.4)" stroke="#FF6B6B"/><rect x="74" y="186" width="30" height="16" rx="4" fill="rgba(255,107,107,0.4)" stroke="#FF6B6B"/></g><line x1="16" y1="214" x2="584" y2="214" stroke="rgba(201,206,214,0.18)"/></svg><figcaption>O dbt build corre os testes logo a seguir a cada modelo. Se um teste falha, os modelos dependentes não são reconstruídos e os dados partidos não chegam ao relatório.</figcaption></figure>

## Materializações: como se guarda o resultado

A [materialização](/pt/glossary/materialization/) define o que exatamente o dbt cria no warehouse a partir de um modelo.

| Materialização | O que é criado | Quando faz sentido |
|---|---|---|
| `view` | uma vista; a consulta corre na leitura | staging, volumes pequenos |
| `table` | uma tabela reconstruída por inteiro de cada vez | marts de tamanho médio |
| `incremental` | uma tabela à qual só se acrescentam linhas novas ou alteradas | tabelas de factos grandes |
| `ephemeral` | nada: o código é inserido nos modelos dependentes | pequenos passos intermédios |
| `materialized_view` | uma vista materializada que o próprio warehouse atualiza | onde o warehouse o suporta |

<figure class="bc-dbt"><svg viewBox="0 0 600 290" role="img" aria-label="Um modelo table reconstrói todas as linhas de cada vez, enquanto um modelo incremental só acrescenta as linhas novas à tabela existente." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes ddl0{0%,6%{opacity:0}9%{opacity:1}18%,100%{opacity:0}}@keyframes ddl1{0%,13%{opacity:0}16%{opacity:1}25%,100%{opacity:0}}@keyframes ddl2{0%,20%{opacity:0}23%{opacity:1}32%,100%{opacity:0}}@keyframes ddl3{0%,27%{opacity:0}30%{opacity:1}39%,100%{opacity:0}}@keyframes ddl4{0%,34%{opacity:0}37%{opacity:1}46%,100%{opacity:0}}@keyframes ddl5{0%,41%{opacity:0}44%{opacity:1}53%,100%{opacity:0}}@keyframes ddl6{0%,48%{opacity:0}51%{opacity:1}60%,100%{opacity:0}}@keyframes ddl7{0%,55%{opacity:0}58%{opacity:1}67%,100%{opacity:0}}@keyframes ddl8{0%,62%{opacity:0}65%{opacity:1}74%,100%{opacity:0}}@keyframes ddn{0%,40%{transform:translateY(-26px);opacity:0}50%{transform:none;opacity:1}88%{transform:none;opacity:1}96%,100%{opacity:0}}@keyframes ddh{0%,48%{opacity:0}52%{opacity:1}70%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.ddl0{animation:ddl0 9s linear infinite}.ddl1{animation:ddl1 9s linear infinite}.ddl2{animation:ddl2 9s linear infinite}.ddl3{animation:ddl3 9s linear infinite}.ddl4{animation:ddl4 9s linear infinite}.ddl5{animation:ddl5 9s linear infinite}.ddl6{animation:ddl6 9s linear infinite}.ddl7{animation:ddl7 9s linear infinite}.ddl8{animation:ddl8 9s linear infinite}.dd-n{animation:ddn 9s ease-out infinite}.dd-h{animation:ddh 9s linear infinite}}.ddl0,.ddl1,.ddl2,.ddl3,.ddl4,.ddl5,.ddl6,.ddl7,.ddl8,.dd-h{opacity:0}</style><text x="150" y="24" fill="#F4F6F8" font-size="13.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">materialized='table'</text><text x="150" y="278" fill="#C9CED6" font-size="13" text-anchor="middle">todas as linhas reconstruídas a cada execução</text><text x="450" y="24" fill="#F4F6F8" font-size="13.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">materialized='incremental'</text><text x="450" y="278" fill="#C9CED6" font-size="13" text-anchor="middle">só se acrescentam linhas novas</text><rect x="30" y="226" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl0" x="30" y="226" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="226" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="204" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl1" x="30" y="204" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="204" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="182" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl2" x="30" y="182" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="182" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="160" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl3" x="30" y="160" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="160" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="138" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl4" x="30" y="138" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="138" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="116" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl5" x="30" y="116" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="116" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="94" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl6" x="30" y="94" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="94" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="72" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl7" x="30" y="72" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="72" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="50" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl8" x="30" y="50" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><g class="dd-n"><rect x="330" y="50" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/></g><rect class="dd-h" x="326" y="46" width="248" height="26" rx="5" fill="none" stroke="#FF8A9B" stroke-width="1.5" stroke-dasharray="4 3"/></svg><figcaption>Em tabelas de factos grandes, os modelos incrementais reduzem o tempo de execução e a fatura de cálculo no warehouse na nuvem.</figcaption></figure>

Um modelo incremental só pega no que mudou desde a execução anterior. Usa a mesma [marca d’água](/pt/glossary/high-water-mark/) que os pipelines comuns, só que descrita no modelo:

```sql
-- models/marts/sales/fct_orders_incremental.sql
{{ config(
    materialized='incremental',
    unique_key='order_id',
    incremental_strategy='merge'
) }}

select order_id, ordered_at, updated_at, customer_id, status, amount_uah
from {{ ref('stg_crm__orders') }}

{% if is_incremental() %}
where updated_at >= (select max(updated_at) from {{ this }})
{% endif %}
```

`unique_key` com a estratégia `merge` atualiza as encomendas alteradas em vez de as acrescentar de novo. Isso torna a execução [idempotente](/pt/glossary/idempotency/).

## Como correr

Os comandos principais:

```bash
dbt build                                   # modelos, testes, snapshots e seeds pela ordem das dependências
dbt build --select +fct_orders              # fct_orders e tudo aquilo de que depende
dbt build --select state:modified+ --defer --state prod-artifacts/   # verificação de alterações: só o que mudou e tudo abaixo
dbt source freshness                        # os dados das fontes estão frescos?
dbt docs generate                           # documentação e grafo de linhagem
```

Em produção o dbt corre a horas ou depois de os dados serem carregados:

- **dbt platform:** agendamento, registo de execuções, verificação de cada pull request e documentação num só serviço.
- **O seu próprio [orquestrador](/pt/glossary/data-orchestration/):** Airflow, Dagster, Prefect ou Azure Data Factory correm `dbt build` depois de o conector carregar os dados.
- **Um pipeline de verificações no Git:** GitHub Actions ou Azure DevOps constroem os modelos alterados num esquema à parte e correm os testes antes de a alteração entrar.

Boa prática: cada programador trabalha no seu esquema (`dbt_serhii`), as alterações só chegam à produção depois de verificadas, e o `dbt build` em produção corre os mesmos testes que em desenvolvimento.

## Quando o dbt faz sentido e quando não

**Faz sentido se:**
- existe um warehouse SQL na nuvem ou local e os dados já lá são carregados;
- o número de relatórios e modelos cresce e a lógica precisa de viver num só sítio;
- mais de uma pessoa trabalha com os dados;
- são precisos testes, documentação e [linhagem de dados](/pt/glossary/data-lineage/) para auditoria ou doadores.

**Pode passar sem ele se:**
- tudo vive no Power BI ou no Excel e não há warehouse;
- há três ou quatro tabelas que raramente mudam;
- é preciso tratar um fluxo de eventos em segundos: o dbt trabalha em lotes;
- a maior parte do trabalho não é SQL: tratamento complexo de texto ou imagens, ou machine learning. O dbt tem modelos em Python, mas não em todos os warehouses.

## Erros comuns

- **Um modelo gigante.** Mil linhas de SQL que fazem tudo: limpeza, junções, cálculos. Não se consegue testar nem reutilizar. Divida em staging, intermediate e marts.
- **Nomes de tabelas em vez de `ref()`.** Alguém escreveu `from analytics.stg_orders` diretamente. O dbt não conhece essa dependência e a ordem de execução parte-se.
- **Testes só para cumprir.** `unique` e `not_null` nas chaves são o mínimo. Os erros mais caros apanham-se com testes de relações, valores permitidos e regras de negócio.
- **Reconstruir tabelas enormes de hora a hora.** A fatura de cálculo cresce e a execução demora mais do que o intervalo. Factos grandes precisam de modelos incrementais.
- **Modelo incremental sem atualizações.** Um filtro pela data de criação perde linhas alteradas e tardias. Filtre pela data de alteração e defina um `unique_key`.
- **A lógica de volta ao BI.** O modelo dbt existe, mas por cima dele há dez medidas do Power BI com regras próprias. Mantenha a lógica de negócio no dbt ou num só [modelo semântico](/pt/glossary/semantic-model/), não nos dois ao mesmo tempo.
- **Desenvolver no esquema de produção.** Sem ambientes separados, cada experiência de um programador fica logo visível para quem usa os relatórios.

Se as fórmulas dos indicadores na sua empresa estão espalhadas por vistas, procedimentos e relatórios, [fale comigo](/pt/contact/): começamos por um mapa de indicadores e fontes e vemos como passar a lógica para o dbt sem parar os relatórios.
