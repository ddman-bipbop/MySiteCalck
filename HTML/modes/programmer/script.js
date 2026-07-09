import { getDeclension, escapeHtml } from '../../shared/utils.js';
import { copyToClipboard } from '../../core/main.js';

let progExpression = "";
let progCurrentBase = "dec";
let progResetNext = false;
let progHistoryEntries = [];
let progBits = 64; // 8, 16, 32, 64

let progExpressionDiv, progHistoryListDiv, previewDec, previewHex, previewBin, previewOct, progHistoryCountSpan;
let signedSpan, unsignedSpan;

export function init(containerId = 'programmerPanel') {
    const panel = document.getElementById(containerId);
    if (!panel) return;
    
    progExpressionDiv = panel.querySelector('#progExpression');
    const displayContainer = panel.querySelector('.calc-display');
    if (displayContainer) {
        displayContainer.style.cursor = 'pointer';
        displayContainer.addEventListener('click', (e) => {
            let textToCopy = progExpression;
            if (progCurrentBase === 'dec' && progExpression && !progExpression.match(/[+\-*/%&|^~<>()]/)) {
                let decValue = convertToDecimal(progExpression, progCurrentBase);
                decValue = maskValue(decValue);
                textToCopy = toSignedString(decValue, progBits);
            }
            if (!textToCopy || textToCopy === "Ошибка") textToCopy = "0";
            copyToClipboard(textToCopy, e);
            displayContainer.classList.add('copy-flash');
            setTimeout(() => displayContainer.classList.remove('copy-flash'), 200);
        });
    }
    progHistoryListDiv = panel.querySelector('#progHistoryList');
    previewDec = panel.querySelector('#previewDec');
    previewHex = panel.querySelector('#previewHex');
    previewBin = panel.querySelector('#previewBin');
    previewOct = panel.querySelector('#previewOct');
    progHistoryCountSpan = panel.querySelector('#progHistoryCount');
    signedSpan = panel.querySelector('#signedValue');
    unsignedSpan = panel.querySelector('#unsignedValue');
    
    progExpression = "";
    progResetNext = false;
    progCurrentBase = "dec";
    progBits = 64;
    updateProgDisplay();
    renderProgHistory();
    initProgrammerButtons(panel);
    initBaseSwitchers(panel);
    initBitnessToggle(panel);
    updateButtonsState(panel, progCurrentBase);
}

// ========== Утилиты для систем счисления ==========
function isValidForBase(char, base) {
    if (base === 'dec') return /[0-9]/.test(char);
    if (base === 'hex') return /[0-9A-Fa-f]/.test(char);
    if (base === 'bin') return /[01]/.test(char);
    if (base === 'oct') return /[0-7]/.test(char);
    return false;
}

function convertToDecimal(str, base) {
    if (!str) return 0n;
    try {
        if (base === 'dec') return BigInt(str);
        if (base === 'hex') return BigInt('0x' + str);
        if (base === 'bin') return BigInt('0b' + str);
        if (base === 'oct') return BigInt('0o' + str);
        return 0n;
    } catch {
        return 0n;
    }
}

function convertFromDecimal(value, base) {
    if (value === undefined || value === null) return "0";
    if (base === 'dec') return value.toString();
    if (base === 'hex') return value.toString(16).toUpperCase();
    if (base === 'bin') return value.toString(2);
    if (base === 'oct') return value.toString(8);
    return "0";
}

// Преобразование беззнакового BigInt в знаковую строку (для DEC)
function toSignedString(value, bits) {
    if (bits === 0) return value.toString();
    const limit = 1n << BigInt(bits - 1);
    if (value >= limit) {
        return (value - (limit << 1n)).toString();
    }
    return value.toString();
}

// Форматирование с группировкой (для BIN – дополнение до кратного 4)
function formatWithGroups(numStr, base) {
    if (!numStr) return numStr;
    let workingStr = numStr;
    if (base === 'bin') {
        const len = workingStr.length;
        const padTo = Math.ceil(len / 4) * 4;
        workingStr = workingStr.padStart(padTo, '0');
    }
    let groups = [];
    if (base === 'bin') {
        let reversed = workingStr.split('').reverse().join('');
        for (let i = 0; i < reversed.length; i += 4) {
            groups.push(reversed.substr(i, 4).split('').reverse().join(''));
        }
        return groups.reverse().join(' ');
    } else if (base === 'hex') {
        let reversed = workingStr.split('').reverse().join('');
        for (let i = 0; i < reversed.length; i += 2) {
            groups.push(reversed.substr(i, 2).split('').reverse().join(''));
        }
        return groups.reverse().join(' ');
    } else if (base === 'oct') {
        let reversed = workingStr.split('').reverse().join('');
        for (let i = 0; i < reversed.length; i += 3) {
            groups.push(reversed.substr(i, 3).split('').reverse().join(''));
        }
        return groups.reverse().join(' ');
    } else if (base === 'dec') {
        let reversed = workingStr.split('').reverse().join('');
        for (let i = 0; i < reversed.length; i += 3) {
            groups.push(reversed.substr(i, 3).split('').reverse().join(''));
        }
        return groups.reverse().join(' ');
    }
    return workingStr;
}

