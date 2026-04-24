/**
 * 광고주 DB실적 시뮬레이터 로직
 */

// 탭 정보 및 설명 매핑
const tabInfo = {
    'simulation': { title: '시뮬레이션', desc: '오늘의 실적을 바탕으로 남은 시간의 결과를 예측합니다.' },
    'data': { title: '과거 데이터 현황', desc: '구글 시트에서 수집된 최근 실적 데이터 목록입니다.' },
    'statistics': { title: '패턴 통계', desc: '과거 데이터를 분석하여 도출된 요일별/시간대별 실적 성장 배율입니다.' },
    'settings': { title: '설정', desc: '데이터를 가져올 구글 시트 웹 게시(CSV) 링크를 설정합니다.' }
};

// 임시 모의 데이터 (사용자가 CSV URL을 넣기 전 기본 데이터)
// 데이터 형식: 날짜,요일,지표,10시,11시,12시,13시,14시,15시,16시,17시,18시(실제마감)
const mockCsvData = `날짜,요일,지표,10시,11시,12시,13시,14시,15시,16시,17시,18시
2025-12-08,월,워크인 총계,100,120,135,140,150,160,175,180,188
2025-12-09,화,워크인 총계,110,140,165,180,210,240,265,280,300
2025-12-10,수,워크인 총계,95,115,130,145,170,195,215,225,232
2025-12-11,목,워크인 총계,105,130,155,175,200,225,245,255,261
2025-12-12,금,워크인 총계,120,160,195,210,250,290,320,335,349
2025-12-15,월,워크인 총계,102,125,138,145,155,165,180,185,192
2025-12-16,화,워크인 총계,115,145,170,190,220,250,275,290,314
2025-12-17,수,워크인 총계,98,120,135,150,175,200,220,230,239
2025-12-18,목,워크인 총계,108,135,160,180,205,230,250,260,269
2025-12-19,금,워크인 총계,125,165,200,215,260,300,330,345,364`;

let globalData = [];
let simulationChart = null;

// DOM 로드 시 초기화
document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initTimeInputs();
    
    // 이벤트 리스너 등록
    document.getElementById('refresh-btn').addEventListener('click', loadData);
    document.getElementById('save-settings-btn').addEventListener('click', () => {
        const url = document.getElementById('csv-url').value;
        if(url) {
            localStorage.setItem('simulator_csv_url', url);
            loadData();
        } else {
            alert('CSV URL을 입력해주세요.');
        }
    });
    document.getElementById('run-sim-btn').addEventListener('click', runSimulation);
    document.getElementById('sim-metric').addEventListener('change', runSimulation);
    
    // 저장된 URL 불러오기 및 데이터 로드
    const savedUrl = localStorage.getItem('simulator_csv_url');
    if (savedUrl) {
        document.getElementById('csv-url').value = savedUrl;
    }
    loadData();
});

// 탭 초기화
function initTabs() {
    const navLinks = document.querySelectorAll('.nav-links li');
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            // 네비게이션 활성화
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            // 탭 내용 활성화
            const tabId = link.getAttribute('data-tab');
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            document.getElementById(`tab-${tabId}`).classList.add('active');
            
            // 헤더 변경
            document.getElementById('current-tab-title').textContent = tabInfo[tabId].title;
            document.getElementById('current-tab-desc').textContent = tabInfo[tabId].desc;
        });
    });
}

// 10시~17시 입력 필드 생성
function initTimeInputs() {
    const container = document.getElementById('time-inputs-container');
    const hours = [10, 11, 12, 13, 14, 15, 16, 17];
    
    hours.forEach(hour => {
        const div = document.createElement('div');
        div.className = 'time-input-group';
        div.innerHTML = `
            <div class="time-label">${hour}:00</div>
            <input type="number" id="input-${hour}" placeholder="실적 입력..." min="0">
        `;
        container.appendChild(div);
        
        // 입력 시 자동으로 시뮬레이션 돌리도록
        document.getElementById(`input-${hour}`).addEventListener('input', runSimulation);
    });
}

