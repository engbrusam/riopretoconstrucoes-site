(() => {
  'use strict';

  const seletorGatilho = '[data-confirmar-volta]';
  let ultimoGatilho = null;

  const overlay = document.createElement('div');
  overlay.className = 'retorno-modal-overlay';
  overlay.hidden = true;
  overlay.innerHTML = `
    <section class="retorno-modal-caixa" role="dialog" aria-modal="true" aria-labelledby="retornoModalTitulo" aria-describedby="retornoModalTexto">
      <div class="retorno-modal-icone" aria-hidden="true">←</div>
      <h2 id="retornoModalTitulo">Voltar para a página anterior</h2>
      <p id="retornoModalTexto">Deseja voltar para a página anterior?</p>
      <div class="retorno-modal-acoes">
        <button class="retorno-modal-botao retorno-modal-sim" type="button">Sim</button>
        <button class="retorno-modal-botao retorno-modal-nao" type="button">Não</button>
      </div>
    </section>
  `;
  document.body.appendChild(overlay);

  const botaoSim = overlay.querySelector('.retorno-modal-sim');
  const botaoNao = overlay.querySelector('.retorno-modal-nao');
  const caixa = overlay.querySelector('.retorno-modal-caixa');

  function abrirModal(gatilho) {
    ultimoGatilho = gatilho;
    overlay.hidden = false;
    document.body.classList.add('retorno-modal-aberto');
    botaoNao.focus();
  }

  function fecharModal() {
    overlay.hidden = true;
    document.body.classList.remove('retorno-modal-aberto');
    if (ultimoGatilho) ultimoGatilho.focus({ preventScroll: true });
  }

  function voltarPagina() {
    const destinoAlternativo = ultimoGatilho?.dataset.destinoVolta || '../';
    botaoSim.disabled = true;

    if (window.history.length > 1) {
      window.history.back();
      window.setTimeout(() => {
        window.location.assign(destinoAlternativo);
      }, 800);
      return;
    }

    window.location.assign(destinoAlternativo);
  }

  document.addEventListener('click', (event) => {
    const gatilho = event.target.closest(seletorGatilho);
    if (!gatilho) return;
    event.preventDefault();
    abrirModal(gatilho);
  });

  document.addEventListener('keydown', (event) => {
    const gatilho = event.target.closest?.(seletorGatilho);
    if (gatilho && gatilho.tagName !== 'A' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      abrirModal(gatilho);
      return;
    }

    if (!overlay.hidden && event.key === 'Escape') {
      event.preventDefault();
      fecharModal();
    }
  });

  botaoSim.addEventListener('click', voltarPagina);
  botaoNao.addEventListener('click', fecharModal);

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) fecharModal();
  });

  caixa.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const botoes = [botaoSim, botaoNao];
    const atual = botoes.indexOf(document.activeElement);
    if (event.shiftKey && atual === 0) {
      event.preventDefault();
      botaoNao.focus();
    } else if (!event.shiftKey && atual === botoes.length - 1) {
      event.preventDefault();
      botaoSim.focus();
    }
  });
})();
