# Desenvolvimento

Sem etapa de compilação: Node.js no servidor e JavaScript puro (módulos ES) no navegador.
Edite o arquivo, recarregue o navegador; se mexer no servidor, reinicie a mesa.

## Estrutura

```
server.js            HTTP (login, upload, backup) + Socket.IO (tempo real) + regras de permissão
server/store.js      mesa.json + campanhas/<id>.json: leitura, gravação atômica, campanhas, backups, conversão da v5
server/deepspace.js  regras do Deep Space: especializações, penalidades, teste de d10, acesso às áreas, itens do guia
server/dice.js       rolador de dados (rola no servidor, com crypto.randomInt)
server/world.js      calendário do mundo, névoa (isCovered), condições, padrões novos da ficha
server/classes.js    classes e multiclasse: dado de vida, PV por nível, dados de vida, requisitos
server/items.js      itens: tipos e espaços, validação, equipar (duas mãos/versátil), sintonia, CA automática
server/ai.js         resumo com IA: Groq (chat e Whisper), espera nos limites do plano gratuito, resumo em partes
public/index.html    esqueleto da página
public/style.css     visual (cores em :root, no topo)
public/js/
  main.js            login, conexão, abas, distribui o estado para os módulos
  core.js            estado do cliente, emit() com aviso de erro, rolagens d20
  util.js            h() para criar elementos, upload, avatar, lightbox…
  map.js             mapa, grade, tokens, zoom/arrasto/pinça, ping, faixa de iniciativa, condições no token
  tools.js           ferramentas do mapa: régua, áreas de magia, desenho, borracha, névoa
  calendar.js        relógio do mundo no topo, janela do calendário, aviso de versão nova
  sheet.js           ficha 5e (createSheet: a da aba e as das janelas) e o seletor de fichas
  sheet-dnd.js       raça (lista e quadro de escolhas), ações no turno, recursos de classe e raça, caixas de texto extras
  dnd5e.mjs          regras de D&D usadas pela ficha E pelo servidor: raças, recursos por descanso, ações por classe/nível
  sheet-io.js        exportar/importar: ficha oficial em PDF (pdf-lib), versão para imprimir, arquivo .json; NPCs do bestiário
  fx.js              efeitos no mapa: mira (alvo ou área), animações que todos veem, quadro do mestre para aplicar dano/cura
  ai-ui.js           Mestre → Resumo da sessão: chave da Groq, gravação em partes (MediaRecorder), envio, resumo e publicação
  equipment.js       boneco de equipamento, mochila, editor e menu do item
  itemdata.js        tipos de item, raridades, modelos do Livro do Jogador, ícones SVG, CA e ataques pelo equipamento
  windows.js         janelas flutuantes (arrastar, redimensionar, lembrar posição)
  chat.js            dados e mensagens
  initiative.js      rastreador de iniciativa
  handouts.js        segredos e fila de memórias
  journal.js         diário do grupo
  compendium.js      compêndio (abas: páginas do mestre, magias, itens)
  library.js         Biblioteca: navegador de magias e itens do SRD, cartão da magia, "pôr na ficha/mochila"
  ds.js              Deep Space: ficha (createDsSheet), teste, trilhas, itens, painel do NPC, compêndio da nave
  campaigns.js       escolher/criar campanha (tela depois do login e seção do painel do mestre)
  map3d.js           Vista 3D (three.js): tabuleiro, miniaturas .glb ou de papelão, câmera, arrasto — só carrega ao ligar
  dice3d.js          dados 3D (three.js): formas d4–d20, números nas faces, animação que termina no resultado do
                     servidor, estilos e materiais, prévia do editor — só carrega na primeira rolagem
  dice-ui.js         liga/desliga os dados 3D (localStorage) e o editor 🎨 Meus dados (user:dice)
  dice-sound.js      som dos dados (Web Audio, sintetizado, sem arquivos): toques no tempo da animação, timbre por material
  model-ui.js        controles da miniatura 3D (enviar .glb, tamanho, giro) usados na ficha, no token e no bestiário
public/vendor/three/ three.js 0.170 (MIT) e os complementos usados (OrbitControls, GLTFLoader, Draco, Meshopt, RoomEnvironment)
public/modelos/      miniatura de exemplo (gerada por tools/gerar-miniatura-exemplo.py)
  gm.js              painel do mestre (cenas, tokens, usuários, backups)
  bestiary.js        bestiário: bloco de estatísticas, editor, biblioteca SRD, ajuste de ND, colocar no mapa
  rules.js           regras: tabela por ND, XP, dificuldade de encontro, ajuste de ND, classes, multiclasse,
                     espaços de magia e listas/círculos de magia por classe (spellLists, spellAccess)
docs/index.html      página do projeto (GitHub Pages, servida da pasta docs/)
docs/*.html          manual, guias, instalar e novidades do site (gerados por tools/gerar-site.py a partir dos .md)
public/data/deepspace.json      dados do Deep Space (atributos, perícias, trilhas, profissões, itens): servidor e navegador
public/fonts/        Source Sans 3, Cinzel e Chakra Petch (OFL), para a mesa funcionar sem internet
public/img/deep-space.svg       letreiro do Deep Space (desenhado a partir da ficha em PDF do sistema)
public/data/srd-monstros.json   334 monstros do SRD 5.1 já convertidos (gerado por tools/srd/converter.py)
public/data/srd-magias.json     319 magias do SRD 5.1 em português (gerado por tools/srd/converter_magias.py)
public/data/srd-itens.json      equipamento e itens mágicos do SRD 5.1 (gerado por tools/srd/converter_itens.py)
test/api.test.js     teste automático do servidor (npm test)
tools/redefinir-senha.js   redefine a senha de um usuário (mesa fechada)
tools/srd/converter.py     converte os monstros do 5e-database para o formato da Tábula (com traduções)
tools/srd/converter_magias.py, converter_itens.py   magias e itens do 5e-database + traduções
tools/srd/traducoes/       textos traduzidos: magias-0…7.json (nome, material, descrição, níveis superiores) e itens.json
*.bat                atalhos para Windows (instalar, iniciar, online, atualizar, redefinir-senha)
*.sh                 os mesmos atalhos para Linux e Mac (bash; testados também com o dash)
```

