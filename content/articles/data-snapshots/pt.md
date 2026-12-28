---
title: "Snapshots de dados: o que são, para que servem e como fazê-los"
description: "O que é um snapshot de dados, que tipos existem, onde são precisos e como construí-los: SQL, dbt snapshots, time travel no Snowflake e no Delta Lake, retenção e erros comuns."
date: 2026-12-28
services: [data-architecture, business-intelligence, data-quality]
tags: [snapshot de dados, instantâneo de dados, data warehouse, SCD2, dbt, arquitetura de dados, relatórios]
promo:
  hook: "Porque mudou o número de março?"
  tag: "Snapshots de dados: o que são e como fazer"
  cta: "Conseguiria reproduzir ao cêntimo o número da última reunião?"
---

Na reunião de 3 de abril o diretor financeiro vê uma receita de março de 12,4 milhões. Em maio, o mesmo relatório mostra 11,8 milhões. Ninguém se enganou: entretanto registaram-se devoluções, lançaram-se faturas tardias e corrigiram-se alguns documentos com data retroativa. Mas a pergunta "qual é o número certo e em que nos baseámos quando decidimos" fica sem resposta. É o snapshot de dados que lhe responde.

## O que é um snapshot de dados

Um **[snapshot](/pt/glossary/data-snapshot/)** (instantâneo de dados) é uma cópia guardada do estado dos dados num dado momento, que depois de guardada nunca mais muda. Cada snapshot tem uma data de corte: "stock a 31.03 às 23:59", "estado dos clientes no fim do trimestre".

A razão principal para existir: a maioria dos sistemas operacionais guarda só o estado atual. O CRM sabe em que estado está o cliente agora, mas não se lembra de há um mês. A contabilidade sabe o stock de hoje, não o da sexta-feira passada. Se esse estado não for guardado todos os dias, perde-se para sempre.