// 데이터 로드 (CSV Fetch)
async function loadData() {
    const statusBadge = document.getElementById('data-status');
    statusBadge.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 데이터 불러오는 중...';
    statusBadge.style.background = 'rgba(59, 130, 246, 0.2)';
    statusBadge.style.color = 'var(--accent-blue)';
    
    const url = localStorage.getItem('simulator_csv_url');
    let csvString = '';
    
    try {
        if (url) {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Network response was not ok');
            csvString = await response.text();
            statusBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> 데이터 로드 완료 (실제)';
        } else {
            // URL이 없으면 모의 데이터 사용
            csvString = mockCsvData;
            statusBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> 데모 데이터 적용 중';
        }
        
        statusBadge.style.background = 'rgba(16, 185, 129, 0.2)';
        statusBadge.style.color = 'var(--accent-green)';
        
        parseCsvData(csvString);
        renderDataTable();
        calculatePatterns();
        runSimulation(); // 데이터 로드 후 시뮬레이션 초기화
        
    } catch (error) {
        console.error('Data load error:', error);
        statusBadge.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> 로드 실패';
        statusBadge.style.background = 'rgba(239, 68, 68, 0.2)';
        statusBadge.style.color = '#ef4444';
        alert('데이터를 불러오는데 실패했습니다. CSV 링크를 다시 확인해주세요.');
    }
}

// CSV 텍스트 파싱
function parseCsvData(csvString) {
    const lines = csvString.trim().split('\n');
    if (lines.length < 2) return;
    
    globalData = [];
    for (let i = 1; i < lines.length; i++) {
        const currentLine = lines[i].split(',');
        if (currentLine.length < 11) continue; // 최소 17시까지는 있어야 함
        
        const row = {
            date: currentLine[0].trim(),
            day: currentLine[1].trim(),
            metric: currentLine[2].trim(),
            h10: parseInt(currentLine[3]) || 0,
            h11: parseInt(currentLine[4]) || 0,
            h12: parseInt(currentLine[5]) || 0,
            h13: parseInt(currentLine[6]) || 0,
            h14: parseInt(currentLine[7]) || 0,
            h15: parseInt(currentLine[8]) || 0,
            h16: parseInt(currentLine[9]) || 0,
            h17: parseInt(currentLine[10]) || 0,
            // 12번째 컬럼(index 11)이 활동인원이거나 숫자가 아닐 수 있음
            // 실제 데이터에 18시가 명시적으로 없을 경우를 대비해 처리
            h18: parseInt(currentLine[11]) || 0
        };

        // 만약 11번 인덱스가 숫자가 아니거나 활동인원 데이터라면 h18은 0으로 처리
        if (isNaN(parseInt(currentLine[11])) || currentLine[11].includes('활동')) {
            row.h18 = 0;
        }

        globalData.push(row);
    }
}

