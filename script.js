let datasets = { practice: [], test: [], testAll: [] };
let fullPool = []; // מאגר כל השאלות שנותרו
let currentBatch = []; // השאלות בסבב הנוכחי
let wrongQuestions = []; // רשימת טעויות לתרגול חוזר
let curIdx = 0, totalScore = 0, correctCount = 0;
let selSource = null, selLec = null, selMode = null;

async function loadAllData() {
    const files = { 
        practice: 'data_systemProgram.json', 
        test: 'data_test.json', 
        testAll: 'data_testAll.json' 
    };
    try {
        for (let key in files) {
            const res = await fetch(files[key]);
            if (res.ok) datasets[key] = await res.json();
        }
        document.getElementById('loading-status').classList.add('hidden');
        document.getElementById('screen-setup').classList.remove('hidden');
    } catch (e) {
        document.getElementById('loading-status').innerText = "שגיאה בטעינת הנתונים. וודא Live Server פעיל.";
    }
}

function setSource(src) {
    selSource = src;
    document.querySelectorAll('#src-practice, #src-test, #src-testAll').forEach(b => b.classList.remove('selected'));
    document.getElementById('src-' + src).classList.add('selected');
    
    const isTestAll = src === 'testAll';
    // במבחן כללי (testAll) אנחנו מאפשרים לבחור כמות שאלות אבל מסתירים את סוג השאלה וההרצאה
    document.getElementById('lec-section').style.display = isTestAll ? 'none' : 'block';
    document.getElementById('mode-section').style.display = isTestAll ? 'none' : 'block';
    document.getElementById('count-section').style.display = 'block'; // תמיד מאפשרים בחירת כמות
    
    if (!isTestAll) updateLecButtons(datasets[src]);
    else { selLec = 'all'; selMode = 'MIX'; }
    checkReady();
}

function updateLecButtons(pool) {
    const lecs = [...new Set(pool.map(x => x.lec))].sort((a,b) => a-b);
    const container = document.getElementById('lec-buttons');
    container.innerHTML = `<button onclick="setLec('all')" class="lec-btn bg-slate-700 p-2 rounded-lg text-xs" id="l-all">הכל</button>`;
    lecs.forEach(l => {
        container.innerHTML += `<button onclick="setLec('${l}')" class="lec-btn bg-slate-700 p-2 rounded-lg text-xs" id="l-${l}">הרצאה ${l}</button>`;
    });
}

function setLec(l) {
    selLec = l;
    document.querySelectorAll('.lec-btn').forEach(b => b.classList.replace('bg-blue-600', 'bg-slate-700'));
    const btn = document.getElementById('l-' + l);
    if(btn) btn.classList.replace('bg-slate-700', 'bg-blue-600');
    checkReady();
}

function setMode(m) {
    selMode = m;
    document.querySelectorAll('.btn-mode').forEach(b => b.classList.remove('selected'));
    document.getElementById('mode-' + m).classList.add('selected');
    checkReady();
}

function checkReady() {
    if (selSource && selLec && (selSource === 'testAll' || selMode)) {
        document.getElementById('start-btn').classList.remove('hidden');
    }
}

function initSession(isRetryWrongs) {
    if (isRetryWrongs) {
        fullPool = [...wrongQuestions];
        wrongQuestions = [];
    } else {
        let pool = datasets[selSource];
        if (selLec !== 'all') pool = pool.filter(x => x.lec === selLec);
        if (selSource !== 'testAll' && selMode !== 'MIX') pool = pool.filter(x => x.type === selMode);
        
        // ערבוב של כל המאגר הענק
        pool.sort(() => Math.random() - 0.5);
        fullPool = [...pool];
        wrongQuestions = [];
    }
    totalScore = 0; 
    correctCount = 0;
    startBatch();
}

/**
 * לוגיקת ההמשכיות: גוזרים רק את ה-10 (או הכמות שנבחרה) מהמאגר
 */
function startBatch() {
    const batchSizeSetting = parseInt(document.getElementById('q-count').value);
    // הסרתי את ה-999 הקבוע כדי שתוכלי לבחור כמות גם במבחן הכללי
    const batchSize = batchSizeSetting;
    
    currentBatch = fullPool.splice(0, batchSize); 
    curIdx = 0;

    document.getElementById('screen-setup').classList.add('hidden');
    document.getElementById('screen-summary').classList.add('hidden');
    document.getElementById('screen-game').classList.remove('hidden');
    renderQuestion();
}

