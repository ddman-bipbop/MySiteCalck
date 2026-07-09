import { getDeclension, escapeHtml } from '../../shared/utils.js';
import { copyToClipboard } from '../../core/main.js';

let currentExpression = "";
let resetNextInput = false;
let historyEntries = [];

let expressionDiv, historyListDiv, historyCountSpan;

export function init(containerId = 'standardPanel') {
    const panel = document.getElementById(containerId);
    if (!panel) return;
    expressionDiv = panel.querySelector('#calcExpression');
    const displayContainer = panel.querySelector('.calc-display');
    if (displayContainer) {
        displayContainer.style.cursor = 'pointer';
        displayContainer.addEventListener('click', (e) => {
            let textToCopy = currentExpression && currentExpression !== "Ошибка" ? currentExpression : "0";
            // Убираем пробелы группировки для копирования? Оставим как есть.
            copyToClipboard(textToCopy, e);
            // Визуальный эффект
            displayContainer.classList.add('copy-flash');
            setTimeout(() => displayContainer.classList.remove('copy-flash'), 200);
        });
    }

    historyListDiv = panel.querySelector('#historyList');
    historyCountSpan = panel.querySelector('#historyCount');

    
    
    seedDemoHistory();
    renderHistory();
    currentExpression = "";
    resetNextInput = false;
    updateDisplay();
    initButtons(panel);
}

function updateDisplay() {
    if (!expressionDiv) return;
    if (currentExpression === "" || currentExpression === null) {
        expressionDiv.innerText = "0";
        expressionDiv.classList.add("expression-placeholder");
    } else {
        expressionDiv.innerText = currentExpression;
        expressionDiv.classList.remove("expression-placeholder");
    }
}

function safeEvaluate(expr) {
    if (!expr || expr.trim() === "") return null;
    let processed = expr.trim();

    function replacePercent(expression) {
        let pattern = /((?:\d+(?:\.\d+)?|\([^()]+\)))\s*([+\-*/])\s*(\d+(?:\.\d+)?)%/g;
        let result = expression;
        let match;
        while ((match = pattern.exec(result)) !== null) {
            let left = match[1];
            let op = match[2];
            let right = match[3];
            let replacement = "";
            switch (op) {
                case '+': replacement = `${left} * (1 + ${right} / 100)`; break;
                case '-': replacement = `${left} * (1 - ${right} / 100)`; break;
                case '*': replacement = `${left} * (${right} / 100)`; break;
                case '/': replacement = `${left} / (${right} / 100)`; break;
                default: replacement = `${left} ${op} (${right}/100)`;
            }
            result = result.substring(0, match.index) + replacement + result.substring(match.index + match[0].length);
            pattern.lastIndex = 0;
        }
        return result;
    }

    let oldProcessed = "";
    let iter = 0;
    while (oldProcessed !== processed && iter < 10) {
        oldProcessed = processed;
        processed = replacePercent(processed);
        iter++;
    }
    processed = processed.replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)');
    processed = processed.replace(/\s+/g, '');

    try {
        const fn = new Function('return (' + processed + ')');
        let result = fn();
        if (isNaN(result) || !isFinite(result)) throw new Error("Invalid calculation");
        result = parseFloat(result.toFixed(10));
        if (Math.abs(result) > 1e12) return result.toExponential(8);
        return result;
    } catch (err) {
        console.warn("Evaluation error:", err);
        return null;
    }
}

function addHistoryEntry(expressionStr, resultValue) {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const timestamp = `${day}.${month}.${year} ${hours}:${minutes}`;

    let resultFormatted;
    if (typeof resultValue === 'number') {
        resultFormatted = Number.isInteger(resultValue) ? resultValue.toString() : resultValue.toString().replace(/\.?0+$/, '');
    } else {
        resultFormatted = String(resultValue);
    }

    historyEntries.unshift({ timestamp, expression: expressionStr, result: resultFormatted });
    if (historyEntries.length > 50) historyEntries.pop();
    renderHistory();
}

