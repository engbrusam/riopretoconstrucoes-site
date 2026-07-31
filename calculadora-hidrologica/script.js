// ============================================================================
// MÓDULO 1: MÉTODO RACIONAL - EQUAÇÃO OFICIAL DE BRASÍLIA-DF
// ============================================================================
(function initRacional() {
    const runoffPreset = document.getElementById('runoffPreset');
    const runoffCustom = document.getElementById('runoffCustom');
    const tcMetodo = document.getElementById('tcMetodo');
    const tcManualGroup = document.getElementById('tcManualGroup');
    const tcManualInput = document.getElementById('tcManual');
    const errorDiv = document.getElementById('errorMsgRacional');
    const areaValor = document.getElementById('areaValor');
    const areaUnidade = document.getElementById('areaUnidade');
    const idfEquacao = document.getElementById('idfEquacao');
    const idfCustomPanel = document.getElementById('idfCustomPanel');

    let idfParams = {
        K: 1574.7,
        a: 0.207,
        b: 11,
        c: 0.884
    };
    let idfChart = null;
    const temposRetorno = [5, 15, 25, 50, 100];
    const duracaoMin = [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
    const cores = ['#78be44', '#17764a', '#b68a22', '#ff6b6b', '#c084fc'];

    if (idfEquacao) {
        idfEquacao.addEventListener('change', () => {
            if (idfEquacao.value === 'custom') {
                if (idfCustomPanel)
                    idfCustomPanel.style.display = 'block';
            } else {
                if (idfCustomPanel)
                    idfCustomPanel.style.display = 'none';
                idfParams = {
                    K: 1574.7,
                    a: 0.207,
                    b: 11,
                    c: 0.884
                };
            }
            calcular();
            atualizarGraficoIDF();
        }
        );
    }

    function updateCustomParams() {
        const K = parseFloat(document.getElementById('idfK')?.value);
        const a = parseFloat(document.getElementById('idfA')?.value);
        const b = parseFloat(document.getElementById('idfB')?.value);
        const c = parseFloat(document.getElementById('idfC')?.value);
        if (!isNaN(K) && !isNaN(a) && !isNaN(b) && !isNaN(c)) {
            idfParams = {
                K,
                a,
                b,
                c
            };
        }
        calcular();
        atualizarGraficoIDF();
    }

    const idfK = document.getElementById('idfK');
    const idfA = document.getElementById('idfA');
    const idfB = document.getElementById('idfB');
    const idfC = document.getElementById('idfC');
    if (idfK)
        idfK.addEventListener('input', updateCustomParams);
    if (idfA)
        idfA.addEventListener('input', updateCustomParams);
    if (idfB)
        idfB.addEventListener('input', updateCustomParams);
    if (idfC)
        idfC.addEventListener('input', updateCustomParams);

    if (runoffPreset) {
        runoffPreset.addEventListener('change', () => {
            if (runoffPreset.value !== 'custom' && runoffCustom) {
                runoffCustom.value = runoffPreset.value;
            }
            calcular();
        }
        );
    }

    if (runoffCustom) {
        runoffCustom.addEventListener('input', () => {
            if (runoffPreset)
                runoffPreset.value = 'custom';
            calcular();
        }
        );
    }

    if (tcMetodo) {
        tcMetodo.addEventListener('change', () => {
            if (tcMetodo.value === 'manual' && tcManualGroup) {
                tcManualGroup.style.display = 'block';
            } else if (tcManualGroup) {
                tcManualGroup.style.display = 'none';
            }
            calcular();
        }
        );
    }

    function getCoeficienteRunoff() {
        let c = parseFloat(runoffCustom ? runoffCustom.value : 0.5);
        if (isNaN(c) || c <= 0 || c > 1)
            throw new Error("Coeficiente C deve estar entre 0 e 1");
        return c;
    }

    function getAreaKm2() {
        let area = parseFloat(areaValor.value);
        if (isNaN(area) || area <= 0)
            throw new Error("Área da bacia inválida");
        if (areaUnidade.value === 'm2')
            return area / 1000000;
        return area;
    }

    function calcularIntensidade_mmh(tc_min, T_anos) {
        let T = Math.max(T_anos, 1);
        let tc = Math.max(tc_min, 5);
        if (idfEquacao && idfEquacao.value === 'custom') {
            return idfParams.K * Math.pow(T, idfParams.a) / Math.pow(tc + idfParams.b, idfParams.c);
        } else {
            return 1574.7 * Math.pow(T, 0.207) / Math.pow(tc + 11, 0.884);
        }
    }

    function calcularIntensidadeParaGrafico(tr, duracao) {
        let tc = Math.max(duracao, 5);
        let T = Math.max(tr, 1);
        if (idfEquacao && idfEquacao.value === 'custom') {
            return idfParams.K * Math.pow(T, idfParams.a) / Math.pow(tc + idfParams.b, idfParams.c);
        } else {
            return 1574.7 * Math.pow(T, 0.207) / Math.pow(tc + 11, 0.884);
        }
    }

    function atualizarGraficoIDF() {
        const canvas = document.getElementById('idfChart');
        if (!canvas)
            return;
        const ctx = canvas.getContext('2d');
        const datasets = [];
        const legendContainer = document.getElementById('chartLegend');
        const chartNote = document.getElementById('chartNote');

        if (idfEquacao && idfEquacao.value === 'custom') {
            if (chartNote)
                chartNote.innerHTML = `📐 Curvas geradas a partir da equação personalizada: I = ${idfParams.K.toFixed(2)} × T^${idfParams.a.toFixed(3)} / (tc + ${idfParams.b.toFixed(2)})^${idfParams.c.toFixed(3)}`;
        } else {
            if (chartNote)
                chartNote.innerHTML = `📐 Curvas geradas a partir da equação IDF de Brasília-DF: I = 1574,7 × T^0,207 / (tc + 11)^0,884`;
        }

        for (let i = 0; i < temposRetorno.length; i++) {
            const tr = temposRetorno[i];
            const intensidades = [];
            for (let j = 0; j < duracaoMin.length; j++) {
                intensidades.push(calcularIntensidadeParaGrafico(tr, duracaoMin[j]));
            }
            datasets.push({
                label: `TR = ${tr} anos`,
                data: intensidades,
                borderColor: cores[i % cores.length],
                backgroundColor: 'transparent',
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 4,
                tension: 0.3,
                fill: false
            });
        }

        if (idfChart)
            idfChart.destroy();

        idfChart = new Chart(ctx,{
            type: 'line',
            data: {
                labels: duracaoMin,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(16, 63, 42, 0.94)',
                        titleColor: '#78be44',
                        bodyColor: '#f7fff9',
                        borderColor: '#78be44',
                        borderWidth: 1,
                        callbacks: {
                            label: function(context) {
                                return `${context.dataset.label}: ${context.parsed.y.toFixed(1)} mm/h`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Duração (minutos)',
                            color: '#66796c',
                            font: {
                                size: 11
                            }
                        },
                        grid: {
                            color: 'rgba(255,255,255,0.05)'
                        },
                        ticks: {
                            color: '#66796c'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Intensidade de Chuva (mm/h)',
                            color: '#66796c',
                            font: {
                                size: 11
                            }
                        },
                        grid: {
                            color: 'rgba(255,255,255,0.05)'
                        },
                        ticks: {
                            color: '#66796c',
                            callback: function(value) {
                                return value + ' mm/h';
                            }
                        }
                    }
                }
            }
        });

        if (legendContainer) {
            legendContainer.innerHTML = '';
            for (let i = 0; i < temposRetorno.length; i++) {
                legendContainer.innerHTML += `<div class="chart-legend-item"><div class="chart-legend-color" style="background: ${cores[i % cores.length]};"></div><span>TR = ${temposRetorno[i]} anos</span></div>`;
            }
        }
    }

    function calcularTempoConcentracaoKirpich(L_m, desnivel_m) {
        let L_km = L_m / 1000;
        let H = Math.abs(desnivel_m);
        if (H <= 0.001)
            return 30;
        let tc_min = 57 * Math.pow(Math.pow(L_km, 3) / H, 0.385);
        return Math.max(5, Math.min(180, tc_min));
    }

    function getTempoConcentracao(L_m, cotaMont, cotaJus) {
        if (tcMetodo && tcMetodo.value === 'manual') {
            let tc = parseFloat(tcManualInput ? tcManualInput.value : 30);
            if (isNaN(tc) || tc <= 0)
                throw new Error("Tempo de concentração inválido");
            return Math.max(1, Math.min(180, tc));
        } else {
            return calcularTempoConcentracaoKirpich(L_m, cotaMont - cotaJus);
        }
    }

    function calcular() {
        if (errorDiv)
            errorDiv.style.display = 'none';
        try {
            let area_km2 = getAreaKm2();
            let talvegue = parseFloat(document.getElementById('talvegue').value);
            let cotaMont = parseFloat(document.getElementById('cotaMontante').value);
            let cotaJus = parseFloat(document.getElementById('cotaJusante').value);
            let T = parseFloat(document.getElementById('tempoRetorno').value);

            if (isNaN(area_km2) || area_km2 <= 0)
                throw new Error("Área da bacia inválida");
            if (isNaN(talvegue) || talvegue <= 0)
                throw new Error("Comprimento do talvegue inválido");
            if (isNaN(cotaMont) || isNaN(cotaJus))
                throw new Error("Cotas inválidas");
            if (isNaN(T) || T <= 0)
                throw new Error("Tempo de retorno inválido");

            let declividade = Math.abs(cotaMont - cotaJus) / talvegue;
            let C = getCoeficienteRunoff();
            let tc_min = getTempoConcentracao(talvegue, cotaMont, cotaJus);
            let I_mmh = calcularIntensidade_mmh(tc_min, T);
            let Q = (C * I_mmh * area_km2) / 3.6;

            const qRacionalValor = document.getElementById('qRacionalValor');
            const areaKm2Valor = document.getElementById('areaKm2Valor');
            const runoffValor = document.getElementById('runoffValor');
            const intensidadeValor = document.getElementById('intensidadeValor');
            const declividadeValor = document.getElementById('declividadeValor');
            const tcValor = document.getElementById('tcValor');

            if (qRacionalValor)
                qRacionalValor.textContent = Q.toFixed(3);
            if (areaKm2Valor)
                areaKm2Valor.textContent = area_km2.toFixed(4);
            if (runoffValor)
                runoffValor.textContent = C.toFixed(3);
            if (intensidadeValor)
                intensidadeValor.textContent = I_mmh.toFixed(2);
            if (declividadeValor)
                declividadeValor.textContent = declividade.toFixed(5);
            if (tcValor)
                tcValor.textContent = tc_min.toFixed(1);

            ['qRacionalValor', 'areaKm2Valor', 'runoffValor', 'intensidadeValor', 'declividadeValor', 'tcValor'].forEach(id => {
                let el = document.getElementById(id);
                if (el) {
                    el.classList.remove('updated');
                    void el.offsetWidth;
                    el.classList.add('updated');
                }
            }
            );

            let tcInfo = (tcMetodo && tcMetodo.value === 'manual') ? `(inserido: ${tc_min.toFixed(1)} min)` : `(Kirpich: ${tc_min.toFixed(1)} min)`;
            let equacaoInfo = (idfEquacao && idfEquacao.value === 'custom') ? `Equação personalizada: I = ${idfParams.K.toFixed(2)} × T^${idfParams.a.toFixed(3)} / (tc + ${idfParams.b.toFixed(2)})^${idfParams.c.toFixed(3)}` : `Equação IDF - Brasília-DF (Concremat Engenharia/GDF, 2009)`;

            const infoRacional = document.getElementById('infoRacional');
            if (infoRacional) {
                infoRacional.innerHTML = `📐 ${equacaoInfo}<br>I = ${I_mmh.toFixed(2)} mm/h<br>Q = (C × I × A) / 3,6 = (${C.toFixed(3)} × ${I_mmh.toFixed(2)} × ${area_km2.toFixed(4)}) / 3,6 = ${Q.toFixed(3)} m³/s<br>tc = ${tc_min.toFixed(1)} min ${tcInfo} | Declividade = ${(declividade * 100).toFixed(2)}%`;
            }
        } catch (err) {
            if (errorDiv) {
                errorDiv.style.display = 'block';
                errorDiv.textContent = '⚠ ' + err.message;
            }
        }
    }

    if (areaValor)
        areaValor.addEventListener('input', calcular);
    if (areaUnidade)
        areaUnidade.addEventListener('change', calcular);

    const talvegueInput = document.getElementById('talvegue');
    const cotaMontanteInput = document.getElementById('cotaMontante');
    const cotaJusanteInput = document.getElementById('cotaJusante');
    const tempoRetornoInput = document.getElementById('tempoRetorno');

    if (talvegueInput)
        talvegueInput.addEventListener('input', calcular);
    if (cotaMontanteInput)
        cotaMontanteInput.addEventListener('input', calcular);
    if (cotaJusanteInput)
        cotaJusanteInput.addEventListener('input', calcular);
    if (tempoRetornoInput)
        tempoRetornoInput.addEventListener('input', calcular);
    if (tcManualInput)
        tcManualInput.addEventListener('input', calcular);

    calcular();
    setTimeout(atualizarGraficoIDF, 100);
}
)();