<figure class="bc-snap"><svg viewBox="0 0 600 300" role="img" aria-label="O stock na fonte muda todos os dias, e todas as noites o seu estado é copiado para uma coluna datada que nunca mais muda." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sav0{0%,27%{opacity:1}30%,100%{opacity:0}}@keyframes sav1{0%,27%{opacity:0}30%,57%{opacity:1}60%,100%{opacity:0}}@keyframes sav2{0%,57%{opacity:0}60%,96%{opacity:1}100%{opacity:0}}@keyframes saf{0%,100%{opacity:0}2%{opacity:.4}10%{opacity:0}}@keyframes sac0{0%,23%{opacity:0;transform:translateX(-24px)}28%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sac1{0%,53%{opacity:0;transform:translateX(-24px)}58%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sac2{0%,83%{opacity:0;transform:translateX(-24px)}88%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sap{0%,100%{transform:translateX(0);opacity:0}5%{opacity:1}60%{opacity:1}75%{transform:translateX(56px);opacity:0}}@media (prefers-reduced-motion:no-preference){.sav0{animation:sav0 10s linear infinite}.sav1{animation:sav1 10s linear infinite}.sav2{animation:sav2 10s linear infinite}.saf0,.saf1,.saf2{animation:saf 10s linear infinite}.saf0{animation-delay:2.2s}.saf1{animation-delay:5.2s}.saf2{animation-delay:8.2s}.sac0{animation:sac0 10s ease-out infinite}.sac1{animation:sac1 10s ease-out infinite}.sac2{animation:sac2 10s ease-out infinite}.sap{animation:sap 3.333s ease-in-out infinite}}.sav0,.sav1{opacity:0}.saf0,.saf1,.saf2,.sap{opacity:0}</style><text x="20" y="34" fill="#FF8A9B" font-size="14.5" font-weight="600">Fonte: estado atual</text><text x="330" y="34" fill="#FF8A9B" font-size="14.5" font-weight="600">Snapshots: estado no fim do dia</text><rect x="20" y="48" width="230" height="226" rx="8" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.4"/><rect class="saf0" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><rect class="saf1" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><rect class="saf2" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><text x="40" y="110" fill="#F4F6F8" font-size="17" font-weight="600">Café</text><text class="sav0" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">120</text><text class="sav1" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">96</text><text class="sav2" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">140</text><line x1="34" y1="135" x2="236" y2="135" stroke="rgba(201,206,214,0.16)"/><text x="40" y="168" fill="#F4F6F8" font-size="17" font-weight="600">Chá</text><text class="sav0" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">45</text><text class="sav1" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">45</text><text class="sav2" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">12</text><line x1="34" y1="193" x2="236" y2="193" stroke="rgba(201,206,214,0.16)"/><text x="40" y="226" fill="#F4F6F8" font-size="17" font-weight="600">Açúcar</text><text class="sav0" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">8</text><text class="sav1" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">30</text><text class="sav2" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">30</text><line x1="256" y1="161" x2="318" y2="161" stroke="#8A93A1" stroke-width="1.5" stroke-dasharray="3 4"/><path d="M311 156 L318 161 L311 166" fill="none" stroke="#8A93A1" stroke-width="1.5"/><text x="287" y="150" fill="#C9CED6" font-size="12.5" text-anchor="middle">à noite</text><circle class="sap" cx="262" cy="161" r="5" fill="#D90429"/><g class="sac0"><rect x="330" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="330" y="48" width="80" height="30" rx="8" fill="rgba(255,255,255,0.07)"/><text x="370" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">29.03</text><text x="370" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">120</text><text x="370" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">45</text><text x="370" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">8</text></g><g class="sac1"><rect x="420" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="420" y="48" width="80" height="30" rx="8" fill="rgba(255,255,255,0.07)"/><text x="460" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">30.03</text><text x="460" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">96</text><text x="460" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">45</text><text x="460" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">30</text></g><g class="sac2"><rect x="510" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="510" y="48" width="80" height="30" rx="8" fill="rgba(217,4,41,0.22)"/><text x="550" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">31.03</text><text x="550" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">140</text><text x="550" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">12</text><text x="550" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">30</text></g></svg><figcaption>A fonte só se lembra do estado atual. O snapshot guarda todas as noites uma cópia datada, e o estado de ontem já não desaparece.</figcaption></figure>

Vale a pena distinguir o snapshot analítico de duas coisas parecidas:

- **O snapshot de uma base de dados ou de um disco** na administração de sistemas é uma cópia de segurança para recuperar de uma falha. Guarda tudo, mas não serve para relatórios e normalmente vive poucos dias.
- **Um registo de eventos** (vendas, pagamentos, movimentos) já tem a data de cada registo, por isso o histórico reconstrói-se somando. O snapshot é necessário para estados: stock, estados, saldos, atributos que são reescritos no lugar.

## Para que servem

<figure class="bc-snap"><svg viewBox="0 0 600 316" role="img" aria-label="A receita de março num cálculo ao vivo muda a cada novo relatório por causa de devoluções e correções, enquanto no snapshot de 31 de março fica igual." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sbh{0%,28%{transform:scaleY(1)}36%,61%{transform:scaleY(0.917)}69%,94%{transform:scaleY(0.827)}100%{transform:scaleY(1)}}@keyframes sbt0{0%,28%{opacity:1}33%,95%{opacity:0}100%{opacity:1}}@keyframes sbt1{0%,30%{opacity:0}36%,61%{opacity:1}66%,100%{opacity:0}}@keyframes sbt2{0%,63%{opacity:0}69%,94%{opacity:1}99%,100%{opacity:0}}@keyframes sbg{0%,28%{opacity:0}34%{opacity:.9}50%{opacity:0}64%{opacity:0}69%{opacity:.9}85%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.sb-bar{transform-box:fill-box;transform-origin:bottom;animation:sbh 9s ease-in-out infinite}.sbt0{animation:sbt0 9s linear infinite}.sbt1{animation:sbt1 9s linear infinite}.sbt2{animation:sbt2 9s linear infinite}.sbg{animation:sbg 9s linear infinite}}.sbt1,.sbt2,.sbg{opacity:0}</style><text x="300" y="24" fill="#C9CED6" font-size="14" text-anchor="middle">Receita de março, milhões</text><text x="160" y="284" fill="#F4F6F8" font-size="15" font-weight="700" text-anchor="middle">Cálculo ao vivo</text><text x="440" y="284" fill="#F4F6F8" font-size="15" font-weight="700" text-anchor="middle">Snapshot a 31.03</text><line x1="40" y1="250" x2="560" y2="250" stroke="#8A93A1" stroke-width="1.3"/><rect class="sb-bar" x="110" y="94" width="100" height="156" rx="4" fill="rgba(201,206,214,0.55)" stroke="#C9CED6" stroke-width="1.2"/><rect class="sbg" x="104" y="88" width="112" height="162" rx="6" fill="none" stroke="#FF8A9B" stroke-width="2" stroke-dasharray="4 4"/><g class="sbt0"><text x="160" y="80" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12,4</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">relatório de 01.04</text></g><g class="sbt1"><text x="160" y="93" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12,1</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">relatório de 15.04</text></g><g class="sbt2"><text x="160" y="107" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">11,8</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">relatório de 02.05</text></g><rect x="390" y="94" width="100" height="156" rx="4" fill="rgba(217,4,41,0.6)" stroke="#D90429" stroke-width="1.4"/><text x="440" y="80" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12,4</text><g transform="translate(440 32)"><rect x="-8" y="-4" width="16" height="12" rx="2" fill="#FF8A9B"/><path d="M-5 -4 V-8 A5 5 0 0 1 5 -8 V-4" fill="none" stroke="#FF8A9B" stroke-width="2"/></g><text x="440" y="58" fill="#FF8A9B" font-size="12.5" text-anchor="middle">congelado</text></svg><figcaption>Devoluções, faturas tardias e correções retroativas mudam o mês passado. O snapshot guarda o número que se viu na reunião.</figcaption></figure>

- **Relatórios reproduzíveis.** Um número mostrado à administração, a um doador ou a um regulador tem de se reproduzir um ano depois. O mês fechado fica congelado num snapshot, e as correções vão para o período seguinte ou para um ajuste à parte.
- **Histórico de estados.** Stock no fim de cada dia, contas a receber no fim do mês, clientes ativos no início da semana. Sem snapshots estas séries simplesmente não existem.
- **Análise de mudanças.** Comparar dois snapshots mostra quem passou de "ativo" a "perdido", que produtos saíram da gama, de quem mudou o limite de crédito.
- **Auditoria e investigação.** O que o sistema mostrava no dia em que se decidiu. Importa nas finanças, nas compras, nos programas humanitários e onde quer que o trabalho seja verificado depois.
- **Treino de modelos.** Um modelo de previsão de abandono tem de aprender com o que se sabia no momento da previsão, não com os dados de hoje. Caso contrário o futuro entra no treino e o modelo parece mais preciso do que é.

## Tipos de snapshots

| Tipo | O que guarda | Exemplo | Quando escolher |
|---|---|---|---|
| Completo periódico | cópia da tabela inteira em cada data | stock de todos os produtos todas as noites | tabela pequena, consultas simples |
| Facto periódico | um agregado no fim do período | saldo da conta no fim do mês | interessam totais, não cada linha |
| Acumulado | uma linha por processo, datas das etapas preenchem-se | encomenda: criada, paga, expedida, entregue | processo com etapas conhecidas em que a duração importa |
| Só alterações (SCD2) | nova versão da linha quando algo muda | cliente mudou de segmento ou de gestor | tabela grande em que muda uma pequena parte das linhas |
| Time travel do warehouse | versões anteriores da tabela durante alguns dias | `AT` no Snowflake, `TIMESTAMP AS OF` no Delta Lake | desfazer depressa um erro ou ver o estado de ontem |

O snapshot acumulado comporta-se de forma diferente dos outros: a linha não é acrescentada todos os dias, é atualizada quando o processo passa uma etapa.

<figure class="bc-snap"><svg viewBox="0 0 600 220" role="img" aria-label="Snapshot acumulado: uma linha de encomenda em que as datas das etapas se preenchem com o tempo, e no fim calcula-se a duração." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes scc0{0%,6%{opacity:0}10%,94%{opacity:1}100%{opacity:0}}@keyframes sch0{0%,6%{opacity:0}9%{opacity:1}18%,100%{opacity:0}}@keyframes scc1{0%,21%{opacity:0}25%,94%{opacity:1}100%{opacity:0}}@keyframes sch1{0%,21%{opacity:0}24%{opacity:1}33%,100%{opacity:0}}@keyframes scc2{0%,36%{opacity:0}40%,94%{opacity:1}100%{opacity:0}}@keyframes sch2{0%,36%{opacity:0}39%{opacity:1}48%,100%{opacity:0}}@keyframes scc3{0%,51%{opacity:0}55%,94%{opacity:1}100%{opacity:0}}@keyframes sch3{0%,51%{opacity:0}54%{opacity:1}63%,100%{opacity:0}}@keyframes scc4{0%,66%{opacity:0}70%,94%{opacity:1}100%{opacity:0}}@keyframes sch4{0%,66%{opacity:0}69%{opacity:1}78%,100%{opacity:0}}@keyframes scm{0%{transform:translateX(0)}6%{transform:translateX(0)}10%,21%{transform:translateX(0px)}25%,36%{transform:translateX(88px)}40%,51%{transform:translateX(183px)}55%,66%{transform:translateX(285px)}94%{transform:translateX(371px)}100%{transform:translateX(0)}}@media (prefers-reduced-motion:no-preference){.scc0{animation:scc0 10s linear infinite}.sch0{animation:sch0 10s linear infinite}.scc1{animation:scc1 10s linear infinite}.sch1{animation:sch1 10s linear infinite}.scc2{animation:scc2 10s linear infinite}.sch2{animation:sch2 10s linear infinite}.scc3{animation:scc3 10s linear infinite}.sch3{animation:sch3 10s linear infinite}.scc4{animation:scc4 10s linear infinite}.sch4{animation:sch4 10s linear infinite}.scm{animation:scm 10s ease-in-out infinite}}.sch0,.sch1,.sch2,.sch3,.sch4{opacity:0}</style><rect x="10" y="40" width="580" height="44" rx="8" fill="rgba(255,255,255,0.06)"/><text x="75.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Encomenda</text><text x="181.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Criada</text><text x="269.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Paga</text><text x="364.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Expedida</text><text x="466.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Entregue</text><text x="552.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Dias</text><rect x="10" y="92" width="580" height="60" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><text x="75.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">#50417</text><rect x="144" y="100" width="74" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch0" x="144" y="100" width="74" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc0" x="181.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">02.03</text><rect x="232" y="100" width="74" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch1" x="232" y="100" width="74" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc1" x="269.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">03.03</text><rect x="320" y="100" width="88" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch2" x="320" y="100" width="88" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc2" x="364.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">06.03</text><rect x="422" y="100" width="88" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch3" x="422" y="100" width="88" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc3" x="466.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">09.03</text><rect x="524" y="100" width="56" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch4" x="524" y="100" width="56" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc4" x="552.0" y="128" fill="#FF8A9B" font-size="19" font-weight="700" text-anchor="middle">7</text><g class="scm"><path d="M181 162 l-7 10 h14 z" fill="#D90429"/></g><line x1="140" y1="196" x2="584" y2="196" stroke="#8A93A1" stroke-width="1"/><path d="M577 191 L585 196 L577 201" fill="none" stroke="#8A93A1" stroke-width="1.2"/></svg><figcaption>Snapshot acumulado: a linha não é acrescentada todos os dias, é atualizada quando o processo passa a etapa seguinte.</figcaption></figure>

A abordagem "só alterações" é conhecida como [dimensões de variação lenta tipo 2](/pt/glossary/slowly-changing-dimension/) (SCD2): cada versão da linha tem data de início e de fim de validade. Tecnicamente também é um snapshot, apenas comprimido: o estado em qualquer data reconstrói-se com uma consulta.

## Como fazer snapshots

### 1. Cópia completa diária em SQL

A opção mais simples e fiável para tabelas pequenas. A execução tem de ser [idempotente](/pt/glossary/idempotency/): repetir para a mesma data não pode duplicar linhas.

```sql
-- todas as noites às 23:30: snapshot do stock nos armazéns
BEGIN;

DELETE FROM snap.stock_daily
WHERE snapshot_date = CURRENT_DATE;

INSERT INTO snap.stock_daily (snapshot_date, warehouse_id, product_id, qty, reserved, unit_cost)
SELECT CURRENT_DATE, warehouse_id, product_id, qty, reserved, unit_cost
FROM erp.stock;

COMMIT;
```

O estado em qualquer data lê-se agora com um filtro:

```sql
SELECT warehouse_id, sum(qty * unit_cost) AS stock_value
FROM snap.stock_daily
WHERE snapshot_date = DATE '2026-03-31'
GROUP BY warehouse_id;
```

E comparar dois snapshots mostra exatamente o que mudou:

```sql
SELECT coalesce(a.warehouse_id, b.warehouse_id) AS warehouse_id,
       coalesce(a.product_id, b.product_id)     AS product_id,
       a.qty AS qty_before,
       b.qty AS qty_after
FROM (SELECT * FROM snap.stock_daily WHERE snapshot_date = DATE '2026-03-30') a
FULL JOIN (SELECT * FROM snap.stock_daily WHERE snapshot_date = DATE '2026-03-31') b
  ON a.warehouse_id = b.warehouse_id AND a.product_id = b.product_id
WHERE a.qty IS DISTINCT FROM b.qty;
```

### 2. Só alterações: dbt snapshots

Quando a tabela é grande e muda apenas uma pequena parte das linhas, uma cópia completa diária sai cara. O dbt tem um mecanismo próprio que compara a fonte com a última versão e acrescenta uma nova só para as linhas alteradas. Eis a definição em YAML (dbt 1.9 e posteriores):

```yaml
snapshots:
  - name: customers_snapshot
    relation: source('crm', 'customers')
    config:
      schema: snapshots
      unique_key: customer_id
      strategy: timestamp      # nova versão quando muda updated_at
      updated_at: updated_at
```

O comando `dbt snapshot`, corrido a horas, mantém uma tabela com as colunas `dbt_valid_from` e `dbt_valid_to`. Os clientes no fim de março:

```sql
SELECT *
FROM snapshots.customers_snapshot
WHERE dbt_valid_from <= TIMESTAMP '2026-03-31 23:59:59'
  AND (dbt_valid_to IS NULL OR dbt_valid_to > TIMESTAMP '2026-03-31 23:59:59');
```

Se a fonte não tiver uma data de alteração fiável, existe a estratégia `check`: o dbt compara os valores das colunas escolhidas.

### 3. Time travel no warehouse

Os warehouses modernos guardam sozinhos versões anteriores das tabelas. No Snowflake:

```sql
SELECT * FROM erp.stock AT (TIMESTAMP => '2026-03-31 23:59:59'::timestamp_ltz);
```

No Delta Lake (Databricks, Microsoft Fabric):

```sql
SELECT * FROM erp.stock TIMESTAMP AS OF '2026-03-31 23:59:59';
```

É prático para desfazer uma carga errada ou ver o estado de ontem. Mas o [time travel](/pt/glossary/time-travel/) não substitui os snapshots: as versões vivem pouco tempo (no Snowflake um dia por omissão; no Delta Lake o VACUUM apaga os ficheiros antigos, normalmente ao fim de 7 dias), e mantê-las durante anos é caro. Para relatórios de períodos passados são precisos snapshots explícitos.

### 4. Snapshot acumulado

Uma tabela com uma linha por encomenda, pedido ou concurso, em que cada etapa tem a sua coluna de data. O pipeline atualiza todos os dias as linhas que passaram uma nova etapa e calcula as durações. Um snapshot assim responde a "quantos dias em média do pagamento à entrega" com uma consulta simples.

## Quanto custa e como guardar

<figure class="bc-snap"><svg viewBox="0 0 600 230" role="img" aria-label="Um ano de snapshots completos diários de uma tabela de 2 milhões de linhas acumula 730 milhões de linhas; guardando só as alterações, cerca de 7,3 milhões." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sdg{0%,6%{transform:scaleX(0)}70%,94%{transform:scaleX(1)}100%{transform:scaleX(1);opacity:0}}@keyframes sdt{0%,66%{opacity:0}74%,94%{opacity:1}100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.sd-b{transform-box:fill-box;transform-origin:left;animation:sdg 8s cubic-bezier(.3,0,.3,1) infinite}.sd-t{animation:sdt 8s linear infinite}}</style><text x="10" y="26" fill="#C9CED6" font-size="14">Tabela de 2 milhões de linhas, 1% muda por dia, num ano</text><text x="10" y="62" fill="#F4F6F8" font-size="15" font-weight="700">Cópia completa diária</text><rect x="10" y="74" width="560" height="30" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(201,206,214,0.18)"/><rect class="sd-b" x="10" y="74" width="560.0" height="30" rx="4" fill="rgba(201,206,214,0.55)" stroke="#C9CED6" stroke-width="1.2"/><text class="sd-t" x="556" y="95" fill="#07090D" font-size="15" font-weight="700" text-anchor="end">730 milhões de linhas</text><text x="10" y="144" fill="#F4F6F8" font-size="15" font-weight="700">Só alterações (SCD2)</text><rect x="10" y="156" width="560" height="30" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(201,206,214,0.18)"/><rect class="sd-b" x="10" y="156" width="6.0" height="30" rx="4" fill="#D90429" stroke="#FF8A9B" stroke-width="1.2"/><text class="sd-t" x="28" y="177" fill="#FF8A9B" font-size="15" font-weight="700" text-anchor="start">7,3 milhões de linhas</text></svg><figcaption>A cópia diária completa é simples, mas cresce cem vezes mais depressa. Por isso, nas tabelas grandes guardam-se só as alterações, ou cópias diárias durante 90 dias e de fim de mês a seguir.</figcaption></figure>

As contas para uma tabela de 2 milhões de linhas em que 1% muda por dia: a cópia completa diária dá 730 milhões de linhas por ano, o SCD2 cerca de 7,3 milhões. Por isso funciona uma combinação:

1. **Cópias completas diárias** para tabelas pequenas (referências, stock, planos), e por um prazo limitado, por exemplo 90 dias.
2. **Snapshots de fim de mês** para sempre: são esses que pedem auditores, doadores e administração.
3. **SCD2** para tabelas grandes com atributos que mudam pouco: clientes, contratos, colaboradores.
4. **Time travel** como seguro contra cargas erradas, não como arquivo.

Mais uma regra: os snapshots guardam estados, por isso não se somam ao longo das datas. O stock a 30.03 mais o stock a 31.03 não é stock nenhum. Estas medidas chamam-se [semiaditivas](/pt/glossary/semi-additive-measure/): somam-se por produtos ou armazéns, mas no tempo usa-se o valor da última data ou uma média.

## Erros comuns

- **Um snapshot falhado não se recupera.** Se a execução noturna falhou, o estado desse dia perdeu-se para sempre: a fonte já o reescreveu. São precisos alertas de falha e uma verificação de que o snapshot de hoje existe e tem o número de linhas esperado.
- **Snapshot a meio da carga.** A cópia foi feita enquanto o ERP ainda lançava os documentos do dia, e metade das faturas ficou de fora. A hora do snapshot tem de acompanhar o ciclo da fonte.
- **Fuso horário.** Um servidor em UTC tira o "fim do dia" às 02:00 de Kyiv ou às 22:00 do dia anterior. A data de corte tem de estar explícita na hora do negócio.
- **Sem idempotência.** Repetir para a mesma data duplica o stock. DELETE mais INSERT numa transação, ou MERGE por chave com a data de corte, resolve isto.
- **Somar stock ao longo dos dias.** Um relatório "stock de março" soma 31 snapshots diários e mostra um número 31 vezes maior do que o real.
- **Guardar só o resultado.** Guardou-se o número final, mas não os dados de onde foi calculado. Um ano depois ninguém sabe explicar de onde veio. Guarde o nível de detalhe a partir do qual o relatório é construído.
- **Corrigir o passado em silêncio.** Alguém recalculou o snapshot de março "porque havia um erro", e o relatório mostrado a um doador deixou de se reproduzir. Os snapshots fechados só mudam por um ajuste explícito, com motivo e data.

Se os números de períodos passados nos seus relatórios andam a mudar e nada responde a "o que víamos no dia da decisão", [fale comigo](/pt/contact/): definimos que estados guardar, com que frequência e durante quanto tempo.
