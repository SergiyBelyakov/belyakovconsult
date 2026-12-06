---
title: "Como planear e construir um modelo semântico: passo a passo, com um exemplo"
description: "O que planear antes da primeira tabela, 10 passos para um modelo semântico de vendas, camada de medidas, DAX, RLS, Git e verificação."
date: 2026-12-07
services: [business-intelligence, data-architecture, data-governance]
tags: [modelo semântico, Power BI, esquema em estrela, DAX, tabela de datas, RLS, TMDL, Best Practice Analyzer]
promo:
  hook: "Um modelo em 7 passos"
  tag: "Modelo semântico passo a passo"
  cta: "Quantas medidas do seu modelo têm descrição?"
---

A maioria dos modelos semânticos nasce assim: ligam-se as tabelas que estavam à mão, desenham-se algumas relações, escrevem-se medidas para o primeiro relatório. Um ano depois o modelo tem 300 medidas, entre elas «Margem», «Margem 2» e «Margem nova», e o relatório demora um minuto a abrir.

O problema não é o DAX nem o Power BI. O modelo começou sem plano. Abaixo: o que planear antes da primeira tabela, como montar o modelo passo a passo e como verificar que é bom. O que é um modelo semântico e que tipos existem, expliquei num artigo à parte: [modelo semântico: tipos, para que serve e como construir](/pt/insights/semantic-model-guide/).

Este é o exemplo a que queremos chegar: um modelo «Vendas» ilustrativo, montado pela ordem em que vale a pena construí-lo.