// ============================================================================
// MÓDULO 2: MANNING PARA CANAIS
// ============================================================================
(function initManning() {
    let currentType = 'retangular';
    let manningCalcMode = 'q';
    const geometricDiv = document.getElementById('geometricArea');
    const channelGrid = document.getElementById('channelGrid');
    const vazaoEl = document.getElementById('vazaoValor');
    const velocidadeEl = document.getElementById('velocidadeValor');
    const areaEl = document.getElementById('areaMolhadaValor');
    const perimetroEl = document.getElementById('perimetroValor');
    const raioEl = document.getElementById('raioHidraulico');
    const geometricInfoEl = document.getElementById('geometricInfo');
    const errorMsgEl = document.getElementById('errorMsgManning');
    const svgContainer = document.getElementById('svgContainer');

    function buildGeometryFields(type) {
        let baseHtml = '';
        if (type === 'retangular') {
            baseHtml = `<div class="input-group"><label>Largura do canal (b) [m]</label><input type="number" id="b_input" step="any" value="2.0"></div><div class="input-group"><label>Altura total do canal (H) [m]</label><input type="number" id="h_input" step="any" value="2.0"></div>`;
        } else if (type === 'triangular') {
            baseHtml = `<div class="input-group"><label>Largura do topo (T) [m]</label><input type="number" id="t_input" step="any" value="3.0"></div><div class="input-group"><label>Altura total do canal (H) [m]</label><input type="number" id="h_input" step="any" value="2.0"></div>`;
        } else if (type === 'trapezoidal') {
            baseHtml = `<div class="input-group"><label>Largura do fundo (b) [m]</label><input type="number" id="b_input" step="any" value="2.0"></div><div class="input-group"><label>Largura do topo (T) [m]</label><input type="number" id="t_input" step="any" value="6.0"></div><div class="input-group"><label>Altura total do canal (H) [m]</label><input type="number" id="h_input" step="any" value="2.0"></div>`;
        } else if (type === 'circular') {
            baseHtml = `<div class="input-group"><label>Diâmetro (D) [m]</label><input type="number" id="d_input" step="any" value="1.5"></div>`;
        }

        const modeHtml = `
            <div class="input-group">
                <label>O que deseja calcular?</label>
                <select id="calcModeManning">
                    <option value="q" ${manningCalcMode === 'q' ? 'selected' : ''}>Calcular Vazão (Q) a partir de y</option>
                    <option value="y" ${manningCalcMode === 'y' ? 'selected' : ''}>Calcular Lâmina d'água (y) a partir de Q</option>
                </select>
            </div>
        `;

        const yOrQHtml = `
            <div class="input-group" id="group_y" style="display: ${manningCalcMode === 'q' ? 'block' : 'none'};">
                <label>Altura da lâmina d'água (y) [m]</label>
                <input type="number" id="y_input" step="any" value="1.0">
            </div>
            <div class="input-group" id="group_q" style="display: ${manningCalcMode === 'y' ? 'block' : 'none'};">
                <label>Vazão de Projeto (Q) [m³/s]</label>
                <input type="number" id="q_input" step="any" value="5.0">
            </div>
        `;

        geometricDiv.innerHTML = modeHtml + baseHtml + yOrQHtml;

        const calcModeEl = document.getElementById('calcModeManning');
        calcModeEl.addEventListener('change', () => {
            manningCalcMode = calcModeEl.value;
            if (manningCalcMode === 'q') {
                document.getElementById('group_y').style.display = 'block';
                document.getElementById('group_q').style.display = 'none';
            } else {
                document.getElementById('group_y').style.display = 'none';
                document.getElementById('group_q').style.display = 'block';
            }
            calcularManning();
        }
        );

        geometricDiv.querySelectorAll('input').forEach(input => {
            input.addEventListener('input', () => calcularManning());
        }
        );
    }

    function getShapeDef() {
        if (currentType === 'retangular') {
            let b = parseFloat(document.getElementById('b_input')?.value);
            let H = parseFloat(document.getElementById('h_input')?.value);
            if (isNaN(b) || isNaN(H))
                throw new Error("Preencha b e H");
            if (b <= 0 || H <= 0)
                throw new Error("Dimensões devem ser > 0");
            return {
                max_y: H,
                calc: (y) => ({
                    area: b * y,
                    perimetro: b + 2 * y
                }),
                extra: {
                    b,
                    H
                }
            };
        }
        if (currentType === 'triangular') {
            let T = parseFloat(document.getElementById('t_input')?.value);
            let H = parseFloat(document.getElementById('h_input')?.value);
            if (isNaN(T) || isNaN(H))
                throw new Error("Preencha T e H");
            if (T <= 0 || H <= 0)
                throw new Error("Dimensões devem ser > 0");
            let z = T / (2 * H);
            return {
                max_y: H,
                calc: (y) => ({
                    area: z * y * y,
                    perimetro: 2 * y * Math.sqrt(1 + z * z)
                }),
                extra: {
                    T,
                    H,
                    z
                }
            };
        }
        if (currentType === 'trapezoidal') {
            let b = parseFloat(document.getElementById('b_input')?.value);
            let T = parseFloat(document.getElementById('t_input')?.value);
            let H = parseFloat(document.getElementById('h_input')?.value);
            if (isNaN(b) || isNaN(T) || isNaN(H))
                throw new Error("Preencha b, T e H");
            if (b <= 0 || H <= 0)
                throw new Error("Dimensões devem ser > 0");
            if (T <= b)
                throw new Error("Largura do topo (T) deve ser maior que a do fundo (b)");
            let z = (T - b) / (2 * H);
            return {
                max_y: H,
                calc: (y) => ({
                    area: (b + z * y) * y,
                    perimetro: b + 2 * y * Math.sqrt(1 + z * z)
                }),
                extra: {
                    b,
                    T,
                    H,
                    z
                }
            };
        }
        if (currentType === 'circular') {
            let D = parseFloat(document.getElementById('d_input')?.value);
            if (isNaN(D) || D <= 0)
                throw new Error("Diâmetro deve ser > 0");
            return {
                max_y: D,
                calc: (y) => {
                    let theta = 2 * Math.acos(Math.max(-1, Math.min(1, 1 - 2 * y / D)));
                    if (Math.abs(y - D) < 1e-6)
                        theta = 2 * Math.PI;
                    return {
                        area: (D * D / 8) * (theta - Math.sin(theta)),
                        perimetro: (D / 2) * theta
                    };
                }
                ,
                extra: {
                    D
                }
            };
        }
    }

    function getSlope() {
        let s = parseFloat(document.getElementById('slopeValue').value);
        if (isNaN(s) || s <= 0)
            throw new Error("Declividade deve ser > 0");
        if (document.getElementById('slopeType').value === 'percent')
            return s / 100;
        return s;
    }

    function getManning() {
        let n = parseFloat(document.getElementById('manningN').value);
        if (isNaN(n) || n <= 0)
            throw new Error("Coeficiente de Manning (n) deve ser > 0");
        return n;
    }

    function animateValue(el) {
        if (el) {
            el.classList.remove('updated');
            void el.offsetWidth;
            el.classList.add('updated');
        }
    }

    function drawRectangular(b, H, y) {
        const W = 460
          , H_svg = 260
          , marginL = 100
          , marginR = 100
          , marginT = 20
          , marginB = 55;
        const drawW = W - marginL - marginR
          , drawH = H_svg - marginT - marginB;
        const scale = Math.min(drawW / Math.max(b, 0.5), drawH / Math.max(H, 0.3));
        const w = b * scale
          , h_canal = H * scale
          , h_agua = y * scale;
        const x0 = marginL + (drawW - w) / 2
          , yBase = H_svg - marginB;
        const yTopCanal = yBase - h_canal
          , yTopAgua = yBase - h_agua;
        return `<svg width="${W}" height="${H_svg}" viewBox="0 0 ${W} ${H_svg}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17764a" stop-opacity="0.6"/><stop offset="100%" stop-color="#17764a" stop-opacity="0.3"/></linearGradient></defs><rect x="${x0 - 3}" y="${yTopCanal - 3}" width="${w + 6}" height="${h_canal + 6}" fill="#eef5ef" stroke="#78be44" stroke-width="2" rx="2"/>${y > 0 ? `<rect x="${x0}" y="${yTopAgua}" width="${w}" height="${h_agua}" fill="url(#waterGrad)"/><line x1="${x0 + 6}" y1="${yTopAgua}" x2="${x0 + w - 6}" y2="${yTopAgua}" stroke="#fff" stroke-width="1.5" opacity="0.7" stroke-dasharray="5,3"/>` : ''}<line x1="${x0}" y1="${yBase + 18}" x2="${x0 + w}" y2="${yBase + 18}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${x0}" y1="${yBase + 12}" x2="${x0}" y2="${yBase + 24}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${x0 + w}" y1="${yBase + 12}" x2="${x0 + w}" y2="${yBase + 24}" stroke="#ff6b6b" stroke-width="1.5"/><text x="${x0 + w / 2}" y="${yBase + 38}" text-anchor="middle" fill="#ff6b6b" font-size="11">b = ${b.toFixed(2)} m</text><line x1="${x0 - 15}" y1="${yTopCanal}" x2="${x0 - 15}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><line x1="${x0 - 20}" y1="${yTopCanal}" x2="${x0 - 10}" y2="${yTopCanal}" stroke="#78be44" stroke-width="1.5"/><line x1="${x0 - 20}" y1="${yBase}" x2="${x0 - 10}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><text x="${x0 - 25}" y="${yTopCanal + h_canal / 2 + 4}" text-anchor="end" fill="#78be44" font-size="11">H = ${H.toFixed(2)} m</text><line x1="${x0 + w + 15}" y1="${yTopAgua}" x2="${x0 + w + 15}" y2="${yBase}" stroke="#17764a" stroke-width="1.5"/><line x1="${x0 + w + 10}" y1="${yTopAgua}" x2="${x0 + w + 20}" y2="${yTopAgua}" stroke="#17764a" stroke-width="1.5"/><line x1="${x0 + w + 10}" y1="${yBase}" x2="${x0 + w + 20}" y2="${yBase}" stroke="#17764a" stroke-width="1.5"/><text x="${x0 + w + 25}" y="${yTopAgua + h_agua / 2 + 4}" text-anchor="start" fill="#17764a" font-size="11">y = ${y.toFixed(2)} m</text><text x="${W / 2}" y="${H_svg - 6}" text-anchor="middle" fill="#66796c" font-size="10">SEÇÃO RETANGULAR</text></svg>`;
    }

    function drawTriangular(T, H, y, z) {
        const W = 460
          , H_svg = 260
          , marginL = 100
          , marginR = 100
          , marginT = 40
          , marginB = 55;
        const drawW = W - marginL - marginR
          , drawH = H_svg - marginT - marginB;
        const scale = Math.min(drawW / Math.max(T, 0.5), drawH / Math.max(H, 0.3));
        const wTop = T * scale
          , h_canal = H * scale;
        const xC = marginL + drawW / 2
          , yBase = H_svg - marginB
          , yTopCanal = yBase - h_canal;
        const xL = xC - wTop / 2
          , xR = xC + wTop / 2;
        const t_agua = 2 * z * y
          , wAgua = t_agua * scale
          , h_agua = y * scale
          , yTopAgua = yBase - h_agua;
        const xLAgua = xC - wAgua / 2
          , xRAgua = xC + wAgua / 2;
        return `<svg width="${W}" height="${H_svg}" viewBox="0 0 ${W} ${H_svg}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="waterGradTri" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17764a" stop-opacity="0.6"/><stop offset="100%" stop-color="#17764a" stop-opacity="0.3"/></linearGradient></defs><polygon points="${xL - 5},${yTopCanal - 5} ${xC},${yBase + 5} ${xR + 5},${yTopCanal - 5}" fill="#eef5ef" stroke="#78be44" stroke-width="2"/>${y > 0 ? `<polygon points="${xLAgua},${yTopAgua} ${xC},${yBase} ${xRAgua},${yTopAgua}" fill="url(#waterGradTri)"/><line x1="${xLAgua + 6}" y1="${yTopAgua}" x2="${xRAgua - 6}" y2="${yTopAgua}" stroke="#fff" stroke-width="1.5" opacity="0.7" stroke-dasharray="5,3"/>` : ''}<line x1="${xL}" y1="${yTopCanal - 18}" x2="${xR}" y2="${yTopCanal - 18}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${xL}" y1="${yTopCanal - 24}" x2="${xL}" y2="${yTopCanal - 12}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${xR}" y1="${yTopCanal - 24}" x2="${xR}" y2="${yTopCanal - 12}" stroke="#ff6b6b" stroke-width="1.5"/><text x="${xC}" y="${yTopCanal - 28}" text-anchor="middle" fill="#ff6b6b" font-size="11">T = ${T.toFixed(2)} m</text><line x1="${xL - 15}" y1="${yTopCanal}" x2="${xL - 15}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><line x1="${xL - 20}" y1="${yTopCanal}" x2="${xL - 10}" y2="${yTopCanal}" stroke="#78be44" stroke-width="1.5"/><line x1="${xL - 20}" y1="${yBase}" x2="${xL - 10}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><text x="${xL - 25}" y="${yTopCanal + h_canal / 2 + 4}" text-anchor="end" fill="#78be44" font-size="11">H = ${H.toFixed(2)} m</text><line x1="${xR + 15}" y1="${yTopAgua}" x2="${xR + 15}" y2="${yBase}" stroke="#17764a" stroke-width="1.5"/><line x1="${xR + 10}" y1="${yTopAgua}" x2="${xR + 20}" y2="${yTopAgua}" stroke="#17764a" stroke-width="1.5"/><line x1="${xR + 10}" y1="${yBase}" x2="${xR + 20}" y2="${yBase}" stroke="#17764a" stroke-width="1.5"/><text x="${xR + 25}" y="${yTopAgua + h_agua / 2 + 4}" text-anchor="start" fill="#17764a" font-size="11">y = ${y.toFixed(2)} m</text><text x="${xC + 10}" y="${yBase - 10}" fill="#b68a22" font-size="10">Z=${z.toFixed(2)}</text><text x="${W / 2}" y="${H_svg - 6}" text-anchor="middle" fill="#66796c" font-size="10">SEÇÃO TRIANGULAR</text></svg>`;
    }

    function drawTrapezoidal(b, T, H, y, z) {
        const W = 460
          , H_svg = 260
          , marginL = 100
          , marginR = 100
          , marginT = 40
          , marginB = 55;
        const drawW = W - marginL - marginR
          , drawH = H_svg - marginT - marginB;
        const scale = Math.min(drawW / Math.max(T, 0.5), drawH / Math.max(H, 0.3));
        const wBot = b * scale
          , wTop = T * scale
          , h_canal = H * scale;
        const xC = marginL + drawW / 2
          , yBase = H_svg - marginB
          , yTopCanal = yBase - h_canal;
        const xBL = xC - wBot / 2
          , xBR = xC + wBot / 2
          , xTL = xC - wTop / 2
          , xTR = xC + wTop / 2;
        const t_agua = b + 2 * z * y
          , wAgua = t_agua * scale
          , h_agua = y * scale
          , yTopAgua = yBase - h_agua;
        const xLAgua = xC - wAgua / 2
          , xRAgua = xC + wAgua / 2;
        return `<svg width="${W}" height="${H_svg}" viewBox="0 0 ${W} ${H_svg}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="waterGradTrap" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17764a" stop-opacity="0.6"/><stop offset="100%" stop-color="#17764a" stop-opacity="0.3"/></linearGradient></defs><polygon points="${xTL - 5},${yTopCanal - 5} ${xBL},${yBase + 5} ${xBR},${yBase + 5} ${xTR + 5},${yTopCanal - 5}" fill="#eef5ef" stroke="#78be44" stroke-width="2"/>${y > 0 ? `<polygon points="${xLAgua},${yTopAgua} ${xBL},${yBase} ${xBR},${yBase} ${xRAgua},${yTopAgua}" fill="url(#waterGradTrap)"/><line x1="${xLAgua + 6}" y1="${yTopAgua}" x2="${xRAgua - 6}" y2="${yTopAgua}" stroke="#fff" stroke-width="1.5" opacity="0.7" stroke-dasharray="5,3"/>` : ''}<line x1="${xBL}" y1="${yBase + 18}" x2="${xBR}" y2="${yBase + 18}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${xBL}" y1="${yBase + 12}" x2="${xBL}" y2="${yBase + 24}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${xBR}" y1="${yBase + 12}" x2="${xBR}" y2="${yBase + 24}" stroke="#ff6b6b" stroke-width="1.5"/><text x="${xC}" y="${yBase + 38}" text-anchor="middle" fill="#ff6b6b" font-size="11">b = ${b.toFixed(2)} m</text><line x1="${xTL}" y1="${yTopCanal - 18}" x2="${xTR}" y2="${yTopCanal - 18}" stroke="#b68a22" stroke-width="1.5"/><line x1="${xTL}" y1="${yTopCanal - 24}" x2="${xTL}" y2="${yTopCanal - 12}" stroke="#b68a22" stroke-width="1.5"/><line x1="${xTR}" y1="${yTopCanal - 24}" x2="${xTR}" y2="${yTopCanal - 12}" stroke="#b68a22" stroke-width="1.5"/><text x="${xC}" y="${yTopCanal - 28}" text-anchor="middle" fill="#b68a22" font-size="11">T = ${T.toFixed(2)} m</text><line x1="${xTL - 15}" y1="${yTopCanal}" x2="${xTL - 15}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><line x1="${xTL - 20}" y1="${yTopCanal}" x2="${xTL - 10}" y2="${yTopCanal}" stroke="#78be44" stroke-width="1.5"/><line x1="${xTL - 20}" y1="${yBase}" x2="${xTL - 10}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><text x="${xTL - 25}" y="${yTopCanal + h_canal / 2 + 4}" text-anchor="end" fill="#78be44" font-size="11">H = ${H.toFixed(2)} m</text><line x1="${xTR + 15}" y1="${yTopAgua}" x2="${xTR + 15}" y2="${yBase}" stroke="#17764a" stroke-width="1.5"/><line x1="${xTR + 10}" y1="${yTopAgua}" x2="${xTR + 20}" y2="${yTopAgua}" stroke="#17764a" stroke-width="1.5"/><line x1="${xTR + 10}" y1="${yBase}" x2="${xTR + 20}" y2="${yBase}" stroke="#17764a" stroke-width="1.5"/><text x="${xTR + 25}" y="${yTopAgua + h_agua / 2 + 4}" text-anchor="start" fill="#17764a" font-size="11">y = ${y.toFixed(2)} m</text><text x="${xBL - 8}" y="${yBase - 8}" text-anchor="end" fill="#b68a22" font-size="10">Z=${z.toFixed(2)}</text><text x="${W / 2}" y="${H_svg - 6}" text-anchor="middle" fill="#66796c" font-size="10">SEÇÃO TRAPEZOIDAL</text></svg>`;
    }

    function drawCircular(D, y) {
        const W = 420
          , H = 280
          , marginL = 50
          , marginR = 110
          , marginT = 30
          , marginB = 45;
        const drawW = W - marginL - marginR
          , drawH = H - marginT - marginB
          , maxR = Math.min(drawW, drawH) / 2
          , r = Math.min(maxR, 80);
        const cx = marginL + drawW / 2
          , cy = marginT + drawH / 2
          , fillFrac = Math.min(y / D, 1)
          , waterHeightPx = 2 * r * fillFrac
          , waterSurfaceY = cy + r - waterHeightPx;
        let waterPath = ''
          , surfaceLine = '';
        if (fillFrac >= 1)
            waterPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#waterGradCirc)"/>`;
        else if (fillFrac > 0) {
            waterPath = `<clipPath id="circleClip"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><rect x="${cx - r}" y="${waterSurfaceY}" width="${2 * r}" height="${waterHeightPx + 2}" fill="url(#waterGradCirc)" clip-path="url(#circleClip)"/>`;
            const d = r - waterHeightPx
              , alpha = Math.acos(Math.min(1, Math.max(-1, d / r)))
              , chordHalfX = r * Math.sin(alpha)
              , chordY = cy + d;
            surfaceLine = `<line x1="${(cx - chordHalfX + 5).toFixed(2)}" y1="${chordY.toFixed(2)}" x2="${(cx + chordHalfX - 5).toFixed(2)}" y2="${chordY.toFixed(2)}" stroke="#fff" stroke-width="1.5" opacity="0.7" stroke-dasharray="5,3"/>`;
        }
        return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="waterGradCirc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17764a" stop-opacity="0.7"/><stop offset="100%" stop-color="#17764a" stop-opacity="0.4"/></linearGradient></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="#eef5ef" stroke="#78be44" stroke-width="2.5"/>${waterPath}${surfaceLine}<line x1="${cx + r + 22}" y1="${cy - r}" x2="${cx + r + 22}" y2="${cy + r}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${cx + r + 16}" y1="${cy - r}" x2="${cx + r + 28}" y2="${cy - r}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${cx + r + 16}" y1="${cy + r}" x2="${cx + r + 28}" y2="${cy + r}" stroke="#ff6b6b" stroke-width="1.5"/><text x="${cx + r + 32}" y="${cy + 4}" text-anchor="start" fill="#ff6b6b" font-size="11">D = ${D.toFixed(2)} m</text>${fillFrac > 0 ? `<line x1="${cx - r - 22}" y1="${cy + r}" x2="${cx - r - 22}" y2="${waterSurfaceY.toFixed(2)}" stroke="#78be44" stroke-width="1.5"/><line x1="${cx - r - 28}" y1="${cy + r}" x2="${cx - r - 16}" y2="${cy + r}" stroke="#78be44" stroke-width="1.5"/><line x1="${cx - r - 28}" y1="${waterSurfaceY.toFixed(2)}" x2="${cx - r - 16}" y2="${waterSurfaceY.toFixed(2)}" stroke="#78be44" stroke-width="1.5"/><text x="${cx - r - 32}" y="${(waterSurfaceY + (cy + r - waterSurfaceY) / 2).toFixed(2)}" text-anchor="end" fill="#78be44" font-size="11">y = ${y.toFixed(2)} m</text>` : `<text x="${cx - r - 32}" y="${cy + 4}" text-anchor="end" fill="#78be44" font-size="11">y = 0 m</text>`}<text x="${W / 2}" y="${H - 6}" text-anchor="middle" fill="#66796c" font-size="10">SEÇÃO CIRCULAR</text></svg>`;
    }

    function updateDrawing(type, extra) {
        if (type === 'retangular')
            svgContainer.innerHTML = drawRectangular(extra.b, extra.H, extra.y);
        else if (type === 'triangular')
            svgContainer.innerHTML = drawTriangular(extra.T, extra.H, extra.y, extra.z);
        else if (type === 'trapezoidal')
            svgContainer.innerHTML = drawTrapezoidal(extra.b, extra.T, extra.H, extra.y, extra.z);
        else if (type === 'circular')
            svgContainer.innerHTML = drawCircular(extra.D, extra.y);
    }

    function calcularManning() {
        errorMsgEl.style.display = 'none';
        try {
            let n = getManning()
              , slope = getSlope();
            let shape = getShapeDef();
            let y, Q, area, perimetro, raio;

            if (manningCalcMode === 'q') {
                y = parseFloat(document.getElementById('y_input')?.value);
                if (isNaN(y) || y < 0)
                    throw new Error("Lâmina d'água (y) inválida");
                if (y > shape.max_y)
                    throw new Error(`Lâmina d'água (y) não pode ser maior que a altura do canal (${shape.max_y.toFixed(2)} m)`);

                if (y === 0) {
                    area = 0;
                    perimetro = 0;
                    raio = 0;
                    Q = 0;
                } else {
                    let geom = shape.calc(y);
                    area = geom.area;
                    perimetro = geom.perimetro;
                    raio = area / perimetro;
                    Q = (area * Math.pow(raio, 2 / 3) * Math.sqrt(slope)) / n;
                }
                shape.extra.y = y;
            } else {
                let Q_target = parseFloat(document.getElementById('q_input')?.value);
                if (isNaN(Q_target) || Q_target < 0)
                    throw new Error("Vazão (Q) inválida");

                if (Q_target === 0) {
                    y = 0;
                    area = 0;
                    perimetro = 0;
                    raio = 0;
                    Q = 0;
                } else {
                    let y_low = 0
                      , y_high = shape.max_y
                      , y_mid = 0;
                    let geom_high = shape.calc(y_high);
                    let Q_max = (geom_high.area * Math.pow(geom_high.area / geom_high.perimetro, 2 / 3) * Math.sqrt(slope)) / n;

                    if (Q_target > Q_max) {
                        throw new Error(`A vazão desejada (${Q_target.toFixed(3)} m³/s) supera a capacidade máxima do canal (${Q_max.toFixed(3)} m³/s) para esta altura`);
                    }

                    for (let i = 0; i < 50; i++) {
                        y_mid = (y_low + y_high) / 2;
                        let geom = shape.calc(y_mid);
                        let q_mid = (geom.area * Math.pow(geom.area / geom.perimetro, 2 / 3) * Math.sqrt(slope)) / n;
                        if (q_mid < Q_target)
                            y_low = y_mid;
                        else
                            y_high = y_mid;
                    }
                    y = y_mid;
                    let geom = shape.calc(y);
                    area = geom.area;
                    perimetro = geom.perimetro;
                    raio = area / perimetro;
                    Q = Q_target;
                    let y_input = document.getElementById('y_input');
                    if (y_input)
                        y_input.value = y.toFixed(3);
                }
                shape.extra.y = y;
            }

            let v = area > 0 ? Q / area : 0;
            vazaoEl.textContent = Q.toFixed(4);
            velocidadeEl.textContent = v.toFixed(3);
            areaEl.textContent = area.toFixed(4);
            perimetroEl.textContent = perimetro.toFixed(4);
            raioEl.textContent = raio.toFixed(4);

            animateValue(vazaoEl);
            animateValue(velocidadeEl);
            animateValue(areaEl);
            animateValue(perimetroEl);
            animateValue(raioEl);

            geometricInfoEl.innerHTML = `y = ${y.toFixed(3)} m · n = ${n.toFixed(4)} · S = ${slope.toFixed(5)} m/m · Área = ${area.toFixed(4)} m² · Perímetro = ${perimetro.toFixed(4)} m · Raio = ${raio.toFixed(4)} m`;

            updateDrawing(currentType, shape.extra);
        } catch (err) {
            errorMsgEl.style.display = 'block';
            errorMsgEl.textContent = '⚠ ' + err.message;
            svgContainer.innerHTML = `<div style="color:#ff6b6b;padding:2rem;text-align:center;">Erro: ${err.message}</div>`;
        }
    }

    if (channelGrid)
        channelGrid.querySelectorAll('.channel-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                channelGrid.querySelectorAll('.channel-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentType = btn.dataset.type;
                buildGeometryFields(currentType);
                calcularManning();
            }
            );
        }
        );
    const manningN = document.getElementById('manningN');
    if (manningN)
        manningN.addEventListener('input', calcularManning);
    const slopeType = document.getElementById('slopeType');
    if (slopeType)
        slopeType.addEventListener('change', calcularManning);
    const slopeValue = document.getElementById('slopeValue');
    if (slopeValue)
        slopeValue.addEventListener('input', calcularManning);

    buildGeometryFields('retangular');
    calcularManning();
}
)();