## Como funciona

- O servidor guarda a **campanha aberta** num objeto e grava `mesa.json` (usuários, sessões, lista de campanhas) e
  `campanhas/<id>.json` 400 ms após cada mudança. O objeto da campanha enxerga `users` e `sessions` da mesa por
  propriedades não enumeráveis (não vão para o arquivo nem para os backups). Trocar de campanha (`campaign:open`)
  salva a atual, carrega a outra, roda `migrate()` e manda `campaign:changed` para todos: os navegadores recarregam.
- O sistema de jogo fica em `campaign.system` (`dnd5e` ou `deepspace`). No navegador, `body[data-system]` troca o
  visual (variáveis de cor no fim do `style.css`) e `isDS()` (em `ds.js`) escolhe a ficha, o compêndio e o painel.
- Cada navegador recebe, via Socket.IO, uma **visão filtrada** desse objeto (`viewFor` em `server.js`).
  O jogador nunca recebe o que não pode ver: tokens ocultos, PV de monstros, fichas completas
  dos outros, segredos de outras pessoas, páginas privadas do compêndio, rolagens secretas.
- Ações chegam como eventos (`token:move`, `character:update`, `roll`, …). Cada uma é validada
  no servidor (`handlers` em `server.js`) antes de mudar o estado.
- O movimento de token durante o arrasto usa um evento leve (`token:moved`), sem reenviar o estado inteiro.
  A régua ao vivo também (`measure`), e não é salva.
- **Névoa**: cada cena guarda `fog: { enabled, ops[] }`, uma lista de retângulos/círculos de revelar ou
  esconder aplicados em ordem sobre o mapa coberto. O cliente desenha a lista num `<canvas>`; o servidor usa
  `world.isCovered()` para não mandar aos jogadores os tokens de NPC cujo centro está na névoa.
- **Desenhos** ficam em `scene.drawings[]` (`kind`, `pts` como lista plana `[x1, y1, x2, y2…]`, `userId`, cor).
- **Itens** ficam em `character.items[]` e mudam só por eventos próprios (`item:save`, `item:equip`,
  `item:attune`, `item:give`, `item:split`, `item:delete`). O servidor resolve os conflitos de espaço e recalcula a
  CA (`autoAc`). Os outros jogadores recebem só `equip` (o que está equipado, sem detalhes nem a mochila).
  A tabela de tipos/espaços existe em `server/items.js` e em `public/js/itemdata.js`: mantenha as duas iguais.
