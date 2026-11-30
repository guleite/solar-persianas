# Solar Persianas · Cortinas · Toldos (proposta de layout)

Site estático. Para ver: `npx http-server@14.1.1 . -p 5200 -c-1` e abrir http://localhost:5200

## Onde mexer
- `assets/js/popup.js`, topo: `SOLAR_WHATSAPP` (hoje 5561981560666, do Linktree) e `SOLAR_LEAD_ENDPOINT` (vazio).
- `assets/js/room.js`: modelos, materiais, cores e geometria das janelas do simulador.
- `assets/js/tecidos.js`: materiais do simulador em WebGL2 (luz, dobras, translucidez), com as fotos de `assets/sim/mat`. Sem WebGL2, `room.js` desenha a versão 2D. Cores e densidade: `lin(...)`, `uGlow`, `uDens` e a tabela `LUZ`.
- `assets/js/sim.js`: painel do simulador e combinações prontas.
- `assets/css/style.css`: cores e fontes no `:root`.

Depois de editar CSS ou JS, subir o `?v=` no `index.html`.