// ============================================================================
// MÓDULO 3: BUEIROS DNIT
// ============================================================================
(function initBueiros() {
    function initBueiroCircular() {
        const cotaMontante = document.getElementById('circCotaMontante')
          , cotaJusante = document.getElementById('circCotaJusante')
          , comprimento = document.getElementById('circComprimento')
          , slopeType = document.getElementById('circSlopeType')
          , slopeValue = document.getElementById('circSlopeValue')
          , diametroSelect = document.getElementById('circDiametro')
          , quantidade = document.getElementById('circQuantidade')
          , alturaAgua = document.getElementById('circAlturaAgua')
          , manningCustom = document.getElementById('circManningCustom')
          , errorMsg = document.getElementById('errorMsgCircular');
        const vazaoTotalEl = document.getElementById('circVazaoTotal')
          , vazaoUnitariaEl = document.getElementById('circVazaoUnitaria')
          , velocidadeEl = document.getElementById('circVelocidade')
          , areaMolhadaEl = document.getElementById('circAreaMolhada')
          , perimetroEl = document.getElementById('circPerimetro')
          , raioHidraulicoEl = document.getElementById('circRaioHidraulico')
          , declividadeEl = document.getElementById('circDeclividade')
          , numTubosEl = document.getElementById('circNumTubos')
          , svgContainer = document.getElementById('circSvgContainer')
          , infoBar = document.getElementById('circInfoBar');
        const manningGrid = document.getElementById('circManningGrid')
          , manningBtns = manningGrid.querySelectorAll('.manning-preset-btn');
        function syncManningPreset(value) {
            manningBtns.forEach(btn => {
                if (parseFloat(btn.dataset.n) === parseFloat(value))
                    btn.classList.add('active');
                else
                    btn.classList.remove('active');
            }
            );
            manningCustom.value = value;
        }
        manningBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                syncManningPreset(parseFloat(btn.dataset.n));
                calcular();
            }
            );
        }
        );
        manningCustom.addEventListener('input', () => {
            const val = parseFloat(manningCustom.value);
            if (!isNaN(val))
                syncManningPreset(val);
            calcular();
        }
        );
        function updateSlopeField() {
            if (slopeType.value === 'auto') {
                slopeValue.disabled = true;
                slopeValue.placeholder = 'calculado automaticamente';
                document.getElementById('circSlopeHint').textContent = 'Declividade calculada a partir das cotas';
            } else {
                slopeValue.disabled = false;
                slopeValue.placeholder = 'm/m';
                document.getElementById('circSlopeHint').textContent = 'Declividade inserida manualmente';
            }
            calcular();
        }
        slopeType.addEventListener('change', updateSlopeField);
        function getDeclividade() {
            if (slopeType.value === 'auto') {
                const mont = parseFloat(cotaMontante.value)
                  , jus = parseFloat(cotaJusante.value)
                  , L = parseFloat(comprimento.value);
                if (isNaN(mont) || isNaN(jus) || isNaN(L) || L <= 0)
                    return null;
                return Math.abs(mont - jus) / L;
            } else {
                const s = parseFloat(slopeValue.value);
                if (isNaN(s) || s <= 0)
                    return null;
                return s;
            }
        }
        function getManning() {
            return parseFloat(manningCustom.value);
        }
        function calcularParametrosCirculares(D, y) {
            if (y <= 0)
                return {
                    area: 0,
                    perimetro: 0,
                    raio: 0
                };
            if (y >= D) {
                const area = Math.PI * D * D / 4
                  , perimetro = Math.PI * D;
                return {
                    area,
                    perimetro,
                    raio: area / perimetro
                };
            }
            const theta = 2 * Math.acos(1 - 2 * y / D)
              , area = (D * D / 8) * (theta - Math.sin(theta))
              , perimetro = (D / 2) * theta
              , raio = area / perimetro;
            return {
                area,
                perimetro,
                raio
            };
        }
        function desenharBueiroCircular(D, y) {
            const W = 420
              , H = 280
              , marginL = 50
              , marginR = 110
              , marginT = 30
              , marginB = 45
              , drawW = W - marginL - marginR
              , drawH = H - marginT - marginB
              , maxR = Math.min(drawW, drawH) / 2
              , r = Math.min(maxR, 80)
              , cx = marginL + drawW / 2
              , cy = marginT + drawH / 2
              , fillFrac = Math.min(y / D, 1)
              , waterHeightPx = 2 * r * fillFrac
              , waterSurfaceY = cy + r - waterHeightPx;
            let waterPath = ''
              , surfaceLine = '';
            if (fillFrac >= 1)
                waterPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#waterGradCirc)"/>`;
            else if (fillFrac > 0) {
                waterPath = `<clipPath id="circBueiroClip"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><rect x="${cx - r}" y="${waterSurfaceY}" width="${2 * r}" height="${waterHeightPx + 2}" fill="url(#waterGradCirc)" clip-path="url(#circBueiroClip)"/>`;
                const d = r - waterHeightPx
                  , alpha = Math.acos(Math.min(1, Math.max(-1, d / r)))
                  , chordHalfX = r * Math.sin(alpha)
                  , chordY = cy + d;
                surfaceLine = `<line x1="${(cx - chordHalfX + 5).toFixed(2)}" y1="${chordY.toFixed(2)}" x2="${(cx + chordHalfX - 5).toFixed(2)}" y2="${chordY.toFixed(2)}" stroke="#fff" stroke-width="1.5" opacity="0.7" stroke-dasharray="5,3"/>`;
            }
            return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="waterGradCirc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17764a" stop-opacity="0.7"/><stop offset="100%" stop-color="#17764a" stop-opacity="0.4"/></linearGradient></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="#eef5ef" stroke="#78be44" stroke-width="2.5"/>${waterPath}${surfaceLine}<line x1="${cx + r + 22}" y1="${cy - r}" x2="${cx + r + 22}" y2="${cy + r}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${cx + r + 16}" y1="${cy - r}" x2="${cx + r + 28}" y2="${cy - r}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${cx + r + 16}" y1="${cy + r}" x2="${cx + r + 28}" y2="${cy + r}" stroke="#ff6b6b" stroke-width="1.5"/><text x="${cx + r + 32}" y="${cy + 4}" text-anchor="start" fill="#ff6b6b" font-size="11">D = ${D.toFixed(2)} m</text>${fillFrac > 0 ? `<line x1="${cx - r - 22}" y1="${cy + r}" x2="${cx - r - 22}" y2="${waterSurfaceY.toFixed(2)}" stroke="#78be44" stroke-width="1.5"/><line x1="${cx - r - 28}" y1="${cy + r}" x2="${cx - r - 16}" y2="${cy + r}" stroke="#78be44" stroke-width="1.5"/><line x1="${cx - r - 28}" y1="${waterSurfaceY.toFixed(2)}" x2="${cx - r - 16}" y2="${waterSurfaceY.toFixed(2)}" stroke="#78be44" stroke-width="1.5"/><text x="${cx - r - 32}" y="${(waterSurfaceY + (cy + r - waterSurfaceY) / 2).toFixed(2)}" text-anchor="end" fill="#78be44" font-size="11">y = ${y.toFixed(2)} m</text>` : `<text x="${cx - r - 32}" y="${cy + 4}" text-anchor="end" fill="#78be44" font-size="11">y = 0 m</text>`}<text x="${W / 2}" y="${H - 6}" text-anchor="middle" fill="#66796c" font-size="10">BUEIRO CIRCULAR - DNIT</text></svg>`;
        }
        function calcular() {
            errorMsg.style.display = 'none';
            try {
                const D = parseFloat(diametroSelect.value)
                  , n = getManning()
                  , S = getDeclividade()
                  , y = parseFloat(alturaAgua.value)
                  , qtd = parseInt(quantidade.value);
                if (isNaN(D) || D <= 0)
                    throw new Error("Diâmetro inválido");
                if (isNaN(n) || n <= 0)
                    throw new Error("Coeficiente de Manning inválido");
                if (S === null || S <= 0)
                    throw new Error("Declividade inválida");
                if (isNaN(y) || y <= 0)
                    throw new Error("Altura da lâmina d'água inválida");
                if (y > D)
                    throw new Error("Altura da lâmina não pode ser maior que o diâmetro");
                if (isNaN(qtd) || qtd < 1)
                    throw new Error("Quantidade de tubos inválida");
                const {area, perimetro, raio} = calcularParametrosCirculares(D, y);
                if (area <= 0)
                    throw new Error("Área molhada inválida");
                const vazaoUnitaria = (area * Math.pow(raio, 2 / 3) * Math.sqrt(S)) / n
                  , vazaoTotal = vazaoUnitaria * qtd
                  , velocidade = vazaoUnitaria / area;
                vazaoTotalEl.textContent = vazaoTotal.toFixed(4);
                vazaoUnitariaEl.textContent = vazaoUnitaria.toFixed(4);
                velocidadeEl.textContent = velocidade.toFixed(3);
                areaMolhadaEl.textContent = area.toFixed(4);
                perimetroEl.textContent = perimetro.toFixed(4);
                raioHidraulicoEl.textContent = raio.toFixed(4);
                declividadeEl.textContent = S.toFixed(5);
                numTubosEl.textContent = qtd;
                [vazaoTotalEl, vazaoUnitariaEl, velocidadeEl, areaMolhadaEl, perimetroEl, raioHidraulicoEl].forEach(el => {
                    if (el) {
                        el.classList.remove('updated');
                        void el.offsetWidth;
                        el.classList.add('updated');
                    }
                }
                );
                svgContainer.innerHTML = desenharBueiroCircular(D, y);
                infoBar.innerHTML = `📐 Bueiro Circular DNIT | D = ${D.toFixed(2)} m | n = ${n.toFixed(4)} | S = ${S.toFixed(5)} m/m | y/D = ${(y / D * 100).toFixed(1)}%<br>Q total = ${vazaoTotal.toFixed(4)} m³/s (${qtd} tubo(s) de ${vazaoUnitaria.toFixed(4)} m³/s cada) | v = ${velocidade.toFixed(3)} m/s`;
            } catch (err) {
                errorMsg.style.display = 'block';
                errorMsg.textContent = '⚠ ' + err.message;
                svgContainer.innerHTML = `<div style="color:#ff6b6b;padding:2rem;">Erro: ${err.message}</div>`;
            }
        }
        cotaMontante.addEventListener('input', () => {
            if (slopeType.value === 'auto')
                calcular();
        }
        );
        cotaJusante.addEventListener('input', () => {
            if (slopeType.value === 'auto')
                calcular();
        }
        );
        comprimento.addEventListener('input', () => {
            if (slopeType.value === 'auto')
                calcular();
        }
        );
        slopeValue.addEventListener('input', () => {
            if (slopeType.value === 'manual')
                calcular();
        }
        );
        diametroSelect.addEventListener('change', calcular);
        quantidade.addEventListener('input', calcular);
        alturaAgua.addEventListener('input', calcular);
        updateSlopeField();
        calcular();
    }

    function initBueiroCelular() {
        const cotaMontante = document.getElementById('cellCotaMontante')
          , cotaJusante = document.getElementById('cellCotaJusante')
          , comprimento = document.getElementById('cellComprimento')
          , slopeType = document.getElementById('cellSlopeType')
          , slopeValue = document.getElementById('cellSlopeValue')
          , largura = document.getElementById('cellLargura')
          , altura = document.getElementById('cellAltura')
          , quantidade = document.getElementById('cellQuantidade')
          , alturaAgua = document.getElementById('cellAlturaAgua')
          , manningCustom = document.getElementById('cellManningCustom')
          , errorMsg = document.getElementById('errorMsgCelular');
        const vazaoTotalEl = document.getElementById('cellVazaoTotal')
          , vazaoUnitariaEl = document.getElementById('cellVazaoUnitaria')
          , velocidadeEl = document.getElementById('cellVelocidade')
          , areaMolhadaEl = document.getElementById('cellAreaMolhada')
          , perimetroEl = document.getElementById('cellPerimetro')
          , raioHidraulicoEl = document.getElementById('cellRaioHidraulico')
          , declividadeEl = document.getElementById('cellDeclividade')
          , numCelulasEl = document.getElementById('cellNumCelulas')
          , svgContainer = document.getElementById('cellSvgContainer')
          , infoBar = document.getElementById('cellInfoBar');
        const manningGrid = document.getElementById('cellManningGrid')
          , manningBtns = manningGrid.querySelectorAll('.manning-preset-btn');
        function syncManningPreset(value) {
            manningBtns.forEach(btn => {
                if (parseFloat(btn.dataset.n) === parseFloat(value))
                    btn.classList.add('active');
                else
                    btn.classList.remove('active');
            }
            );
            manningCustom.value = value;
        }
        manningBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                syncManningPreset(parseFloat(btn.dataset.n));
                calcular();
            }
            );
        }
        );
        manningCustom.addEventListener('input', () => {
            const val = parseFloat(manningCustom.value);
            if (!isNaN(val))
                syncManningPreset(val);
            calcular();
        }
        );
        function updateSlopeField() {
            if (slopeType.value === 'auto') {
                slopeValue.disabled = true;
                slopeValue.placeholder = 'calculado automaticamente';
                document.getElementById('cellSlopeHint').textContent = 'Declividade calculada a partir das cotas';
            } else {
                slopeValue.disabled = false;
                slopeValue.placeholder = 'm/m';
                document.getElementById('cellSlopeHint').textContent = 'Declividade inserida manualmente';
            }
            calcular();
        }
        slopeType.addEventListener('change', updateSlopeField);
        function getDeclividade() {
            if (slopeType.value === 'auto') {
                const mont = parseFloat(cotaMontante.value)
                  , jus = parseFloat(cotaJusante.value)
                  , L = parseFloat(comprimento.value);
                if (isNaN(mont) || isNaN(jus) || isNaN(L) || L <= 0)
                    return null;
                return Math.abs(mont - jus) / L;
            } else {
                const s = parseFloat(slopeValue.value);
                if (isNaN(s) || s <= 0)
                    return null;
                return s;
            }
        }
        function getManning() {
            return parseFloat(manningCustom.value);
        }
        function desenharBueiroCelular(b, h, y) {
            const W = 420
              , H = 260
              , marginL = 20
              , marginR = 100
              , marginT = 20
              , marginB = 55
              , drawW = W - marginL - marginR
              , drawH = H - marginT - marginB
              , scale = Math.min(drawW / Math.max(b, 0.5), drawH / Math.max(h, 0.3))
              , w = b * scale
              , hTotal = h * scale
              , yAgua = y * scale
              , x0 = marginL + (drawW - w) / 2
              , yBase = H - marginB
              , yTop = yBase - hTotal
              , yAguaTop = yBase - yAgua;
            return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="waterGradCell" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17764a" stop-opacity="0.6"/><stop offset="100%" stop-color="#17764a" stop-opacity="0.3"/></linearGradient></defs><rect x="${x0 - 3}" y="${yTop - 3}" width="${w + 6}" height="${hTotal + 6}" fill="#eef5ef" stroke="#78be44" stroke-width="2" rx="2"/><rect x="${x0}" y="${yAguaTop}" width="${w}" height="${yAgua}" fill="url(#waterGradCell)"/><line x1="${x0 + 6}" y1="${yAguaTop}" x2="${x0 + w - 6}" y2="${yAguaTop}" stroke="#fff" stroke-width="1.5" opacity="0.7" stroke-dasharray="5,3"/><line x1="${x0}" y1="${yBase + 18}" x2="${x0 + w}" y2="${yBase + 18}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${x0}" y1="${yBase + 12}" x2="${x0}" y2="${yBase + 24}" stroke="#ff6b6b" stroke-width="1.5"/><line x1="${x0 + w}" y1="${yBase + 12}" x2="${x0 + w}" y2="${yBase + 24}" stroke="#ff6b6b" stroke-width="1.5"/><text x="${x0 + w / 2}" y="${yBase + 38}" text-anchor="middle" fill="#ff6b6b" font-size="11">b = ${b.toFixed(2)} m</text><line x1="${x0 + w + 20}" y1="${yTop}" x2="${x0 + w + 20}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><line x1="${x0 + w + 14}" y1="${yTop}" x2="${x0 + w + 26}" y2="${yTop}" stroke="#78be44" stroke-width="1.5"/><line x1="${x0 + w + 14}" y1="${yBase}" x2="${x0 + w + 26}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><text x="${x0 + w + 30}" y="${yTop + hTotal / 2 + 4}" text-anchor="start" fill="#78be44" font-size="11">h = ${h.toFixed(2)} m</text><line x1="${x0 - 22}" y1="${yBase}" x2="${x0 - 22}" y2="${yAguaTop}" stroke="#78be44" stroke-width="1.5"/><line x1="${x0 - 28}" y1="${yBase}" x2="${x0 - 16}" y2="${yBase}" stroke="#78be44" stroke-width="1.5"/><line x1="${x0 - 28}" y1="${yAguaTop}" x2="${x0 - 16}" y2="${yAguaTop}" stroke="#78be44" stroke-width="1.5"/><text x="${x0 - 32}" y="${(yAguaTop + (yBase - yAguaTop) / 2).toFixed(2)}" text-anchor="end" fill="#78be44" font-size="11">y = ${y.toFixed(2)} m</text><text x="${W / 2}" y="${H - 6}" text-anchor="middle" fill="#66796c" font-size="10">BUEIRO CELULAR - DNIT (Seção Retangular)</text></svg>`;
        }
        function calcular() {
            errorMsg.style.display = 'none';
            try {
                const b = parseFloat(largura.value)
                  , h = parseFloat(altura.value)
                  , n = getManning()
                  , S = getDeclividade()
                  , y = parseFloat(alturaAgua.value)
                  , qtd = parseInt(quantidade.value);
                if (isNaN(b) || b <= 0)
                    throw new Error("Largura inválida");
                if (isNaN(h) || h <= 0)
                    throw new Error("Altura inválida");
                if (isNaN(n) || n <= 0)
                    throw new Error("Coeficiente de Manning inválido");
                if (S === null || S <= 0)
                    throw new Error("Declividade inválida");
                if (isNaN(y) || y <= 0)
                    throw new Error("Altura da lâmina d'água inválida");
                if (y > h)
                    throw new Error("Altura da lâmina não pode ser maior que a altura da célula");
                if (isNaN(qtd) || qtd < 1)
                    throw new Error("Quantidade de células inválida");
                const area = b * y
                  , perimetro = b + 2 * y
                  , raio = area / perimetro;
                if (area <= 0)
                    throw new Error("Área molhada inválida");
                const vazaoUnitaria = (area * Math.pow(raio, 2 / 3) * Math.sqrt(S)) / n
                  , vazaoTotal = vazaoUnitaria * qtd
                  , velocidade = vazaoUnitaria / area;
                vazaoTotalEl.textContent = vazaoTotal.toFixed(4);
                vazaoUnitariaEl.textContent = vazaoUnitaria.toFixed(4);
                velocidadeEl.textContent = velocidade.toFixed(3);
                areaMolhadaEl.textContent = area.toFixed(4);
                perimetroEl.textContent = perimetro.toFixed(4);
                raioHidraulicoEl.textContent = raio.toFixed(4);
                declividadeEl.textContent = S.toFixed(5);
                numCelulasEl.textContent = qtd;
                [vazaoTotalEl, vazaoUnitariaEl, velocidadeEl, areaMolhadaEl, perimetroEl, raioHidraulicoEl].forEach(el => {
                    if (el) {
                        el.classList.remove('updated');
                        void el.offsetWidth;
                        el.classList.add('updated');
                    }
                }
                );
                svgContainer.innerHTML = desenharBueiroCelular(b, h, y);
                infoBar.innerHTML = `📐 Bueiro Celular DNIT | b = ${b.toFixed(2)} m | h = ${h.toFixed(2)} m | n = ${n.toFixed(4)} | S = ${S.toFixed(5)} m/m | y/h = ${(y / h * 100).toFixed(1)}%<br>Q total = ${vazaoTotal.toFixed(4)} m³/s (${qtd} célula(s) de ${vazaoUnitaria.toFixed(4)} m³/s cada) | v = ${velocidade.toFixed(3)} m/s`;
            } catch (err) {
                errorMsg.style.display = 'block';
                errorMsg.textContent = '⚠ ' + err.message;
                svgContainer.innerHTML = `<div style="color:#ff6b6b;padding:2rem;">Erro: ${err.message}</div>`;
            }
        }
        cotaMontante.addEventListener('input', () => {
            if (slopeType.value === 'auto')
                calcular();
        }
        );
        cotaJusante.addEventListener('input', () => {
            if (slopeType.value === 'auto')
                calcular();
        }
        );
        comprimento.addEventListener('input', () => {
            if (slopeType.value === 'auto')
                calcular();
        }
        );
        slopeValue.addEventListener('input', () => {
            if (slopeType.value === 'manual')
                calcular();
        }
        );
        largura.addEventListener('input', calcular);
        altura.addEventListener('input', calcular);
        quantidade.addEventListener('input', calcular);
        alturaAgua.addEventListener('input', calcular);
        updateSlopeField();
        calcular();
    }

    function initBueiroNavegacao() {
        const bueiroBtns = document.querySelectorAll('.bueiro-nav-btn')
          , circularPage = document.getElementById('bueiro-circular')
          , celularPage = document.getElementById('bueiro-celular');
        bueiroBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tipo = btn.dataset.bueiro;
                bueiroBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                if (tipo === 'circular') {
                    circularPage.classList.add('active-bueiro');
                    celularPage.classList.remove('active-bueiro');
                } else {
                    circularPage.classList.remove('active-bueiro');
                    celularPage.classList.add('active-bueiro');
                }
            }
            );
        }
        );
    }

    initBueiroCircular();
    initBueiroCelular();
    initBueiroNavegacao();
}
)();