function clearHistory() {
    historyEntries = [];
    renderHistory();
}

function renderHistory() {
    if (!historyListDiv) return;
    historyListDiv.innerHTML = "";
    const count = historyEntries.length;
    if (historyCountSpan) historyCountSpan.innerText = `${count} ${getDeclension(count)}`;

    if (count === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.className = "empty-history";
        emptyMsg.innerText = "Нет записей сессии";
        historyListDiv.appendChild(emptyMsg);
    } else {
        historyEntries.forEach(entry => {
            const itemDiv = document.createElement("div");
            itemDiv.className = "history-item";
            itemDiv.innerHTML = `
                <div class="history-time">📅 ${escapeHtml(entry.timestamp)}</div>
                <div class="history-expr">${escapeHtml(entry.expression)} = <strong>${escapeHtml(entry.result)}</strong></div>
            `;
            historyListDiv.appendChild(itemDiv);
        });
    }
}

function evaluateCurrent() {
    let expr = currentExpression.trim();
    if (expr === "" || expr === "0") return;
    const lastChar = expr.slice(-1);
    if (['+', '-', '*', '/'].includes(lastChar)) return;
    const result = safeEvaluate(expr);
    if (result === null || isNaN(result)) {
        currentExpression = "Ошибка";
        updateDisplay();
        resetNextInput = true;
        return;
    }
    addHistoryEntry(currentExpression, result);
    let resultStr = Number.isInteger(result) ? result.toString() : result.toString();
    if (resultStr.length > 20) resultStr = result.toFixed(8).replace(/\.?0+$/, '');
    currentExpression = resultStr;
    updateDisplay();
    resetNextInput = true;
}

function addOperatorWithSpaces(operator) {
    if (currentExpression === "Ошибка") {
        currentExpression = "";
        resetNextInput = false;
    }
    if (resetNextInput) {
        if (currentExpression === "" || currentExpression === "0") {
            currentExpression = "0 " + operator + " ";
        } else {
            currentExpression = currentExpression.trim() + " " + operator + " ";
        }
        resetNextInput = false;
        updateDisplay();
        return;
    }
    if (currentExpression === "") {
        currentExpression = "0 " + operator + " ";
        updateDisplay();
        return;
    }
    let trimmed = currentExpression.trimEnd();
    let lastChar = trimmed.slice(-1);
    if (['+', '-', '*', '/'].includes(lastChar)) {
        trimmed = trimmed.slice(0, -1).trimEnd();
        currentExpression = trimmed + " " + operator + " ";
        updateDisplay();
        return;
    }
    currentExpression = currentExpression.trimEnd() + " " + operator + " ";
    updateDisplay();
}

