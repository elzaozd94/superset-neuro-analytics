<div style="position: fixed; top: 70px; right: 10px; z-index: 9999;">
  <button onclick="initNeuroAnalytics()" style="
    padding: 10px 15px;
    background-color: #1890ff;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    box-shadow: 0 2px 5px rgba(0,0,0,0.2);
  " onmouseover="this.style.backgroundColor='#40a9ff'" 
  onmouseout="this.style.backgroundColor='#1890ff'">
    🧠 Нейроаналитика
  </button>
</div>

<script>
// Функция конвертации Markdown в HTML
function markdownToHtml(markdown) {
    const blocks = markdown.split(/\n\n/);
    let html = '';

    for (const block of blocks) {
        let blockHtml = block;

        if (blockHtml.startsWith('###')) {
            blockHtml = `<h3>${blockHtml.substring(4)}</h3>`;
        } else if (blockHtml.startsWith('##')) {
            blockHtml = `<h2>${blockHtml.substring(3)}</h2>`;
        } else if (blockHtml.startsWith('#')) {
            blockHtml = `<h1>${blockHtml.substring(2)}</h1>`;
        }
        
        if (blockHtml.trim() === '---') {
            blockHtml = '<hr>';
        }

        if (blockHtml.startsWith('- ') || blockHtml.startsWith('* ')) {
            const listItems = blockHtml.split('\n').map(item => `<li>${item.substring(2)}</li>`).join('');
            blockHtml = `<ul>${listItems}</ul>`;
        }

        if (blockHtml.includes('|')) {
            const lines = blockHtml.split('\n');
            let tableHtml = '<table>';
            const headers = lines[0].split('|').slice(1, -1).map(h => `<th>${h.trim()}</th>`).join('');
            tableHtml += `<thead><tr>${headers}</tr></thead><tbody>`;
            for (let i = 2; i < lines.length; i++) {
                const cells = lines[i].split('|').slice(1, -1).map(c => `<td>${c.trim()}</td>`).join('');
                tableHtml += `<tr>${cells}</tr>`;
            }
            tableHtml += '</tbody></table>';
            blockHtml = tableHtml;
        }

        blockHtml = blockHtml.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        if (!blockHtml.startsWith('<h') && !blockHtml.startsWith('<hr>') && !blockHtml.startsWith('<ul>') && !blockHtml.startsWith('<table>')) {
            blockHtml = `<p>${blockHtml}</p>`;
        }
        
        html += blockHtml;
    }

    return html;
}

// Создание модального окна
function createModal() {
    if (document.getElementById('neuro-analytics-modal')) {
        return document.getElementById('neuro-analytics-modal');
    }
    
    const modal = document.createElement('div');
    modal.id = 'neuro-analytics-modal';
    modal.style.cssText = `
        display: none;
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: white;
        padding: 30px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        z-index: 10000;
        max-width: 800px;
        width: 90%;
        max-height: 90vh;
        overflow-y: auto;
        border-radius: 12px;
    `;

    modal.innerHTML = `
        <h3 style="margin-bottom: 20px;">Анализ графика</h3>
        <div id="neuro-analytics-content" style="margin-bottom: 20px; min-height: 100px; font-family: Arial, sans-serif; font-size: 16px; line-height: 1.6;"></div>
        <button onclick="document.getElementById('neuro-analytics-modal').style.display='none'" style="
            padding: 10px 20px;
            background-color: #ff4d4f;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
        ">Закрыть</button>
        
        <style>
            .markdown-body table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 1rem;
                display: block;
                overflow-x: auto;
            }
            .markdown-body th, .markdown-body td {
                border: 1px solid #ddd;
                padding: 8px;
                text-align: left;
            }
            .markdown-body th {
                background-color: #f2f2f2;
            }
        </style>
    `;

    document.body.appendChild(modal);
    return modal;
}

// Анализ конкретного чарта
async function analyzeChart(sliceId) {
    const modal = createModal();
    const content = document.getElementById('neuro-analytics-content');
    
    content.innerHTML = 'Загрузка...';
    modal.style.display = 'block';

    try {
        const tokenResponse = await fetch('http://localhost:8088/api/v1/security/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: '12345', provider: 'db' })
        });
        
        const tokenData = await tokenResponse.json();
        const token = tokenData.access_token;

        const chartResponse = await fetch('http://localhost:8088/api/v1/chart/' + sliceId + '/data', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        
        const chartData = await chartResponse.json();

        const analyzeResponse = await fetch('http://localhost:8000/analyze-chart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(chartData)
        });
        
        const analyzeResult = await analyzeResponse.json();

        if (analyzeResult && analyzeResult.llm_response) {
            const htmlContent = markdownToHtml(analyzeResult.llm_response);
            content.innerHTML = '<div class="markdown-body">' + htmlContent + '</div>';
        } else {
            throw new Error('Ответ от сервера не содержит llm_response');
        }
    } catch (error) {
        content.innerHTML = 'Ошибка: ' + error.message;
    }
}

// Инициализация кнопок на чартах
function initNeuroAnalytics() {
    console.log('Инициализация нейроаналитики...');
    createModal();
    
    // Добавляем кнопки к каждому чарту
    const addButtonsToCharts = function() {
        const charts = document.querySelectorAll('[data-test-viz-type], .chart-container, .slice_container');
        console.log('Найдено чартов:', charts.length);
        
        charts.forEach(function(chart) {
            // Ищем slice_id разными способами
            let sliceId = chart.dataset.sliceId;
            
            if (!sliceId) {
                const sliceElement = chart.closest('[data-slice-id]');
                if (sliceElement) sliceId = sliceElement.dataset.sliceId;
            }
            
            if (!sliceId && chart.querySelector('[data-slice-id]')) {
                sliceId = chart.querySelector('[data-slice-id]').dataset.sliceId;
            }
            
            if (sliceId && !chart.querySelector('.neuro-chart-btn')) {
                console.log('Добавляем кнопку для slice_id:', sliceId);
                
                const btn = document.createElement('button');
                btn.className = 'neuro-chart-btn';
                btn.innerHTML = '🧠 Анализ';
                btn.style.cssText = `
                    position: absolute;
                    top: 5px;
                    right: 5px;
                    padding: 5px 8px;
                    background: #1890ff;
                    color: white;
                    border: none;
                    border-radius: 3px;
                    cursor: pointer;
                    font-size: 11px;
                    z-index: 100;
                `;
                
                btn.onclick = function(e) {
                    e.stopPropagation();
                    analyzeChart(sliceId);
                };
                
                if (window.getComputedStyle(chart).position === 'static') {
                    chart.style.position = 'relative';
                }
                chart.appendChild(btn);
            }
        });
    };

    // Запускаем сразу и повторяем с интервалом
    addButtonsToCharts();
    setInterval(addButtonsToCharts, 2000);
}

// Автоматическая инициализация при загрузке
setTimeout(initNeuroAnalytics, 3000);
</script>