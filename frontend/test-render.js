const renderMarkdown = (text) => {
    if (!text) return '';
    let html = String(text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre style="background:#1e293b;color:#6ee7b7;border-radius:8px;padding:12px;margin:8px 0;overflow-x:auto;font-size:13px;font-family:monospace"><code>$2</code></pre>')
        .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;color:#7c3aed;padding:1px 6px;border-radius:4px;font-size:13px;font-family:monospace">$1</code>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/^### (.+)$/gm, '<h3 style="font-size:15px;font-weight:700;margin:10px 0 4px">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 style="font-size:17px;font-weight:700;margin:10px 0 4px">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 style="font-size:19px;font-weight:700;margin:10px 0 4px">$1</h1>')
        .replace(/^[*-] (.+)$/gm, '<div style="display:flex;gap:6px;margin-left:12px"><span>•</span><span>$1</span></div>')
        .replace(/^(\d+)\. (.+)$/gm, '<div style="display:flex;gap:6px;margin-left:12px"><span>$1.</span><span>$2</span></div>')

    html = html
        .replace(/^\|(.+)\|[ \t]*\r?\n\|(?:[-: ]+\|)+[ \t]*(?:\r?\n|$)/gm, (match, p1) => {
            const cells = p1.split('|').map(s => `<th style="border:1px solid #e2e8f0;padding:8px 12px;text-align:left;background:#f8fafc;font-weight:600">${s.trim()}</th>`).join('');
            return `<div style="overflow-x:auto;margin:12px 0"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>${cells}</tr></thead><tbody>\n`;
        })
        .replace(/^\|(.+)\|[ \t]*(?=\r?\n|$)/gm, (match, p1) => {
            if (!match.includes('---')) {
                const cells = p1.split('|').map(s => `<td style="border:1px solid #e2e8f0;padding:8px 12px">${s.trim()}</td>`).join('');
                return `<tr>${cells}</tr>\n`;
            }
            return '';
        })
        .replace(/(<\/tr>\n)(?!<tr>)/g, '$1</tbody></table></div>\n');

    html = html.replace(/\n/g, '<br/>');

    html = html.replace(/<br\/>\s*<(pre|h[1-3]|div|table|thead|tbody|tr)/g, '<$1');
    html = html.replace(/<\/(pre|h[1-3]|div|table|thead|tbody|tr)>\s*<br\/>/g, '</$1>');
    html = html.replace(/<tr>\s*<\/tr>/g, '');

    return html;
};

const text = `

ரியாக்ட்டில் useState ஐ புரிந்துகொள்வது 
useState என்பது ரியாக்ட்டில் உள்ள ஒரு அடிப்படை ஹூக் ஆகும், இது செயல்பாட்டு உறுப்புகளுக்கு நிலையை சேர்க்க அனுமதிக்கிறது. வேறு வார்த்தைகளில், இது உறுப்பில் மதிப்புகளை சேமிக்கவும் புதுப்பிக்கவும் அனுமதிக்கிறது, இதனால் உறுப்பு இயங்குநிலையிலும் இடைவினையிலும் ஆகிறது.`;

console.log(renderMarkdown(text));