function handleStandardInput(value) {
    if (currentExpression === "Ошибка") {
        currentExpression = "";
        resetNextInput = false;
    }

    if (value === '%') {
        if (resetNextInput) {
            currentExpression = "";
            resetNextInput = false;
        }
        let trimmed = currentExpression.trimEnd();
        let lastChar = trimmed.slice(-1);
        if (lastChar && ['+', '-', '*', '/', '%'].includes(lastChar)) return;
        currentExpression += '%';
        updateDisplay();
        return;
    }

    if (['+', '-', '*', '/'].includes(value)) {
        addOperatorWithSpaces(value);
        return;
    }

    if (resetNextInput && /[0-9(.]/.test(value)) {
        currentExpression = "";
        resetNextInput = false;
    } else if (resetNextInput) {
        resetNextInput = false;
    }

    if (value === "CLEAR") {
        currentExpression = "";
        resetNextInput = false;
        updateDisplay();
        return;
    }

    if (value === ".") {
        let parts = currentExpression.split(/\s+/);
        let lastToken = parts[parts.length - 1];
        if (lastToken && lastToken.includes(".")) return;
    }

    currentExpression += value;
    updateDisplay();
}

function seedDemoHistory() {
    historyEntries.push({ timestamp: "17.03.2025 0:52", expression: "256 + 128", result: "384" });
    historyEntries.push({ timestamp: "16.03.2025 14:23", expression: "45 × 2", result: "90" });
    historyEntries.push({ timestamp: "16.03.2025 09:15", expression: "100 / 4", result: "25" });
    historyEntries.push({ timestamp: "15.03.2025 19:47", expression: "(12 + 8) × 3", result: "60" });
    historyEntries.reverse();
}

function initButtons(panel) {
    const inputBtns = panel.querySelectorAll("[data-input]");
    inputBtns.forEach(btn => {
        btn.removeEventListener("click", standardClickHandler);
        btn.addEventListener("click", standardClickHandler);
    });
    const acBtn = panel.querySelector("[data-action='clear']");
    if (acBtn) acBtn.addEventListener("click", () => { currentExpression = ""; resetNextInput = false; updateDisplay(); });
    const equalsBtn = panel.querySelector("#equalsBtn");
    if (equalsBtn) equalsBtn.addEventListener("click", () => {
        if (currentExpression === "Ошибка") { currentExpression = ""; updateDisplay(); resetNextInput = false; return; }
        if (currentExpression && currentExpression.trim() !== "" && currentExpression !== "0") evaluateCurrent();
    });
    const clearHistoryBtn = panel.querySelector("#clearAllHistoryBtn");
    if (clearHistoryBtn) clearHistoryBtn.addEventListener("click", clearHistory);
}

function standardClickHandler(e) {
    e.stopPropagation();
    let val = e.currentTarget.getAttribute("data-input");
    if (val === "%") handleStandardInput("%");
    else if (val === "/") handleStandardInput("/");
    else if (val === "*") handleStandardInput("*");
    else if (val === "-") handleStandardInput("-");
    else if (val === "+") handleStandardInput("+");
    else handleStandardInput(val);
}

export function handleKeyboard(e) {
    const key = e.key;
    // Функциональные клавиши F1-F12 не трогаем, пусть браузер обрабатывает сам
    if (key.startsWith('F') && key.length >= 2 && !isNaN(parseInt(key[1]))) {
        return; // не вызываем preventDefault()
    }
    // Блокировка только клавиш-модификаторов, F1-F12 больше не блокируются
    if (key === 'Alt' || key === 'Control' || key === 'Meta' || key === 'Shift' || key === 'Tab' || key === 'CapsLock') { 
        e.preventDefault(); 
        return; 
    }

    if (/[0-9]/.test(key)) { e.preventDefault(); handleStandardInput(key); }
    else if (key === '.') { e.preventDefault(); handleStandardInput('.'); }
    else if (key === '+' || key === '-' || key === '*' || key === '/') { e.preventDefault(); handleStandardInput(key); }
    else if (key === '%') { e.preventDefault(); handleStandardInput('%'); }
    else if (key === '(') { e.preventDefault(); handleStandardInput('('); }
    else if (key === ')') { e.preventDefault(); handleStandardInput(')'); }
    else if (key === 'Enter' || key === '=') { e.preventDefault(); if (currentExpression && currentExpression !== "Ошибка") evaluateCurrent(); }
    else if (key === 'Escape') { e.preventDefault(); currentExpression = ""; resetNextInput = false; updateDisplay(); }
    else if (key === 'Backspace') { 
        e.preventDefault(); 
        if (currentExpression.length > 0 && currentExpression !== "Ошибка") {
            let trimmed = currentExpression.trimEnd();
            let match = trimmed.match(/([+\-*/%])$/);
            if (match) {
                let operator = match[1];
                currentExpression = trimmed.slice(0, -operator.length);
                currentExpression = currentExpression.replace(/\s+$/, '');
            } else {
                currentExpression = currentExpression.slice(0, -1);
            }
            if (currentExpression === "") updateDisplay();
            else updateDisplay();
        }
    }
}

export function unload() {
    // Ничего не делаем
}