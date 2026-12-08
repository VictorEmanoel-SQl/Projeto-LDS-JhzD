// web/backend/seguranca/interpretador-lento.js
// P1 do relatório: bcrypt.hash não deve rodar na thread principal.
//
// worker_threads (nativo, sem dependência extra): mantém um pool de N threads
// que só fazem hash/compare do bcrypt. A thread principal fica livre para
// aceitar conexões enquanto o hash roda em paralelo.

const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

if (isMainThread) {
  const fila = []; // tarefas aguardando worker
  const livres = []; // workers prontos
  const workers = new Set();
  const TAMANHO_POOL = Math.max(1, Number(process.env.BCRYPT_WORKERS) || 2);
  let encerrando = false;

  function criarWorker() {
    const worker = new Worker(__filename, {
      workerData: { papel: "hash", custo: 10 },
      resourceLimits: { maxOldGenerationSizeMb: 128 },
    });

    workers.add(worker);
    worker.tarefaAtual = null;

    worker.on("online", () => {
      livres.push(worker);
      drenar();
    });

    worker.on("message", (msg) => {
      const tarefa = worker.tarefaAtual;
      worker.tarefaAtual = null;
      if (encerrando) return;

      if (tarefa) {
        if (msg && msg.erro) {
          const erro = Object.assign(new Error(msg.erro.mensagem), msg.erro);
          tarefa.recusar(erro);
        } else {
          tarefa.resolver(msg.resultado);
        }
      }
      livres.push(worker);
      drenar();
    });

    worker.on("error", (erro) => {
      const tarefa = worker.tarefaAtual;
      worker.tarefaAtual = null;
      workers.delete(worker);
      if (tarefa) tarefa.recusar(erro);
      // repõe o worker perdido (a menos que estejamos encerrando o pool)
      if (!encerrando && workers.size < TAMANHO_POOL) criarWorker();
    });

    worker.on("exit", () => {
      workers.delete(worker);
      const indice = livres.indexOf(worker);
      if (indice >= 0) livres.splice(indice, 1);
    });

    return worker;
  }

  for (let i = 0; i < TAMANHO_POOL; i++) criarWorker();

  function drenar() {
    while (fila.length && livres.length) {
      const worker = livres.shift();
      const tarefa = fila.shift();
      worker.tarefaAtual = tarefa;
      worker.postMessage(tarefa.mensagem);
    }
  }

  function executarNoWorker(mensagem) {
    return new Promise((resolver, recusar) => {
      fila.push({ mensagem, resolver, recusar });
      drenar();
    });
  }

  module.exports = {
    /** Gera o hash (mesma ideia de bcrypt.hash, mas fora da thread principal). */
    hash: (senha, custo = 10) => executarNoWorker({ op: "hash", senha: String(senha), custo }),
    /** Compara senha x hash. Rejeita se o hash armazenado for inválido. */
    comparar: (senha, hashArmazenado) =>
      executarNoWorker({ op: "comparar", senha: String(senha), hash: String(hashArmazenado) }),
    /** Nº de workers configurado. */
    tamanhoPool: TAMANHO_POOL,
    /** Encerra o pool (shutdown / testes). */
    encerrar: async () => {
      encerrando = true;
      fila.splice(0).forEach((tarefa) => tarefa.recusar(new Error("Pool de hash encerrado.")));
      await Promise.all([...workers].map((w) => w.terminate()));
    },
  };
} else {
  // bcrypt nativo é mais rápido; bcryptjs é fallback se o módulo nativo
  // não puder ser carregado no worker (plataforma/dependência ausente).
  let bcrypt;
  try {
    bcrypt = require("bcrypt");
  } catch (erro) {
    console.warn("[bcrypt worker] usando bcryptjs:", erro && erro.message);
    bcrypt = require("bcryptjs");
  }
  const custoPadrao = (workerData && workerData.custo) || 10;

  parentPort.on("message", async ({ op, senha, hash: hashArmazenado, custo }) => {
    try {
      let resultado;
      if (op === "hash") {
        resultado = await bcrypt.hash(senha, custo || custoPadrao);
      } else if (op === "comparar") {
        resultado = await bcrypt.compare(senha, hashArmazenado);
      } else {
        throw new Error(`Operação de hash desconhecida: ${op}`);
      }
      parentPort.postMessage({ resultado });
    } catch (erro) {
      parentPort.postMessage({
        erro: { mensagem: erro.message, code: erro.code, name: erro.name },
      });
    }
  });
}
