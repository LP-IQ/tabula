# Histórico de versões

## v6.10.2 — 03/12/2026
- **Miniaturas de papelão**: um .glb com a figura recortada numa placa (marcado com `extras.tabulaStandee`) fica em pé
  na base, na altura de uma miniatura, e vira sempre para a câmera na Vista 3D, como as imagens em pé. Ferramenta para
  fazer as suas a partir de uma imagem em `tools/papelao` (recorta o fundo e monta o .glb).

## v6.10.1 — 02/12/2026
- **Ícones no tema**: os emojis coloridos das partes novas (mira, varinha, descansos, exportar, gravação, instalar…)
  viraram ícones de traço fino, iguais aos das abas, que seguem as cores do D&D e do Deep Space. Também na ficha:
  Inspiração, Gastar dado de vida, Galeria de miniaturas, Regras do Deep Space e Meus dados.
- **Ficha conferida no computador e no celular**: os ataques passam a ocupar duas linhas (nome em cima; bônus, dano e
  os botões embaixo), sem o nome cortado nem o botão de apagar sozinho numa linha; o "novo turno" virou um botão de
  ícone e não quebra mais a linha das ações; o botão de enviar áudios no resumo da IA ficou alinhado.

## v6.10 — 02/12/2026
- **Instalar como app (PWA)**: manifesto, ícones e service worker. No Chrome/Edge aparece **📲 Instalar** (no topo e na
  entrada); no iPhone, a dica de Adicionar à Tela de Início. O app abre em janela própria. Com a mesa fora do ar,
  mostra "A mesa está fora do ar" com Tentar de novo; nada mais fica guardado no aparelho, então o app sempre abre a
  versão atual.
- Só aparece onde faz sentido: endereço seguro e fixo (localhost do mestre ou https próprio). No link temporário do
  `online.sh` o botão fica escondido.

## v6.9 — 02/12/2026
- **Resumo da sessão com IA (Groq, plano gratuito)**, em Mestre → Resumo da sessão (IA): o mestre cola a chave da
  Groq (fica só no servidor) e o Tábula resume a sessão a partir do chat e das rolagens, do áudio gravado da mesa ou
  dos dois. O resumo vira página do Compêndio (só do mestre) e vai para o diário com um clique.
- **Gravar a sessão**: o microfone do aparelho do mestre grava em partes de 5 minutos, transcritas pelo Whisper
  enquanto o jogo segue (o último trecho aparece no quadro). Também aceita áudios gravados em outro lugar (até 25 MB
  cada). O áudio é apagado do servidor depois de transcrito.
- **Separar quem fala**: a IA reescreve a transcrição como diálogo, deduzindo quem falou pelo contexto.
- Respeita os limites do plano gratuito: textos longos vão em partes e, quando a Groq pede pausa (HTTP 429), o Tábula
  espera e continua.

## v6.8 — 02/12/2026
- **Efeitos de ataques e magias no mapa**: 🎯 nos ataques da ficha (e nas ações dos monstros, para o mestre) e ✨ em
  45 magias de combate. Escolhe-se o alvo ou a área (com prévia de quem vai ser pego); a mesa rola o ataque contra a
  CA secreta do alvo, ou o dano e a resistência de cada criatura contra a CD, gasta o espaço de magia e mostra a
  animação a todos (projétil, raio, explosão, cone, linha, golpe, coluna de luz, cura). Arma de Sopro e Repreensão
  Infernal também.
- **O mestre confirma o dano**: "Efeitos para aplicar" no mapa, com aplicar, metade, dobro e ignorar, e a sugestão
  vinda da resistência, imunidade ou vulnerabilidade do alvo. Uma regra da casa aplica sozinho.
- **Rolagem em destaque, estilo Baldur's Gate 3** (opção de cada aparelho em Meus dados): o d20 gira grande no meio
  da tela e para com o número virado para quem olha, com o total, a conta e o crítico embaixo. O dano continua na
  mesa. Tem o próprio som.