// ============================================================================
// MODAL DE AJUDA E NAVEGAÇÃO
// ============================================================================
(function initHelpModal() {
    const helpBtn = document.getElementById('helpBtn')
      , modal = document.getElementById('helpModal')
      , closeBtn = document.getElementById('closeModalBtn');
    if (helpBtn && modal && closeBtn) {
        helpBtn.addEventListener('click', () => modal.classList.add('active'));
        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
        modal.addEventListener('click', (e) => {
            if (e.target === modal)
                modal.classList.remove('active');
        }
        );
    }
}
)();

document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const pageId = btn.dataset.page;
        document.querySelectorAll('.page').forEach(page => page.classList.remove('active-page'));
        document.getElementById(`page-${pageId}`).classList.add('active-page');
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    }
    );
}
);

const style = document.createElement('style');
style.textContent = `.bueiro-subpage { display: none; } .bueiro-subpage.active-bueiro { display: block; } .active-bueiro { display: block; }`;
document.head.appendChild(style);


// Integração visual do módulo Rio Preto
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    document.getElementById('helpModal')?.classList.remove('active');
  }
});


// Logo branca do relatório incorporada diretamente no JavaScript.
// O PNG mantém transparência; os pixels totalmente transparentes usam a cor
// do cabeçalho como matte de segurança para leitores PDF que ignoram o canal alfa.
const REPORT_LOGO_WHITE_PNG = 'data:image/png;base64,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';