// Маска для выбранной разрядности
function getMask() {
    if (progBits === 64) return (1n << 64n) - 1n;
    return (1n << BigInt(progBits)) - 1n;
}

function maskValue(value) {
    return value & getMask();
}

// Signed/Unsigned вычисление
function computeSignedUnsigned(value, bits) {
    if (bits === 0) return { signed: value.toString(), unsigned: value.toString() };
    const limit = 1n << BigInt(bits - 1);
    let signed;
    if (value >= limit) {
        signed = (value - (limit << 1n)).toString();
    } else {
        signed = value.toString();
    }
    return { signed, unsigned: value.toString() };
}

// ========== Преобразование выражений ==========
function convertWholeExpression(expression, fromBase, toBase) {
    if (!expression || expression.trim() === "") return expression;
    let tokens = [];
    let i = 0;
    while (i < expression.length) {
        let ch = expression[i];
        if (ch === '<' && expression[i+1] === '<') {
            tokens.push('<<');
            i += 2;
        } else if (ch === '>' && expression[i+1] === '>') {
            tokens.push('>>');
            i += 2;
        } else if ("+-*/%()&|^~".includes(ch)) {
            tokens.push(ch);
            i++;
        } else if (ch.match(/\s/)) {
            i++;
        } else {
            let token = "";
            while (i < expression.length && !"+-*/%()<> \t\n&|^~".includes(expression[i])) {
                token += expression[i];
                i++;
            }
            if (token) tokens.push(token);
        }
    }
    
    let convertedTokens = [];
    for (let token of tokens) {
        if ("+-*/%()&|^~".includes(token) || token === '<<' || token === '>>') {
            convertedTokens.push(token);
        } else {
            let decimalValue = convertToDecimal(token, fromBase);
            let newValue = convertFromDecimal(decimalValue, toBase);
            convertedTokens.push(newValue);
        }
    }
    return convertedTokens.join("");
}

function preprocessExpression(expr, mask) {
    let result = expr.replace(/~(\d+n)/g, `(mask ^ $1)`);
    result = result.replace(/~\(([^()]+)\)/g, `(mask ^ ($1))`);
    result = result.replace(/(\d+n|\([^()]+\))\s*>>\s*(\d+n)/g, `((($1) & mask) >> ($2)) & mask`);
    result = result.replace(/(\d+n|\([^()]+\))\s*<<\s*(\d+n)/g, `(($1) << ($2)) & mask`);
    return result;
}

function evaluateProgExpression() {
    let expr = progExpression.trim();
    if (expr === "") return null;

    let tokens = [];
    let i = 0;
    while (i < expr.length) {
        let ch = expr[i];
        if (ch === '<' && expr[i+1] === '<') {
            tokens.push('<<');
            i += 2;
        } else if (ch === '>' && expr[i+1] === '>') {
            tokens.push('>>');
            i += 2;
        } else if ("+-*/%()&|^~".includes(ch)) {
            tokens.push(ch);
            i++;
        } else if (ch.match(/\s/)) {
            i++;
        } else {
            let token = "";
            while (i < expr.length && !"+-*/%()<> \t\n&|^~".includes(expr[i])) {
                token += expr[i];
                i++;
            }
            if (token) tokens.push(token);
        }
    }

    let bigIntTokens = [];
    for (let token of tokens) {
        if ("+-*/%()&|^~".includes(token) || token === '<<' || token === '>>') {
            bigIntTokens.push(token);
        } else {
            let num = convertToDecimal(token, progCurrentBase);
            bigIntTokens.push(num.toString() + 'n');
        }
    }

    let bigIntExpr = bigIntTokens.join(" ");
    const mask = getMask();
    let processedExpr = preprocessExpression(bigIntExpr, mask);
    try {
        const fn = new Function('mask', 'return (' + processedExpr + ')');
        let result = fn(mask);
        if (typeof result === 'bigint') {
            result = maskValue(result);
            return result;
        } else {
            return null;
        }
    } catch (err) {
        console.warn("Evaluation error:", err);
        return null;
    }
}

