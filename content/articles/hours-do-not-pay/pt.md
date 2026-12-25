---
title: "Mais horas, menos dinheiro: o que explica realmente o salário"
description: "Os mexicanos trabalham mais 718 horas por ano do que os alemães e ganham um terço. Regressão, árvore de decisão e floresta em 38 países da OCDE explicam porquê."
date: 2027-04-26
draft: true
services: [data-analysis, management-analytics]
tags: [dados abertos, OCDE, regressão múltipla, árvore de decisão, floresta aleatória, produtividade do trabalho]
promo:
  hook: "Os mexicanos trabalham mais 718 horas por ano do que os alemães e ganham um terço"
  tag: "Análise de dados"
  cta: "O que move realmente os resultados da sua equipa: horas ou processos?"
carousel:
  - title: 718 horas de diferença
    text: Horas por trabalhador em 2024. O salário médio na Alemanha é 3,1 vezes maior.
    visual:
      type: compare
      highlight: right
      left: {label: "México", value: "2063"}
      right: {label: "Alemanha", value: "1345"}
  - title: O que a regressão vê
    text: Depois de contar com a produtividade, as horas deixam de ser significativas.
    visual:
      type: compare
      highlight: right
      left: {label: "Horas", value: "p = 0,40"}
      right: {label: "Produtividade", value: "p < 0,001"}
  - title: O que a floresta aleatória vê
    text: Quanto piora a previsão para países novos sem cada variável.
    visual:
      type: bars
      items: [{label: "PIB por hora", value: 1.44}, {label: "Carga fiscal", value: 0.07}, {label: "Emprego", value: 0.01}, {label: "Horas", value: 0}]
      note: "queda do R² ao baralhar a variável, 5 grupos de países"
  - title: A árvore de decisão nunca pergunta pelas horas
    text: "Primeira divisão: PIB por hora até 55 $\nDepois: produtividade, carga fiscal, emprego\nHoras: nenhuma vez"
    visual: {type: list}
  - title: Explore o estudo
    text: Nove perguntas aos dados da OCDE sobre o trabalho na Europa e a alimentação do mundo.
    visual: {type: doc, label: "Dados da OCDE: 9 perguntas", note: "Laboratório de dados"}
---

Parece óbvio: quem trabalha mais ganha mais. Por isso muitas equipas ainda premiam as horas e não os resultados, e veem as horas extra como sinal de dedicação. Os dados de 38 países da OCDE mostram o contrário, e o exemplo mostra bem a diferença entre uma correlação e uma explicação.

