---
title: "Esquema em estrela: o que é, para que serve no BI e como construir"
description: "Tabelas de factos e de dimensões, granularidade, floco de neve contra estrela, passos, Power BI e Tableau, erros comuns. Em palavras simples."
date: 2026-12-03
services: [business-intelligence, data-architecture]
tags: [BI, esquema em estrela, modelação de dados, data warehouse, Power BI, Tableau, tabela de factos, tabela de dimensões]
promo:
  hook: "Esquema em estrela em palavras simples"
  tag: "Factos, dimensões e porque os relatórios ficam mais rápidos"
  cta: "Quantas tabelas do seu modelo estão ligadas diretamente entre si?"
---

O relatório é lento, as fórmulas ocupam meio ecrã e o total do mês não bate com a soma dos dias. Muitas vezes a causa não é a ferramenta nem o analista, mas a forma como os dados por baixo do relatório estão organizados. O esquema em estrela é a forma mais comum e mais testada de organizar dados para análise. É usado em data warehouses, Power BI, Tableau, Qlik e em quase todas as ferramentas de BI.

Abaixo: o que é, de que é feito, para que serve, como o construir e onde se tropeça mais vezes.

## O que é um esquema em estrela

Um esquema em estrela divide os dados em dois tipos de tabelas.

- **A tabela de factos** fica ao centro. Guarda os eventos que mede: vendas, pagamentos, pedidos de suporte, expedições. Cada linha é um evento, e as colunas têm números (quantidade, valor, duração) e chaves que apontam para as dimensões.
- **As tabelas de dimensões** ficam à volta. São as tabelas de referência pelas quais se analisam os factos: data, produto, cliente, loja, colaborador. Guardam descrições: nome, categoria, região, segmento.

Cada dimensão liga-se à tabela de factos numa relação de um para muitos: um produto aparece em milhares de linhas de vendas. Desenhado em papel, os factos ficam ao centro e as dimensões saem como raios. Daí o nome.

<figure class="bc-star"><svg viewBox="0 0 720 400" role="img" aria-label="Esquema em estrela: a tabela de factos Vendas ao centro e quatro tabelas de dimensões à volta" style="width:100%;height:auto;max-width:720px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><line x1="210" y1="69.0" x2="250" y2="135" stroke="#8A93A1" stroke-width="1.5"/><text x="222" y="61.0" fill="#C9CED6" font-size="13" text-anchor="middle">1</text><text x="238" y="127" fill="#C9CED6" font-size="15" text-anchor="middle">∞</text><line x1="510" y1="69.0" x2="470" y2="135" stroke="#8A93A1" stroke-width="1.5"/><text x="498" y="61.0" fill="#C9CED6" font-size="13" text-anchor="middle">1</text><text x="482" y="127" fill="#C9CED6" font-size="15" text-anchor="middle">∞</text><line x1="210" y1="331.0" x2="250" y2="265" stroke="#8A93A1" stroke-width="1.5"/><text x="222" y="323.0" fill="#C9CED6" font-size="13" text-anchor="middle">1</text><text x="238" y="257" fill="#C9CED6" font-size="15" text-anchor="middle">∞</text><line x1="510" y1="331.0" x2="470" y2="265" stroke="#8A93A1" stroke-width="1.5"/><text x="498" y="323.0" fill="#C9CED6" font-size="13" text-anchor="middle">1</text><text x="482" y="257" fill="#C9CED6" font-size="15" text-anchor="middle">∞</text><rect x="250" y="105" width="220" height="190" rx="6" fill="rgba(217,4,41,0.12)" stroke="#D90429" stroke-width="2"/><text x="266" y="135" fill="#F4F6F8" font-size="18" font-weight="700">Vendas</text><text x="454" y="135" fill="#FF8A9B" font-size="11" text-anchor="end">tabela de factos</text><line x1="266" y1="147" x2="454" y2="147" stroke="rgba(255,255,255,0.15)"/><text x="266" y="173" fill="#C9CED6" font-size="13">chave de data</text><text x="266" y="197" fill="#C9CED6" font-size="13">chave de produto</text><text x="266" y="221" fill="#C9CED6" font-size="13">chave de cliente</text><text x="266" y="245" fill="#C9CED6" font-size="13">chave de loja</text><text x="266" y="269" fill="#F4F6F8" font-size="13" font-weight="600">quantidade, valor</text><rect x="30" y="24" width="180" height="90" rx="6" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.5"/><text x="44" y="54" fill="#F4F6F8" font-size="16" font-weight="700">Data</text><text x="196" y="54" fill="#8A93A1" font-size="11" text-anchor="end">dimensão</text><text x="44" y="84" fill="#C9CED6" font-size="13">dia, mês, ano</text><rect x="510" y="24" width="180" height="90" rx="6" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.5"/><text x="524" y="54" fill="#F4F6F8" font-size="16" font-weight="700">Produto</text><text x="676" y="54" fill="#8A93A1" font-size="11" text-anchor="end">dimensão</text><text x="524" y="84" fill="#C9CED6" font-size="13">nome, categoria</text><rect x="30" y="286" width="180" height="90" rx="6" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.5"/><text x="44" y="316" fill="#F4F6F8" font-size="16" font-weight="700">Cliente</text><text x="196" y="316" fill="#8A93A1" font-size="11" text-anchor="end">dimensão</text><text x="44" y="346" fill="#C9CED6" font-size="13">segmento, região</text><rect x="510" y="286" width="180" height="90" rx="6" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.5"/><text x="524" y="316" fill="#F4F6F8" font-size="16" font-weight="700">Loja</text><text x="676" y="316" fill="#8A93A1" font-size="11" text-anchor="end">dimensão</text><text x="524" y="346" fill="#C9CED6" font-size="13">cidade, formato</text></svg><figcaption>Esquema em estrela para vendas: tabela de factos ao centro, quatro dimensões à volta, cada uma ligada de um para muitos.</figcaption></figure>