## v6.7 — 02/12/2026
- **Exportar e importar fichas** (⇅ Exportar, na ficha): preenche a **ficha oficial editável de D&D 5e** em PDF
  (atributos, perícias, ataques, magias por círculo com as preparadas, espaços, traços, caixas de texto), abre uma
  **versão para imprimir** no visual do Tábula e baixa o **arquivo do Tábula (.json)** com tudo, inclusive a imagem.
- **Importar** de uma ficha oficial preenchida (PDF) ou de um arquivo do Tábula: substitui a ficha aberta, ou cria um
  personagem novo pela aba Mestre. Raça e classe em inglês também são reconhecidas; magias casam com a Biblioteca.
- **Bestiário**: NPCs e monstros com exportar (.json), imprimir e importar.
- O PDF em branco da ficha oficial não vem no Tábula: o usuário escolhe o arquivo uma vez e ele fica guardado no
  aparelho. Usa o pdf-lib 1.17 (MIT), em `public/vendor/pdf-lib`, carregado só quando precisa.

## v6.6 — 02/12/2026
- **Raça da lista, com tudo automático**: as raças do Livro do Jogador (com sub-raças) num campo de escolha. A ficha
  soma os bônus de atributo, marca as perícias, ajusta o deslocamento e o PV por nível, e mostra os traços (visão no
  escuro, resistências, idiomas, armas). Meio-elfo, humano variante e draconato pedem as escolhas. Trocar de raça
  desfaz a anterior; dá para não somar os atributos em fichas que já tinham os bônus. Fichas antigas com a raça escrita
  são ligadas à da lista sem somar de novo.
- **Ações no turno** (abaixo de Ataques): ação, ação bônus, reação e o que não gasta ação, com as da classe e da raça
  pelo nível (Fúria, Ação Ardilosa, Ataque Furtivo, Surto de Ação, Rajada de Golpes, Destruição Divina, Arma de
  Sopro…) e as magias de ação bônus e reação da ficha. Clicar gasta o recurso, rola e avisa no chat; o turno se
  marca e volta sozinho na vez do personagem no combate.
- **Recursos de classe e raça** com usos por descanso (Fúria, Ki, Inspiração de Bardo, Canalizar Divindade, Pontos de
  Feitiçaria, Cura pelas Mãos…), recursos criados pelo jogador e descanso curto/longo que devolve os usos.
- **Caixas de texto extras** depois de Características e talentos.
- As regras ficam num arquivo só (`public/js/dnd5e.mjs`), usado pela ficha e pelo servidor.

## v6.5 — 01/12/2026
- **Som dos dados**: cada quique e cada aresta batendo na mesa fazem barulho, no tempo exato da animação 3D. O som é
  sintetizado na hora (sem arquivos de áudio) e muda com o material dos dados: plástico, metal (tine), cristal
  (vidro), pedra (mais grave) e neon (com um bipe). Com os dados 3D desligados, ainda toca o chacoalhar.
- Liga/desliga em **Dados → Som** e volume em **🎨 Meus dados**, os dois só para o aparelho.

## v6.4 — 01/12/2026
- **Tema de grimório para o D&D** (só nas campanhas de D&D 5e; o Deep Space continua com o visual de nave):
  painéis de couro escuro com filete de bronze, títulos das abas em letra gótica dourada (Grenze Gotisch),
  rótulos em versalete (Alegreya SC), botões principais em folha de ouro, mesa de madeira escura em volta do mapa e
  mapa em branco de pergaminho velho. As rolagens chegam num **bilhete de pergaminho**, com o total em tinta e o
  crítico em verde ou vermelho de rubrica. A entrada usa a capa azul-lápis estrelada do site, com o cartão de velino.
- Ícones desenhados para as abas do D&D: mapa, pergaminho, d20, espadas cruzadas, carta lacrada, livro aberto,
  alaúde, tomos, caveira e coroa.
- Fontes novas na mesa (licença OFL, em `public/fonts`): Grenze Gotisch e Alegreya SC.