<figure class="bc-sem"><svg viewBox="0 0 520 1010" role="img" aria-label="Um modelo semântico de vendas exemplar monta-se passo a passo: factos, tabela de datas, dimensões com relações, medidas, hierarquias, uma função RLS e um selo de qualidade" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sbIn{0%{opacity:0}100%{opacity:1}}@media (prefers-reduced-motion:no-preference){@keyframes sbS0{0%,0.0%{opacity:0;transform:translateY(8px)}2.5%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS0{animation:sbS0 24s ease-out infinite}@keyframes sbC0{0%,0.0%{opacity:0}1.5%,13.3%{opacity:1}14.3%,100%{opacity:0}}.sbC0{animation:sbC0 24s linear infinite}@keyframes sbS1{0%,14.3%{opacity:0;transform:translateY(8px)}16.8%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS1{animation:sbS1 24s ease-out infinite}@keyframes sbC1{0%,14.3%{opacity:0}15.8%,27.6%{opacity:1}28.6%,100%{opacity:0}}.sbC1{animation:sbC1 24s linear infinite}@keyframes sbS2{0%,28.6%{opacity:0;transform:translateY(8px)}31.1%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS2{animation:sbS2 24s ease-out infinite}@keyframes sbC2{0%,28.6%{opacity:0}30.1%,41.9%{opacity:1}42.9%,100%{opacity:0}}.sbC2{animation:sbC2 24s linear infinite}@keyframes sbS3{0%,42.9%{opacity:0;transform:translateY(8px)}45.4%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS3{animation:sbS3 24s ease-out infinite}@keyframes sbC3{0%,42.9%{opacity:0}44.4%,56.1%{opacity:1}57.1%,100%{opacity:0}}.sbC3{animation:sbC3 24s linear infinite}@keyframes sbS4{0%,57.1%{opacity:0;transform:translateY(8px)}59.6%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS4{animation:sbS4 24s ease-out infinite}@keyframes sbC4{0%,57.1%{opacity:0}58.6%,70.4%{opacity:1}71.4%,100%{opacity:0}}.sbC4{animation:sbC4 24s linear infinite}@keyframes sbS5{0%,71.4%{opacity:0;transform:translateY(8px)}73.9%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS5{animation:sbS5 24s ease-out infinite}@keyframes sbC5{0%,71.4%{opacity:0}72.9%,84.7%{opacity:1}85.7%,100%{opacity:0}}.sbC5{animation:sbC5 24s linear infinite}@keyframes sbS6{0%,85.7%{opacity:0;transform:translateY(8px)}88.2%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS6{animation:sbS6 24s ease-out infinite}@keyframes sbC6{0%,85.7%{opacity:0}87.2%,99.0%{opacity:1}100.0%,100%{opacity:0}}.sbC6{animation:sbC6 24s linear infinite}@keyframes sbF{to{stroke-dashoffset:-24}}.sbf{animation:sbF 1.1s linear infinite}.sbFinal{display:none}@keyframes sbG{0%,100%{opacity:.35}50%{opacity:1}}.sbg{animation:sbG 1.6s ease-in-out infinite}}@media (prefers-reduced-motion:reduce){.sbCap{display:none}}.sbC0{opacity:0}.sbC1{opacity:0}.sbC2{opacity:0}.sbC3{opacity:0}.sbC4{opacity:0}.sbC5{opacity:0}.sbC6{opacity:0}@media (prefers-reduced-motion:reduce){.sbC0{opacity:0}.sbC1{opacity:0}.sbC2{opacity:0}.sbC3{opacity:0}.sbC4{opacity:0}.sbC5{opacity:0}.sbC6{opacity:0}}</style><g class="sbS0"><rect x="150" y="290" width="220" height="254" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="164" y="320" fill="#F4F6F8" font-size="22" font-weight="700">Vendas</text><line x1="150" y1="332" x2="370" y2="332" stroke="#E2B85C" stroke-opacity=".5"/><text x="164" y="358" fill="#8A93A1" font-size="18">Data (chave)</text><text x="164" y="384" fill="#8A93A1" font-size="18">Produto (chave)</text><text x="164" y="410" fill="#8A93A1" font-size="18">Cliente (chave)</text><text x="164" y="436" fill="#8A93A1" font-size="18">Loja (chave)</text><text x="164" y="462" fill="#C9CED6" font-size="18">Quantidade</text><text x="164" y="488" fill="#C9CED6" font-size="18">Valor sem IVA</text><text x="260.0" y="530" fill="#E2B85C" font-size="16" font-weight="600" text-anchor="middle">1 linha = linha do talão</text></g><g class="sbS1"><rect x="10" y="64" width="205" height="182" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="24" y="94" fill="#F4F6F8" font-size="22" font-weight="700">Data</text><line x1="10" y1="106" x2="215" y2="106" stroke="#C9CED6" stroke-opacity=".5"/><text x="24" y="132" fill="#C9CED6" font-size="18">Data</text><text x="24" y="158" fill="#C9CED6" font-size="18">Mês</text><text x="24" y="184" fill="#C9CED6" font-size="18">Ano</text><rect x="88" y="76" width="119" height="24" rx="4" fill="rgba(226,184,92,0.18)"/><text x="147.5" y="93" fill="#E2B85C" font-size="13" font-weight="600" text-anchor="middle">tabela de datas</text><g><path class="sbf" d="M112 246 L180 290" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="180" cy="290" r="5" fill="#E2B85C"/><text x="100" y="270" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="190" y="284" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g></g><g class="sbS2"><rect x="305" y="64" width="205" height="182" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="319" y="94" fill="#F4F6F8" font-size="22" font-weight="700">Produto</text><line x1="305" y1="106" x2="510" y2="106" stroke="#C9CED6" stroke-opacity=".5"/><text x="319" y="132" fill="#C9CED6" font-size="18">Produto</text><text x="319" y="158" fill="#C9CED6" font-size="18">Categoria</text><text x="319" y="184" fill="#C9CED6" font-size="18">Marca</text><rect x="10" y="586" width="205" height="154" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="24" y="616" fill="#F4F6F8" font-size="22" font-weight="700">Cliente</text><line x1="10" y1="628" x2="215" y2="628" stroke="#C9CED6" stroke-opacity=".5"/><text x="24" y="654" fill="#C9CED6" font-size="18">Cliente</text><text x="24" y="680" fill="#C9CED6" font-size="18">Segmento</text><rect x="305" y="586" width="205" height="154" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="319" y="616" fill="#F4F6F8" font-size="22" font-weight="700">Loja</text><line x1="305" y1="628" x2="510" y2="628" stroke="#C9CED6" stroke-opacity=".5"/><text x="319" y="654" fill="#C9CED6" font-size="18">Loja</text><text x="319" y="680" fill="#C9CED6" font-size="18">Região</text><g><path class="sbf" d="M408 246 L340 290" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="340" cy="290" r="5" fill="#E2B85C"/><text x="420" y="270" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="330" y="284" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g><g><path class="sbf" d="M112 586 L180 544" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="180" cy="544" r="5" fill="#E2B85C"/><text x="98" y="574" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="192" y="562" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g><g><path class="sbf" d="M408 586 L340 544" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="340" cy="544" r="5" fill="#E2B85C"/><text x="422" y="574" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="328" y="562" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g></g><g class="sbS3"><rect x="30" y="786" width="460" height="150" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="44" y="816" fill="#F4F6F8" font-size="22" font-weight="700">_Medidas</text><line x1="30" y1="828" x2="490" y2="828" stroke="#E2B85C" stroke-opacity=".5"/><path d="M44.0 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="86.0" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Vendas</text><text x="52.0" y="888" fill="#C9CED6" font-size="17">∑ Receita</text><text x="52.0" y="914" fill="#C9CED6" font-size="17">∑ Quantidade</text><path d="M197.33333333333334 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="239.33333333333334" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Margem</text><text x="205.33333333333334" y="888" fill="#C9CED6" font-size="17">∑ Margem</text><text x="205.33333333333334" y="914" fill="#C9CED6" font-size="17">∑ Margem %</text><path d="M350.6666666666667 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="392.6666666666667" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Tempo</text><text x="358.6666666666667" y="888" fill="#C9CED6" font-size="17">∑ Receita AA</text><text x="358.6666666666667" y="914" fill="#C9CED6" font-size="17">∑ Δ vs AA</text><path class="sbf" d="M260 740 V786" stroke="#E2B85C" stroke-width="2" stroke-dasharray="5 5"/></g><g class="sbS4"><rect x="18" y="204" width="189" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#22D3EE"/><text x="112.5" y="226" fill="#7FE3F2" font-size="15" font-weight="600" text-anchor="middle">Ano › Trimestre › Mês</text><rect x="313" y="204" width="189" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#22D3EE"/><text x="407.5" y="226" fill="#7FE3F2" font-size="15" font-weight="600" text-anchor="middle">Categoria › Produto</text></g><g class="sbS5"><rect x="313" y="698" width="189" height="32" rx="4" fill="rgba(217,4,41,0.18)" stroke="#D90429" stroke-width="1.8"/><rect x="325" y="712" width="12" height="10" rx="2" fill="#D90429"/><path d="M327 712 v-3 a4 4 0 0 1 8 0 v3" fill="none" stroke="#D90429" stroke-width="2"/><text x="345" y="720" fill="#FF8A9B" font-size="15" font-weight="700">Função «Região»</text></g><g class="sbS6"><rect x="160" y="8" width="200" height="44" rx="22" fill="rgba(226,184,92,0.16)" stroke="#E2B85C" stroke-width="2"/><circle class="sbg" cx="186" cy="30" r="11" fill="#E2B85C"/><path d="M180 30 l4 4 l8 -8" stroke="#14161c" stroke-width="2.6" fill="none"/><text x="276" y="37" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Certificado</text></g><circle cx="170" cy="958" r="6" fill="#5A6475"/><circle class="sbS0" cx="170" cy="958" r="6" fill="#E2B85C"/><circle cx="200" cy="958" r="6" fill="#5A6475"/><circle class="sbS1" cx="200" cy="958" r="6" fill="#E2B85C"/><circle cx="230" cy="958" r="6" fill="#5A6475"/><circle class="sbS2" cx="230" cy="958" r="6" fill="#E2B85C"/><circle cx="260" cy="958" r="6" fill="#5A6475"/><circle class="sbS3" cx="260" cy="958" r="6" fill="#E2B85C"/><circle cx="290" cy="958" r="6" fill="#5A6475"/><circle class="sbS4" cx="290" cy="958" r="6" fill="#E2B85C"/><circle cx="320" cy="958" r="6" fill="#5A6475"/><circle class="sbS5" cx="320" cy="958" r="6" fill="#E2B85C"/><circle cx="350" cy="958" r="6" fill="#5A6475"/><circle class="sbS6" cx="350" cy="958" r="6" fill="#E2B85C"/><text class="sbCap sbC0" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">1. Factos num único grão</text><text class="sbCap sbC1" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">2. Tabela de datas sem lacunas</text><text class="sbCap sbC2" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">3. Dimensões, relações 1:*, num sentido</text><text class="sbCap sbC3" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">4. Tabela de medidas com pastas</text><text class="sbCap sbC4" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">5. Hierarquias para detalhar</text><text class="sbCap sbC5" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">6. Função RLS: cada região vê o seu</text><text class="sbCap sbC6" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">7. Reconciliado com a origem e certificado</text><text class="sbFinal" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Modelo «Vendas» exemplar: 7 passos</text></svg><figcaption>Exemplo ilustrativo. O modelo monta-se pela ordem em que vale a pena construí-lo: factos, data, dimensões, medidas, hierarquias, segurança, verificação.</figcaption></figure>

## Primeiro o plano: cinco documentos antes da primeira tabela

O plano leva um ou dois dias e poupa meses de retrabalho. É isto que deve conter.

**1. Perguntas e decisões.** Escreva 10 a 20 perguntas a que o modelo deve responder: «qual a margem por categoria este mês face ao ano passado», «que lojas estão abaixo do plano». Cada pergunta é uma futura medida e um conjunto de dimensões.

**2. Um dicionário de medidas.** Para cada indicador: nome para pessoas, fórmula por palavras, origem, responsável, formato. Se dois gestores calculam a margem de forma diferente, vê-se aqui e não numa reunião depois do lançamento.

| Medida | Fórmula por palavras | Origem | Responsável | Formato |
|---|---|---|---|---|
| Receita | soma das linhas do talão sem IVA e sem devoluções | sistema de caixa | diretor financeiro | moeda, sem decimais |
| Margem % | (receita menos custo) / receita | caixa, contabilidade | diretor financeiro | percentagem, 1 casa |
| Talão médio | receita / número de talões | sistema de caixa | diretor comercial | moeda |

Exemplo ilustrativo. A fórmula por palavras importa mais do que o DAX: mostra o que foi acordado.

**3. Uma matriz de processos e dimensões (bus matrix).** As linhas são processos de negócio que serão tabelas de factos, as colunas são dimensões partilhadas. Um visto significa que o processo é analisado por essa dimensão.

| Processo (facto) | Data | Produto | Cliente | Loja | Gestor |
|---|---|---|---|---|---|
| Vendas | ✓ | ✓ | ✓ | ✓ | ✓ |
| Devoluções | ✓ | ✓ | ✓ | ✓ | |
| Stock | ✓ | ✓ | | ✓ | |
| Plano de vendas | ✓ (mês) | ✓ (categoria) | | ✓ | ✓ |

Exemplo ilustrativo. A matriz mostra duas coisas de uma vez. Data, Produto e Loja são partilhadas, por isso constroem-se uma só vez para todos os factos. O plano é definido por mês e categoria, por isso não se liga diretamente às vendas diárias.

**4. O grão de cada tabela de factos.** Uma frase: «uma linha de vendas é uma linha do talão». Um grão errado estraga todos os números a seguir e é o mais caro de corrigir.

**5. Requisitos não funcionais.** Quem vê e o que cada um pode ver (futuras funções RLS), quão frescos têm de ser os dados, quantas linhas em alguns anos. Daqui decorre o modo de armazenamento.

## Construir: 10 passos no modelo «Vendas»

O exemplo é ilustrativo e em Power BI. No Analysis Services Tabular os passos são os mesmos.

### Passo 1. Origem: vistas do armazém de dados, não ficheiros

Use tabelas ou vistas do armazém de dados já limpas. No Power Query deixe apenas renomeações, tipos e filtros que o motor consegue enviar para a origem ([query folding](/pt/glossary/query-folding/)). Transformações complexas dentro do modelo de um relatório depressa se tornam mais uma versão da verdade.

### Passo 2. Uma tabela de factos num único grão

O facto tem apenas chaves de dimensões e números: quantidade, valor, custo. Descrições de texto (nome do produto, morada da loja) ficam nas dimensões. Chaves inteiras tornam o modelo menor e mais rápido.

### Passo 3. Dimensões: uma linha por chave

Verifique a unicidade da chave em cada dimensão antes de criar a relação. Uma chave duplicada dá um erro de relação ou muitos para muitos e números a dobrar. Onde a história importa (o cliente passou para outro gestor), é preciso uma [dimensão de alteração lenta](/pt/glossary/slowly-changing-dimension/) do tipo 2.

### Passo 4. A tabela de datas

Uma dimensão própria com todos os dias sem lacunas, da primeira à última data dos factos, marcada como [tabela de datas](/pt/glossary/date-table/). Colunas: data, mês, número do mês para ordenar, trimestre, ano, ano fiscal se for diferente.

Se o facto tem várias datas (encomenda e expedição), só uma relação com a tabela de datas está ativa. A outra fica inativa e ativa-se dentro de uma medida com `USERELATIONSHIP`.

### Passo 5. Relações: um para muitos, filtro num sentido

Cada dimensão filtra o facto, e só nesse sentido. Filtros bidirecionais e muitos para muitos só quando não há alternativa, com um comentário a explicar porquê. Oculte as chaves nos factos: os utilizadores usam campos das dimensões.

### Passo 6. A camada de medidas

Crie uma tabela própria para as medidas e organize-as em pastas. Primeiro as medidas base, depois as derivadas, que as referenciam:

```
Receita = SUM ( 'Vendas'[Valor sem IVA] )

Custo = SUM ( 'Vendas'[Custo] )

Margem = [Receita] - [Custo]

Margem % = DIVIDE ( [Margem], [Receita] )

Receita AA =
CALCULATE (
    [Receita],
    SAMEPERIODLASTYEAR ( 'Data'[Data] )
)
```

Regras que compensam:

- **Medidas explícitas em vez de somas implícitas.** Oculte as colunas numéricas dos factos para que os relatórios nunca mostrem «Soma de Valor sem IVA».
- **Nomes de negócio**, sem prefixos técnicos. «Margem %», não «m_pct_2».
- **Formato e descrição em cada medida.** A descrição é vista pelos utilizadores e pelo assistente de IA que responde a perguntas sobre o modelo.
- **Grupos de cálculo (calculation groups)** quando as mesmas variantes servem muitas medidas: acumulado do ano, ano anterior, variação face ao ano anterior. Um grupo com três itens em vez de 30 medidas quase iguais. O Power BI Desktop permite criá-los diretamente na vista de modelo.

### Passo 7. Hierarquias, ordenação, nomes

As hierarquias «Ano › Trimestre › Mês» e «Categoria › Produto» dão detalhe com um clique. Ordene o nome do mês pelo número do mês, senão abril aparece primeiro. Oculte colunas técnicas e dê às restantes os nomes que a empresa usa.

### Passo 8. Segurança

Funções [RLS](/pt/insights/row-level-security/) para linhas (o gestor regional vê a sua região) e [OLS](/pt/glossary/object-level-security/) para tabelas ou colunas sensíveis. Teste cada função com um utilizador de teste e reconcilie: a soma de todas as funções é igual ao total.

### Passo 9. Modo de armazenamento e atualização

- **[Import](/pt/glossary/import-mode/)** com [atualização incremental](/pt/glossary/incremental-refresh/) serve a maioria dos modelos: rápido e previsível.
- **[DirectQuery](/pt/glossary/directquery/)** quando é preciso frescura de minutos, à custa de velocidade e carga na origem.
- **[Direct Lake](/pt/glossary/direct-lake/)** no Microsoft Fabric lê tabelas Delta do OneLake sem importação separada.
- **Agregações** para factos muito grandes: parte das consultas vai a uma tabela resumida, o detalhe vai à origem.

### Passo 10. Código, ambientes, publicação

Guarde o modelo como projeto [PBIP com TMDL](/pt/glossary/pbip-tmdl/) no Git: as alterações ficam visíveis linha a linha e podem ser revistas antes da integração. O Power BI Desktop tem uma vista TMDL onde o modelo se edita como texto. Publique através de um [pipeline de implementação](/pt/glossary/deployment-pipeline/) com fases de desenvolvimento, teste e produção. Marque o modelo pronto e verificado como certificado e construa relatórios «finos» sobre ele.

## Como verificar que o modelo é bom

**Reconciliar os números.** Escolha 5 a 10 medidas-chave e reconcilie-as com a origem ou com relatórios aprovados em vários períodos. Registe: medida, período, valor na origem, valor no modelo, diferença, explicação.

**Velocidade.** O DAX Studio mostra quanto tempo a consulta passou no motor de armazenamento e no motor de fórmulas. O VertiPaq Analyzer mostra que colunas ocupam mais espaço. O culpado habitual é uma coluna de alta [cardinalidade](/pt/glossary/cardinality/), como uma data com hora ao segundo ou um identificador de transação que ninguém filtra.

**Regras.** O Best Practice Analyzer no Tabular Editor verifica dezenas de problemas comuns: relações bidirecionais, medidas sem formato, chaves visíveis, tipos de vírgula flutuante. No Microsoft Fabric pode correr o mesmo a partir de um notebook com a biblioteca semantic-link-labs.

**Segurança.** Ver como cada função e reconciliar as somas por função com o total.

Esta é a diferença entre um modelo construído sem plano e um construído pelos passos acima:

<figure class="bc-sem"><svg viewBox="0 0 520 872" role="img" aria-label="Um modelo mau com esparguete de relações bidirecionais contra uma estrela limpa" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes sgF{to{stroke-dashoffset:-20}}.sgf{animation:sgF .9s linear infinite}@keyframes sgR{to{stroke-dashoffset:20}}.sgr{animation:sgR .9s linear infinite}@keyframes sgP{0%,100%{opacity:.4}50%{opacity:1}}.sgp{animation:sgP 1.4s ease-in-out infinite}}</style><rect x="6" y="6" width="508" height="420" rx="6" fill="rgba(217,4,41,0.05)" stroke="#D90429" stroke-opacity=".5"/><text x="24" y="40" fill="#FF8A9B" font-size="22" font-weight="700">Mau: «esparguete»</text><path class="sgf" d="M80 110 L420 100" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L420 100" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M90 290 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M90 290 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M90 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M90 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M430 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M430 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><rect x="16.0" y="88.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="80" y="116" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Excel</text><rect x="356.0" y="78.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="420" y="106" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Relatório 1</text><rect x="26.0" y="268.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="90" y="296" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Relatório 2</text><rect x="366.0" y="268.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="430" y="296" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Tabela</text><rect x="180.0" y="165.0" width="150" height="70" rx="6" fill="#14161c" stroke="#D90429" stroke-width="2"/><text x="255" y="206" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Tudo junto</text><g class="sgp"><circle cx="255" cy="138" r="13" fill="#D90429"/><text x="255" y="144" fill="#fff" font-size="16" font-weight="700" text-anchor="middle">↔</text></g><text x="260" y="356" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Relações bidirecionais</text><text x="260" y="382" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Tabela com 140 colunas</text><text x="260" y="408" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Medidas nos relatórios</text><rect x="6" y="446" width="508" height="420" rx="6" fill="rgba(226,184,92,0.05)" stroke="#E2B85C" stroke-opacity=".6"/><text x="24" y="480" fill="#E2B85C" font-size="22" font-weight="700">Bom: «estrela»</text><path class="sgf" d="M176 558 L185 606" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="185" cy="606" r="5" fill="#E2B85C"/><path class="sgf" d="M344 558 L335 606" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="335" cy="606" r="5" fill="#E2B85C"/><path class="sgf" d="M176 714 L185 666" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="185" cy="666" r="5" fill="#E2B85C"/><path class="sgf" d="M344 714 L335 666" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="335" cy="666" r="5" fill="#E2B85C"/><rect x="44" y="514" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="110" y="542" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Data</text><rect x="344" y="514" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="410" y="542" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Produto</text><rect x="44" y="714" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="110" y="742" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Cliente</text><rect x="344" y="714" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="410" y="742" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Loja</text><rect x="185" y="606" width="150" height="60" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="643" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">Vendas</text><text x="260" y="796" fill="#E2B85C" font-size="18" text-anchor="middle">✓ 1:*, filtro num sentido</text><text x="260" y="822" fill="#E2B85C" font-size="18" text-anchor="middle">✓ Factos estreitos, dimensões descritivas</text><text x="260" y="848" fill="#E2B85C" font-size="18" text-anchor="middle">✓ Medidas no modelo, descritas</text></svg><figcaption>Exemplo ilustrativo. À esquerda um filtro chega a uma tabela por vários caminhos, e o número depende de qual. À direita há um só caminho.</figcaption></figure>

## Sinais de um modelo mau

- Medidas chamadas «Margem 2», «Margem nova», «Margem (não mexer)».
- Uma tabela larga com cem colunas em vez de factos e dimensões.
- Relações bidirecionais «por via das dúvidas».
- Lógica nos visuais e filtros de página em vez de medidas.
- Chaves e colunas técnicas visíveis para os utilizadores.
- Sem responsável e sem descrição das medidas.
- O modelo vive só num ficheiro no portátil de alguém.

## Lista de verificação: o modelo está pronto a publicar

- Existe um dicionário de medidas com fórmulas por palavras e responsáveis.
- O grão de cada tabela de factos está escrito numa frase.
- Esquema em estrela, chaves das dimensões únicas.
- A tabela de datas não tem lacunas e está marcada.
- Relações um para muitos, filtro num sentido; exceções explicadas.
- Medidas numa tabela própria, com pastas, formatos e descrições; colunas numéricas ocultas.
- Funções RLS testadas, somas por função iguais ao total.
- Modo de armazenamento adequado aos requisitos de frescura e volume.
- Modelo no Git, implementado por fases.
- Medidas-chave reconciliadas com a origem, Best Practice Analyzer sem problemas críticos.

## Por onde começar

Se já tem um modelo, corra nele o Best Practice Analyzer e o VertiPaq Analyzer. Numa hora tem a lista do que corrigir primeiro. Se ainda não há modelo, comece pelo dicionário de medidas: é o passo mais barato e o que mais poupa depois.

Mais sobre o lugar do modelo na arquitetura: [esquema em estrela](/pt/insights/star-schema/), [cubos OLAP](/pt/insights/olap-cubes/), [opções de arquitetura de BI](/pt/insights/bi-architecture-options/). Posso ajudar a planear um modelo ou auditar um existente: [business intelligence](/pt/business-intelligence/), [arquitetura de dados](/pt/data-architecture/). Os termos estão no [glossário](/pt/glossary/).

Quantas medidas do seu modelo têm descrição?