// ============================================================================
// RELATÓRIO PDF - MÉTODO RACIONAL
// ============================================================================
(function initRelatorioPdfRacional() {
    const exportBtn = document.getElementById('exportarRacionalPdfBtn');
    if (!exportBtn) return;

    const GREEN = [14, 78, 53];
    const LIGHT_GREEN = [231, 241, 234];
    const MID_GREEN = [120, 190, 68];
    const DARK = [33, 49, 39];
    const MUTED = [93, 113, 100];
    const BORDER = [194, 211, 200];

    const getInputNumber = (id) => {
        const value = Number.parseFloat(document.getElementById(id)?.value);
        return Number.isFinite(value) ? value : NaN;
    };

    const getResultNumber = (id) => {
        const raw = document.getElementById(id)?.textContent?.trim().replace(',', '.');
        const value = Number.parseFloat(raw);
        return Number.isFinite(value) ? value : NaN;
    };

    const formatNumber = (value, decimals = 3) => {
        if (!Number.isFinite(value)) return '-';
        return new Intl.NumberFormat('pt-BR', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(value);
    };

    const formatFlexible = (value, maxDecimals = 4) => {
        if (!Number.isFinite(value)) return '-';
        return new Intl.NumberFormat('pt-BR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: maxDecimals
        }).format(value);
    };

    const cleanLabel = (text) => String(text || '')
        .replace(/[🌧️📐✏️🌲🏡🏘️🏢🌆]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();

    const selectedText = (id) => {
        const select = document.getElementById(id);
        return cleanLabel(select?.options?.[select.selectedIndex]?.textContent || '');
    };

    function collectReportData() {
        const areaOriginal = getInputNumber('areaValor');
        const areaUnit = document.getElementById('areaUnidade')?.value || 'km2';
        const areaKm2 = getResultNumber('areaKm2Valor');
        const lengthM = getInputNumber('talvegue');
        const upstream = getInputNumber('cotaMontante');
        const downstream = getInputNumber('cotaJusante');
        const returnPeriod = getInputNumber('tempoRetorno');
        const runoff = getResultNumber('runoffValor');
        const intensity = getResultNumber('intensidadeValor');
        const slope = getResultNumber('declividadeValor');
        const concentrationTime = getResultNumber('tcValor');
        const flow = getResultNumber('qRacionalValor');
        const heightDifference = Math.abs(upstream - downstream);
        const tcMethod = document.getElementById('tcMetodo')?.value || 'auto';
        const idfMode = document.getElementById('idfEquacao')?.value || 'brasilia';

        const idf = idfMode === 'custom'
            ? {
                source: 'Equação personalizada / regionalizada',
                K: getInputNumber('idfK'),
                a: getInputNumber('idfA'),
                b: getInputNumber('idfB'),
                c: getInputNumber('idfC')
            }
            : {
                source: 'Brasília-DF - Concremat/GDF (2009)',
                K: 1574.7,
                a: 0.207,
                b: 11,
                c: 0.884
            };

        return {
            areaOriginal,
            areaUnit,
            areaKm2,
            lengthM,
            lengthKm: lengthM / 1000,
            upstream,
            downstream,
            returnPeriod,
            runoff,
            runoffCategory: selectedText('runoffPreset'),
            intensity,
            slope,
            concentrationTime,
            flow,
            heightDifference,
            tcMethod,
            tcMethodLabel: tcMethod === 'manual' ? 'Valor informado pelo usuário' : 'Equação de Kirpich',
            idf
        };
    }

    function validateData(data) {
        const required = [
            data.areaKm2,
            data.lengthM,
            data.upstream,
            data.downstream,
            data.returnPeriod,
            data.runoff,
            data.intensity,
            data.slope,
            data.concentrationTime,
            data.flow
        ];
        return required.every(Number.isFinite) && data.areaKm2 > 0 && data.lengthM > 0 && data.flow >= 0;
    }

    function addSectionTitle(doc, title, y) {
        doc.setFillColor(...LIGHT_GREEN);
        doc.roundedRect(14, y - 5, 182, 9, 2, 2, 'F');
        doc.setTextColor(...GREEN);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text(title, 18, y + 1);
        return y + 7;
    }

    function addPageHeader(doc, subtitle = 'Relatório de Cálculo Hidrológico') {
        doc.setFillColor(...GREEN);
        doc.rect(0, 0, 210, 24, 'F');

        try {
            // A imagem é incorporada como Data URL para funcionar também em file://,
            // sem depender do tempo de carregamento do elemento <img>.
            doc.addImage(REPORT_LOGO_WHITE_PNG, 'PNG', 13, 6.8, 48, 10.2);
        } catch (error) {
            console.error('Não foi possível inserir a logomarca no relatório:', error);
        }

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text('RIO PRETO AMBIENTAL E CONSTRUÇÕES', 68, 10.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text(subtitle, 68, 16.5);
    }

    function addPageFooter(doc) {
        const pages = doc.getNumberOfPages();
        for (let page = 1; page <= pages; page++) {
            doc.setPage(page);
            doc.setDrawColor(...BORDER);
            doc.line(14, 286, 196, 286);
            doc.setTextColor(...MUTED);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.text('Ferramenta auxiliar para estudos e pré-dimensionamentos. Validação pelo responsável técnico é obrigatória.', 14, 291);
            doc.text(`Página ${page} de ${pages}`, 196, 291, { align: 'right' });
        }
    }

    function addParagraph(doc, text, x, y, width = 182, lineHeight = 4.5) {
        const lines = doc.splitTextToSize(text, width);
        doc.text(lines, x, y);
        return y + (lines.length * lineHeight);
    }

    function ensureSpace(doc, y, required = 28, headerSubtitle) {
        if (y + required <= 278) return y;
        doc.addPage();
        addPageHeader(doc, headerSubtitle);
        return 32;
    }

    async function exportPdf(data) {
        if (!window.jspdf?.jsPDF) {
            throw new Error('A biblioteca de geração de PDF não foi carregada. Verifique sua conexão com a internet.');
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
            compress: true
        });

        if (typeof doc.autoTable !== 'function') {
            throw new Error('O componente de tabelas do PDF não foi carregado. Atualize a página e tente novamente.');
        }

        addPageHeader(doc, 'Relatório de Cálculo Hidrológico - Método Racional');

        let y = 33;
        doc.setTextColor(...DARK);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('MEMÓRIA DE CÁLCULO DA VAZÃO DE PROJETO', 14, y);
        y += 7;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...MUTED);
        const generatedAt = new Intl.DateTimeFormat('pt-BR', {
            dateStyle: 'long',
            timeStyle: 'short'
        }).format(new Date());
        doc.text(`Documento gerado automaticamente em ${generatedAt}.`, 14, y);
        y += 9;

        y = addSectionTitle(doc, '1. IDENTIFICAÇÃO DO CÁLCULO', y);
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Item', 'Informação']],
            body: [
                ['Método hidrológico', 'Método Racional'],
                ['Equação IDF', data.idf.source],
                ['Tempo de concentração', data.tcMethodLabel],
                ['Finalidade', 'Estimativa preliminar da vazão de pico para a bacia informada']
            ],
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 8.3, cellPadding: 2.1, textColor: DARK },
            headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
            columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } }
        });
        y = doc.lastAutoTable.finalY + 9;

        y = addSectionTitle(doc, '2. DADOS DE ENTRADA', y);
        const areaOriginalUnit = data.areaUnit === 'm2' ? 'm2' : 'km2';
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Parâmetro', 'Símbolo', 'Valor informado', 'Unidade']],
            body: [
                ['Área da bacia', 'A', formatFlexible(data.areaOriginal), areaOriginalUnit],
                ['Área convertida', 'A', formatNumber(data.areaKm2, 4), 'km2'],
                ['Comprimento do talvegue', 'L', formatNumber(data.lengthM, 2), 'm'],
                ['Cota de montante', 'Zm', formatNumber(data.upstream, 2), 'm'],
                ['Cota de jusante', 'Zj', formatNumber(data.downstream, 2), 'm'],
                ['Desnível geométrico', 'H', formatNumber(data.heightDifference, 2), 'm'],
                ['Tempo de retorno', 'T', formatNumber(data.returnPeriod, 1), 'anos'],
                ['Coeficiente de escoamento', 'C', formatNumber(data.runoff, 3), 'adimensional'],
                ['Classificação de superfície', '-', data.runoffCategory || 'Personalizado', '-']
            ],
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, textColor: DARK },
            headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [247, 250, 247] },
            columnStyles: {
                0: { cellWidth: 63 },
                1: { cellWidth: 20, halign: 'center' },
                2: { cellWidth: 66 },
                3: { cellWidth: 33, halign: 'center' }
            }
        });
        y = doc.lastAutoTable.finalY + 9;

        y = ensureSpace(doc, y, 68, 'Relatório de Cálculo Hidrológico - Memória de Cálculo');
        y = addSectionTitle(doc, '3. MEMÓRIA DE CÁLCULO', y);
        doc.setTextColor(...DARK);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.text('3.1 Declividade média da bacia', 14, y);
        y += 5;
        doc.setFont('courier', 'normal');
        doc.setFontSize(8.5);
        y = addParagraph(
            doc,
            `S = |Zm - Zj| / L = |${formatNumber(data.upstream, 2)} - ${formatNumber(data.downstream, 2)}| / ${formatNumber(data.lengthM, 2)} = ${formatNumber(data.slope, 5)} m/m (${formatNumber(data.slope * 100, 3)}%)`,
            18,
            y,
            174,
            4
        ) + 3;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.text('3.2 Tempo de concentração', 14, y);
        y += 5;
        doc.setFont('courier', 'normal');
        doc.setFontSize(8.5);
        if (data.tcMethod === 'manual') {
            y = addParagraph(
                doc,
                `tc = ${formatNumber(data.concentrationTime, 1)} min (valor informado manualmente pelo usuário).`,
                18,
                y,
                174,
                4
            ) + 3;
        } else {
            y = addParagraph(
                doc,
                `tc = 57 x (L_km^3 / H)^0,385 = 57 x (${formatNumber(data.lengthKm, 4)}^3 / ${formatNumber(data.heightDifference, 2)})^0,385 = ${formatNumber(data.concentrationTime, 1)} min`,
                18,
                y,
                174,
                4
            ) + 3;
        }

        y = ensureSpace(doc, y, 55, 'Relatório de Cálculo Hidrológico - Memória de Cálculo');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.text('3.3 Intensidade de chuva pela equação IDF', 14, y);
        y += 5;
        doc.setFont('courier', 'normal');
        doc.setFontSize(8.5);
        y = addParagraph(
            doc,
            `I = K x T^a / (tc + b)^c = ${formatNumber(data.idf.K, 3)} x ${formatNumber(data.returnPeriod, 2)}^${formatNumber(data.idf.a, 3)} / (${formatNumber(data.concentrationTime, 1)} + ${formatNumber(data.idf.b, 3)})^${formatNumber(data.idf.c, 3)} = ${formatNumber(data.intensity, 2)} mm/h`,
            18,
            y,
            174,
            4
        ) + 3;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.text('3.4 Vazão de projeto pelo Método Racional', 14, y);
        y += 5;
        doc.setFont('courier', 'normal');
        doc.setFontSize(8.5);
        y = addParagraph(
            doc,
            `Q = (C x I x A) / 3,6 = (${formatNumber(data.runoff, 3)} x ${formatNumber(data.intensity, 2)} x ${formatNumber(data.areaKm2, 4)}) / 3,6 = ${formatNumber(data.flow, 3)} m3/s`,
            18,
            y,
            174,
            4
        ) + 6;

        y = ensureSpace(doc, y, 52, 'Relatório de Cálculo Hidrológico - Resultados');
        y = addSectionTitle(doc, '4. RESULTADOS CONSOLIDADOS', y);
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Resultado', 'Valor', 'Unidade']],
            body: [
                ['Vazão de projeto', formatNumber(data.flow, 3), 'm3/s'],
                ['Intensidade de chuva', formatNumber(data.intensity, 2), 'mm/h'],
                ['Tempo de concentração', formatNumber(data.concentrationTime, 1), 'min'],
                ['Declividade média', formatNumber(data.slope, 5), 'm/m'],
                ['Área considerada', formatNumber(data.areaKm2, 4), 'km2'],
                ['Coeficiente de escoamento', formatNumber(data.runoff, 3), 'adimensional']
            ],
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 8.3, cellPadding: 2, textColor: DARK },
            headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 95 },
                1: { cellWidth: 50, halign: 'right', fontStyle: 'bold', textColor: GREEN },
                2: { cellWidth: 37, halign: 'center' }
            }
        });

        // Segunda página: parâmetros, gráfico e conclusão.
        doc.addPage();
        addPageHeader(doc, 'Relatório de Cálculo Hidrológico - Parâmetros e Gráfico');
        y = 34;

        y = addSectionTitle(doc, '5. PARÂMETROS DA EQUAÇÃO IDF', y);
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Parâmetro', 'Valor', 'Descrição']],
            body: [
                ['K', formatNumber(data.idf.K, 3), 'Coeficiente multiplicativo da equação IDF'],
                ['a', formatNumber(data.idf.a, 3), 'Expoente associado ao tempo de retorno'],
                ['b', formatNumber(data.idf.b, 3), 'Constante adicionada à duração / tempo de concentração'],
                ['c', formatNumber(data.idf.c, 3), 'Expoente do denominador'],
                ['T', formatNumber(data.returnPeriod, 1), 'Tempo de retorno adotado, em anos'],
                ['tc', formatNumber(data.concentrationTime, 1), 'Tempo de concentração adotado, em minutos']
            ],
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 8, cellPadding: 2, textColor: DARK },
            headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
                1: { cellWidth: 38, halign: 'right' },
                2: { cellWidth: 116 }
            }
        });
        y = doc.lastAutoTable.finalY + 9;

        y = addSectionTitle(doc, '6. TABELA DE REFERÊNCIA DOS PRINCIPAIS PARÂMETROS', y);
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Grandeza', 'Símbolo', 'Unidade', 'Aplicação no cálculo']],
            body: [
                ['Área de contribuição', 'A', 'km2', 'Área total da bacia que contribui para o ponto de análise'],
                ['Coeficiente de escoamento', 'C', '-', 'Representa a parcela da chuva transformada em escoamento superficial'],
                ['Intensidade de precipitação', 'I', 'mm/h', 'Intensidade obtida pela equação IDF para T e tc adotados'],
                ['Tempo de retorno', 'T', 'anos', 'Período médio associado à recorrência do evento de projeto'],
                ['Tempo de concentração', 'tc', 'min', 'Tempo necessário para a contribuição hidrológica alcançar o exutório'],
                ['Vazão de pico', 'Q', 'm3/s', 'Resultado do Método Racional']
            ],
            margin: { left: 14, right: 14 },
            styles: { font: 'helvetica', fontSize: 7.7, cellPadding: 1.8, textColor: DARK },
            headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [247, 250, 247] },
            columnStyles: {
                0: { cellWidth: 45 },
                1: { cellWidth: 22, halign: 'center' },
                2: { cellWidth: 25, halign: 'center' },
                3: { cellWidth: 90 }
            }
        });
        y = doc.lastAutoTable.finalY + 10;

        const chart = document.getElementById('idfChart');
        if (chart) {
            try {
                const chartImage = chart.toDataURL('image/png', 1.0);
                y = ensureSpace(doc, y, 92, 'Relatório de Cálculo Hidrológico - Curvas IDF');
                y = addSectionTitle(doc, '7. CURVAS IDF', y);
                doc.setDrawColor(...BORDER);
                doc.setFillColor(250, 252, 250);
                doc.roundedRect(14, y, 182, 88, 2, 2, 'FD');
                doc.addImage(chartImage, 'PNG', 19, y + 4, 172, 80);
                y += 96;
            } catch (error) {
                // Se o canvas não estiver disponível, o restante do relatório é preservado.
            }
        }

        y = ensureSpace(doc, y, 62, 'Relatório de Cálculo Hidrológico - Conclusão');
        y = addSectionTitle(doc, '8. CONCLUSÃO E OBSERVAÇÕES', y);
        doc.setTextColor(...DARK);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        y = addParagraph(
            doc,
            `Para os parâmetros informados, a vazão de projeto estimada pelo Método Racional é de ${formatNumber(data.flow, 3)} m3/s. O resultado está associado à equação IDF "${data.idf.source}", ao tempo de retorno de ${formatNumber(data.returnPeriod, 1)} anos, ao coeficiente de escoamento C = ${formatNumber(data.runoff, 3)} e ao tempo de concentração de ${formatNumber(data.concentrationTime, 1)} minutos.`,
            14,
            y,
            182,
            4.5
        ) + 5;

        doc.setFillColor(255, 248, 225);
        doc.setDrawColor(230, 190, 85);
        const noticeText = 'IMPORTANTE: este relatório é uma memória de cálculo automatizada para apoio a estudos e pré-dimensionamentos. Os dados de entrada, hipóteses, equações, critérios de projeto e resultados devem ser verificados e validados por profissional legalmente habilitado antes de qualquer aplicação em projeto, orçamento, contratação ou execução de obra.';
        const noticeLines = doc.splitTextToSize(noticeText, 172);
        const noticeHeight = Math.max(25, 10 + noticeLines.length * 4.2);
        doc.roundedRect(14, y, 182, noticeHeight, 2, 2, 'FD');
        doc.setTextColor(100, 72, 14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.3);
        doc.text(noticeLines, 19, y + 7);

        addPageFooter(doc);

        const now = new Date();
        const pad = (value) => String(value).padStart(2, '0');
        const fileName = `relatorio-hidrologico-rio-preto-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.pdf`;
        doc.save(fileName);
    }

    exportBtn.addEventListener('click', async () => {
        const originalText = exportBtn.innerHTML;
        exportBtn.disabled = true;
        exportBtn.classList.add('is-exporting');
        exportBtn.textContent = 'Gerando relatório em PDF...';

        try {
            // Os resultados já são mantidos atualizados automaticamente pelos campos da página.
            const errorBox = document.getElementById('errorMsgRacional');
            if (errorBox && getComputedStyle(errorBox).display !== 'none' && errorBox.textContent.trim()) {
                throw new Error(errorBox.textContent.replace(/^⚠\s*/, ''));
            }

            const data = collectReportData();
            if (!validateData(data)) {
                throw new Error('Preencha parâmetros válidos antes de exportar o relatório.');
            }

            await exportPdf(data);
        } catch (error) {
            window.alert(`Não foi possível gerar o relatório PDF.\n\n${error.message}`);
        } finally {
            exportBtn.disabled = false;
            exportBtn.classList.remove('is-exporting');
            exportBtn.innerHTML = originalText;
        }
    });
})();