function renderQuestion() {
    const item = currentBatch[curIdx];
    document.getElementById('q-text').innerText = item.q;
    document.getElementById('game-info').innerText = `מקור: ${selSource} | שאלה ${curIdx + 1}/${currentBatch.length} (נותרו במאגר: ${fullPool.length})`;
    document.getElementById('game-score').innerText = `ניקוד: ${Math.round(totalScore)}`;
    document.getElementById('next-btn').classList.add('hidden');
    
    const area = document.getElementById('ans-area');
    area.innerHTML = '';

    if (item.type === 'MC') {
        let opts = [item.a, ...item.wrongs].sort(() => Math.random() - 0.5);
        opts.forEach(o => {
            const b = document.createElement('button');
            b.className = "w-full p-4 bg-slate-700 rounded-xl text-right border border-slate-600 hover:bg-slate-600 transition-all";
            b.innerText = o;
            b.onclick = () => {
                const allBtns = document.querySelectorAll('#ans-area button');
                allBtns.forEach(btn => {
                    btn.disabled = true;
                    if (btn.innerText === item.a) btn.classList.add('correct-ans');
                });
                if (o === item.a) {
                    correctCount++;
                    calculatePoints(item);
                } else {
                    b.classList.add('wrong-ans');
                    wrongQuestions.push(item);
                }
                showNextBtn();
            };
            area.appendChild(b);
        });
    } else if (item.type === 'FITB') {
        const i = document.createElement('input');
        i.className = "w-full p-4 bg-slate-900 border-2 border-slate-700 rounded-xl text-center text-xl outline-none focus:border-blue-500";
        i.placeholder = "Enter לתשובה...";
        i.onkeypress = (e) => { if (e.key === 'Enter') {
            i.disabled = true;
            if(i.value.trim().toLowerCase() === item.a.toLowerCase()) { 
                i.classList.add('correct-ans'); calculatePoints(item); correctCount++; 
            } else { 
                i.classList.add('wrong-ans'); wrongQuestions.push(item); 
                area.innerHTML += `<p class="text-emerald-400 font-bold mt-2 text-center">התשובה הנכונה: ${item.a}</p>`; 
            }
            showNextBtn();
        }};
        area.appendChild(i); i.focus();
    } else if (item.type === 'OPEN') {
        area.innerHTML = `<textarea id="oa" class="w-full p-4 bg-slate-900 border border-slate-700 rounded-xl h-32 text-white outline-none" placeholder="כתבי כאן..."></textarea>
        <button onclick="compareOpen(this)" class="w-full bg-blue-600 p-3 rounded-xl mt-2 font-bold">השוואת תשובה</button>`;
    }
}

function compareOpen(btn) {
    const userAns = document.getElementById('oa').value;
    const item = currentBatch[curIdx];
    btn.parentElement.innerHTML = `
        <div class="grid grid-cols-2 gap-4 text-sm mb-4">
            <div class="bg-slate-900 p-3 rounded border border-slate-700"><strong>שלך:</strong><br>${userAns || "(ריק)"}</div>
            <div class="bg-blue-900/30 p-3 rounded border border-blue-500/30"><strong>נכונה:</strong><br>${item.a}</div>
        </div>
        <div class="flex gap-4">
            <button onclick="calculatePoints(currentBatch[curIdx]); correctCount++; showNextBtn(); this.parentElement.innerHTML='<b class=text-emerald-400>נכון ✓</b>'" class="flex-1 bg-emerald-600 p-3 rounded font-bold">צדקתי</button>
            <button onclick="wrongQuestions.push(currentBatch[curIdx]); showNextBtn(); this.parentElement.innerHTML='<b class=text-red-400>טעות ✗</b>'" class="flex-1 bg-red-600 p-3 rounded font-bold">טעיתי</button>
        </div>`;
}

function calculatePoints(item) {
    if (selSource === 'testAll') {
        // לפי הבקשה: פתוחה 10, אמריקאית 6
        totalScore += (item.type === 'OPEN' ? 10 : 6);
    } else {
        totalScore += (100 / currentBatch.length);
    }
    document.getElementById('game-score').innerText = `ניקוד: ${Math.round(totalScore)}`;
}

function showNextBtn() { 
    document.getElementById('next-btn').classList.remove('hidden'); 
    if (curIdx === currentBatch.length - 1) document.getElementById('next-btn').innerText = "סיים סבב";
    else document.getElementById('next-btn').innerText = "המשך ←";
}

function nextQuestion() {
    curIdx++;
    if (curIdx < currentBatch.length) renderQuestion();
    else showSummary();
}

function showSummary() {
    document.getElementById('screen-game').classList.add('hidden');
    const sum = document.getElementById('screen-summary');
    sum.classList.remove('hidden');
    
    // ב-testAll הציון יכול לעבור את 100 אם יש המון שאלות, אז אנחנו מציגים את הניקוד שנצבר
    document.getElementById('summary-grade').innerText = Math.round(totalScore);
    document.getElementById('summary-stats').innerText = `ענית נכון על ${correctCount} מתוך ${currentBatch.length} שאלות בסבב זה.`;
    
    const btnCont = document.getElementById('btn-continue-session');
    // אם נשארו עוד שאלות ב-fullPool הכללי
    if (fullPool.length > 0) {
        const batchSizeSetting = parseInt(document.getElementById('q-count').value);
        const nextSize = Math.min(fullPool.length, batchSizeSetting);
        btnCont.innerText = `המשך ל-${nextSize} השאלות הבאות במבחן`;
        btnCont.classList.remove('hidden');
    } else {
        btnCont.classList.add('hidden');
    }
    
    const btnRetry = document.getElementById('btn-retry-wrongs');
    if (wrongQuestions.length > 0) {
        btnRetry.classList.remove('hidden');
        btnRetry.innerText = `תרגל שוב ${wrongQuestions.length} שאלות שטעית בהן`;
    } else {
        btnRetry.classList.add('hidden');
    }
}