As perguntas a um modelo destes têm sempre a mesma forma: **filtrar as dimensões e agregar os factos**. «Receita de novembro da categoria Bebidas nas lojas de Kyiv» significa escolher as datas de novembro, a categoria na dimensão de produtos e a cidade na dimensão de lojas, e depois somar o valor na tabela de vendas.

## Factos e dimensões: como distinguir

| | Tabela de factos | Tabela de dimensões |
|---|---|---|
| O que guarda | eventos e números | descrições e atributos |
| Exemplo de colunas | data, produto, cliente, quantidade, valor | nome do produto, categoria, marca, preço de tabela |
| Número de linhas | milhões ou mais | centenas ou milhares |
| Como cresce | novas linhas todos os dias | devagar, as linhas mudam |
| O que os relatórios fazem com ela | somam, contam, fazem médias | filtram, agrupam, rotulam |

Regra simples: se faz sentido somar um valor, é um facto. Se agrupa ou filtra por ele, é uma dimensão. O preço de tabela fica na dimensão de produtos; o valor real da venda fica na tabela de factos.

## Granularidade: o que significa uma linha

Antes de desenhar tabelas, decida a **granularidade** da tabela de factos: o que significa exatamente uma linha. Por exemplo, «uma linha é uma linha de talão» ou «uma linha é o stock de um produto num armazém no fim do dia».

A granularidade determina tudo o resto: que dimensões se podem ligar e a que perguntas o modelo consegue responder. O erro de modelação mais comum é a granularidade misturada: linhas de talão e o plano mensal de vendas na mesma tabela. A soma de uma tabela assim não significa nada.

Prefira a granularidade mais fina disponível. Dos detalhes obtêm-se agregados com facilidade; dos agregados não se recuperam detalhes.

## Para que serve o esquema em estrela

- **É fácil de compreender.** Os utilizadores veem palavras conhecidas: produtos, clientes, datas. Não precisam de saber como funciona o sistema de origem.
- **É rápido.** Os motores de BI (VertiPaq no Power BI, Hyper no Tableau, warehouses colunares) estão otimizados para esta forma: factos estreitos e longos e dimensões curtas comprimem bem e filtram depressa.
- **As fórmulas ficam simples.** A medida «Receita» é a soma de uma coluna, e o corte por qualquer dimensão funciona automaticamente. Sem estrela, a mesma medida é reescrita em cada relatório.
- **Uma única versão da verdade.** Dimensões partilhadas (uma tabela de datas, uma dimensão de clientes para vendas, pagamentos e suporte) permitem comparar processos no mesmo relatório, e os números batem certo.
- **Histórico sob controlo.** As dimensões podem guardar o histórico de alterações, por exemplo em que região estava o cliente no momento da venda.

## Estrela, floco de neve e uma tabela larga

