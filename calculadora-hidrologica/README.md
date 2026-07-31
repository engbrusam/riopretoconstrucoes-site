# Módulo Calculadora Hidrológica — Rio Preto

Módulo independente para teste antes da integração no site principal.

## Arquivos

- `index.html`: estrutura completa do módulo, sem tela de login.
- `styles.css`: layout adaptado à identidade visual da Rio Preto e à tipografia do Planejador.
- `script.js`: cálculos automáticos, gráficos, desenhos e geração dos relatórios em PDF.
- `assets/logo-rio-preto.png`: logomarca utilizada na interface.
- `assets/logo-rio-preto-branca.png`: logomarca branca com transparência utilizada nos relatórios.
- `assets/favicon.png`: ícone da aba.

## Como testar

1. Extraia a pasta.
2. Abra `index.html` diretamente no navegador, ou execute um servidor local:

```bash
python -m http.server 8000
```

3. Acesse `http://localhost:8000`.

## Funcionamento automático

Os resultados são atualizados automaticamente ao alterar os campos. Foram retirados os botões manuais de cálculo das páginas de canais e bueiros.

## Relatórios em PDF

Cada calculadora possui seu próprio botão de exportação:

- Hidrologia — Método Racional;
- Canais — Manning;
- Bueiro circular;
- Bueiro celular.

Os relatórios incluem dados de entrada, parâmetros, memória de cálculo, resultados consolidados, conclusão e representação da seção quando disponível.

A geração dos PDFs utiliza `jsPDF` e `AutoTable` por CDN. O gráfico IDF utiliza `Chart.js` por CDN. Portanto, é necessário acesso à internet para carregar essas bibliotecas.

## Tipografia

O módulo utiliza a mesma pilha de fontes do Planejador:

```css
font-family: Inter, "Segoe UI", Arial, sans-serif;
```

## Observação técnica

Esta ferramenta é auxiliar para estudos, verificações preliminares e pré-dimensionamentos. Os parâmetros e resultados devem ser validados pelo responsável técnico.

## Correção da logomarca no PDF

- A logomarca dos relatórios é incorporada diretamente no JavaScript como PNG branco com transparência, evitando falhas de carregamento e caixas brancas no PDF.
