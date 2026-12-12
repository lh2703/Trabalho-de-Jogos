# Eco Dungeon

Jogo 2D de exploração em navegador, feito com HTML, CSS e JavaScript puro.

## Como executar
1. Extraia o ZIP.
2. Abra `index.html` em um navegador moderno (Chrome, Firefox ou Edge).
3. Clique em **Começar exploração**.
4. Use **WASD** ou as **setas** para mover. Pressione **R** para gerar outro mapa.

## Objetivo
Colete os cinco cristais azuis e alcance o portal verde. Evite a sentinela vermelha: ela persegue o jogador e o contato consome uma vida. Você começa com três vidas.

## Técnicas da disciplina utilizadas

### 1. Geração procedural — Perlin Noise 2D
O mapa é criado em `generate()`. A função `perlin(x, y)` calcula ruído 2D combinando gradientes pseudoaleatórios nos quatro cantos de cada célula e interpolação suave (`fade`). Duas escalas de ruído são combinadas para criar regiões de parede e chão. Em seguida, algumas áreas e corredores são esculpidos para garantir área inicial e conectividade jogável. Cada reinício usa uma nova semente, produzindo outro dungeon.

### 2. Pathfinding — A*
A função `astar(start, goal)` encontra um caminho entre a sentinela e o jogador. Cada nó mantém:
- `g`: custo percorrido desde o início;
- `h`: heurística Manhattan até o jogador;
- `f = g + h`: prioridade usada para expandir o próximo nó.

A busca considera apenas células transitáveis e movimentos ortogonais. A sentinela recalcula o caminho periodicamente e avança um passo, dando a sensação de perseguição.

## Controles
- `W`, `A`, `S`, `D` ou setas: mover
- `R`: novo mapa

## Estrutura
- `index.html`: estrutura da página e HUD.
- `style.css`: interface responsiva e visual.
- `game.js`: geração procedural, A*, lógica e renderização.