- **Calendário** em `calendar` (meses, ano, dia, minutos); `world.advance()` cuida da virada de dia, mês e ano.
- Campanhas antigas ganham os campos novos em `migrate()` ao abrir.

## Bestiário e ajuste de ND

- As fichas ficam em `monsters[]` na campanha; só o mestre as recebe (`viewFor`). O token guarda
  `monsterId` e os próprios PV; o jogador nunca recebe o `monsterId`.
- `rescale()` em `rules.js`: CA, ataque e CD por diferença na tabela do Livro do Mestre; PV e dano
  pela razão entre os valores típicos de cada ND (medianas dos 334 monstros do SRD, suavizadas:
  PV ≈ 15·ND + 15 até o ND 20; dano/rodada ≈ 4,5·ND + 5,5).
- Para atualizar a biblioteca: `python3 tools/srd/converter.py 5e-SRD-Monsters.json public/data/srd-monstros.json`
  (o arquivo de entrada vem de `src/2014/en/` do repositório 5e-bits/5e-database).

## Vista 3D

- `map.js` cria a vista sob demanda (`import('./map3d.js')`); um *import map* em `index.html` aponta `three` para
  `public/vendor/three`. A vista recebe do `map.js` o estado da cena, as funções de permissão (`canMove`), encaixe
  na grade (`snap`), seleção e o canvas da névoa (reaproveitado como textura). Nada novo vai para o servidor além
  dos campos `model`, `modelScale` e `modelTurn` (personagem, token e ficha do bestiário).
- 1 unidade da cena = 1 quadrado da grade. O chão é um canvas com o mapa, a grade e os desenhos (SVG da camada 2D).
  Desenha só quando algo muda; animações de fundo a 30 quadros/s; no celular, resolução e sombra menores.
- Os modelos `.glb` chegam por `/api/upload` (a assinatura "glTF" é conferida) e ficam em `uploads/`. Aceitos:
  `/uploads/<id>.glb`, `/modelos/<nome>.glb` e links `https://….glb`.

## Biblioteca (magias e itens)

- Os dados ficam em `public/data/srd-magias.json` e `srd-itens.json`; o navegador baixa na primeira vez que a aba é
  aberta (`library.js`). Nada disso vai para a campanha: o que entra é o que o jogador põe na ficha.
- Magias da ficha em `character.spellbook[]` (`{ id, name, level, prep }`, validado em `CHAR_FIELDS`).
  `spellLists(c)` em `rules.js` diz que listas a ficha usa e até que círculo (cada classe pelo próprio nível;
  cavaleiro/trapaceiro arcano pela lista do mago; Arcana Mística do bruxo).
- Itens da Biblioteca entram por `item:addMany` (um item, um pacote inteiro ou um item mágico dado pelo mestre);
  o campo `srd` guarda a origem e itens iguais que não vão no corpo empilham.
- Para gerar de novo: `python3 tools/srd/converter_magias.py 5e-SRD-Spells.json public/data/srd-magias.json` e
  `python3 tools/srd/converter_itens.py 5e-SRD-Equipment.json 5e-SRD-Magic-Items.json public/data/srd-itens.json`.
  Para corrigir uma tradução, edite `tools/srd/traducoes/` e rode o conversor.

## Deep Space

- Os dados do sistema ficam em `public/data/deepspace.json`; o servidor lê com `require` e o navegador com `fetch`
  (antes do primeiro desenho). Para mudar uma regra (nome de perícia, profissão, item), edite esse arquivo.
- A ficha guarda `character.ds = { prof, look, attrs[], bonus[], health[], sanity[], access }`. As especializações da
  profissão não são gravadas: saem de `prof`. Os NPCs guardam `token.ds = { health[], sanity[] }` e `token.notes`.
- O teste (`ds:test`) é montado no servidor (`buildTest`): d10 + 1 por especialização + penalidades marcadas (todas
  somam) + modificador; a Chave Multifuncional baixa um grau; o Super KitPS gasta uma carga. O resultado vai no chat
  como uma rolagem com `test: { dc, pass, notes, tools }`.