## v6.3.5 — 30/11/2026
- Teste do YouTube: um terceiro player que faz como a mesa (começa sozinho, comandado de fora) e a página também
  servida pela própria mesa (`/teste-youtube.html`, botão "Teste pela mesa" na ajuda da Trilha), para comparar o
  mesmo teste no GitHub e no endereço da mesa.
- Trilha: o player do YouTube não usa mais o `autoplay` da URL; começa pelo comando de tocar quando fica pronto.

## v6.3.4 — 30/11/2026
- **Teste do YouTube** (https://lp-iq.github.io/tabula/teste-youtube.html): toca um vídeo do mesmo jeito que a Trilha,
  pelos dois endereços (modo de privacidade e youtube.com), fora da mesa, e diz se tocou. Serve para saber se a trava
  "not a bot" vem da mesa ou do navegador e da internet. A ajuda da Trilha aponta para ele.

## v6.3.3 — 30/11/2026
- Trilha: aceita link direto para um arquivo de áudio em outro site (`https://…/faixa.mp3`, `.ogg`, `.opus`…), que toca
  como um áudio enviado, sem o player do YouTube.
- A ajuda da trava do YouTube troca o "testar fora da Tábula" (abrir o player sozinho dá sempre "erro de
  configuração", porque o YouTube exige saber de que site o vídeo é chamado) por "Abrir no YouTube", e indica onde
  achar música livre para baixar.

## v6.3.2 — 30/11/2026
- Trilha: o player do YouTube agora usa o modo de privacidade (youtube-nocookie.com), que costuma cair menos na trava
  "Sign in to confirm you're not a bot"; se travar, a aba oferece tentar pelo youtube.com (fica guardado no
  aparelho) e um teste do vídeo fora da Tábula, para saber se a trava é da rede ou do navegador.
- Cabeçalho `Referrer-Policy: strict-origin-when-cross-origin` explícito (o YouTube pede o endereço de origem).

## v6.3.1 — 30/11/2026
- Trilha: quando o YouTube não deixa tocar nem depois do toque (a trava "Sign in to confirm you're not a bot", VPN ou
  bloqueador), a aba Trilha explica o que fazer e sugere enviar a música como arquivo, em vez de insistir no
  "Toque para ouvir".

## v6.3 — 30/11/2026
- **Trilha sonora** (aba 🎵 Trilha; no Deep Space, Áudio): o mestre monta uma lista com links do YouTube ou áudios
  enviados (MP3, OGG, WAV, M4A, FLAC) e escolhe o que toca; toca para todos no mesmo ponto (telão também), com
  pausar, continuar, do começo, parar e repetir (ou seguir a lista). Cada um tem o próprio volume e o ♪ da barra de
  cima tira o som só no seu aparelho. Se o navegador barrar o som, aparece "Toque para ouvir a trilha".
  O player do YouTube fica à vista na aba (regras do YouTube); faixas que não deixam tocar fora do YouTube avisam o
  mestre. Envio de áudio confere a assinatura do arquivo, como as imagens.

## v6.2.1 — 30/11/2026
- **Crédito do Deep Space**: o sistema é criação de **João Salvador**, inspirado em outros sistemas de RPG. O crédito
  aparece na escolha do sistema, nas regras (📖 Regras) e na documentação.
- **Revisão de segurança** (nenhuma porta dos fundos encontrada; veja "Segurança" em `docs/desenvolvimento.md`):
  - envio de imagem confere a assinatura do arquivo (antes valia o tipo que o navegador dizia), como já era com o .glb;
  - cabeçalhos `X-Content-Type-Options: nosniff` e `X-Frame-Options: DENY` em tudo que a mesa serve;
  - o movimento de um NPC debaixo da névoa não é mais enviado aos jogadores (só o estado completo escondia);
  - multer 2.5 e body-parser 1.20.9 (corrigem duas falhas de negação de serviço conhecidas).

## v6.2 — 29/11/2026
**Novidades**
- **Galeria de miniaturas 3D** (🧊 Galeria…, na ficha, no painel do token e no bestiário): 24 modelos CC0 animados,
  12 para D&D (KayKit: heróis e esqueletos; Quaternius: aranha, rato, serpente) e 12 para o Deep Space (Quaternius:
  tripulação com os braços abaixados, tripulantes infectados, criaturas e robôs com cores próprias). Ficam em
  `public/modelos/galeria` (4,5 MB), montados por `tools/galeria/montar.mjs` (só Idle, Walk e Death, malha comprimida
  com meshopt) e fotografados por `tools/galeria/fotos.py`.
- **Vista 3D**: base escura com aro na cor do jogador (Deep Space: sextavada, de metal, aro aceso); holograma no lugar
  da miniatura de papelão no Deep Space; animação de morte com 0 PV quando o modelo tem uma; escolhe as animações
  pelo nome exato primeiro (Idle, Walk, Death).
- **Deep Space**: ícones de bordo desenhados para as abas.

**Correções**
- Vista 3D: modelos com armadura em escala 100 (comuns em exportações do Blender/FBX) apareciam minúsculos, porque a
  medida era feita antes de os ossos da cópia estarem no lugar.
- Painel do token: o bloco "Miniatura 3D" ficava espremido numa coluna estreita.

## v6.1 — 29/11/2026
**Novidades**
- **Dados 3D**: toda rolagem joga dados 3D (d4, d6, d8, d10, d12, d20; o d100 como dois d10) no meio do mapa, para
  todos que podem ver a rolagem, o telão também. O resultado continua vindo do servidor e o cartão aparece quando
  os dados param. Dado descartado (vantagem, desvantagem, 4d6kh3) fica apagado. Até 14 dados por rolagem.
  **Dados 3D** liga e desliga em cada aparelho (começa desligado se o sistema pede menos movimento).
- **🎨 Meus dados**: estilos prontos, cor do dado, cor dos números e material (plástico, metal, cristal, pedra,
  neon), com prévia e **Testar**. Todos veem os dados de cada um como ele escolheu (`user:dice`).
- **Deep Space**: abas com nomes de bordo (Canal, Combate, Arquivos, Diário de bordo); sem a aba do compêndio, as
  regras, profissões e itens ficam no botão **📖 Regras** da ficha (janela no computador, tela cheia no celular).

**Correções**
- A tela de entrada (configuração da mesa e login) cortava o cartão em telas baixas, como num notebook com zoom de
  125%: agora o cartão fica mais compacto e a página rola.

## v6.0 — 27/11/2026
**Novidades**
- **Várias campanhas na mesma mesa**, cada uma com fichas, cenas, chat, diário, compêndio, iniciativa, calendário e
  backups próprios; usuários e senhas são os mesmos em todas. O mestre escolhe a campanha logo depois de entrar
  (**Qual campanha hoje?**) e troca, cria, renomeia ou apaga em **👑 Mestre → Campanhas**. Ao trocar, a tela de todos
  recarrega com a campanha nova.
- **Sistema de jogo por campanha**: **D&D 5e** ou **Deep Space** (sistema de um amigo do grupo). A configuração da
  mesa já pede o sistema da primeira campanha.
- **Deep Space**: visual próprio (com o letreiro da ficha do sistema), ficha com profissão, nível de acesso,
  especializações (2 atributos + profissão + 1 de bônus), Saúde e Sanidade (penalidades somadas); teste de d10 com
  dificuldade (passa se o total for maior), calculado no servidor; Chave Multifuncional (um grau mais fácil em
  Mecânica/Eletrônica), Super KitPS com 3 cargas, Chave de Autorização Especial; **áreas restritas** no mapa (A, B, C
  e Especial, trancar/destrancar) que barram o token de quem não tem acesso, também no chão da Vista 3D; NPCs com
  Saúde, Sanidade, teste e notas; iniciativa de d10 (+1 com Velocidade); compêndio com as regras, profissões e
  itens; relógio com o calendário comum (ano 2219), sem descansos.
- Itens ganharam **cargas** (`charges`/`chargesMax`) e a marca do item do guia (`ds`).

**Mudanças**
- Os dados agora ficam em `mesa.json` (usuários, sessões, lista de campanhas) e `campanhas/<id>.json`; os backups,
  em `backups/<id>/`. Na primeira vez, a campanha da v5 vira "Campanha principal" (D&D 5e), os backups vão para a
  pasta dela e o arquivo antigo fica como `campaign-v5.json`. Backups da v5 continuam podendo ser restaurados.
- O arquivo baixado em **⬇ Baixar** traz só a campanha aberta (sem usuários e senhas).
- Fontes dentro da mesa (`public/fonts`, licença OFL): nada mais é carregado do Google.
- O painel do token, no computador, fica ao lado da coluna de ferramentas do mapa.

## v5.6.2 — 04/11/2026
- **Site redesenhado como um livro de mesa**: capa azul-lápis com letras douradas, páginas de velino, molduras
  douradas nas imagens e fontes próprias (Grenze Gotisch e Alegreya, que vêm junto: o site não depende de nada de fora).
- **O manual agora faz parte do site**: Manual, Guias (mestre e jogador), Instalar (Windows, Linux e Mac) e Novidades
  viraram páginas com sumário lateral, capítulo atual marcado e busca. No celular, o sumário vira uma caixa que abre
  e fecha.
- A capa ganhou o sumário do manual, as últimas versões e o passo a passo para começar; a demonstração do mapa
  mostra as paredes por baixo da névoa.
- `tools/gerar-site.py` gera as páginas a partir dos `.md` de `docs/`.

## v5.6.1 — 04/11/2026
- **Página do projeto renovada**: demonstração da Vista 3D que dá para girar (e tocar no chão para a miniatura
  andar), números da mesa, seção da Biblioteca de magias e itens, versões antigas recolhidas e imagem de
  compartilhamento nova (aparece quando o link é colado no WhatsApp/Discord).
- Vista 3D: a borda do tabuleiro não pisca mais sob o mapa em algumas placas de vídeo.

## v5.6 — 04/11/2026
**Novidades**
- **Vista 3D do mapa** (botão **3D**, cada um liga para si): o mapa vira o chão de um tabuleiro e os tokens viram
  miniaturas, com luz e sombra. Câmera livre (arrastar, girar, aproximar, vista de cima), mover a própria miniatura,
  dois cliques para a ficha e para sinalizar, névoa e desenhos no chão, anel do turno da iniciativa, miniatura que
  tomba com 0 PV, tokens ocultos transparentes para o mestre.
- **Miniaturas 3D (.glb)** para personagens (na ficha), tokens e fichas do bestiário, com tamanho e giro. Animações
  *idle* e *walk* tocam sozinhas. Sem modelo, o token aparece como miniatura de papelão em pé com a imagem dele.
- Um **aventureiro de exemplo** vem junto (`public/modelos/`, gerado por `tools/gerar-miniatura-exemplo.py`).
- O envio de arquivos aceita modelos `.glb` (até 40 MB), com conferência do conteúdo do arquivo.
- three.js 0.170 (MIT) vem dentro da mesa (`public/vendor/three`): funciona sem internet e só é baixado quando
  alguém liga a vista 3D.

## v5.5 — 01/11/2026
**Novidades**
- **Biblioteca no compêndio** (abas **✨ Magias** e **🎒 Itens**), com o conteúdo do SRD 5.1 (CC-BY-4.0) em português:
  - **319 magias** traduzidas, com os nomes do Livro do Jogador e as medidas em metros/quilos. Cartão no formato do
    livro (tempo, alcance, componentes, duração, efeito, níveis superiores). Filtro **"Só as que pode conjurar"** pelas
    classes e níveis da ficha (multiclasse incluída, cada classe com o próprio nível; cavaleiro/trapaceiro arcano pela
    lista do mago; Arcana Mística do bruxo). Busca em português ou inglês, filtros de círculo, classe, escola, ritual
    e concentração.
  - **237 itens** do Livro do Jogador (armas, armaduras, equipamento, ferramentas, pacotes, montarias e veículos) com
    preço, peso, dano, propriedades e CA. **＋ Pôr na mochila** já preenche o item (ataque e CA automáticos); pacotes
    entram item por item; itens iguais empilham; montarias não contam no peso.
  - **Itens mágicos** (só o mestre vê): 341 itens com nome em português, raridade e sintonização; **🎁 Dar a…** com
    escolha da arma/armadura base, bônus mágico e CA já calculados. Descrição ainda no original em inglês.
- **Magias da ficha**: lista por círculo, com "preparada", cartão da magia ao tocar o nome e **＋ Procurar magias**.
  O campo de texto antigo virou **Anotações de magias** (nada se perde).

**Correções**
- O tipo de dano "força" das sugestões do editor de item virou **energia**, como no Livro do Jogador.
- No celular, conteúdo largo (tabelas) não empurra mais a tela para os lados.

## v5.4 — 01/11/2026
**Novidades**
- **Multiclasse**: lista de classes por personagem (nome, nível, dado de vida). Nível total e "Classe A 3 / Classe B 2"
  calculados; fichas antigas viram uma lista com uma classe, sem perder nada.
- PV por nível de cada classe (o 1º nível vem da primeira classe); dados de vida em montes por tipo; descanso longo
  recupera metade do total, maiores primeiro.
- Aviso dos requisitos de multiclasse (atributo 13).
- Sugestão de espaços de magia pela tabela da classe ou pela de conjurador multiclasse; Magia de Pacto do bruxo à parte.

## v5.3 — 01/11/2026
**Novidades**
- **A classe define o dado de vida**: o campo Classe sugere as classes do Livro do Jogador e, ao escolher (também em
  inglês ou com a subclasse junto), a ficha ajusta o dado de vida.
- **PV pela classe** (opcional, por personagem): 1º nível = máximo do dado + CON; cada nível seguinte = rolagem do dado
  ou média fixa + CON, no mínimo 1. Ao subir de nível, a ficha mostra o quadro para ganhar os PV de cada nível novo.
  A rolagem é feita pelo servidor e aparece no chat. Os PV máximos passam a ser calculados (mudar a CON ajusta todos os
  níveis) e os atuais sobem junto. Campo de bônus de PV por nível (anão da colina, Robusto).
- **Regras da mesa** (mestre): PV ao subir de nível pelo jogador, sempre rolados ou sempre a média. O mestre pode
  desfazer a última rolagem de PV de um personagem ou desligar o cálculo.

## v5.2.1 — 01/11/2026
- Documentação nova: **[manual das ferramentas](docs/ferramentas.md)** (cada ferramenta passo a passo) e
  **[novidades](docs/novidades.md)** (o que chegou em cada versão e como experimentar). A página do projeto
  ganhou a seção de novidades e o link para o manual.
- No editor de item, o campo "Tipo de dano" ficou mais largo (o texto aparecia cortado).

## v5.2 — 01/11/2026
**Novidades**
- **Equipamento e mochila** na ficha (substitui o inventário em texto, que continua como "Anotações do inventário"):
  - boneco com os espaços cabeça, pescoço, capa, armadura, mão direita, mão esquerda, luvas, dois anéis, cinto e calçado;
  - armas de **duas mãos** ocupam as duas; armas **versáteis** perguntam se é com uma ou duas mãos; pôr um escudo
    na mão esquerda faz a versátil voltar a uma mão;
  - cada item tem um **desenho do tipo** (espada, arco, cajado, elmo, anel…) e a borda na cor da **raridade**.
    Para usar a arte final, escolha a imagem no item ou cole com Ctrl+V;
  - **modelos** com as armas e armaduras do Livro do Jogador, para criar um item com um clique;
  - **sintonização** (no máximo 3 itens) e **carga** (7,5 × Força, em kg);
  - **CA automática** pela armadura, escudo e itens como o Anel de Proteção (dá para desligar e digitar);
  - as **armas equipadas viram ataques** na ficha, com bônus e dano calculados (acuidade, distância, versátil,
    segunda arma como ação bônus sem o modificador no dano);
  - arrastar entre a mochila e os espaços (no computador) ou tocar no item (no celular);
  - **dar item** (mestre) e **passar para…** (jogadores trocam itens); quem recebe é avisado.
- **Ficha em janela**: o botão "⧉ Em janela" (ou dois cliques no token) abre a ficha por cima do mapa, com
  arrastar e redimensionar. O mestre pode abrir várias. A ficha de outro jogador abre só para olhar o retrato,
  a vida, as condições e o equipamento (sem a mochila).
- O jogador vê os retratos do grupo na própria ficha para abrir o equipamento dos colegas.

**Correções**
- Editar o nome e os efeitos do aspecto mágico muito rápido podia apagar um dos campos.

## v5.1 — 27/10/2026
**Novidades**
- **Linux e Mac**: atalhos `instalar.sh`, `iniciar.sh`, `online.sh`, `atualizar.sh` e `redefinir-senha.sh`,
  equivalentes aos `.bat`. O `online.sh` baixa o `cloudflared` sozinho na primeira vez, abre a mesa e o link
  num terminal só e mostra o endereço para os jogadores; Ctrl + C fecha tudo salvando a campanha.
  Guia novo: [docs/instalacao-linux.md](docs/instalacao-linux.md).
- O aviso de versão nova e as mensagens da mesa citam o atalho certo para o sistema.

**Correções**
- O `atualizar.bat` só atualiza se a versão do GitHub for **mais nova** (antes, bastava ser diferente).

## v5 — 27/10/2026
**Novidades no mapa**
- **Névoa de guerra**: na ferramenta 🌫 (só o mestre), ligue a névoa e revele ou esconda retângulos e
  círculos arrastando no mapa; dá para desfazer, cobrir tudo e revelar tudo. Para o mestre a névoa é
  translúcida; para os jogadores, escura. Tokens de monstros cobertos pela névoa nem são enviados aos jogadores.
- **Régua e áreas de magia**: régua em metros (regra de 1,5 m por quadrado, diagonal conta como um),
  esfera, cone, linha e cubo com a medida escrita. A régua de cada um aparece ao vivo para os outros.
- **Desenho livre, setas e borracha**: cada um apaga os seus; o mestre apaga qualquer um ou limpa a cena.
- **Condições nos tokens**: envenenado, caído, amedrontado, concentração e as outras aparecem como
  ícones no token. O mestre marca pelo painel do token; o jogador, pela ficha.

**Novidades na ficha**
- Condições, inspiração e **testes contra a morte** (com rolagem automática: 20 volta com 1 PV, 1 conta duas falhas).
- **Espaços de magia** por círculo, clicando para gastar e recuperar.
- **Dados de vida**: escolha o dado e gaste no descanso curto; a cura rolada entra direto nos PV.
- **XP e moedas** (PC, PP, PE, PO, PL), com aviso de quando já dá para subir de nível.
- **Aspecto mágico e anel**: o mestre escreve o efeito base e o do nível 5; o jogador vê na ficha,
  e a partir do nível 5 a versão melhorada aparece no lugar.
- **Colar imagem com Ctrl+V** na ficha (vira o retrato e o token) e nas fichas do bestiário.

**Novidades do mestre**
- **Calendário do mundo** no topo da tela, para todos. O mestre passa o tempo (+10 min, +1 h, +8 h,
  +1 dia…), define a data e troca os meses. O padrão é o calendário de Harptos (Faerûn).
- **Descanso curto e longo** para o grupo: o longo passa 8 horas e devolve PV, espaços de magia e metade dos dados de vida.
- **Fila de memórias** nos Segredos: guarde várias para um jogador, ordene e libere uma de cada vez.
- **Imagens em lote no bestiário**: escolha várias imagens de uma vez; o nome do arquivo diz de qual
  monstro é (português, inglês ou o código do SRD). Monstros da biblioteca viram fichas suas já com a imagem.
- Trocar a imagem de uma ficha atualiza os tokens dela que estão no mapa.
- **`atualizar.bat`**: baixa a versão mais nova do GitHub, guarda a anterior em `Tabula_anterior` e
  não mexe na campanha. Quando sai versão nova, o mestre vê um aviso no topo da mesa.

**Correções**
- A régua dos outros mostrava a posição de um instante antes, e não a final.

## v4.1 — 15/10/2026
**Correções**
- A biblioteca SRD não abria: o arquivo `public/data/srd-monstros.json` ficava de fora do pacote e do
  repositório (a regra que ignora a pasta `data` da campanha pegava também a `public/data`).
- Se a biblioteca não carregar, aparece um aviso só, explicando o motivo, com um botão "Tentar de novo"
  (antes, a tela tentava sem parar e enchia de avisos).

## v4 — 15/10/2026
**Novidades**
- **Pop-up das rolagens**: cada rolagem aparece num cartão ao lado do painel, para todos (as secretas, só para quem pode ver). Dá para desligar em *Dados → Rolagens na tela*.
- **Bestiário** (aba 🐉, só do mestre): fichas de NPCs e monstros salvas na campanha, no formato do Manual dos Monstros, com atributos, resistências, perícias, ataques e dano roláveis com um clique.
- **Biblioteca SRD**: os 334 monstros do SRD 5.1 prontos para copiar ou colocar no mapa. Nomes dos mais comuns e textos de ataque em português.
- **Ajustar ND**: muda o ND de uma ficha com prévia lado a lado. CA, ataque e CD seguem a tabela do Livro do Mestre; PV e dano crescem na proporção do que os monstros oficiais daquele ND têm. Salva como uma ficha nova (o original fica intacto).
- **Colocar no mapa a partir da ficha**: vários de uma vez (Goblin 1, 2, 3…), com PV médio ou rolado para cada um, ocultos ou não.
- **Medidor de dificuldade do encontro** (fácil, médio, difícil, mortal) pelos limites de XP do Livro do Mestre, no painel do mestre e na hora de colocar monstros.
- **Painel do token de NPC**: abre a ficha, rola os ataques, aplica dano/cura e permite vincular o token a uma ficha.

**Correções**
- PV de monstro não fica mais negativo ao levar dano.
- Com o mapa muito afastado, os nomes dos tokens somem em vez de se sobrepor.

## v3 — 14/10/2026
**Correções**
- Token "invisível" em mapas grandes: a grade agora é definida por **quadrados na largura do mapa** (na criação da cena e em *Cena ativa*), e o token ocupa um quadrado de verdade.
- Mestre no celular: tokens colocados pela aba Mestre caíam fora do mapa. Agora caem dentro.
- Token recém-colocado pisca e, se estiver fora da tela, a visão vai até ele.
- Nomes dos tokens continuam legíveis com o mapa afastado.

**Novidades**
- Documentação: guia do mestre, guia do jogador, instalação no Windows e desenvolvimento.
- `redefinir-senha.bat`: redefine a senha de qualquer usuário, inclusive do mestre (com a mesa fechada).

## v2 — 14/10/2026
- Pontos de backup automáticos (abertura, a cada 30 min, encerramento) e manuais com nome.
- Restaurar backup pela lista ou carregando um arquivo `.json`; o estado atual é guardado antes.
- "Salvar e encerrar a sessão": salva, cria backup, avisa os jogadores e fecha a mesa.
- Fechar a janela (Ctrl + C ou X) também salva e cria backup.
- Campanha numa pasta `campanha` compartilhada entre versões (`iniciar.bat`).
- Aviso claro quando já existe outra mesa aberta na mesma porta.

## v1 — 14/10/2026
- Fileira de retratos para trocar de ficha, botão **Ficha** no painel do mestre e indicador "✓ Salvo".
- **Diário do grupo**: todos escrevem; cada um edita o que é seu.
- **Compêndio**: páginas com categoria, texto e imagens; só do mestre ou visíveis a todos; busca.

## v0 — 14/10/2026
Primeira versão.
- Contas criadas pelo mestre; cada jogador controla só o próprio personagem.
- Mapa com imagem de fundo, grade, zoom, arrasto e pinça; tokens redondos com foto.
- Ficha 5e simplificada; dados rolados no servidor; rolagem secreta.
- Iniciativa; segredos (handouts); sinalização no mapa; modo Telão.
- Atalhos `.bat` para Windows; túnel do Cloudflare para jogar online.
