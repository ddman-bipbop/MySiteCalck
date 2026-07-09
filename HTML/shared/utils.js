// Общие утилиты для всех режимов

export function getDeclension(n) {
    if (n % 10 === 1 && n % 100 !== 11) return "запись";
    if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return "записи";
    return "записей";
}

export function escapeHtml(str) {
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}