- Áreas restritas em `scene.zones[] = { id, name, level: A|B|C|E, open, x, y, w, h }`. `token:move` recusa o jogador
  que entraria (pelo centro do token) numa área trancada sem acesso; quem já está dentro pode andar e sair.
- Os asteriscos de Incapacitado, Derrubado e Enlouquecido aparecem na ficha, mas ainda não têm efeito: falta a regra.

## Variáveis de ambiente

| Variável | Padrão | Para quê |
|---|---|---|
| `PORT` | `3000` | porta do servidor |
| `TABULA_DATA` | `./data` (o `iniciar.bat` e o `iniciar.sh` usam `../campanha`) | onde ficam a mesa e as campanhas |
| `TABULA_SEM_NAVEGADOR` | — | o `iniciar.sh` não abre o navegador (útil num servidor sem tela) |
| `TABULA_NO_UPDATE_CHECK` | — | se definida, não consulta o GitHub atrás de versão nova |

## Testes

```
npm test
```

Sobe um servidor temporário e confere permissões (quem move o quê, quem vê o quê), segredos,
diário, compêndio, rolagens, iniciativa, backups, bestiário, névoa, desenhos, condições, fila de memórias,
calendário, descansos e itens (espaços, duas mãos, sintonia, CA, dar e passar), campanhas (criar, abrir, cada uma
com as próprias fichas) e o Deep Space (profissão, teste, itens com cargas, áreas restritas, iniciativa de d10).

## Lançar uma versão nova

1. Faça as mudanças e rode `npm test`.
2. Suba o número em `package.json` (`version`). É ele que a mesa compara com o GitHub para avisar o
   mestre, e o `atualizar.bat`/`atualizar.sh` baixa o que estiver na branch `main` (só se for mais nova).
3. Atualize o `CHANGELOG.md`.
4. Faça o commit e crie uma tag: `git tag v4` (no GitHub Desktop: *History* → botão direito no commit → *Create Tag*).
5. No GitHub, em **Releases → Draft a new release**, escolha a tag e anexe um zip da pasta
   (sem `node_modules` e sem `data`) com o nome `Tabula_v4.zip`.

## Finais de linha e permissões

- Os `.bat` precisam de CRLF; o `.gitattributes` os guarda como estão (`-text`), e o ZIP do GitHub sai certo.
- Os `.sh` precisam de LF e da permissão de execução: ao criar um novo, `git update-index --chmod=+x arquivo.sh`.
  O `instalar.sh` e o `atualizar.sh` também rodam `chmod +x *.sh`, para o caso de o descompactador tirar a permissão.

## Segurança

O que a mesa faz pela rede, para quem quiser conferir:

- **Para fora** o servidor só faz uma chamada: a cada 6 horas lê o `package.json` do repositório no GitHub para ver se
  há versão nova (só o número; nada é baixado nem executado). Os navegadores só falam com o YouTube quando o mestre
  toca uma faixa do YouTube na trilha sonora (o player oficial do YouTube é carregado nessa hora). `TABULA_NO_UPDATE_CHECK=1` desliga. Os scripts
  `atualizar` baixam o zip do repositório `LP-IQ/tabula` e os `online` baixam o `cloudflared` da própria Cloudflare
  (GitHub oficial ou winget). Não há telemetria nem chamada para outro lugar.
- **Para dentro**: tudo passa por login (senha com scrypt e sal; sessão com token aleatório de 192 bits). Só
  `/api/status` (nomes dos usuários, para a tela de entrada), `/api/setup` (só funciona com a mesa vazia) e
  `/api/login` (8 erros seguidos travam aquele endereço por um minuto) respondem sem login. Os envios ficam em
  `/uploads` com nomes aleatórios de 128 bits.
- **Permissões** são conferidas no servidor em cada ação: jogador só mexe no que é dele, o telão só olha, e o que é
  do mestre (PV dos NPCs, tokens ocultos, o que está debaixo da névoa, segredos dos outros) nem chega ao navegador
  do jogador. Backups e exportações não levam usuários nem senhas.
- **No navegador**, nada do que os jogadores escrevem vira HTML (tudo entra como texto), então uma mensagem ou uma
  ficha não consegue rodar código na tela dos outros.