| | Uma tabela larga | Esquema em estrela | Esquema em floco de neve |
|---|---|---|---|
| Como é | tudo numa tabela | factos e dimensões planas | dimensões divididas em subdimensões (produto, categoria, grupo) |
| Facilidade para utilizadores | alta enquanto há poucas colunas | alta | menor, mais tabelas e relações |
| Rapidez no BI | boa em volumes pequenos | a melhor | pior por causa das cadeias de relações |
| Tamanho do modelo | grande, as descrições repetem-se em cada linha | moderado | o menor |
| Vários processos juntos | difícil, cada processo é uma tabela | fácil através de dimensões partilhadas | fácil, mas mais complexo |
| Quando faz sentido | análise rápida de um ficheiro | por omissão no BI | no warehouse, com dimensões grandes que mudam muito |

No data warehouse, o floco de neve é comum e justificado. No modelo de uma ferramenta de BI, porém, convém achatar as dimensões: produto com a sua categoria e grupo numa só tabela.

## Como construir um esquema em estrela: seis passos

1. **Escolha um processo de negócio.** Não «todos os dados da empresa», mas uma coisa: vendas, compras, pedidos de suporte, expedições.
2. **Defina a granularidade.** O que significa uma linha de factos. Escreva-o numa frase.
3. **Liste as dimensões.** Responda a «quem, o quê, onde, quando, como»: cliente, produto, loja, data, canal de venda.
4. **Defina os factos.** Números que descrevem o evento nessa granularidade: quantidade, valor, desconto, custo.
5. **Crie chaves e uma tabela de datas.** Cada dimensão tem uma chave única; os factos têm só chaves e números. A tabela de datas tem todos os dias, sem falhas, com mês, trimestre, ano e dias úteis.
6. **Acrescente uma linha «Desconhecido».** Se uma venda não tem cliente, a chave aponta para a linha «Cliente desconhecido» em vez de ficar vazia. Os totais não se perdem e o problema fica visível no relatório.

Para dimensões que mudam, decida à partida se o histórico importa. Se um cliente se mudou de Kyiv para Lviv, pode reescrever a cidade (todas as vendas antigas «mudam-se» para Lviv) ou acrescentar uma nova versão da linha com datas de validade (as vendas antigas ficam em Kyiv). A segunda opção chama-se dimensão de alteração lenta do tipo 2 (SCD Type 2).

## Esquema em estrela no Power BI e no Tableau

**Power BI.** Pode construir a estrela no Power Query ou recebê-la pronta do warehouse. Depois, relações de um para muitos com filtragem num só sentido, uma tabela de datas própria marcada como tabela de datas e indicadores em medidas DAX, e não em colunas calculadas. Relações bidirecionais só quando não há alternativa. Mais sobre a arquitetura à volta do modelo: [Arquitetura de BI: quatro opções](/pt/insights/bi-architecture-options/).

**Tableau.** Prepare a estrela no warehouse e, no Tableau, combine as tabelas com relações (relationships) da camada lógica: o Tableau escolhe as junções de que cada consulta precisa e não duplica linhas. Publique o modelo como fonte de dados partilhada e ligue os livros de trabalho a ela. Mais: [Arquitetura de BI com Tableau](/pt/insights/tableau-bi-architecture/).

Nas duas ferramentas a estrela faz o mesmo: um indicador é definido uma vez e os relatórios só escolhem os cortes.

## Erros comuns

- **Uma relação entre duas tabelas de factos.** Vendas e devoluções não se ligam diretamente; ligam-se através de dimensões partilhadas: data, produto, cliente.
- **Granularidade misturada.** Factos de vendas e plano mensal na mesma tabela. Guarde o plano numa tabela de factos à parte, com granularidade «mês × produto».
- **Descrições nos factos.** O nome do produto ou a morada do cliente em cada linha de vendas incham o modelo e, com o tempo, afastam-se da dimensão.
- **Duplicados numa dimensão.** Se um cliente aparece duas vezes, a relação de um para muitos quebra-se e as contagens de clientes ficam inflacionadas.
- **Sem tabela de datas.** Sem ela, comparações com o ano anterior, totais acumulados e dias úteis tornam-se fórmulas complexas.
- **Relações de muitos para muitos em todo o lado.** Às vezes são necessárias, mas normalmente indicam que falta uma tabela intermédia ou que a granularidade está mal definida.

## Por onde começar

Pegue no relatório mais usado e desenhe-o em papel: o que nele são factos, o que são dimensões e qual a granularidade dos factos. Depois tente formular as três perguntas principais ao relatório como «filtrar as dimensões e agregar os factos». Se não conseguir, vale a pena reconstruir o modelo. Ajudo nisto no âmbito da [arquitetura de dados](/pt/data-architecture/) e de [business intelligence](/pt/business-intelligence/).

E quantas tabelas do seu modelo estão ligadas diretamente entre si, sem passar pelas dimensões?
