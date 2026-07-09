import { init as initStandard, handleKeyboard as standardKeyboard, unload as unloadStandard } from '../modes/standard/script.js';
import { init as initProgrammer, handleKeyboard as programmerKeyboard, unload as unloadProgrammer } from '../modes/programmer/script.js';

let currentKeyboardHandler = null;
let currentUnload = null;

function switchMode(mode) {
    // Скрыть обе панели
    document.querySelectorAll('.mode-panel').forEach(panel => {
        panel.style.display = 'none';
    });
    
    if (currentUnload) currentUnload();
    
    if (mode === 'standard') {
        const panel = document.getElementById('standardPanel');
        if (panel) panel.style.display = 'block';
        initStandard('standardPanel');
        currentKeyboardHandler = standardKeyboard;
        currentUnload = unloadStandard;
    } else if (mode === 'programmer') {
        const panel = document.getElementById('programmerPanel');
        if (panel) panel.style.display = 'block';
        initProgrammer('programmerPanel');
        currentKeyboardHandler = programmerKeyboard;
        currentUnload = unloadProgrammer;
    }
}

function globalKeydownHandler(e) {
    if (currentKeyboardHandler) {
        currentKeyboardHandler(e);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const standardBtn = document.getElementById('standardModeBtn');
    const programmerBtn = document.getElementById('programmerModeBtn');
    
    if (standardBtn) {
        standardBtn.addEventListener('click', () => {
            standardBtn.classList.add('active');
            programmerBtn.classList.remove('active');
            switchMode('standard');
        });
    }
    if (programmerBtn) {
        programmerBtn.addEventListener('click', () => {
            programmerBtn.classList.add('active');
            standardBtn.classList.remove('active');
            switchMode('programmer');
        });
    }
    
    document.addEventListener('keydown', globalKeydownHandler);
    
    // Стартовый режим
    switchMode('standard');
});

// core/main.js (добавить в конец файла)
export function copyToClipboard(text, event) {
    if (!text || text === "Ошибка") return;
    navigator.clipboard.writeText(text).then(() => {
        showCopyNotification(event.target);
    }).catch(err => {
        console.warn('Ошибка копирования: ', err);
    });
}

function showCopyNotification(element) {
    // Создаём уведомление
    const notification = document.createElement('div');
    notification.textContent = '📋 Скопировано!';
    notification.className = 'copy-notification';
    // Позиционируем относительно элемента
    const rect = element.getBoundingClientRect();
    notification.style.position = 'fixed';
    notification.style.left = `${rect.left + rect.width / 2}px`;
    notification.style.top = `${rect.top - 30}px`;
    notification.style.transform = 'translateX(-50%)';
    document.body.appendChild(notification);
    // Анимация исчезновения
    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    }, 1200);
}