- **Cuidados que ficam com vocês**: a mesa aceita senha de 4 caracteres — com o link do `online` na internet, usem
  senhas maiores; quem tem acesso de escrita ao repositório no GitHub entrega código a todos que rodam `atualizar`,
  então vale ligar a verificação em duas etapas na conta.

## Galeria de miniaturas

- Os modelos de `public/modelos/galeria/` saem de pacotes CC0 (KayKit e Quaternius) por
  `tools/galeria/montar.mjs`: ficam só as animações Idle, Walk e Death (renomeadas), os personagens modulares do
  Quaternius ganham pose (braços abaixados, ou a pose de infectado), as versões do Deep Space ganham cores, e a malha
  é comprimida com meshopt. Ele também escreve `public/data/galeria.json` (nome, sistema, tipo, créditos).
  Para rodar: `cd tools/galeria && npm install`, depois `node montar.mjs <kaykit-adventures> <kaykit-skeletons>
  <pasta public/glb do quaternius-showcase>`.
- `tools/galeria/fotos.py` abre `fotos.html` num navegador sem tela e salva a foto de cada modelo (`.webp`).
- O servidor aceita `/modelos/galeria/<id>.glb` como modelo; a interface está em `model-ui.js` (`openGallery`).

## Regras de D&D compartilhadas (v6.6)

- `public/js/dnd5e.mjs` é um módulo ES sem dependências. O navegador importa direto; o servidor carrega com
  `import()` antes de abrir a porta (`d5Ready` em `server.js`), para funcionar no Node 18 sem `require(esm)`.
- **Raça**: `character:race` troca a raça. `raceApplied` guarda o que a raça deu (atributos, perícias, deslocamento,
  PV por nível) para desfazer na troca. `applyAbil: false` não mexe nos atributos (ficha que já tinha os bônus).
  `guessRace()` liga fichas antigas com o nome da raça escrito à mão, sem somar nada.
- **Recursos**: `resourcesFor(c)` calcula os usos pela classe, nível, atributos e raça. A ficha guarda só os usos
  gastos (`resUsed`) e os recursos criados pelo jogador (`customRes`). `character:useRes` gasta/devolve e avisa no
  chat; `restResources()` é chamado pelos descansos do mestre e por `character:restRes`.
- **Ações**: `BASIC_ACTIONS` + `classActions(c)`. `turnUsed` marca ação/bônus/reação; `startTurn()` zera quando a
  iniciativa chega no personagem.

## Efeitos de ataques e magias (v6.8)

- `fx:attack` (arma ou ação de monstro) e `fx:spell` (magia, Arma de Sopro, Repreensão Infernal) rolam tudo no
  servidor: ataque contra `tokenAC()`, resistência com `tokenSave()`, dano (crítico dobra os dados). A CA não sai do
  servidor; o jogador só vê "acertou/errou".
- O que cada magia faz está em `SPELL_DEF` (`dnd5e.mjs`): tipo (ataque, resistência, automático, cura), dados, o que
  soma por círculo, truques que crescem por nível, área (esfera, cilindro, cubo, cone, linha). `spellPlan()` monta a
  conta para o personagem; `inArea()` decide quem está na área, igual no navegador (prévia) e no servidor.
- O dano entra em `fxPending` (só o mestre recebe) com a sugestão (`damageNote()` lê resistência/imunidade/
  vulnerabilidade da ficha do monstro e da raça). `fx:apply` aplica; com `rules.fxAuto`, aplica direto.
- O servidor manda `fx` para as animações; para jogadores, tira os alvos escondidos. `fx.js` desenha em `#map-fx`
  com Web Animations (sem canvas), em coordenadas do mapa.
- Rolagem em destaque: `throwDice(list, style, { center: true })` em `dice3d.js` põe os dados na frente da câmera e
  gira cada um em torno de um eixo sorteado até a orientação final (o número para a câmera); `spinEvents()` faz o som.

## Resumo com IA (v6.9)

- `server/ai.js` fala com a Groq (API compatível com a da OpenAI): `chat()` para o texto, `transcribe()` para o
  Whisper (`verbose_json`, com os trechos e as horas). Em 429/5xx espera o `retry-after` (ou `x-ratelimit-reset-tokens`)
  e tenta de novo. `TABULA_GROQ_URL` troca o endereço (os testes usam uma Groq de mentira).
