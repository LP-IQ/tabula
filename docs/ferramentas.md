# Manual das ferramentas

Como usar cada parte da Tábula, do mapa à mochila. Para instalar e abrir a mesa, veja a
[instalação no Windows](instalacao.md) ou a [instalação no Linux e no Mac](instalacao-linux.md).
O que mudou em cada versão está nas [novidades](novidades.md).

👑 marca o que só o **mestre** faz. O resto vale para todos (o telão só assiste).

**Sumário:**
[Campanhas e sistemas de jogo](#campanhas-e-sistemas-de-jogo-) ·
[Mapa](#mapa) ·
[Ferramentas do mapa](#ferramentas-do-mapa) ·
[Névoa de guerra](#-névoa-de-guerra-) ·
[Vista 3D](#vista-3d) ·
[Ficha](#ficha) ·
[Multiclasse](#multiclasse) ·
[Equipamento e mochila](#equipamento-e-mochila) ·
[Dados](#dados) ·
[Meus dados](#-meus-dados) ·
[Efeitos de ataques e magias](#efeitos-de-ataques-e-magias) ·
[Trilha sonora](#trilha-sonora) ·
[Iniciativa](#iniciativa) ·
[Segredos e fila de memórias](#segredos-e-fila-de-memórias) ·
[Diário e compêndio](#diário-e-compêndio) ·
[Biblioteca: magias e itens](#biblioteca-magias-e-itens) ·
[Calendário e descansos](#calendário-e-descansos-) ·
[Bestiário](#bestiário-) ·
[Deep Space](#deep-space) ·
[Painel do mestre](#painel-do-mestre-) ·
[Instalar como app](#instalar-como-app) ·
[Atalhos de teclado](#atalhos-de-teclado)

---

## Campanhas e sistemas de jogo (👑)

![Tela "Qual campanha hoje?" com uma campanha de Deep Space e uma de D&D 5e](img/campanhas.png)

A mesa guarda **várias campanhas**, e cada uma é de um **sistema de jogo**: **D&D 5e** ou **Deep Space** (o sistema
de ficção científica criado por João Salvador, com a ficha e os testes dele; veja o capítulo [Deep Space](#deep-space)).
Só uma campanha fica aberta por vez, e os jogadores entram sempre na que estiver aberta.

- **Depois de entrar**, o mestre vê **Qual campanha hoje?**. Toque numa campanha para abri-la. A que já está aberta
  fica com a borda dourada: tocar nela (ou no **✕**) só fecha a tela.
- **＋ Nova campanha**: dê um nome, escolha o sistema e **Criar e abrir**.
- Ao trocar de campanha, a tela de todo mundo que está na mesa **recarrega** com a ficha, o mapa e o visual do outro
  sistema. A campanha que estava aberta é salva antes, e ganha um ponto de backup se mudou alguma coisa.
- **👑 Mestre → Campanhas**: a mesma lista, para trocar no meio da sessão, **✎ renomear** e **✕ apagar**. A campanha
  apagada vai para a pasta `campanhas/apagadas` (dá para recuperar copiando o arquivo de volta).
- Cada campanha tem as **próprias** fichas, cenas, chat, diário, compêndio, iniciativa, calendário e backups. Os
  **usuários e as senhas** são os mesmos em todas: o mestre cria o personagem de cada jogador em cada campanha.
- Na primeira vez que a mesa é configurada, a tela já pede o nome e o sistema da primeira campanha.
- A campanha que você já tinha antes da v6 virou **Campanha principal** (D&D 5e), com tudo dentro.

---

## Mapa

| Para… | No computador | No celular |
|---|---|---|
| Andar pelo mapa | arraste o fundo | arraste com um dedo |
| Aproximar e afastar | rodinha do mouse ou pinça do trackpad | pinça com dois dedos |
| Ver o mapa inteiro | botão **⤢** | botão **⤢** |
| Mover o seu token | arraste o token (ele encaixa na grade) | arraste o token |
| Andar um quadrado | clique no token e use as **setas** | — |
| Sinalizar um ponto ("olha aqui!") | **dois cliques** no fundo do mapa | dois toques |
| Abrir a ficha de um personagem | **dois cliques no token** | dois toques no token |

- Cada jogador move **só o próprio token**. O mestre move todos.
- Dois cliques no token de um colega abrem só o retrato, a vida, as condições e o equipamento dele.
  👑 Dois cliques num monstro com ficha abrem o bloco de estatísticas.
- Os jogadores veem a barra de vida dos personagens; dos monstros, só um aro vermelho quando estão
  com metade da vida ou menos, e o token cinza com ✖ quando caem.

### Condições nos tokens
As condições (envenenado 🤢, caído ⤵, amedrontado 😱, concentração 🔮…) aparecem como ícones no token,
para todos. O jogador marca na própria ficha; 👑 o mestre marca clicando no token e escolhendo no painel.

---

## Vista 3D

<img src="img/vista-3d.png" alt="Mapa em 3D com uma miniatura de aventureiro e tokens em pé sobre bases coloridas" width="360" align="right">

O botão **3D** (abaixo do ⤢, no canto do mapa) transforma o mapa num tabuleiro: o mapa da cena vira o chão e cada
token vira uma **miniatura**. Cada pessoa liga ou desliga para si (a escolha fica guardada no navegador); dá para o
mestre jogar em 2D e a TV mostrar em 3D, por exemplo.

| Para… | No computador | No celular |
|---|---|---|
| Andar pelo tabuleiro | arraste o fundo | arraste com um dedo |
| Girar a câmera | arraste com o **botão direito** | gire com **dois dedos** |
| Aproximar e afastar | rodinha do mouse, **+** e **−** | pinça com dois dedos |
| Vista de cima ⇄ inclinada | botão **⊙** | botão **⊙** |
| Ver o mapa inteiro | botão **⤢** | botão **⤢** |
| Mover o seu token | arraste a miniatura (ela anda até lá e encaixa na grade) | arraste a miniatura |
| Abrir a ficha | **dois cliques** na miniatura | dois toques |
| Sinalizar um ponto | **dois cliques** no chão | dois toques no chão |

**Como cada token aparece:**
- **Com modelo 3D** (arquivo `.glb`): a miniatura de verdade, com sombra, virada para onde anda. Se o modelo tiver
  animações de *idle* (parado), *walk* (andando) e *death* (caindo), elas tocam sozinhas.
- **Sem modelo**: a imagem do token **em pé**, como uma miniatura de papelão, sempre virada para a câmera. Ela dá um
  pulinho enquanto anda. No **Deep Space** ela vira um **holograma** projetado pela base, na cor do jogador, que
  tremula de vez em quando.
- A **base** é escura, com um aro na cor do jogador (no Deep Space, sextavada, de metal e com o aro aceso). Aro
  **vermelho**: o monstro está com metade da vida ou menos. Com **0 PV** a miniatura cai: os modelos com animação de
  morte desabam, os outros **tombam** (e o holograma apaga).
- Anel **dourado pulsando**: é o turno dele na iniciativa. Anel **branco**: token selecionado.
- 👑 Tokens ocultos aparecem **transparentes** para o mestre (os jogadores não os veem).
- A **névoa de guerra** cobre o chão (para o mestre, meio transparente), e os desenhos salvos aparecem no chão.

**Pôr um modelo 3D:**
- **Personagem**: na ficha, em **Miniatura 3D**, clique **Galeria…** e escolha uma miniatura pronta, ou
  **Enviar .glb…** para usar um modelo seu.
- A **galeria** vem com a Tábula, com miniaturas de domínio público (CC0) e animadas:
  - **D&D**: Cavaleiro, Maga, Ladina, Patrulheira encapuzada e Bárbaro; esqueletos (guerreiro, mago, lacaio e ladino),
    aranha gigante, rato gigante e serpente.
  - **Deep Space**: a tripulação (Astronauta, Técnica, Operário de carga, Segurança, Chefe de bordo) e o que anda pelos
    corredores: tripulantes infectados, o Rastejante, o Rato do porão, o Drone de segurança, o Robô de carga e a
    Sentinela.
  - Os modelos do outro sistema ficam no fim da galeria. Créditos: [KayKit](https://kaylousberg.com), de Kay
    Lousberg, e [Quaternius](https://quaternius.com).
- 👑 **NPC ou monstro**: clique no token e use **🧊 Miniatura 3D** no painel; ou ponha o modelo na **ficha do
  bestiário**, e todos os tokens dessa ficha passam a usá-lo.
- **Tamanho** ajusta a altura (modelos vêm em escalas diferentes) e **↺ ↻** viram a miniatura de 45 em 45 graus,
  para quando ela anda "de costas".
- Onde arranjar outros modelos: arquivos **.glb** (glTF binário) — há muitos gratuitos no Sketchfab, no
  Quaternius e no KayKit (veja a licença de cada um), e o Blender exporta qualquer modelo para .glb. Sites que
  geram um modelo 3D a partir de uma imagem também exportam .glb: dá para transformar a arte do personagem numa
  miniatura. Modelos para impressão 3D (.stl) vêm sem cor e precisam ser
  convertidos antes. Limite de 40 MB por arquivo; modelos leves (até uns 5 MB) carregam mais rápido nos celulares.
- **Miniatura de papelão**: um .glb que é só a figura recortada numa placa fica em pé na base e **vira sempre para a
  câmera**, como as miniaturas de papel. É o jeito mais leve (uns 150 KB) de usar uma arte pronta. Para fazer a sua a
  partir de uma imagem, use `tools/papelao` (recorta o fundo e monta o .glb).

**Ferramentas:** régua, desenho e névoa continuam na vista 2D — desligue o 3D para usá-las (o que você fizer aparece
no 3D na hora). Num celular mais simples, a vista 3D gasta mais bateria; o 2D continua leve como sempre.

<br clear="right">

---

## Ferramentas do mapa

A barra à esquerda do mapa. Clique numa ferramenta para usá-la; clique de novo (ou **Esc**) para voltar a
**✋ Mover**. Tudo que é medido usa a regra do Livro do Jogador: **cada quadrado vale 1,5 m e a diagonal conta
como um quadrado**.

| | Ferramenta | Como usar | Quem vê |
|---|---|---|---|
| ✋ | Mover | o modo normal: arrastar tokens e o mapa | — |
| 📏 | Régua | arraste de um ponto a outro; mostra metros e quadrados. Ao soltar, ela some | todos, ao vivo, com o seu nome |
| ◯ | Esfera / círculo | arraste **do centro até a borda**; mostra o raio (ex.: *bola de fogo*, raio 6 m = 4 quadrados) | todos; fica no mapa |
| ◣ | Cone | arraste **da sua posição na direção** do cone; o comprimento é o tamanho (ex.: *mãos flamejantes*, 4,5 m) | todos; fica no mapa |
| ━ | Linha | arraste **da origem na direção**; 1,5 m de largura (ex.: *relâmpago*, 30 m) | todos; fica no mapa |
| ▢ | Cubo / quadrado | arraste **de um canto até o outro**; mostra o lado | todos; fica no mapa |
| ✏ | Desenho livre | desenhe com o mouse ou o dedo | todos; fica no mapa |
| ➜ | Seta | arraste do começo até a ponta ("vou por aqui") | todos; fica no mapa |
| 🧽 | Borracha | toque num desenho para apagá-lo | — |
| 🗑 | Limpar | o jogador apaga **os seus** desenhos; 👑 o mestre apaga **todos** os da cena | — |
| 🌫 | Névoa (👑) | veja abaixo | — |

![Régua medindo 7,5 metros, vista pelo mestre com o nome de quem mede](img/regua.png)

- As áreas e os desenhos ficam na cena até alguém apagar. Cada um apaga os seus; 👑 o mestre apaga qualquer um.
- Os tamanhos das áreas arredondam para quadrados inteiros, como no jogo de mesa.
- Dica: para mirar um cone ou uma linha, comece no seu token e arraste até o alvo.

### 🌫 Névoa de guerra (👑)

![Para o jogador, só a sala onde o grupo está aparece; o resto do mapa fica escuro](img/nevoa-jogador.png)

1. Clique em **🌫** na barra. Aparece a barra da névoa no topo do mapa.
2. Marque **Ligada**: o mapa inteiro fica coberto para os jogadores.
3. Escolha como revelar e **arraste no mapa**:
    - **▭ Revelar**: um retângulo (uma sala, um corredor);
    - **◯ Revelar**: um círculo (o alcance de uma tocha, o que se vê de um ponto);
    - **▭ Esconder**: cobre de novo um retângulo (o grupo saiu da sala e você quer escondê-la).
4. **↶** desfaz o último passo. **Cobrir tudo** recomeça do zero; **Revelar tudo** tira a névoa toda.

- Para você a névoa é **translúcida** (você continua vendo o mapa); para os jogadores ela é **escura**.
- **Monstros dentro da névoa nem chegam ao navegador dos jogadores**, então não dá para "espiar".
  Os personagens dos jogadores aparecem sempre.
- Desligar **Ligada** tira a névoa sem perder o que você revelou; ligar de novo volta como estava.

---

## Ficha

O jogador vê e edita só a ficha dele; 👑 o mestre vê e edita todas (os retratos no topo trocam de ficha).
Tudo **salva sozinho**: ao lado de "Achar no mapa" aparece **✓ Salvo**.

### Ficha em janela

![A ficha do Tharkino aberta numa janela por cima do mapa](img/ficha-janela.png)

- **⧉ Em janela** (ao lado de "Achar no mapa"), ou **dois cliques no token**, abre a ficha numa janela por cima do mapa.
- **Arraste pelo título** para mover; **puxe o canto de baixo** para mudar o tamanho; **dois cliques no título**
  encolhem a janela só na barra; **✕** fecha. A posição e o tamanho ficam lembrados.
- 👑 O mestre pode abrir uma janela para cada jogador e deixar lado a lado. Também abre pelo **⧉** na lista de
  personagens (aba Mestre) ou por **📜 Ficha** no painel do token.
- **O grupo**: no topo da sua ficha ficam os retratos dos colegas. Clicar abre o equipamento deles, só para olhar.

  <img src="img/ficha-colega.png" alt="Janela com o retrato, a vida e o equipamento de um colega" width="200">
- No celular não há janelas: a ficha abre na aba **Ficha**, como sempre.

### Rolar dados pela ficha
- **Clique num número** para rolar: atributos, resistências (o quadradinho marca proficiência), perícias
  (○ sem proficiência, ● proficiente, ◉ especialista), iniciativa e ataques.
- **Próximo d20**: escolha **Vantagem** ou **Desvantagem** antes de clicar. Vale para a próxima rolagem de d20 e volta ao normal.

### Pontos de vida
Digite um número no campinho e clique **Dano** (gasta primeiro os PV temporários) ou **Cura**.
A barra muda de cor com metade da vida e quando chega a 0.

### Raça

<img src="img/ficha-raca.png" alt="Quadro do Meio-Elfo com os atributos e as perícias para escolher e os traços da raça" width="380" align="right">

- O campo **Raça** é uma lista com as raças do Livro do Jogador: anão da colina e da montanha, alto elfo, elfo da
  floresta, drow, halfling pés leves e robusto, humano (e a variante), draconato, gnomo da floresta e das rochas,
  meio-elfo, meio-orc e tiefling.
- Ao escolher, abre um quadro com o que a raça dá. Quando a raça pede escolhas (os dois atributos e as duas perícias
  do meio-elfo, o atributo e a perícia do humano variante, o ancestral do draconato), escolha ali.
- **Escolher esta raça** aplica na ficha: soma os **bônus de atributo**, marca as **perícias** da raça, ajusta o
  **deslocamento** (anão, halfling e gnomo andam 7,5 m; elfo da floresta, 10,5 m) e o **+1 PV por nível** do anão
  da colina. Os **traços** (visão no escuro, resistências, idiomas, armas, Sortudo, Transe…) aparecem em
  *Características e talentos*.
- **Trocar de raça desfaz** o que a anterior tinha dado. Se os atributos da ficha **já incluem** os bônus (ficha
  feita antes), desmarque **Somar os bônus de atributo**.
- **⚙** ao lado da raça reabre o quadro para mudar as escolhas. **✎ Outra (escrever)** é para raças de fora do livro
  (aasimar, tabaxi…): aí os bônus e os traços ficam por sua conta.
- Ficha antiga com a raça escrita à mão (por exemplo "Draconato") é ligada à raça da lista sozinha, **sem somar** de
  novo os bônus.

<br clear="right">

### Classe, dado de vida e PV por nível
- No campo **Classe**, escolha da lista (ou digite: "Guerreiro (Campeão)" também serve). A ficha já define o
  **dado de vida** da classe: d12 bárbaro; d10 guerreiro, paladino e patrulheiro; d8 bardo, bruxo, clérigo, druida,
  ladino, monge e artífice; d6 feiticeiro e mago. Classe inventada: escolha o dado à mão em *Dados de vida*.
- **❤ PV pela classe** (embaixo dos PV) liga o cálculo automático, como no Livro do Jogador:
  no **1º nível**, o máximo do dado + CON; **a cada nível seguinte**, a rolagem do dado (ou a **média fixa**,
  arredondada para cima: d6 4, d8 5, d10 6, d12 7) + CON. Cada nível dá pelo menos 1 PV.
- **Ao subir de nível** (mude o campo **Nível**), aparece **⬆ Nº nível: ganhe os PV** com **🎲 Rolar** e **Média**.
  A rolagem é feita pela mesa e aparece no chat para todos; os PV máximos e os atuais sobem juntos. Subiu vários
  níveis de uma vez? O quadro aparece para cada um.

  <img src="img/pv-nivel.png" alt="Quadro de subida de nível com os botões Rolar 1d10 + 2 e Média 6 + 2 = 8" width="380">
- Com o cálculo ligado, os **PV máximos ficam dourados** e não se digitam: eles seguem o nível, o dado e a CON.
  Se a CON subir, os PV sobem 1 por nível, como manda a regra.
- **Bônus/nível**: PV extras por nível, como o do anão da colina (+1) ou do talento Robusto (+2).
- 👑 O mestre escolhe a regra da mesa em **Mestre → Jogadores e personagens → Regras da mesa**: *o jogador escolhe*,
  *sempre rolar* ou *sempre a média*. Na ficha de cada personagem, o mestre pode **↶ desfazer** a última rolagem de PV
  ou **desligar** o cálculo e voltar aos PV digitados à mão.

### Multiclasse

<img src="img/multiclasse.png" alt="Lista de classes do personagem: Paladino 2 e Mago 1, com o aviso de requisitos" width="380">

1. Na ficha, clique **＋ Multiclasse** (logo abaixo do nome). Aparece a lista de classes, com a atual em primeiro.
2. Escreva a nova classe (ou escolha da lista): o **dado de vida** dela se ajusta sozinho. Mude o **nível** de cada
   classe ali; **＋ Outra classe** acrescenta mais uma e **✕** tira uma (os níveis e os PV dela saem junto).
3. O cabeçalho passa a mostrar **"Paladino 2 / Mago 1"** e o **nível total** (que vale para o bônus de proficiência
   e para o XP). Classe e nível do cabeçalho ficam só de leitura: quem manda é a lista.

O que a ficha faz por você na multiclasse:
- **PV**: os do 1º nível vêm da **primeira classe** (a marcada **1ª**). Cada nível novo de qualquer classe usa o dado
  **daquela classe**: o quadro mostra "⬆ Mago 1: ganhe os PV" com **🎲 Rolar 1d6** ou a **média**.
- **Dados de vida**: um monte por tipo de dado (paladino 5 / clérigo 5 = cinco d10 e cinco d8), cada um com o seu
  botão **Gastar 1**. O descanso longo devolve metade do total, começando pelos maiores.
- **Requisitos**: se faltar o atributo 13 que a regra pede (por exemplo, Inteligência 13 para mago), aparece um aviso.
  Ele não bloqueia nada, para o mestre poder liberar.
- **Espaços de magia**: em *Magias*, a ficha sugere os espaços pela **tabela de conjurador multiclasse** (classes
  completas somam o nível; paladino e patrulheiro, metade; cavaleiro arcano e trapaceiro arcano, um terço; artífice,
  metade para cima). **Usar esses** aplica. O bruxo aparece à parte, com a Magia de Pacto.
- A mesma sugestão de espaços funciona com uma classe só, pela tabela da própria classe.

### Condições, inspiração e testes contra a morte
- Toque nos ícones para marcar as condições; elas aparecem no seu token.
- **Inspiração** quando o mestre der.
- Com **0 PV** aparece o quadro **☠ Testes contra a morte**. **🎲 Rolar** faz o teste e marca sozinho:
  10 ou mais é sucesso, menos de 10 é falha, **1 natural conta duas falhas** e **20 natural volta com 1 PV**.
  Três sucessos: estável. Três falhas: morte. **Zerar** limpa as marcas.

### Ações no turno

<img src="img/ficha-acoes.png" alt="Ações no turno de um monge draconato: ação, ação bônus, reação e o que não gasta ação, com Arma de Sopro, Rajada de Golpes e Defletir Projéteis" width="380" align="right">

Logo abaixo de *Ataques*, a ficha mostra o que o personagem pode fazer na rodada, separado em **Ação**,
**Ação bônus**, **Reação** e **Sem custo de ação**:

- As ações de todo mundo (Atacar, Disparada, Desengajar, Esquivar, Ajudar, Esconder, Preparar, Procurar, Usar
  Objeto, a segunda arma e o ataque de oportunidade). **Atacar** mostra quantos ataques você faz (Ataque Extra).
- As da **classe** e da **raça**, conforme o nível: Fúria, Ação Ardilosa, Ataque Furtivo, Surto de Ação, Retomar o
  Fôlego, Artes Marciais, Rajada de Golpes, Defletir Projéteis, Destruição Divina, Expulsar Mortos-Vivos, Forma
  Selvagem, Arma de Sopro, Repreensão Infernal… com o texto curto e a CD já calculada.
- As **magias da ficha** que se conjuram com ação bônus ou reação (Escudo, Palavra Curativa, Contramágica…).

Clicar numa ação **faz o que ela faz**: gasta o uso do recurso (e avisa no chat), rola o dado (o Retomar o Fôlego já
cura), rola a perícia (Esconder, Procurar) ou abre a magia. O número dourado é quantos usos restam.

Em cima ficam **Ação**, **Ação bônus** e **Reação** do turno: elas se riscam quando você usa uma ação daquele tipo
(ou ao clicar nelas). No combate, **voltam sozinhas na sua vez**; fora dele, **↺ Novo turno**.

<br clear="right">

### Recursos de classe e raça
- Os usos por descanso aparecem com bolinhas (cheias = disponíveis) ou com um contador **− 4/5 +** para reservas
  maiores: Fúria, Inspiração de Bardo (com o dado), Canalizar Divindade, Forma Selvagem, Pontos de Feitiçaria, Ki,
  Retomar o Fôlego, Surto de Ação, Indomável, Sentido Divino, Cura pelas Mãos, Recuperação Arcana, Arcana Mística,
  Arma de Sopro, Resistência Implacável, as magias do tiefling e do drow. A ampulheta (descanso curto) ou a lua (longo) diz quando voltam.
- **＋ Recurso** cria um contador seu, para subclasse, talento ou item (Dados de Superioridade, Sorte…).
- O descanso do mestre (☕ curto ou 🌙 longo) devolve os usos de todo mundo. **Curto** e **Longo** na própria
  ficha devolvem só os seus.

### Caixas de texto extras
**＋ Caixa de texto**, logo depois de *Características e talentos*, cria mais uma caixa com título (Antecedente,
Aliados, Objetivos…). Dá para criar até 12; **✕** apaga.

### Exportar e importar fichas

<img src="img/exportar.png" alt="Quadro de exportar e importar ao lado da ficha oficial de D&D preenchida pelo Tábula" width="460" align="right">

**⇅ Exportar** (ao lado de "Achar no mapa") abre o quadro de exportar e importar:

- **Ficha oficial (PDF)** preenche a ficha editável oficial de D&D 5e (a da Wizards, em inglês):
  atributos, resistências, perícias, ataques, PV, dados de vida, moedas, magias por círculo (com as preparadas),
  espaços, traços da raça e as caixas de texto com títulos conhecidos (Ideais, Vínculos, Defeitos, Aliados…).
  Na primeira vez, o Tábula pede o PDF **em branco** (baixe em
  [media.wizards.com](https://media.wizards.com/2016/dnd/downloads/5E_CharacterSheet_Fillable.pdf)) e guarda neste
  aparelho; nas próximas, baixa direto.
- **Para imprimir** abre uma ficha limpa no visual do Tábula e a janela de impressão: escolha **Salvar como PDF**.
- **Arquivo do Tábula (.json)** leva tudo: itens, magias, recursos, caixas, a imagem. Serve para passar o
  personagem para outra campanha ou outra mesa.
- **Importar** substitui a ficha aberta por uma ficha oficial preenchida (PDF) ou por um arquivo do Tábula. Da ficha
  oficial vêm atributos, perícias (com especialização), raça, classe e nível, PV, ataques, moedas, magias (as que
  existem na Biblioteca ficam ligadas a ela) e os textos, que viram caixas de texto. O dono e o aspecto mágico ficam.
- 👑 Em **Mestre → Jogadores e personagens**, **Importar** cria um personagem novo a partir de um desses arquivos,
  para o jogador escolhido ao lado.
- 👑 No **Bestiário**, as fichas de NPCs e monstros têm **Exportar** (.json) e **Imprimir**, e a lista tem
  **Importar**.

<br clear="right">

### Magias da ficha
<img src="img/ficha-magias.png" alt="Magias da ficha separadas por círculo, com a marca de preparada" width="320" align="right">

Dentro de **Magias**, abaixo dos espaços, fica a lista de magias do personagem, separada em **Truques**, **1º círculo**,
**2º círculo**… **＋ Procurar magias** abre a [Biblioteca](#biblioteca-magias-e-itens) já filtrada pelas suas
classes. Em cada magia:
- **toque no nome** para ver o cartão completo (tempo, alcance, componentes, duração, efeito, níveis superiores);
- **a bolinha** marca a magia como **preparada** (fica dourada; o resumo conta quantas estão preparadas);
- **✕** tira da ficha.

Magias que não estão na Biblioteca (de outros livros, ou inventadas pelo mestre) vão em **Anotações de magias**, logo
abaixo — é o mesmo campo de texto das versões antigas, então o que você já tinha escrito continua lá.

<br clear="right">

### Espaços de magia
Dentro de **Magias**: **+ Espaços de magia** cria os do 1º círculo; **+ Espaço de 2º círculo** e assim por diante.
Em cada círculo, **+** e **−** mudam quantos você tem; **toque nas bolinhas** para gastar e recuperar.
O descanso longo recupera todos. Para conjuradores, a ficha sugere os espaços pela tabela da classe (ou da
multiclasse): **Usar esses** aplica.

### Dados de vida e descanso curto
O **dado** vem da classe (dá para trocar à mão, para classes inventadas). No descanso curto, **Gastar 1** rola o
dado + CON e a cura entra direto nos PV. Você tem tantos dados quanto o seu nível; o descanso longo devolve metade.
Na multiclasse, cada tipo de dado tem o seu monte (veja [Multiclasse](#multiclasse)).

### Experiência e moedas
Digite o **XP**; a barra mostra quanto falta para o próximo nível e aparece um aviso quando já dá para subir.
As moedas são PC (cobre), PP (prata), PE (electrum), PO (ouro) e PL (platina).

### Aspecto mágico e anel
Dois quadros logo abaixo dos PV. 👑 Só o mestre escreve: o mês de nascimento, o nome, o efeito do nível 1 ao 4 e o
efeito a partir do nível 5. O jogador lê na ficha; quando o personagem chega ao nível 5, a versão melhorada
aparece no lugar.

### Colar imagem (Ctrl+V)
Copie uma imagem (do navegador, de um print) e aperte **Ctrl+V** com a ficha aberta: ela vira o retrato e o token.
O mesmo vale numa janela de ficha (clique nela antes), no editor de item e nas fichas do bestiário.

---

## Equipamento e mochila

Na ficha, em **Equipamento e mochila**: o boneco com os espaços do corpo, um resumo (CA, sintonia, carga)
e a mochila embaixo.

<img src="img/equipamento.png" alt="Boneco de equipamento com espada, adaga, cota de malha e um anel sintonizado" width="380">

### Criar um item

<img src="img/item-editor.png" alt="Editor de item: modelo, imagem, nome, tipo, raridade, dano e descrição" width="460">

1. **+ Item** (embaixo do boneco).
2. **Modelo** (opcional): escolha uma arma, armadura ou equipamento do Livro do Jogador. Os campos se preenchem
   (dano, propriedades, CA, peso). Depois mude o que quiser, como o nome ("Espada longa +1").
3. Confira **tipo**, **raridade**, **quantidade**, **peso** e se **requer sintonização**.
4. Para armas: **dano**, **tipo de dano**, **mãos** (uma, duas ou versátil, com o dano de duas mãos),
   **acuidade**, **leve**, **à distância** e **proficiente**.
   Para armaduras: o tipo (leve, média, pesada) e a CA base. Para escudos: o bônus de CA (+2).
5. **Bônus mágico** (+1, +2…): nas armas soma no ataque e no dano; em armaduras e escudos, na CA.
   **Bônus na CA** serve para anéis, mantos e outros itens que dão CA (Anel de Proteção +1).
6. **Descrição**: o que o item faz, cargas, de onde veio.
7. **Criar item**.

**A imagem**: cada tipo de item tem um desenho próprio (espada, arco, cajado, escudo, elmo, anel, poção…) e a borda
tem a cor da raridade: cinza (comum), verde (incomum), azul (raro), roxo (muito raro), laranja (lendário),
vermelho (artefato). Para pôr a arte final, use **Imagem…** ou cole com **Ctrl+V** no editor; **✕** volta ao desenho.

### Usar um item

<img src="img/item-menu.png" alt="Janela do item com os botões de equipar, editar e passar" width="400">

**Toque num item** (na mochila ou no boneco) para ver os detalhes e escolher:

- **Equipar**: o item vai para o espaço certo. Armas perguntam a mão; armas versáteis oferecem
  **com as duas mãos**; anéis vão no espaço de anel livre.
- **↩ Guardar na mochila**: tira do corpo.
- **🙌 Usar com as duas mãos / ✋ com uma mão** (arma versátil na mão direita).
- **✦ Sintonizar / ✧ Desfazer a sintonia** (itens que exigem sintonia).
- **✎ Editar**, **Separar 1** (de uma pilha, ex.: uma das 3 poções), **🎁 Passar para…** e **Apagar**.

Também dá para **tocar num espaço vazio** do boneco: aparece a lista dos itens da mochila que servem ali.
No computador, **arraste** itens da mochila para os espaços, de um espaço para outro, ou de volta para a mochila.

### Regras que a ficha cuida para você
- **Duas mãos**: uma arma de duas mãos ocupa as duas; a mão esquerda aparece bloqueada. Equipar algo na mão
  esquerda tira a arma de duas mãos (ou, se for versátil, faz ela voltar a uma mão).
- **Sintonia**: no máximo **3 itens** sintonizados (as bolinhas roxas no resumo). Item que exige sintonia só dá o
  bônus mágico quando está sintonizado.
- **CA automática**: com armadura, escudo ou um item que dá CA equipado, a CA da ficha se calcula sozinha e fica
  dourada. Armadura **leve** soma a DES; **média** soma a DES até +2; **pesada** não soma. Escudo +2.
  Sem nada disso equipado, vale a CA que você digitou. Se a sua classe calcula diferente (bárbaro, monge),
  desmarque **automática** no resumo e digite a CA.
- **Ataques**: as armas equipadas aparecem em **Ataques** com o bônus (atributo + proficiência + mágico) e o dano
  já calculados: armas à distância usam DES, com acuidade usam o maior entre FOR e DES. A arma da mão esquerda,
  com outra na direita, é o ataque da **ação bônus** e não soma o modificador ao dano. Para mudar, edite o item.
- **Carga**: soma o peso de tudo contra a sua capacidade, **7,5 × Força** em kg. A barra fica vermelha se passar.

### Dar e trocar itens
- 👑 Na ficha de um jogador, o botão vira **🎁 Dar item**: o item é criado direto na mochila dele, e ele recebe um aviso.
- Jogadores trocam itens com **🎁 Passar para…**: escolha o personagem e quantos. O item chega desequipado e o
  dono recebe um aviso.
- Os colegas veem o que você tem **equipado**, nunca a sua mochila.
- O que não cabe como item (dívidas, coisas guardadas na estalagem) vai em **Anotações do inventário**.

---

## Dados

- Os **botões d4 a d100** rolam um dado. O d20 respeita a vantagem/desvantagem escolhida.
- Ou digite no campo de mensagem e aperte **Enviar**:

  | Você digita | O que acontece |
  |---|---|
  | `1d20+5` | rola 1d20 e soma 5 |
  | `2d6+1d4-1` | soma vários dados |
  | `2d20kh1` / `2d20kl1` | vantagem / desvantagem (fica com o maior / menor) |
  | `4d6kh3` | 4d6 e fica com os 3 maiores (criar atributos) |
  | `d%` | 1d100 |
  | `/r 1d8+3 espada` | rola e põe um nome na rolagem |
  | qualquer outro texto | vira mensagem no chat |

- **Rolagem secreta**: só você e o mestre veem. 👑 Para o mestre, **rolagem oculta**: só ele vê.
- Toda rolagem aparece num **cartão ao lado do painel**, para todos que podem vê-la. Desligue em **Rolagens na tela**.
- Os resultados também aparecem como **dados 3D** que caem no meio do mapa, para todos que podem ver a rolagem
  (o telão também). O cartão só aparece quando os dados param. Desligue em **Dados 3D** (vale só para o aparelho em
  que você desligou). Numa rolagem com vantagem ou desvantagem, o dado descartado fica apagado. O d100 cai como dois
  d10 (dezenas e unidades). Rolagens com mais de 14 dados mostram só os 14 primeiros.
- Os dados **fazem barulho** ao quicar e rolar na mesa, no tempo da animação, e o material muda o som (o metal tine,
  o cristal soa como vidro, a pedra é mais grave). Com os dados 3D desligados, ainda toca o chacoalhar. Desligue em
  **Som**; o volume fica em **Meus dados** (os dois valem só para o aparelho).
- Os dados são rolados no servidor, então ninguém consegue "escolher" o resultado: a animação só mostra o número
  que o servidor sorteou.

### Meus dados

Na aba Dados (no Deep Space, **Canal**), **Meus dados** abre o editor dos seus dados 3D:

- **Estilos prontos**: Minha cor (a sua cor na mesa, o padrão), Marfim, Obsidiana, Ouro, Rubi, Gelo, Jade e
  Casco da nave.
- **Dado** e **Números**: as duas cores, do jeito que quiser.
- **Material**: Plástico, Metal, Cristal, Pedra ou Neon (os números brilham).
- **Volume do som**: o volume do barulho dos dados neste aparelho.
- **Como as rolagens com d20 aparecem** (neste aparelho): **Na mesa** (os dados rolam no mapa) ou
  **Em destaque**, no estilo Baldur's Gate 3: o d20 aparece grande no meio da tela, gira no ar e para com o
  número virado para você; embaixo, o nome da rolagem e, quando ele para, o total com a conta e o crítico. Na
  vantagem e na desvantagem, os dois d20 giram lado a lado e o descartado fica apagado. As rolagens sem d20 (o dano)
  continuam rolando na mesa.
- **🎲 Testar** joga dados de mentira só na sua tela; **Salvar** guarda. Todos na mesa passam a ver os **seus**
  dados com essa aparência.
- No **Deep Space**, o d10 vem primeiro e não há vantagem nem desvantagem. Os testes com atributo e perícia saem da
  ficha (veja [Deep Space](#deep-space)).

---

## Efeitos de ataques e magias

<img src="img/efeitos.png" alt="Bola de Fogo explodindo sobre dois esqueletos e uma aranha; ao lado, o d20 em destaque com o total" width="460" align="right">

Ataques e magias podem ser feitos **direto no mapa**, com a mesa rolando tudo:

- Na ficha, a **mira** (o alvo) ao lado de cada ataque: clique, escolha o alvo no mapa (Esc cancela). A mesa rola o ataque contra a
  **CA** do alvo (que continua secreta para os jogadores) e, se acertar, o dano (dobrando os dados no crítico).
  Vantagem e desvantagem da aba Dados valem.
- Em **Magias**, a **varinha** ao lado das magias de combate (Raio de Fogo, Mísseis Mágicos, Mãos Flamejantes, Bola de
  Fogo, Relâmpago, Cone de Frio, Curar Ferimentos, Palavra Curativa, Raio Ardente e outras 30): escolha o círculo
  (gasta o espaço), depois o alvo ou **onde a área cai**. A área aparece no mapa enquanto você mira, marcando quem
  vai ser pego. Cone e linha saem do seu token.
  - **Teste de resistência**: um dano para todos; cada criatura rola a resistência contra a sua CD (os monstros com
    os bônus da ficha deles) e leva metade ou nada, como a magia manda.
  - **Ataque de magia**: rola contra a CA, com o seu bônus de ataque de magia. Raios (Raio Ardente, Rajada Mística)
    e dardos (Mísseis Mágicos) podem ir para alvos diferentes: clique um alvo por raio.
  - **Cura**: escolha quem recebe.
- Nas **Ações no turno**, a **mira** ao lado da Arma de Sopro (draconato) e da Repreensão Infernal (tiefling).
- 👑 Na ficha de um monstro aberta pelo token, **Alvo** nas ações com ataque: o monstro ataca quem você escolher.

Todos veem o efeito: flecha, projétil brilhante, raio, explosão, cone, golpe, coluna de luz, cura subindo, e o alvo
tremendo quando é atingido ("Errou", "Resistiu" e "Crítico!" aparecem em cima dele). A cor segue o tipo de dano.
A mira usa a vista 2D.

<img src="img/efeitos-mestre.png" alt="Quadro Efeitos para aplicar com o dano de cada alvo e os botões Aplicar, metade, dobro e ignorar" width="380" align="right">

👑 **O mestre confirma**: o dano e a cura vão para **Efeitos para aplicar**, no canto do mapa, com **Aplicar**,
**½**, **×2** e **✕** em cada um. Se a ficha do monstro tem **resistência**, **imunidade** ou **vulnerabilidade**
àquele tipo de dano (ou a raça do personagem tem resistência), o botão sugerido já vem marcado (metade, nada ou
dobro); **Aplicar tudo** usa as sugestões. Ao aplicar, o número sobe em cima do token. Em **Mestre → Regras da casa**,
**Aplicar o dano e a cura dos ataques e magias no mapa sem eu confirmar** pula essa etapa.

<br clear="right">

---

## Iniciativa

1. Os jogadores clicam **🎲 Rolar minha iniciativa** (usa a DES e o bônus extra da ficha).
2. 👑 **+ Todos os tokens da cena** rola para quem ainda não está na lista (monstros ocultos continuam ocultos).
   Dá para editar o valor de cada um direto na lista.
3. 👑 **⚔ Começar combate**. A ordem aparece no topo do mapa para todos, com a vez destacada.
4. A cada turno, **Próximo ▶** (o mestre) ou **Terminei meu turno ➜** (o jogador da vez). **◀ Anterior** volta.
5. 👑 **Encerrar** limpa a lista.

---

## Segredos e fila de memórias

Para memórias, pistas, cartas e mapas do tesouro que só um jogador deve ver.

![Fila de memórias do Patrique no painel de segredos do mestre](img/card-fila.png)

- 👑 **Novo segredo**: título, texto e imagem (opcional) → **Criar segredo**. Depois escolha quem vê: **Todos** ou
  jogadores específicos. Quem recebe é avisado na hora; os outros não veem nada.
- 👑 **Fila de memórias**: ao criar, escolha *Pôr na fila de memórias de…*. Na caixa **🧠 Fila de memórias**,
  reordene com **↑ ↓** e, na hora certa, clique **Liberar próxima ➜**: só a primeira da fila chega ao jogador.
  **Liberar a próxima de cada um** faz isso para todos ao mesmo tempo. **✕** tira da fila sem apagar.
- O jogador vê os segredos dele na aba **✉ Segredos** (o número na aba avisa quando chega um novo).

---

## Diário e compêndio

- **📖 Diário do grupo**: todos escrevem (pistas, nomes, dívidas, piadas internas). Cada um edita e apaga o que é seu;
  👑 o mestre pode apagar qualquer entrada. O número na aba mostra o que os outros escreveram desde a sua última visita.
- **📚 Compêndio → 📄 Páginas**: 👑 páginas de consulta do mestre, com título, categoria, texto e imagens (dá para
  pôr o print de uma tabela). **🔒 Só eu (mestre)** para as suas notas; **👁 Todos os jogadores** para liberar. Os
  jogadores leem e buscam as páginas liberadas. É aqui que entra a lore do seu mundo.
- **📚 Compêndio → ✨ Magias / 🎒 Itens**: a [Biblioteca](#biblioteca-magias-e-itens).

---

## Trilha sonora

A aba **🎵 Trilha** (no Deep Space, **Áudio**) toca música e som ambiente para a mesa inteira, no mesmo ponto para
todos, o telão também.

- 👑 **Montar a lista**: cole um **link do YouTube** (vídeo, `youtu.be`, Shorts ou YouTube Music) ou um **link direto
  para um arquivo de áudio** (`https://…/chuva.mp3`, `.ogg`…) e clique **＋ Pôr na lista**, ou **♫ Enviar áudio…**
  (MP3, OGG, WAV, M4A ou FLAC, até 40 MB). Dá para dar nome, mudar a
  ordem (↑ ↓) e tirar (✕). As faixas do YouTube sem nome ganham o título do vídeo quando tocam.
- 👑 **Tocar**: **▶** ao lado da faixa toca para todos; depois **Pausar**, **Continuar**, **Do começo** e **Parar**.
  Com **Repetir a faixa** marcado, ela toca em loop (bom para ambiente); desmarcado, a lista segue para a próxima.
- **Cada um** controla o próprio volume na aba, ou clica no **♪** da barra de cima para tirar o som só no seu
  aparelho.
- Se o navegador não deixar a música começar sozinha (comum no celular e no telão), aparece
  **🔊 Toque para ouvir a trilha**: um toque e pronto.
- **YouTube ou arquivo?** O YouTube é prático, mas quem não tem YouTube Premium pode ouvir anúncios, alguns vídeos não
  deixam tocar fora do YouTube (a Tábula avisa) e precisa de internet. Um **áudio enviado** toca sem anúncio, em loop
  perfeito e até numa mesa sem internet. O vídeo do YouTube aparece na aba Trilha, como as regras do YouTube pedem;
  a música continua quando você troca de aba.
- **"Sign in to confirm you're not a bot" no vídeo**: é uma trava do próprio YouTube, que aparece quando ele não
  reconhece o navegador. Entre na sua conta do YouTube nesse navegador (o botão **Sign in** no próprio vídeo) e
  recarregue a página; se continuar, desligue a VPN e libere o site da mesa no bloqueador de anúncios ou na proteção
  contra rastreamento (o YouTube precisa dos cookies dele). Cada jogador com o problema faz o mesmo no aparelho
  dele. A aba também oferece **Tentar pelo youtube.com** (ou pelo modo de privacidade, o padrão). A trava costuma
  depender da rede ou do navegador: outra rede (o 4G do celular, por exemplo) ou outro navegador costuma passar. Para
  saber de que lado está a trava, abra o [Teste do YouTube](https://lp-iq.github.io/tabula/teste-youtube.html): ele
  toca um vídeo do mesmo jeito que a Trilha, fora da mesa. Se não resolver, use **♫ Enviar áudio…**: o arquivo toca
  sem depender do YouTube.
- **Onde achar música livre para baixar**: a Biblioteca de áudio do YouTube Studio, o Pixabay Music e o Tabletop
  Audio (ambientes feitos para RPG). Confira a licença de cada um. A Tábula não tira o áudio de vídeos do YouTube:
  isso vai contra as regras do YouTube e esbarra na mesma trava.

## Biblioteca: magias e itens

No **📚 Compêndio**, as abas **✨ Magias** e **🎒 Itens** trazem o conteúdo do *SRD 5.1* (a parte das regras que a
Wizards liberou com licença aberta) traduzido para o português, com os nomes do Livro do Jogador. A aba **📄 Páginas**
continua sendo o lugar das páginas do mestre (lore, regras da casa, NPCs).

### Magias
- **Para**: escolha o personagem (o jogador já vem com o dele). Com **Só as que pode conjurar** marcado, a lista mostra
  só as magias das listas das classes da ficha, até o círculo que cada classe já alcança — **na multiclasse, cada
  classe conta com o próprio nível** (um Clérigo 3 / Mago 1 vê clérigo até o 2º círculo e mago até o 1º). Cavaleiro
  arcano e trapaceiro arcano usam a lista do mago; o bruxo mostra a Arcana Mística (6º a 9º) a partir do nível 11.
  A frase em cinza abaixo dos filtros diz exatamente o que está sendo considerado.
- Busque pelo nome em português **ou em inglês**; filtre por círculo (**Truques**, **1º**…), por classe, por escola,
  e só rituais ou só concentração. **C** e **R** na linha marcam concentração e ritual.
- Toque na magia para abrir o cartão e clique **＋ Adicionar à ficha de …**. O **✓** marca as que já estão na ficha.
  Magias fora das listas da ficha também podem ser adicionadas (um talento, um item, uma decisão do mestre); o cartão
  avisa que estão fora.
- 👑 O mestre escolhe qualquer personagem em **Para**, ou **— só consultar —** para ler sem filtro.

As 319 magias do SRD estão lá. Magias de outros livros (Xanathar, Tasha…) não fazem parte do SRD; escreva-as em
**Anotações de magias** na ficha. O artífice não está no SRD; a lista dele foi montada com as magias do SRD que ele
aprende no *Caldeirão de Tasha para Tudo*.

### Itens
- Categorias: **Armas**, **Armaduras**, **Equipamento**, **Ferramentas**, **Pacotes** e **Montarias e veículos**, com
  preço, peso e, nas armas e armaduras, dano, propriedades e CA.
- **＋ Pôr na mochila de …** cria o item na ficha já preenchido: a arma entra pronta para o ataque automático, a
  armadura e o escudo entram na CA automática quando equipados. Escolha a **Qtd.** antes; itens iguais que não vão no
  corpo (tochas, rações, flechas) juntam na mesma pilha.
- **Pacotes** (de aventureiro, explorador…) põem o **conteúdo** na mochila, item por item.
- **Montarias e veículos** viram uma posse que **não conta no peso** carregado.
- O jogador só põe itens nos próprios personagens; 👑 o mestre põe em qualquer um, e o dono recebe o aviso 🎁.

### Itens mágicos (👑)
Só o mestre vê o botão **✨ Itens mágicos 🔒**. Filtre pela raridade, escolha o personagem em **Para** e clique
**🎁 Dar a …**. Itens que servem em qualquer arma ou armadura (*Arma +1*, *Língua flamejante*, *Armadura +2*…) pedem a
**Base** (cimitarra, cota de malha…) e já entram com o dano, a CA e o bônus mágico certos; a sintonização também vem
marcada. Os nomes estão em português (os do Livro do Mestre); **a descrição ainda está no original em inglês do SRD** —
dá para trocar pelo texto do livro editando o item depois de dar.

---

## Calendário e descansos (👑)

![Janela do calendário com os botões de passar o tempo e de descanso](img/calendario.png)

A data e a hora do mundo ficam no topo da tela, para todos. 👑 Clique nelas para:

- **Passar o tempo**: +10 min, +1 hora, +8 horas, +1 dia, +1 semana (dez dias, como em Faerûn), −1 hora.
- **☕ Descanso curto**: passa 1 hora e avisa no chat; cada jogador gasta os dados de vida na própria ficha.
- **🌙 Descanso longo**: passa 8 horas e, para os personagens dos jogadores, enche os PV, recupera os espaços de
  magia, devolve metade dos dados de vida e zera os testes contra a morte.
- **Definir a data**: dia, mês, ano e hora → **Aplicar**.
- **Meses do mundo**: um por linha, `Nome | dias` (e `| festival` para os dias festivos). O padrão é o calendário de
  Harptos, com a era DR; troque pelos meses do seu mundo e **Salvar meses**.

---

## Bestiário (👑)

![Token de monstro com a ficha, os ataques roláveis e o cartão da rolagem](img/bestiario-token.png)

- **Biblioteca SRD**: 334 monstros prontos. Busque em português ou inglês, ou filtre por ND. Abra um e escolha
  **⬤ Colocar no mapa** ou **+ Copiar para minhas fichas** (para editar antes).
- **+ Nova ficha**: crie um NPC ou monstro do zero. Preencha **Atq** e **Dano** nas ações para ganhar botões de rolar.
- **⬤ Colocar no mapa**: quantos, PV (média ou rolados para cada um) e se ficam ocultos. Os tokens ganham número
  (Goblin 1, Goblin 2…) e o tamanho certo; a janela mostra a dificuldade do encontro.
- **⇅ Ajustar ND**: escolha o ND novo e compare lado a lado. **Salvar como nova ficha** cria uma variante sem mexer
  no original.
- **Dificuldade do encontro**: fácil, médio, difícil ou mortal, pelos limites de XP do Livro do Mestre, no painel
  do mestre e ao colocar monstros.
- **🖼 Imagens em lote**: escolha várias imagens de uma vez; o **nome do arquivo** diz de qual monstro é
  (`goblin.png`, `Lobo.jpg`, `adult-red-dragon.webp`). Para uma ficha só, cole com **Ctrl+V**.
- **Painel do token**: clique num token de monstro para ver a ficha, rolar os ataques, aplicar dano e cura e marcar condições.

---

## Deep Space

![Ficha do Deep Space com o teste de Força + Mecânica e o cartão "Passou" ao lado do mapa](img/deep-space.png)

> O **Deep Space** é um sistema criado por **João Salvador**, inspirado em outros sistemas de RPG. A Tábula só
> traz as regras dele para a mesa.

Nas campanhas de **Deep Space**, a mesa muda de cara: casco escuro e luz âmbar de painel. A ficha passa a ser a do
sistema, os testes são de **d10** e o mapa ganha **áreas restritas**. O resto continua igual: mapa, névoa, Vista 3D,
dados 3D, desenhos, segredos, diário, iniciativa e telão, só que com nomes de bordo nas abas (veja
[Abas e regras](#abas-e-regras)). As abas do Compêndio e do Bestiário somem (elas são do D&D).

### A ficha

- **Nome**, **imagem** (vira o token) e **Aparência**.
- **Profissão**: escolher a profissão marca as especializações dela, define o **nível de acesso** às áreas da nave
  (A, B ou C) e põe as **ferramentas iniciais** na mochila. Todo mundo começa com o **Comunicador**.

  | Profissão | Acesso | Especializações | Ferramentas |
  |---|---|---|---|
  | Piloto / Co-Piloto | A | Direção, Movimentação, Visão | Comunicador |
  | Engenheiro/Mecânico | B | Mecânica, Resistência, Eletrônica | + Chave Multifuncional |
  | Enfermeiro/Médico | C | Medicina, Autocontrole, Sensibilidade | + Super KitPS |
  | Técnico em Informática | B | Computação, Eletrônica, Investigação | + Hack-N |
  | Chefe de Bordo | A | Persuasão, Empatia, Autocontrole | + Chave de Autorização Especial |
  | Operador de Carga | C | Movimentação, Resistência, Investigação, Direção, Mecânica | Comunicador |

- **Atributos**: marque a caixinha de **2** como especialização (a ficha conta "2 de 2").
- **Perícias · Habilidades · Sentidos**: as da profissão já vêm marcadas (caixinha cinza, travada). Marque mais
  **1** de bônus.
- **Saúde** e **Sanidade**: toque para marcar o que aconteceu. As penalidades marcadas (−1, −2) **se somam** e entram
  sozinhas em todos os testes. Os asteriscos (\* e \*\*) têm regra própria do sistema: combine com o mestre.
- 👑 O **nível de acesso** pode ser trocado pelo mestre na ficha (o jogador só vê).
- Os outros jogadores veem a sua profissão, a aparência e a Saúde; a Sanidade fica só com você e o mestre.

### Testes

1. Toque no **nome** de um atributo e no nome de uma perícia, habilidade ou sentido. Eles aparecem na caixa
   **Teste** (com **+1** do lado de cada um que for especialização).
2. Escolha a **dificuldade**: Fácil 4, Mediano 6, Difícil 8, Extremo 10 ou "Impossível" 12.
3. **Outros**: bônus ou penalidade que o mestre der.
4. **🎲 Rolar d10**. A caixa mostra antes quanto você precisa tirar no dado. Passa quando o total é **maior** que a
   dificuldade (8 contra Difícil 8 falha).

O cartão da rolagem diz **✓ Passou** ou **✗ Falhou** e de onde veio cada bônus. A **Rolagem secreta** da aba Dados
também vale para os testes.

### Itens

- **＋ Item do guia…** põe na mochila um item do guia do sistema; **＋ Outro item** cria um item com nome, descrição e
  cargas. Toque num item para ler a descrição, **Passar para** outro personagem ou **Jogar fora**.
- **Chave Multifuncional**: nos testes de **Mecânica** e **Eletrônica**, a dificuldade cai um grau sozinha (Difícil 8
  vira Mediano 6). Dá para desligar na caixa do teste.
- **Super KitPS**: as **3 cargas** aparecem no item (toque para gastar ou recarregar). Num teste de **Medicina**,
  marque **⚕ Super KitPS: 2º teste no turno** e uma carga é gasta sozinha.
- **Chave de Autorização Especial**: abre as áreas **Especiais** do mapa, para quem estiver com ela (dá para passar a
  chave para outro personagem).
- **Regras** (na ficha): como funcionam os testes, as profissões e os itens da nave, com **＋ Mochila** para
  pegar um item.

### Áreas restritas (👑)

1. Na barra do mapa, **🔐 Áreas restritas**.
2. Escolha o nível (**A**, **B**, **C** ou **Especial**) e arraste no mapa para marcar a sala.
3. Toque numa área para dar um **nome** (Ponte, Cofre…), mudar o nível, **🔓 destrancar** ou **Apagar**.

O token de um jogador **não entra** numa área trancada se o personagem não tem o acesso: o token volta e aparece o
aviso (por exemplo, "🔒 Ponte: precisa de nível A"). O acesso **A** abre A, B e C; o **B** abre B e C; o **C** só C.
As áreas **Especiais** só abrem com a Chave de Autorização Especial. Quem já está dentro anda e sai normalmente, e o
mestre move qualquer token para qualquer lugar. Para deixar todos passarem (depois de um teste de Computação com o
Hack-N, por exemplo), **destranque** a área. As áreas aparecem no mapa para todos (debaixo da névoa) e no chão da
Vista 3D.

### NPCs e criaturas (👑)

Toque no token de um NPC para marcar a **Saúde** e a **Sanidade** dele, rolar um **teste de d10** (só você vê),
escrever **notas** e trocar a imagem. Os jogadores veem a barra do token e se ele caiu, mas não as trilhas. Um
tripulante importante pode virar **personagem sem dono**, com a ficha completa.

### Abas e regras

No Deep Space as abas têm nomes e ícones de bordo (radar, crachá, antena, mira, chip, terminal, alto-falante):
**Canal** (dados e conversa), **Combate** (a iniciativa), **Arquivos** (os segredos), **Diário** (o diário de bordo) e
**Áudio** (a trilha sonora). Não há compêndio: as regras do sistema ficam no botão
**Regras** da ficha (no computador abre numa janela por cima do mapa).

### Combate e relógio

- A ordem do combate rola **1d10**, com **+1** para quem tem **Velocidade** como especialização.
- O relógio do topo usa o calendário comum, no ano 2219. 👑 Troque o ano e os nomes dos meses na janela do relógio.
  Não há descansos.

---

## Painel do mestre (👑)

Aba **👑 Mestre**:

- **Campanhas**: abrir outra campanha, criar, renomear e apagar (veja [Campanhas](#campanhas-e-sistemas-de-jogo-)).
- **Jogadores e personagens**: crie a conta de cada jogador (nome e senha) já com o personagem; troque o dono de um
  personagem; **🔑** troca a senha; **Ficha** e **⧉** abrem a ficha. O papel **Telão (só assiste)** serve para uma
  TV no jogo presencial.
- **Cenas (mapas)**: dê um nome, informe **Quadrados na largura do mapa** (quantos quadrados o desenho tem na
  horizontal) e **Escolher imagem e criar**. **Mostrar** põe a cena para o grupo ver (ela fica marcada **No ar**).
- **Cena ativa (grade)**: ajuste os quadrados, o deslocamento da grade, mostrar a grade e encaixar os tokens.
- **Tokens**: coloque e tire os personagens do mapa; crie NPCs simples (nome, PV, tamanho, imagem); **Oculto** prepara
  uma emboscada (o token fica semitransparente para você e invisível para os jogadores).
- **Sessão e backups**: **💾 Criar ponto agora**, a lista de pontos salvos (automáticos a cada 30 minutos, na abertura
  e no fim da sessão), **Restaurar**, **⬇ Baixar** e **📂 Carregar arquivo…**. No fim, **⏻ Salvar e encerrar a sessão**
  salva tudo e avisa os jogadores.
- **Resumo da sessão (IA)**: veja abaixo.

### Resumo da sessão com IA

<img src="img/resumo-ia.png" alt="Quadro Resumo da sessão: chave da Groq, gravação transcrita com o último trecho e o resumo pronto com Publicar no diário" width="320" align="right">

O Tábula escreve o resumo de cada sessão usando a **Groq**, um serviço de IA com plano **gratuito** (sem cartão):

1. **Conexão** (uma vez): crie a conta em [console.groq.com](https://console.groq.com), gere uma chave em
   **API Keys** e cole em **Mestre → Resumo da sessão (IA)**. A chave fica só no servidor (em `data/mesa.json`, ou na
   variável `GROQ_API_KEY`); os jogadores nunca a veem. **Testar** confere se está funcionando. O modelo padrão é o
   gpt-oss-120b; dá para trocar por um mais leve.
2. **Gravar a sessão** (opcional): **Começar a gravar** usa o microfone do aparelho do mestre (deixe-o no meio da
   mesa). A cada 5 minutos uma parte vai para a Groq (Whisper) e volta como texto enquanto o jogo segue; o último
   trecho aparece no quadro, quase ao vivo. **Pausar** no intervalo, **Parar** no fim. O áudio é apagado do
   servidor depois de transcrito; o texto fica, com a hora de cada trecho (**Transcrição**). Gravou no celular ou em
   outro programa? **Enviar áudios** (até 25 MB cada; vários de uma vez, em ordem pelo nome).
3. **Separar quem fala**: a transcrição não diz quem falou; a IA reescreve como diálogo ("Mestre: …",
   "Patrique (Tharkino): …") deduzindo pelo contexto e pelos nomes da mesa. Confira antes de usar.
4. **Resumir a sessão**: escolha o período do **chat** (desde o último resumo, últimas 4 horas, hoje ou sem o chat)
   e a **gravação**. O resumo usa as mensagens, as rolagens e o que foi dito (a versão separada, se houver), e sai
   com **Resumo**, **Acontecimentos**, **Personagens e NPCs**, **Itens e recompensas** e **Ganchos para a próxima
   sessão**. Ele vira uma página do **Compêndio** (categoria Sessões, só o mestre vê), que você edita à vontade;
   **Publicar no diário** põe no diário do grupo.

No plano gratuito, a Groq processa cerca de 8 mil tokens por minuto e 200 mil por dia no gpt-oss-120b, e transcreve
até 2 horas de áudio por hora (8 por dia). Uma sessão longa é resumida em partes; quando a Groq pede uma pausa, o
Tábula espera e continua sozinho (o quadro mostra a contagem). O resumo e a separação são feitos por IA e podem errar:
leia antes de publicar.

<br clear="right">

---

## Instalar como app

O Tábula pode ser instalado como um app: abre em **janela própria**, sem a barra do navegador, com o ícone na área de
trabalho, no menu iniciar ou na tela do celular.

- No **Chrome** ou no **Edge** (computador e Android), quando dá para instalar aparece **Instalar** no topo da mesa
  e na tela de entrada. No **iPhone/iPad**, pelo Safari: **Compartilhar → Adicionar à Tela de Início**.
- O navegador só deixa instalar em **endereço seguro**: no computador do mestre (`http://localhost:3000`) ou num
  endereço `https` **fixo**. O link do `online.sh`/`online.bat` muda a cada sessão, então nele o botão não aparece (o
  app abriria o link velho na próxima vez). No Wi-Fi de casa, pelo IP (`http://192.168…`), o navegador não oferece.
- O app continua precisando do servidor da mesa ligado. Se ele estiver fora do ar, aparece "A mesa está fora do ar"
  com **Tentar de novo**.

---

## Atalhos de teclado

Fora de campos de texto:

| Tecla | Faz |
|---|---|
| **R** ou **M** | régua |
| **C** | círculo (esfera) |
| **D** | desenho livre |
| **Esc** | volta para ✋ Mover (e fecha janelas de diálogo) |
| **Setas** | andam um quadrado com o token selecionado |
| **Ctrl+V** | cola uma imagem na ficha, na janela de ficha, no item ou na ficha do bestiário abertos |
