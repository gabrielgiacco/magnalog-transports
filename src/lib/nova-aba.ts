// Abrir paginas sem depender de window.open.
//
// O navegador do escritorio barra window.open mesmo quando vem de um clique, e
// o botao "nao faz nada". Para botao que so abre uma pagina, usar <BotaoLink>
// (link com target _blank, que nao conta como pop-up). Estas funcoes cobrem o
// que nao da para virar link.

/** Para abrir depois de um await (ex.: apos salvar): se a aba for barrada, abre na mesma. */
export function abrirNovaAba(url: string) {
  if (!window.open(url, "_blank")) window.location.assign(url);
}

/** Baixa um arquivo (planilha, CSV) sem abrir aba. */
export function baixarArquivo(url: string, nome = "") {
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Imprime um HTML montado na tela, por um iframe escondido: abre direto a
 * janela de impressao (que tem a previa e o "Salvar como PDF").
 */
export function imprimirHtml(html: string) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) { iframe.remove(); return; }
  doc.open();
  doc.write(html);
  doc.close();
  let feito = false;
  const imprimir = () => {
    if (feito) return;
    feito = true;
    win.focus();
    win.print();
    // print() trava ate fechar o dialogo na maioria dos navegadores; o atraso cobre os que nao travam
    setTimeout(() => iframe.remove(), 60_000);
  };
  // Espera o CSS carregar; se o load nao vier (ja carregou), imprime assim mesmo
  iframe.onload = () => setTimeout(imprimir, 100);
  setTimeout(imprimir, 1500);
}