// ========== История и отображение ==========
function addProgHistoryEntry(expressionStr, resultDisplayStr, base) {
    const now = new Date();
    const timestamp = `${now.getDate().toString().padStart(2,'0')}.${(now.getMonth()+1).toString().padStart(2,'0')}.${now.getFullYear()} ${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
    progHistoryEntries.unshift({ timestamp, expression: expressionStr, result: resultDisplayStr, base: base.toUpperCase() });
    if (progHistoryEntries.length > 50) progHistoryEntries.pop();
    renderProgHistory();
}

function renderProgHistory() {
    if (!progHistoryListDiv) return;
    progHistoryListDiv.innerHTML = "";
    const count = progHistoryEntries.length;
    if (progHistoryCountSpan) progHistoryCountSpan.innerText = `${count} ${getDeclension(count)}`;
    
    if (count === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.className = "empty-history";
        emptyMsg.innerText = "Нет записей";
        progHistoryListDiv.appendChild(emptyMsg);
    } else {
        progHistoryEntries.forEach(entry => {
            const itemDiv = document.createElement("div");
            itemDiv.className = "history-item";
            itemDiv.innerHTML = `
                <div class="history-time">📅 ${escapeHtml(entry.timestamp)}</div>
                <div class="history-expr">${escapeHtml(entry.expression)} = <strong>${escapeHtml(entry.result)}</strong> (${entry.base})</div>
            `;
            progHistoryListDiv.appendChild(itemDiv);
        });
    }
}

function updateProgDisplay() {
    if (!progExpressionDiv) return;
    let displayText = progExpression;
    // Если выражение – одиночное число (без операторов), форматируем
    if (progExpression !== "" && !progExpression.match(/[+\-*/%&|^~<>()]/)) {
        let formatted;
        if (progCurrentBase === 'dec') {
            let decValue = convertToDecimal(progExpression, progCurrentBase);
            decValue = maskValue(decValue);
            let signedStr = toSignedString(decValue, progBits);
            formatted = formatWithGroups(signedStr, 'dec');
        } else {
            formatted = formatWithGroups(progExpression, progCurrentBase);
        }
        if (formatted) displayText = formatted;
    }
    if (progExpression === "") displayText = "0";
    progExpressionDiv.innerText = displayText;
    
    let lastNumber = extractLastNumber(progExpression);
    if (lastNumber !== null) {
        let dec = convertToDecimal(lastNumber, progCurrentBase);
        dec = maskValue(dec);
        // обновление signed/unsigned
        if (signedSpan && unsignedSpan) {
            const { signed, unsigned } = computeSignedUnsigned(dec, progBits);
            signedSpan.innerText = signed;
            unsignedSpan.innerText = unsigned;
        }
        // Предпросмотр
        if (previewDec) {
            let signedDec = toSignedString(dec, progBits);
            previewDec.innerText = formatWithGroups(signedDec, 'dec');
        }
        if (previewHex) previewHex.innerText = formatWithGroups(convertFromDecimal(dec, 'hex'), 'hex');
        if (previewBin) previewBin.innerText = formatWithGroups(convertFromDecimal(dec, 'bin'), 'bin');
        if (previewOct) previewOct.innerText = formatWithGroups(convertFromDecimal(dec, 'oct'), 'oct');
        return;
    } else {
        if (signedSpan) signedSpan.innerText = "?";
        if (unsignedSpan) unsignedSpan.innerText = "?";
        if (previewDec) previewDec.innerText = "?";
        if (previewHex) previewHex.innerText = "?";
        if (previewBin) previewBin.innerText = "?";
        if (previewOct) previewOct.innerText = "?";
    }
}

function extractLastNumber(expr) {
    let match = expr.match(/[0-9A-Fa-f]+(?!.*[0-9A-Fa-f])/);
    return match ? match[0] : null;
}

// ========== Обработка ввода ==========
function handleProgInput(value) {
    if (progResetNext && /[0-9A-Fa-f()]/.test(value)) {
        progExpression = "";
        progResetNext = false;
    }
    if (value === "CLEAR") {
        progExpression = "";
        progResetNext = false;
        updateProgDisplay();
        return;
    }
    if (value === "CE") {
        if (progExpression.length > 0 && progExpression !== "Ошибка") {
            let trimmed = progExpression.trimEnd();
            let match = trimmed.match(/([+\-*/%&|^~]|<<|>>)$/);
            if (match) {
                let operator = match[1];
                progExpression = trimmed.slice(0, -operator.length);
                progExpression = progExpression.replace(/\s+$/, '');
            } else {
                progExpression = progExpression.slice(0, -1);
            }
            if (progExpression === "") progExpression = "";
            updateProgDisplay();
        }
        return;
    }
    
    if (value === '+' || value === '-' || value === '*' || value === '/' || value === '%' || value === '<<' || value === '>>' || value === '&' || value === '|' || value === '^' || value === '~') {
        if (progResetNext) {
            progResetNext = false;
            progExpression = progExpression.trim() + " " + value + " ";
            updateProgDisplay();
            return;
        }
        if (progExpression === "") progExpression = "0";
        let lastToken = progExpression.split(/\s+/).pop();
        if (lastToken === '+' || lastToken === '-' || lastToken === '*' || lastToken === '/' || lastToken === '%' || lastToken === '<<' || lastToken === '>>' || lastToken === '&' || lastToken === '|' || lastToken === '^' || lastToken === '~') {
            let newExpr = progExpression.slice(0, -lastToken.length).trimEnd();
            progExpression = newExpr + " " + value + " ";
        } else {
            progExpression += " " + value + " ";
        }
        updateProgDisplay();
        return;
    }
    
    if (isValidForBase(value, progCurrentBase) || value === '(' || value === ')') {
        progExpression += value;
        updateProgDisplay();
    }
}

function evaluateProg() {
    if (progExpression === "") return;
    let result = evaluateProgExpression();
    if (result === null) {
        progExpression = "Ошибка";
        updateProgDisplay();
        progResetNext = true;
        return;
    }
    let unsignedResult = result;
    let displayResultStr;
    if (progCurrentBase === 'dec') {
        displayResultStr = toSignedString(result, progBits);
    } else {
        displayResultStr = convertFromDecimal(result, progCurrentBase);
    }
    addProgHistoryEntry(progExpression, displayResultStr, progCurrentBase);
    let resultStr = convertFromDecimal(result, progCurrentBase);
    progExpression = resultStr;
    updateProgDisplay();
    progResetNext = true;
}

// ========== Смена системы счисления ==========
function changeProgBase(newBase) {
    if (progExpression !== "" && progExpression !== "0" && !progResetNext) {
        let newExpression = convertWholeExpression(progExpression, progCurrentBase, newBase);
        if (newExpression !== null && newExpression !== undefined) {
            progExpression = newExpression;
        }
    }
    progCurrentBase = newBase;
    updateProgDisplay();
    const panel = document.getElementById('programmerPanel');
    if (panel) updateButtonsState(panel, newBase);
}

// ========== Переключение разрядности ==========
function changeBitness() {
    if (progBits === 64) progBits = 8;
    else if (progBits === 8) progBits = 16;
    else if (progBits === 16) progBits = 32;
    else if (progBits === 32) progBits = 64;
    updateBitnessButtonText();
    updateProgDisplay();
}

function updateBitnessButtonText() {
    const btn = document.querySelector('#bitnessToggleBtn');
    if (!btn) return;
    switch (progBits) {
        case 8: btn.innerText = 'BYTE'; break;
        case 16: btn.innerText = 'WORD'; break;
        case 32: btn.innerText = 'DWORD'; break;
        case 64: btn.innerText = 'QWORD'; break;
        default: btn.innerText = `${progBits} бит`;
    }
}

function initBitnessToggle(panel) {
    const btn = panel.querySelector('#bitnessToggleBtn');
    if (btn) {
        btn.removeEventListener('click', bitnessToggleHandler);
        btn.addEventListener('click', bitnessToggleHandler);
    }
}

function bitnessToggleHandler(e) {
    changeBitness();
}

// ========== Обновление состояния кнопок ==========
function updateButtonsState(panel, base) {
    const allButtons = panel.querySelectorAll('[data-prog]');
    allButtons.forEach(btn => {
        const val = btn.getAttribute('data-prog');
        let enabled = false;
        if (base === 'dec') enabled = /^[0-9]$/.test(val);
        else if (base === 'hex') enabled = /^[0-9A-Fa-f]$/.test(val);
        else if (base === 'bin') enabled = /^[01]$/.test(val);
        else if (base === 'oct') enabled = /^[0-7]$/.test(val);
        // Операторы, скобки, AC, CE, = всегда активны
        if (val === '(' || val === ')' || val === '+' || val === '-' || val === '*' || val === '/' || val === '%' || val === '<<' || val === '>>' || val === '&' || val === '|' || val === '^' || val === '~' || val === 'CLEAR' || val === 'CE' || btn.id === 'progClear' || btn.id === 'progEquals') {
            enabled = true;
        }
        btn.disabled = !enabled;
        if (!enabled) btn.classList.add('disabled-btn');
        else btn.classList.remove('disabled-btn');
    });
}

function initProgrammerButtons(panel) {
    const btns = panel.querySelectorAll("[data-prog]");
    btns.forEach(btn => {
        btn.removeEventListener("click", progClickHandler);
        btn.addEventListener("click", progClickHandler);
    });
    const clearBtn = panel.querySelector("#progClear");
    if (clearBtn) clearBtn.addEventListener("click", () => { progExpression = ""; progResetNext = false; updateProgDisplay(); });
    const equalsBtn = panel.querySelector("#progEquals");
    if (equalsBtn) equalsBtn.addEventListener("click", evaluateProg);
    const clearHistoryBtn = panel.querySelector("#clearProgHistoryBtn");
    if (clearHistoryBtn) clearHistoryBtn.addEventListener("click", () => { progHistoryEntries = []; renderProgHistory(); });
    
    const bitwiseSelect = panel.querySelector('#bitwiseOpSelect');
    if (bitwiseSelect) {
        bitwiseSelect.removeEventListener('change', bitwiseSelectHandler);
        bitwiseSelect.addEventListener('change', bitwiseSelectHandler);
    }
}

function bitwiseSelectHandler(e) {
    const op = e.target.value;
    if (!op) return;
    handleProgInput(op);
    e.target.value = "";
}

function initBaseSwitchers(panel) {
    const baseBtns = panel.querySelectorAll(".base-btn");
    baseBtns.forEach(btn => {
        btn.removeEventListener("click", baseClickHandler);
        btn.addEventListener("click", baseClickHandler);
    });
}

function progClickHandler(e) {
    e.stopPropagation();
    let val = e.currentTarget.getAttribute("data-prog");
    handleProgInput(val);
}

function baseClickHandler(e) {
    let base = e.currentTarget.getAttribute("data-base");
    const panel = e.currentTarget.closest('#programmerPanel');
    if (panel) {
        panel.querySelectorAll(".base-btn").forEach(btn => btn.classList.remove("active"));
        e.currentTarget.classList.add("active");
        changeProgBase(base);
    }
}

// ========== Обработка клавиатуры ==========
export function handleKeyboard(e) {
    const key = e.key;
    // Функциональные клавиши F1-F12 не трогаем
    if (key.startsWith('F') && key.length >= 2 && !isNaN(parseInt(key[1]))) {
        return;
    }
    // F1-F12 больше не блокируются
    if (key === 'Alt' || key === 'Control' || key === 'Meta' || key === 'Shift' || key === 'Tab' || key === 'CapsLock') { 
        e.preventDefault(); 
        return; 
    }

    if (/[0-9]/.test(key)) { e.preventDefault(); handleProgInput(key); }
    else if (key === '+' || key === '-' || key === '*' || key === '/') { e.preventDefault(); handleProgInput(key); }
    else if (key === '%') { e.preventDefault(); handleProgInput('%'); }
    else if (key === '(') { e.preventDefault(); handleProgInput('('); }
    else if (key === ')') { e.preventDefault(); handleProgInput(')'); }
    else if (key === '&') { e.preventDefault(); handleProgInput('&'); }
    else if (key === '|') { e.preventDefault(); handleProgInput('|'); }
    else if (key === '^') { e.preventDefault(); handleProgInput('^'); }
    else if (key === '~') { e.preventDefault(); handleProgInput('~'); }
    else if (key === 'Enter' || key === '=') { e.preventDefault(); evaluateProg(); }
    else if (key === 'Escape') { e.preventDefault(); progExpression = ""; progResetNext = false; updateProgDisplay(); }
    else if (key === 'Backspace') { 
        e.preventDefault(); 
        if (progExpression.length > 0 && progExpression !== "Ошибка") {
            let trimmed = progExpression.trimEnd();
            let match = trimmed.match(/([+\-*/%&|^~]|<<|>>)$/);
            if (match) {
                let operator = match[1];
                progExpression = trimmed.slice(0, -operator.length);
                progExpression = progExpression.replace(/\s+$/, '');
            } else {
                progExpression = progExpression.slice(0, -1);
            }
            if (progExpression === "") progExpression = "";
            updateProgDisplay();
        }
    }
    else if (key === 'a' || key === 'b' || key === 'c' || key === 'd' || key === 'e' || key === 'f') {
        if (progCurrentBase === 'hex') { e.preventDefault(); handleProgInput(key.toUpperCase()); }
    }
}

export function unload() {}