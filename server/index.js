import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { criarApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const arquivoDados =
  process.env.DATA_FILE || path.join(__dirname, 'data', 'solicitacoes.json');
const porta = Number(process.env.PORT || 3001);

const { app } = criarApp({ arquivoDados });

app.listen(porta, () => {
  console.log(`API do painel ouvindo em http://localhost:${porta}`);
  console.log(`Dados persistidos em: ${arquivoDados}`);
});