O Laboratório de dados tem uma demo, [«Dados da OCDE: 9 perguntas»](/en/cases/oecd-research/#q3) (em inglês). Uma das perguntas é precisamente esta: trabalhar mais significa ganhar mais? A resposta usa um painel da OCDE: salários médios anuais a preços de 2025 em paridade do poder de compra, horas por trabalhador, PIB por hora trabalhada, carga fiscal sobre o trabalho e emprego de 2000 a 2025, 947 observações país-ano.

## Primeiro, o paradoxo

Em 2024 os mexicanos trabalharam em média 2063 horas por ano e os alemães 1345: mais 718 horas, cerca de 18 semanas de trabalho. Mesmo assim, o salário médio na Alemanha é 3,1 vezes maior. Os colombianos são os que mais trabalham, 2219 horas; alemães, dinamarqueses e noruegueses os que menos.

Nos 38 países, a correlação das horas com o logaritmo do salário é −0,71. Concluir «trabalhe menos e ganhará mais» seria um erro: as horas estão igualmente ligadas à produtividade (r = −0,84). Onde uma hora de trabalho cria pouco valor, trabalha-se mais tempo. A produtividade é a variável oculta que move as duas.

## Regressão: o que resta depois de contar com a produtividade

A regressão múltipla responde a outra pergunta: como cada fator se relaciona com o salário mantendo os outros iguais. O modelo explica o logaritmo do salário com o logaritmo do PIB por hora, o logaritmo das horas, a carga fiscal e o emprego, com efeitos de ano; os erros estão agrupados por país, porque as observações de um país não são independentes.

| Fator | Entre países | Dentro de cada país |
| --- | --- | --- |
| PIB por hora, +1% | +0,86% (p < 0,001) | +0,82% (p < 0,001) |
| Horas por ano, +1% | não significativo (p = 0,40) | não significativo (p = 0,60) |
| Carga fiscal, +1 p.p. | −0,7% (p = 0,01) | não significativo (p = 0,37) |
| Emprego, +1 p.p. | não significativo (p = 0,10) | +1,2% (p = 0,01) |

O modelo entre países explica 82% da dispersão dos salários. O segundo modelo junta efeitos de país e olha só para as mudanças dentro de cada país: a ligação à produtividade é quase a mesma e as horas voltam a não ser significativas. A decomposição LMG do R² dá à produtividade 52% do que é explicado, ao emprego 20% e às horas 19%. As horas recebem esses 19% só porque estão muito ligadas à produtividade: sozinhas quase nada acrescentam.

## Árvore de decisão e floresta aleatória: verificar de outra forma

A regressão assume ligações lineares. Por isso vale a pena verificar a mesma conclusão com modelos que dispensam essa hipótese, e em dados que o modelo não viu.

Uma árvore de decisão de profundidade 3 estima o salário médio e escolhe de cada vez a pergunta mais útil. A primeira divisão: o PIB por hora é no máximo 55 $ a preços constantes e em paridade do poder de compra? Depois a árvore pergunta mais três vezes pela produtividade, uma vez pela carga fiscal e duas pelo emprego. Nunca pergunta pelas horas.

Uma floresta aleatória de 400 árvores foi testada de forma honesta: os países foram divididos em cinco grupos e o modelo previu de cada vez países que não tinha visto. Em países novos, o R² é 0,61 para um modelo linear, 0,69 para a árvore e 0,74 para a floresta. A importância por permutação mostra quanto piora a previsão ao baralhar uma variável: para o PIB por hora o R² cai 1,44, para a carga fiscal 0,07, para as horas nada. A curva de dependência parcial das horas é quase plana.

## As horas descem quando os países enriquecem

Há uma segunda metade da história. Em 33 de 36 países com séries completas, as horas diminuem nos mesmos anos em que os salários reais sobem: a correlação mediana é −0,77. Sociedades mais ricas recebem parte do crescimento em tempo livre. Por isso a ligação negativa entre horas e salário não significa que uma semana curta enriqueça as pessoas: horas e salários respondem à mesma produtividade.

Uma ressalva honesta: são dados observacionais e médias por país, não uma experiência. O modelo descreve associações, não o que aconteceria se uma empresa encurtasse ou alongasse o dia de trabalho.

## O que isto significa para uma equipa

As horas extra podem salvar um prazo, mas não tornam o trabalho mais valioso. O valor do trabalho cresce quando uma hora cria mais: melhores processos, rotinas automatizadas, dados que não precisam de ser compilados à mão, menos mudanças de tarefa. Para um gestor é mais útil medir o resultado por hora do que o número de horas.

## Como verificar isto nos seus dados

1. Defina a variável de resultado: receita por trabalhador, pedidos resolvidos, qualidade do serviço.
2. Reúna explicações candidatas, incluindo as que podem ser variáveis ocultas, como a produtividade neste exemplo.
3. Comece pelas correlações, mas avance para a regressão múltipla com erros robustos e efeitos de grupo.
4. Verifique a conclusão com outra classe de modelos, uma árvore ou uma floresta, em grupos que o modelo não viu.
5. Compare as ligações entre grupos e dentro de cada grupo ao longo do tempo: muitas vezes contam histórias diferentes.

## Explore o estudo

A demo [«Dados da OCDE: 9 perguntas»](/en/cases/oecd-research/) (em inglês) responde a nove perguntas com um número cada e mostra como foi calculado: quanto do salário fica para o trabalhador, onde o salário compra mais e o que vem até 2030, se as horas extra compensam, onde a habitação é menos acessível, quanto menos ganham as mulheres, quanto do mundo a Ucrânia alimenta, o que a guerra tirou aos cereais ucranianos, o que move os preços dos cereais e quem alimentará o mundo em 2035. Os dados, ficheiros CSV e o código Python podem ser descarregados.

Um estudo assim pode ser feito com os dados da sua empresa ou organização: [análise de dados](/pt/data-analysis/).

O que move realmente os resultados da sua equipa: horas ou processos?
