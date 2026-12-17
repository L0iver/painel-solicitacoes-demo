export function criarHubSSE() {
  const clientes = new Set();

  return {
    conectar(req, res) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 3000\n\n');
      clientes.add(res);

      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          // conexão fechada; o cleanup abaixo remove o cliente
        }
      }, 15_000);
      if (typeof heartbeat.unref === 'function') heartbeat.unref();

      const limpar = () => {
        clearInterval(heartbeat);
        clientes.delete(res);
      };
      req.on('close', limpar);
      res.on('error', limpar);
    },

    notificar(tipo, payload) {
      const mensagem =
        `event: atualizacao\n` +
        `data: ${JSON.stringify({ tipo, payload, em: new Date().toISOString() })}\n\n`;
      for (const res of clientes) {
        try {
          res.write(mensagem);
        } catch {
          clientes.delete(res);
        }
      }
    },

    fecharTodos() {
      for (const res of clientes) {
        try {
          res.end();
        } catch {
          // ignora erro ao encerrar
        }
      }
      clientes.clear();
    },

    get tamanho() {
      return clientes.size;
    },
  };
}
