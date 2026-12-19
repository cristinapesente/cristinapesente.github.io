# Se você fosse um elétron

Mapa de ruas em que a pessoa coloca um pin na própria casa e escolhe o próprio tamanho: núcleo de urânio, núcleo de oxigênio, próton ou elétron. A página desenha, em escala, onde ficariam as camadas de elétrons do átomo e mostra que quadras, marcos e cidades ficam no caminho. De longe, o mapa vira um globo 3D; ao aproximar aparecem países, cidades, bairros, ruas, prédios e números das casas, com nomes em português quando existirem.

Endereço: https://cristinapesente.github.io/eletron/

## Estrutura

```
eletron/
├── index.html          página (só marcação)
├── css/estilo.css      estilos
├── js/
│   ├── config.js       dados fixos: átomos, tamanhos, categorias, camadas do mapa
│   ├── geo.js          geografia e escala (funções puras)
│   ├── textos.js       formatação e frases (funções puras)
│   ├── lugares.js      marcos e cidades perto de cada anel (funções puras)
│   ├── busca.js        cliente do Nominatim (endereços e nome da rua)
│   ├── estilo.js       monta o estilo do mapa (base vetorial, satélite, globo)
│   ├── rotulos.js      nomes por zoom: países → cidades → bairros → ruas → números
│   ├── memoria.js      guarda a localização no navegador (localStorage)
│   └── app.js          liga o mapa à interface
├── dados/
│   ├── marcos.json     [nome, lat, lon, categoria, nota]; categoria: a, h, s ou n
│   └── cidades.json    [nome, lat, lon, população, país]
├── vendor/maplibre/    MapLibre GL JS 5.24.1 (licença BSD-3, ver LICENSE.txt)
└── tests/              testes com o executor nativo do Node
```

Não há etapa de build: os arquivos são servidos como estão pelo GitHub Pages.

## Rodar e testar

```sh
cd eletron
npm test                # 33 testes, sem dependências (Node 20 ou mais novo)
python3 -m http.server  # e abra http://localhost:8000
```

## Localização

A localização fica salva no navegador (`localStorage`, chave `eletron-local-v3`) e nunca sai dele, exceto para o Nominatim buscar o nome da rua. Ela só muda por ação da pessoa: arrastar o pin, escolher um resultado da busca ou tocar em *Minha localização*. Trocar o tamanho, mover o mapa, ligar o satélite ou recarregar a página não a altera. Toda mudança passa por `definirLocalizacao` em `js/app.js`. Pinça com dois dedos só aproxima o mapa, mesmo começando em cima do pin; toques rápidos ou tremidas (menos de 8 px) não movem o pin.

## Como a escala funciona

O objeto escolhido é ampliado até ter 1,7 m. O mesmo fator multiplica o raio mais provável de cada orbital:
`distância = raio do orbital × (1,7 m ÷ diâmetro do objeto)`.

- Oxigênio: raios mais prováveis com cargas nucleares efetivas de Clementi e Raimondi (1963).
- Urânio: estimativas aproximadas para as camadas K, L e M; a borda usa o raio de van der Waals.
- Elétron: 2 × 10⁻¹⁸ m é o limite superior medido, não um tamanho real.

## Serviços externos

| Uso | Serviço | Observação |
|---|---|---|
| Mapa, nomes, ruas e prédios | OpenFreeMap (dados do OpenStreetMap, estilo Liberty) | gratuito, sem chave; se não carregar, o mapa abre só com satélite |
| Satélite | Esri World Imagery | com crédito |
| Endereços e nome da rua | Nominatim (OpenStreetMap) | no máximo 1 requisição por segundo, sem autocompletar; a posição do pin é enviada ao serviço |
| Fontes | Google Fonts | Baloo 2 e Nunito |

Os marcos têm coordenadas aproximadas (erro de algumas centenas de metros). As cidades vêm do GeoNames, pelo pacote `all-the-cities` (MIT).

## Adicionar um marco

Inclua uma linha em `dados/marcos.json` e rode `npm test`, que confere coordenadas, categoria e nomes repetidos:

```json
["Nome do marco", -23.5614, -46.6559, "a", "Uma frase curta de curiosidade"]
```