// 과거 데이터 현황 테이블 렌더링
function renderDataTable() {
    const tbody = document.querySelector('#data-table tbody');
    tbody.innerHTML = '';
    
    // 최근 날짜부터 역순
    const sortedData = [...globalData].reverse();
    
    sortedData.forEach(row => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${row.date}</td>
            <td>${row.day}</td>
            <td>${row.metric}</td>
            <td>${row.h10}</td>
            <td>${row.h11}</td>
            <td>${row.h12}</td>
            <td>${row.h13}</td>
            <td>${row.h14}</td>
            <td>${row.h15}</td>
            <td>${row.h16}</td>
            <td>${row.h17}</td>
            <td><strong>${row.h18}</strong></td>
        `;
        tbody.appendChild(tr);
    });
}

// 패턴 통계 계산
// 요일별, 지표별로 10시 대비 배율을 계산
let patternStats = {};

// 기획서에 명시된 기초 패턴 (데이터가 부족할 때 사용)
const initialPatterns = {
    '월': { h11: 1.15, h12: 1.25, h13: 1.35, h14: 1.45, h15: 1.60, h16: 1.70, h17: 1.80, h18: 1.88 },
    '화': { h11: 1.25, h12: 1.45, h13: 1.70, h14: 1.95, h15: 2.25, h16: 2.50, h17: 2.65, h18: 2.73 },
    '수': { h11: 1.20, h12: 1.35, h13: 1.55, h14: 1.75, h15: 2.00, h16: 2.20, h17: 2.35, h18: 2.44 },
    '목': { h11: 1.22, h12: 1.40, h13: 1.60, h14: 1.80, h15: 2.05, h16: 2.25, h17: 2.40, h18: 2.49 },
    '금': { h11: 1.35, h12: 1.65, h13: 1.85, h14: 2.15, h15: 2.50, h16: 2.75, h17: 2.85, h18: 2.91 }
};

function calculatePatterns() {
    patternStats = {};
    
    // 1. 실제 데이터 분석
    globalData.forEach(row => {
        if (!row.day || !row.metric) return;
        const key = `${row.metric}_${row.day}`;
        if (!patternStats[key]) {
            patternStats[key] = { samples: 0, ratios: { h11:[], h12:[], h13:[], h14:[], h15:[], h16:[], h17:[], h18:[] } };
        }
        
        if (row.h10 > 0) {
            patternStats[key].samples++;
            const hours = [11, 12, 13, 14, 15, 16, 17, 18];
            hours.forEach(h => {
                if (row[`h${h}`] > 0) {
                    patternStats[key].ratios[`h${h}`].push(row[`h${h}`] / row.h10);
                }
            });
        }
    });
    
    // 2. 기초 패턴과 혼합하여 최종 배율 산출
    const metrics = ['워크인 총계', '상품', '보장분석', '브랜드검색', '검색광고', '광고 소계', '워크인_광고외'];
    const days = ['월', '화', '수', '목', '금'];
    
    const tbody = document.querySelector('#stats-table tbody');
    tbody.innerHTML = '';
    
    metrics.forEach(m => {
        days.forEach(d => {
            const key = `${m}_${d}`;
            let stat = patternStats[key];
            
            if (!stat) {
                stat = { samples: 0, avgRatios: {} };
                patternStats[key] = stat;
            } else {
                const avg = (arr) => arr.length > 0 ? (arr.reduce((a,b)=>a+b,0) / arr.length) : null;
                stat.avgRatios = {
                    h11: avg(stat.ratios.h11),
                    h12: avg(stat.ratios.h12),
                    h13: avg(stat.ratios.h13),
                    h14: avg(stat.ratios.h14),
                    h15: avg(stat.ratios.h15),
                    h16: avg(stat.ratios.h16),
                    h17: avg(stat.ratios.h17),
                    h18: avg(stat.ratios.h18)
                };
            }
            
            // 데이터가 부족할 경우 기초 패턴 혼합
            const basePattern = initialPatterns[d];
            const weight = Math.min(stat.samples / 10, 1); // 10개 이상이면 100% 실제 데이터
            
            const hours = [11, 12, 13, 14, 15, 16, 17, 18];
            hours.forEach(h => {
                const actualRatio = stat.avgRatios[`h${h}`];
                const baseRatio = basePattern[`h${h}`];
                
                if (actualRatio === null || actualRatio === undefined) {
                    stat.avgRatios[`h${h}`] = baseRatio;
                } else {
                    stat.avgRatios[`h${h}`] = (actualRatio * weight) + (baseRatio * (1 - weight));
                }
            });
            
            // 테이블 렌더링
            let confHtml = '<span style="color: #64748b">기초</span>'; 
            if (stat.samples >= 10) confHtml = '<span style="color: #10b981">높음</span>';
            else if (stat.samples > 0) confHtml = '<span style="color: #f59e0b">학습중</span>';
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${m}</td>
                <td>${d}</td>
                <td>${stat.avgRatios.h11.toFixed(2)}x</td>
                <td>${stat.avgRatios.h12.toFixed(2)}x</td>
                <td>${stat.avgRatios.h13.toFixed(2)}x</td>
                <td>${stat.avgRatios.h14.toFixed(2)}x</td>
                <td>${stat.avgRatios.h15.toFixed(2)}x</td>
                <td>${stat.avgRatios.h16.toFixed(2)}x</td>
                <td>${stat.avgRatios.h17.toFixed(2)}x</td>
                <td><strong>${stat.avgRatios.h18.toFixed(2)}x</strong></td>
                <td>${confHtml}</td>
            `;
            tbody.appendChild(tr);
        });
    });
}

