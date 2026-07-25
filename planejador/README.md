# Planejador de Voo — Rio Preto Construções

Versão web estática do Waypoint. Não utiliza página de login, banco de dados, Flask ou Telegram. A poligonal, os cálculos e a geração do KML/KMZ acontecem no navegador e não são armazenados no site.

## Testar no computador

1. Extraia o ZIP inteiro. Não execute os arquivos diretamente de dentro do ZIP.
2. Abra a pasta `site-planejador`.
3. Execute `Iniciar_Teste_Local.bat`.
4. O arquivo aguarda o servidor iniciar e somente depois abre `http://127.0.0.1:8080/index.html`.
5. Caso Python não esteja instalado ou o servidor não responda, o planejador será aberto diretamente pelo arquivo `index.html`.
6. Também é possível executar manualmente `Abrir_Diretamente_Sem_Servidor.bat`.

Depois:

1. Clique em **Importar KML/GeoJSON** e selecione `exemplo-area.kml`, ou desenhe a área diretamente no mapa.
2. Ajuste altura, velocidade, espaçamento, buffer, gimbal e direção das linhas.
3. Clique em **Gerar plano de voo**.
4. Confira a rota no mapa.
5. Baixe o arquivo KML ou KMZ.

## Publicar no GitHub Pages

Copie todo o conteúdo desta pasta para a pasta publicada pelo site, por exemplo:

```text
/planejador-de-voo/index.html
/planejador-de-voo/app.js
/planejador-de-voo/flight-planner.js
/planejador-de-voo/styles.css
/planejador-de-voo/assets/...
/planejador-de-voo/vendor/...
```

Endereço previsto:

```text
https://www.riopretoconstrucoes.com.br/planejador-de-voo/
```

## Funções incluídas

- mapa sem página de login;
- camadas de seletor visível de camadas: mapa, satélite e topográfico;
- desenho da poligonal;
- importação de KML e GeoJSON;
- buffer externo;
- linhas automáticas paralelas ao maior lado ou por azimute manual;
- rota em zigue-zague;
- cálculo de área, linhas, waypoints, distância e tempo;
- download de KML para conferência;
- download de KMZ DJI com `wpmz/template.kml` e `wpmz/waylines.wpml`;
- nenhuma gravação de dados no servidor.

## Observação de segurança

Antes de utilizar em voo real, importe a missão no aplicativo ou controle DJI e confira altura, limites, sentido, obstáculos, sobreposição e compatibilidade com o DJI Air 3S.

## Trocar o início e o fim

Depois de gerar a rota, clique em **Trocar início ↔ fim**. O último waypoint passa a ser o primeiro, a visualização é atualizada e os arquivos KML/KMZ são exportados no novo sentido. Clique em **Restaurar sentido original** para voltar.