- A chave fica em `mesa.json` (`ai.key`), fora das campanhas e dos backups, ou em `GROQ_API_KEY`. O mestre recebe só
  `keyHint` (os 4 últimos caracteres).
- Áudio: `POST /api/ai/audio` (só o mestre, até 25 MB, assinatura conferida) grava em `data/ia/<gravação>/`; uma fila
  transcreve uma parte por vez e apaga o áudio. As gravações (`aiRecs`) ficam na campanha; o texto, em arquivos.
- Resumo: textos acima de ~11 mil caracteres viram anotações por parte e depois um resumo das anotações (o plano
  gratuito tem ~8 mil tokens por minuto). Sai sem Markdown, numa página `visibility: 'gm'` do compêndio.

## Dados 3D

- O servidor continua sorteando tudo (`server/dice.js`). Quando chega uma mensagem de rolagem, `chat.js` chama
  `throwFor(m)` (`dice-ui.js`), que carrega `dice3d.js` e joga os dados das partes `dice` da rolagem
  (`diceFromRoll`: o d100 vira dois d10, dezenas e unidades; dados de outros tamanhos não aparecem).
- Cada dado é um poliedro montado a partir dos vértices (`hull`), com um material por face e o número desenhado num
  canvas. Para cada valor há uma orientação final (`target`): a face (no d4, o vértice) para cima e o número de pé.
  A animação rola o dado pelo chão até essa orientação, então o número que fica para cima é sempre o do servidor.
  `selfCheck()` confere isso para todos os dados e valores (tem que dar `worst: 0`).
- O relógio da animação começa no primeiro quadro desenhado (no primeiro dado, o navegador ainda prepara os
  materiais). `tuning.hold` é quanto tempo os dados ficam parados; os testes aumentam para tirar foto.
- A aparência fica no usuário (`users[].dice = { body, ink, mat }`, `null` = cor do jogador), mudada por
  `user:dice` e enviada a todos em `state.users`, para cada um ver os dados dos outros como eles escolheram.
- **Som** (`dice-sound.js`): `dieEvents()` calcula, com os mesmos números da animação (altura do quique e giro),
  quando cada dado bate na mesa (`hit`) e quando uma aresta encosta rolando (`roll`), mais o balanço final.
  `dice3d.js` agenda esses toques no `AudioContext` no primeiro quadro do lance, então o som fica no tempo da
  imagem mesmo num aparelho lento. Cada toque é ruído filtrado em duas ressonâncias (o estalo do dado) mais um "toc"
  de madeira e um baque grave (a mesa); metal e cristal somam parciais que continuam soando, a pedra é mais grave e
  o neon dá um bipe. Sem os dados 3D, `rattle()` toca um lance parecido. No máximo 90 toques por lance; o volume
  do lance cai um pouco com muitos dados e um compressor segura o pico. `strike()`/`scheduleOn()` funcionam também
  num `OfflineAudioContext` (usado nos testes para gravar amostras). Liga/desliga e volume ficam no
  `localStorage` (`tabula.diceSound`, `tabula.diceVol`).

## Página do projeto

O site é a pasta `docs/`, publicada pelo GitHub Pages:
**Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/docs`**.

- `index.html` é a capa, escrita à mão; `demo-mapa.js` e `demo-3d.js` são as duas demonstrações (o 3D usa a cópia
  do three.js em `docs/vendor/three`).
- `manual.html`, `guias.html`, `instalar.html` e `novidades.html` **são gerados** a partir dos `.md` da mesma pasta.
  Depois de mexer num `.md`, rode `python3 tools/gerar-site.py` (precisa do `pip install markdown`). O script também
  preenche na capa o sumário do manual, as últimas versões e o rodapé (entre os comentários `<!-- gerado:… -->`).
  Links entre os `.md` viram links entre as páginas; links para fora de `docs/` apontam para o GitHub.
- Listas dentro de listas no `.md` precisam de **4 espaços** de recuo (o GitHub aceita menos; o gerador não).
- `site.css` tem as cores, as fontes e as peças comuns (capa de lápis, página de velino, moldura dourada);
  `livro.css`, o sumário lateral das páginas de leitura.
- As fontes ficam em `docs/fonts/` (Grenze Gotisch e Alegreya, licença OFL, arquivos junto): o site não carrega
  nada de fora. As imagens ficam em `docs/img/`.