// 시뮬레이션 실행
function runSimulation() {
    const metric = document.getElementById('sim-metric').value;
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const todayDay = days[new Date().getDay()]; // 현재 요일
    
    // 데모용으로 오늘 요일이 토,일이면 월요일 패턴 사용
    const targetDay = (todayDay === '토' || todayDay === '일') ? '월' : todayDay; 
    
    const key = `${metric}_${targetDay}`;
    const pattern = patternStats[key];
    
    // 입력값 가져오기
    const inputs = {};
    let lastValidHour = 0;
    let lastValidValue = 0;
    
    [10, 11, 12, 13, 14, 15, 16, 17].forEach(h => {
        const val = parseInt(document.getElementById(`input-${h}`).value);
        if (!isNaN(val) && val > 0) {
            inputs[h] = val;
            lastValidHour = h;
            lastValidValue = val;
        } else {
            inputs[h] = null;
        }
    });
    
    // 시뮬레이션 결과 배열 (차트용)
    const hours = [10, 11, 12, 13, 14, 15, 16, 17, 18];
    const actualData = [];
    const predData = [];
    
    let pred18h = 0;
    let ratio18h = 0;
    
    if (lastValidHour >= 10 && pattern && pattern.avgRatios) {
        // 기획서 공식: 예측값 = (마지막실제값 / 해당시간배율) * 18시배율
        let currentRatio = 1.0; // 10시는 1.0
        if (lastValidHour > 10) {
            currentRatio = pattern.avgRatios[`h${lastValidHour}`] || 1.0;
        }
        
        ratio18h = pattern.avgRatios.h18 || 1.0;
        const base10Value = lastValidValue / currentRatio;
        
        hours.forEach(h => {
            if (h <= lastValidHour && inputs[h] !== null) {
                // 실제 입력된 값
                actualData.push(inputs[h]);
                predData.push(inputs[h]); // 선을 연결하기 위해 예측에도 동일하게 넣음
            } else {
                // 예측해야 할 값
                actualData.push(null);
                const hRatio = h === 10 ? 1.0 : (pattern.avgRatios[`h${h}`] || 1.0);
                const predicted = Math.round(base10Value * hRatio);
                predData.push(predicted);
                
                if (h === 18) pred18h = predicted;
            }
        });
        
        // UI 업데이트
        document.getElementById('pred-18h').textContent = pred18h.toLocaleString();
        document.getElementById('pred-ratio').textContent = ratio18h.toFixed(2) + 'x';
        
        let conf = '낮음';
        if(pattern.samples >= 4) conf = '높음'; else if(pattern.samples >= 2) conf = '보통';
        document.getElementById('pred-confidence').textContent = conf;
        
    } else {
        // 초기화 또는 입력 부족
        hours.forEach(h => {
            actualData.push(inputs[h]);
            predData.push(null);
        });
        document.getElementById('pred-18h').textContent = '0';
        document.getElementById('pred-ratio').textContent = '0.00x';
        document.getElementById('pred-confidence').textContent = '-';
    }
    
    renderChart(hours, actualData, predData);
}

// Chart.js 렌더링
function renderChart(labels, actualData, predData) {
    const ctx = document.getElementById('simulationChart').getContext('2d');
    
    if (simulationChart) {
        simulationChart.destroy();
    }
    
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Inter', sans-serif";
    
    simulationChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels.map(h => `${h}:00`),
            datasets: [
                {
                    label: '실제 실적',
                    data: actualData,
                    borderColor: '#a855f7',
                    backgroundColor: 'rgba(168, 85, 247, 0.1)',
                    borderWidth: 3,
                    pointBackgroundColor: '#a855f7',
                    pointRadius: 5,
                    fill: true,
                    tension: 0.3
                },
                {
                    label: '예측 실적',
                    data: predData,
                    borderColor: '#3b82f6',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointBackgroundColor: '#3b82f6',
                    pointRadius: 4,
                    fill: false,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: '#f8fafc',
                        usePointStyle: true,
                        padding: 20
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#f8fafc',
                    bodyColor: '#f8fafc',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 12
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                }
            }
        }
    });
}