// ============================================================================
// RELATÓRIOS PDF - CANAIS E BUEIROS
// ============================================================================
(function initRelatoriosPdfComplementares() {
    const GREEN = [14, 78, 53];
    const LIGHT_GREEN = [231, 241, 234];
    const DARK = [33, 49, 39];
    const MUTED = [93, 113, 100];
    const BORDER = [194, 211, 200];

    const inputNumber = (id) => {
        const value = Number.parseFloat(document.getElementById(id)?.value);
        return Number.isFinite(value) ? value : NaN;
    };

    const resultNumber = (id) => {
        const raw = document.getElementById(id)?.textContent?.trim().replace(',', '.');
        const value = Number.parseFloat(raw);
        return Number.isFinite(value) ? value : NaN;
    };

    const fmt = (value, decimals = 3) => {
        if (!Number.isFinite(value)) return '-';
        return new Intl.NumberFormat('pt-BR', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(value);
    };

    const cleanText = (text) => String(text || '')
        .replace(/[📄📐📊🔄🧱🏗️🏭〽️○△▭⬠]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();

    const selectedText = (id) => {
        const select = document.getElementById(id);
        return cleanText(select?.options?.[select.selectedIndex]?.textContent || '');
    };

    function addHeader(doc, subtitle) {
        doc.setFillColor(...GREEN);
        doc.rect(0, 0, 210, 24, 'F');

        try {
            doc.addImage(REPORT_LOGO_WHITE_PNG, 'PNG', 13, 6.8, 48, 10.2);
        } catch (error) {
            console.error('Não foi possível inserir a logomarca no relatório:', error);
        }

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text('RIO PRETO AMBIENTAL E CONSTRUÇÕES', 68, 10.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text(subtitle, 68, 16.5);
    }

    function addFooter(doc) {
        const totalPages = doc.getNumberOfPages();
        for (let page = 1; page <= totalPages; page++) {
            doc.setPage(page);
            doc.setDrawColor(...BORDER);
            doc.line(14, 286, 196, 286);
            doc.setTextColor(...MUTED);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.text('Ferramenta auxiliar para estudos e pré-dimensionamentos. Validação pelo responsável técnico é obrigatória.', 14, 291);
            doc.text(`Página ${page} de ${totalPages}`, 196, 291, { align: 'right' });
        }
    }

    function addSectionTitle(doc, title, y) {
        doc.setFillColor(...LIGHT_GREEN);
        doc.roundedRect(14, y - 5, 182, 9, 2, 2, 'F');
        doc.setTextColor(...GREEN);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text(title, 18, y + 1);
        return y + 7;
    }

    function ensureSpace(doc, y, required, subtitle) {
        if (y + required <= 278) return y;
        doc.addPage();
        addHeader(doc, subtitle);
        return 33;
    }

    function addParagraph(doc, text, y, options = {}) {
        const x = options.x || 14;
        const width = options.width || 182;
        const lineHeight = options.lineHeight || 4.5;
        doc.setTextColor(...DARK);
        doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
        doc.setFontSize(options.fontSize || 9);
        const lines = doc.splitTextToSize(text, width);
        doc.text(lines, x, y);
        return y + lines.length * lineHeight;
    }

    function table(doc, y, head, body, widths) {
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [head],
            body,
            margin: { left: 14, right: 14 },
            styles: {
                font: 'helvetica',
                fontSize: 8.2,
                cellPadding: 2,
                textColor: DARK,
                overflow: 'linebreak'
            },
            headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [247, 250, 247] },
            columnStyles: widths.reduce((acc, width, index) => {
                acc[index] = { cellWidth: width };
                return acc;
            }, {})
        });
        return doc.lastAutoTable.finalY + 8;
    }

    async function svgToPng(containerId) {
        const container = document.getElementById(containerId);
        const svg = container?.querySelector('svg');
        if (!svg) return null;

        const clone = svg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const serialized = new XMLSerializer().serializeToString(clone);
        const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        try {
            const image = await new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = url;
            });
            const canvas = document.createElement('canvas');
            canvas.width = 1100;
            canvas.height = 650;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / image.width, canvas.height / image.height) * 0.92;
            const width = image.width * scale;
            const height = image.height * scale;
            ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
            return canvas.toDataURL('image/png', 1.0);
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    async function generateReport(config) {
        if (!window.jspdf?.jsPDF) {
            throw new Error('A biblioteca de geração de PDF não foi carregada. Verifique sua conexão com a internet.');
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
        if (typeof doc.autoTable !== 'function') {
            throw new Error('O componente de tabelas do PDF não foi carregado. Atualize a página e tente novamente.');
        }

        const subtitle = `Relatório de Cálculo - ${config.title}`;
        addHeader(doc, subtitle);
        let y = 34;

        y = addSectionTitle(doc, `1. ${config.title.toUpperCase()}`, y);
        y = addParagraph(doc, config.description, y) + 3;
        const generatedAt = new Intl.DateTimeFormat('pt-BR', {
            dateStyle: 'short',
            timeStyle: 'short'
        }).format(new Date());
        y = addParagraph(doc, `Data e hora da emissão: ${generatedAt}`, y, { fontSize: 8.2 }) + 4;

        y = addSectionTitle(doc, '2. DADOS DE ENTRADA E PARÂMETROS', y);
        y = table(doc, y, ['Parâmetro', 'Valor', 'Unidade / condição'], config.inputs, [82, 48, 52]);

        y = ensureSpace(doc, y, 55, subtitle);
        y = addSectionTitle(doc, '3. MEMÓRIA DE CÁLCULO', y);
        for (let index = 0; index < config.memory.length; index++) {
            y = ensureSpace(doc, y, 18, subtitle);
            doc.setTextColor(...DARK);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.text(`3.${index + 1} ${config.memory[index].title}`, 14, y);
            y += 5;
            doc.setFont('courier', 'normal');
            doc.setFontSize(8.2);
            const lines = doc.splitTextToSize(config.memory[index].text, 176);
            doc.text(lines, 18, y);
            y += lines.length * 4 + 4;
        }

        y = ensureSpace(doc, y, 55, subtitle);
        y = addSectionTitle(doc, '4. RESULTADOS CONSOLIDADOS', y);
        y = table(doc, y, ['Resultado', 'Valor', 'Unidade'], config.results, [92, 48, 42]);

        const diagram = await svgToPng(config.diagramId).catch(() => null);
        if (diagram) {
            y = ensureSpace(doc, y, 105, subtitle);
            y = addSectionTitle(doc, '5. REPRESENTAÇÃO DA SEÇÃO', y);
            doc.setDrawColor(...BORDER);
            doc.setFillColor(250, 252, 250);
            doc.roundedRect(14, y, 182, 92, 2, 2, 'FD');
            doc.addImage(diagram, 'PNG', 22, y + 5, 166, 82, undefined, 'FAST');
            y += 101;
        }

        y = ensureSpace(doc, y, 58, subtitle);
        y = addSectionTitle(doc, diagram ? '6. CONCLUSÃO E OBSERVAÇÕES' : '5. CONCLUSÃO E OBSERVAÇÕES', y);
        y = addParagraph(doc, config.conclusion, y) + 5;

        const notice = 'IMPORTANTE: este relatório é uma memória de cálculo automatizada para apoio a estudos e pré-dimensionamentos. Os dados de entrada, hipóteses, equações, critérios de projeto e resultados devem ser verificados e validados por profissional legalmente habilitado antes de qualquer aplicação em projeto, orçamento, contratação ou execução de obra.';
        const noticeLines = doc.splitTextToSize(notice, 172);
        const noticeHeight = Math.max(27, 10 + noticeLines.length * 4.2);
        y = ensureSpace(doc, y, noticeHeight + 4, subtitle);
        doc.setFillColor(255, 248, 225);
        doc.setDrawColor(230, 190, 85);
        doc.roundedRect(14, y, 182, noticeHeight, 2, 2, 'FD');
        doc.setTextColor(100, 72, 14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.3);
        doc.text(noticeLines, 19, y + 7);

        addFooter(doc);
        const now = new Date();
        const pad = (value) => String(value).padStart(2, '0');
        const fileName = `${config.filePrefix}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.pdf`;
        doc.save(fileName);
    }

    function bindButton(buttonId, collectConfig) {
        const button = document.getElementById(buttonId);
        if (!button) return;
        button.addEventListener('click', async () => {
            const original = button.innerHTML;
            button.disabled = true;
            button.classList.add('is-exporting');
            button.textContent = 'Gerando relatório em PDF...';
            try {
                const config = collectConfig();
                await generateReport(config);
            } catch (error) {
                window.alert(`Não foi possível gerar o relatório PDF.\n\n${error.message}`);
            } finally {
                button.disabled = false;
                button.classList.remove('is-exporting');
                button.innerHTML = original;
            }
        });
    }

    bindButton('exportarManningPdfBtn', () => {
        const activeType = document.querySelector('#channelGrid .channel-btn.active')?.dataset.type || 'retangular';
        const typeLabels = {
            retangular: 'Canal retangular',
            triangular: 'Canal triangular',
            trapezoidal: 'Canal trapezoidal',
            circular: 'Canal circular'
        };
        const n = inputNumber('manningN');
        const slopeRaw = inputNumber('slopeValue');
        const slope = document.getElementById('slopeType')?.value === 'percent' ? slopeRaw / 100 : slopeRaw;
        const mode = document.getElementById('calcModeManning')?.value || 'q';
        const y = inputNumber('y_input');
        const flow = resultNumber('vazaoValor');
        const velocity = resultNumber('velocidadeValor');
        const area = resultNumber('areaMolhadaValor');
        const perimeter = resultNumber('perimetroValor');
        const radius = resultNumber('raioHidraulico');

        if (![n, slope, y, flow, velocity, area, perimeter, radius].every(Number.isFinite)) {
            throw new Error('Preencha parâmetros válidos no cálculo do canal antes de exportar.');
        }

        const inputs = [
            ['Tipo de seção', typeLabels[activeType], '-'],
            ['Modo de cálculo', mode === 'q' ? 'Vazão a partir da lâmina' : 'Lâmina a partir da vazão', '-'],
            ['Coeficiente de Manning', fmt(n, 4), 'adimensional'],
            ['Declividade longitudinal', fmt(slope, 5), 'm/m'],
            ['Lâmina d\'água calculada/adotada', fmt(y, 3), 'm']
        ];

        let geometryFormula = '';
        if (activeType === 'retangular') {
            const b = inputNumber('b_input');
            const h = inputNumber('h_input');
            inputs.push(['Largura do canal (b)', fmt(b, 3), 'm'], ['Altura total (H)', fmt(h, 3), 'm']);
            geometryFormula = `A = b x y = ${fmt(b, 3)} x ${fmt(y, 3)} = ${fmt(area, 4)} m2; P = b + 2y = ${fmt(b, 3)} + 2 x ${fmt(y, 3)} = ${fmt(perimeter, 4)} m.`;
        } else if (activeType === 'triangular') {
            const top = inputNumber('t_input');
            const h = inputNumber('h_input');
            const z = top / (2 * h);
            inputs.push(['Largura do topo (T)', fmt(top, 3), 'm'], ['Altura total (H)', fmt(h, 3), 'm'], ['Talude lateral (z)', fmt(z, 4), 'H:V']);
            geometryFormula = `z = T/(2H) = ${fmt(z, 4)}; A = z x y2 = ${fmt(area, 4)} m2; P = 2y x sqrt(1 + z2) = ${fmt(perimeter, 4)} m.`;
        } else if (activeType === 'trapezoidal') {
            const b = inputNumber('b_input');
            const top = inputNumber('t_input');
            const h = inputNumber('h_input');
            const z = (top - b) / (2 * h);
            inputs.push(['Largura do fundo (b)', fmt(b, 3), 'm'], ['Largura do topo (T)', fmt(top, 3), 'm'], ['Altura total (H)', fmt(h, 3), 'm'], ['Talude lateral (z)', fmt(z, 4), 'H:V']);
            geometryFormula = `z = (T - b)/(2H) = ${fmt(z, 4)}; A = (b + z x y) x y = ${fmt(area, 4)} m2; P = b + 2y x sqrt(1 + z2) = ${fmt(perimeter, 4)} m.`;
        } else {
            const diameter = inputNumber('d_input');
            const theta = y >= diameter ? 2 * Math.PI : 2 * Math.acos(Math.max(-1, Math.min(1, 1 - 2 * y / diameter)));
            inputs.push(['Diâmetro (D)', fmt(diameter, 3), 'm'], ['Ângulo molhado (theta)', fmt(theta, 4), 'rad']);
            geometryFormula = `theta = 2 x arccos(1 - 2y/D) = ${fmt(theta, 4)} rad; A = D2/8 x (theta - sen(theta)) = ${fmt(area, 4)} m2; P = D x theta/2 = ${fmt(perimeter, 4)} m.`;
        }

        if (mode === 'y') {
            inputs.push(['Vazão de projeto informada', fmt(inputNumber('q_input'), 4), 'm3/s']);
        }

        return {
            title: `Cálculo hidráulico - ${typeLabels[activeType]}`,
            description: 'Dimensionamento hidráulico de canal em regime uniforme pela equação de Manning, com atualização automática dos resultados.',
            filePrefix: 'relatorio-canal-rio-preto',
            diagramId: 'svgContainer',
            inputs,
            memory: [
                { title: 'Geometria da seção molhada', text: geometryFormula },
                { title: 'Raio hidráulico', text: `R = A / P = ${fmt(area, 4)} / ${fmt(perimeter, 4)} = ${fmt(radius, 4)} m.` },
                { title: 'Equação de Manning', text: `Q = (A x R^(2/3) x sqrt(S)) / n = (${fmt(area, 4)} x ${fmt(radius, 4)}^(2/3) x sqrt(${fmt(slope, 5)})) / ${fmt(n, 4)} = ${fmt(flow, 4)} m3/s.` },
                { title: 'Velocidade média', text: `V = Q / A = ${fmt(flow, 4)} / ${fmt(area, 4)} = ${fmt(velocity, 3)} m/s.${mode === 'y' ? ' A lâmina foi obtida por busca iterativa até atender à vazão informada.' : ''}` }
            ],
            results: [
                ['Vazão', fmt(flow, 4), 'm3/s'],
                ['Velocidade média', fmt(velocity, 3), 'm/s'],
                ['Lâmina d\'água', fmt(y, 3), 'm'],
                ['Área molhada', fmt(area, 4), 'm2'],
                ['Perímetro molhado', fmt(perimeter, 4), 'm'],
                ['Raio hidráulico', fmt(radius, 4), 'm']
            ],
            conclusion: `Para a seção ${typeLabels[activeType].toLowerCase()}, com n = ${fmt(n, 4)} e declividade S = ${fmt(slope, 5)} m/m, a capacidade calculada é de ${fmt(flow, 4)} m3/s, com velocidade média de ${fmt(velocity, 3)} m/s e lâmina d'água de ${fmt(y, 3)} m.`
        };
    });

    bindButton('exportarBueiroCircularPdfBtn', () => {
        const upstream = inputNumber('circCotaMontante');
        const downstream = inputNumber('circCotaJusante');
        const length = inputNumber('circComprimento');
        const diameter = inputNumber('circDiametro');
        const quantity = inputNumber('circQuantidade');
        const y = inputNumber('circAlturaAgua');
        const n = inputNumber('circManningCustom');
        const slope = resultNumber('circDeclividade');
        const totalFlow = resultNumber('circVazaoTotal');
        const unitFlow = resultNumber('circVazaoUnitaria');
        const velocity = resultNumber('circVelocidade');
        const area = resultNumber('circAreaMolhada');
        const perimeter = resultNumber('circPerimetro');
        const radius = resultNumber('circRaioHidraulico');
        const theta = y >= diameter ? 2 * Math.PI : 2 * Math.acos(Math.max(-1, Math.min(1, 1 - 2 * y / diameter)));

        if (![upstream, downstream, length, diameter, quantity, y, n, slope, totalFlow, unitFlow, velocity, area, perimeter, radius, theta].every(Number.isFinite)) {
            throw new Error('Preencha parâmetros válidos no bueiro circular antes de exportar.');
        }

        return {
            title: 'Bueiro circular',
            description: 'Verificação hidráulica de bueiro tubular circular trabalhando como canal parcialmente cheio pela equação de Manning.',
            filePrefix: 'relatorio-bueiro-circular-rio-preto',
            diagramId: 'circSvgContainer',
            inputs: [
                ['Cota de montante', fmt(upstream, 3), 'm'],
                ['Cota de jusante', fmt(downstream, 3), 'm'],
                ['Comprimento do bueiro', fmt(length, 3), 'm'],
                ['Método da declividade', selectedText('circSlopeType'), '-'],
                ['Diâmetro do tubo', fmt(diameter, 3), 'm'],
                ['Quantidade de tubos', fmt(quantity, 0), 'unidade(s)'],
                ['Lâmina d\'água', fmt(y, 3), 'm'],
                ['Relação y/D', fmt((y / diameter) * 100, 1), '%'],
                ['Coeficiente de Manning', fmt(n, 4), 'adimensional']
            ],
            memory: [
                { title: 'Declividade longitudinal', text: `S = |Zm - Zj| / L = |${fmt(upstream, 3)} - ${fmt(downstream, 3)}| / ${fmt(length, 3)} = ${fmt(slope, 5)} m/m.` },
                { title: 'Ângulo da seção molhada', text: `theta = 2 x arccos(1 - 2y/D) = 2 x arccos(1 - 2 x ${fmt(y, 3)} / ${fmt(diameter, 3)}) = ${fmt(theta, 4)} rad.` },
                { title: 'Parâmetros geométricos', text: `A = D2/8 x (theta - sen(theta)) = ${fmt(area, 4)} m2; P = D x theta/2 = ${fmt(perimeter, 4)} m; R = A/P = ${fmt(radius, 4)} m.` },
                { title: 'Vazão e velocidade', text: `Qunit = (A x R^(2/3) x sqrt(S)) / n = ${fmt(unitFlow, 4)} m3/s; Qtotal = Qunit x quantidade = ${fmt(totalFlow, 4)} m3/s; V = Qunit/A = ${fmt(velocity, 3)} m/s.` }
            ],
            results: [
                ['Vazão total', fmt(totalFlow, 4), 'm3/s'],
                ['Vazão por tubo', fmt(unitFlow, 4), 'm3/s'],
                ['Velocidade média', fmt(velocity, 3), 'm/s'],
                ['Área molhada por tubo', fmt(area, 4), 'm2'],
                ['Perímetro molhado', fmt(perimeter, 4), 'm'],
                ['Raio hidráulico', fmt(radius, 4), 'm'],
                ['Declividade', fmt(slope, 5), 'm/m']
            ],
            conclusion: `O conjunto de ${fmt(quantity, 0)} tubo(s) de diâmetro ${fmt(diameter, 2)} m apresenta vazão total calculada de ${fmt(totalFlow, 4)} m3/s, sendo ${fmt(unitFlow, 4)} m3/s por tubo, com velocidade média de ${fmt(velocity, 3)} m/s para a lâmina adotada.`
        };
    });

    bindButton('exportarBueiroCelularPdfBtn', () => {
        const upstream = inputNumber('cellCotaMontante');
        const downstream = inputNumber('cellCotaJusante');
        const length = inputNumber('cellComprimento');
        const width = inputNumber('cellLargura');
        const height = inputNumber('cellAltura');
        const quantity = inputNumber('cellQuantidade');
        const y = inputNumber('cellAlturaAgua');
        const n = inputNumber('cellManningCustom');
        const slope = resultNumber('cellDeclividade');
        const totalFlow = resultNumber('cellVazaoTotal');
        const unitFlow = resultNumber('cellVazaoUnitaria');
        const velocity = resultNumber('cellVelocidade');
        const area = resultNumber('cellAreaMolhada');
        const perimeter = resultNumber('cellPerimetro');
        const radius = resultNumber('cellRaioHidraulico');

        if (![upstream, downstream, length, width, height, quantity, y, n, slope, totalFlow, unitFlow, velocity, area, perimeter, radius].every(Number.isFinite)) {
            throw new Error('Preencha parâmetros válidos no bueiro celular antes de exportar.');
        }

        return {
            title: 'Bueiro celular',
            description: 'Verificação hidráulica de bueiro celular de seção retangular trabalhando como canal parcialmente cheio pela equação de Manning.',
            filePrefix: 'relatorio-bueiro-celular-rio-preto',
            diagramId: 'cellSvgContainer',
            inputs: [
                ['Cota de montante', fmt(upstream, 3), 'm'],
                ['Cota de jusante', fmt(downstream, 3), 'm'],
                ['Comprimento do bueiro', fmt(length, 3), 'm'],
                ['Método da declividade', selectedText('cellSlopeType'), '-'],
                ['Largura da célula (b)', fmt(width, 3), 'm'],
                ['Altura total (h)', fmt(height, 3), 'm'],
                ['Quantidade de células', fmt(quantity, 0), 'unidade(s)'],
                ['Lâmina d\'água', fmt(y, 3), 'm'],
                ['Relação y/h', fmt((y / height) * 100, 1), '%'],
                ['Coeficiente de Manning', fmt(n, 4), 'adimensional']
            ],
            memory: [
                { title: 'Declividade longitudinal', text: `S = |Zm - Zj| / L = |${fmt(upstream, 3)} - ${fmt(downstream, 3)}| / ${fmt(length, 3)} = ${fmt(slope, 5)} m/m.` },
                { title: 'Parâmetros geométricos', text: `A = b x y = ${fmt(width, 3)} x ${fmt(y, 3)} = ${fmt(area, 4)} m2; P = b + 2y = ${fmt(width, 3)} + 2 x ${fmt(y, 3)} = ${fmt(perimeter, 4)} m; R = A/P = ${fmt(radius, 4)} m.` },
                { title: 'Vazão pela equação de Manning', text: `Qunit = (A x R^(2/3) x sqrt(S)) / n = ${fmt(unitFlow, 4)} m3/s; Qtotal = Qunit x quantidade = ${fmt(totalFlow, 4)} m3/s.` },
                { title: 'Velocidade média', text: `V = Qunit / A = ${fmt(unitFlow, 4)} / ${fmt(area, 4)} = ${fmt(velocity, 3)} m/s.` }
            ],
            results: [
                ['Vazão total', fmt(totalFlow, 4), 'm3/s'],
                ['Vazão por célula', fmt(unitFlow, 4), 'm3/s'],
                ['Velocidade média', fmt(velocity, 3), 'm/s'],
                ['Área molhada por célula', fmt(area, 4), 'm2'],
                ['Perímetro molhado', fmt(perimeter, 4), 'm'],
                ['Raio hidráulico', fmt(radius, 4), 'm'],
                ['Declividade', fmt(slope, 5), 'm/m']
            ],
            conclusion: `O conjunto de ${fmt(quantity, 0)} célula(s) de ${fmt(width, 2)} m x ${fmt(height, 2)} m apresenta vazão total calculada de ${fmt(totalFlow, 4)} m3/s, sendo ${fmt(unitFlow, 4)} m3/s por célula, com velocidade média de ${fmt(velocity, 3)} m/s para a lâmina adotada.`
        };
    });
})();
