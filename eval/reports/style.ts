export const style = `
:root{color-scheme:light dark;--ink:var(--foreground,light-dark(#172428,#f3f6f7));--rule:var(--border,light-dark(#d5dedd,#374346));--a:var(--chart-1,light-dark(#586893,#a8bbee));--b:var(--chart-2,light-dark(#00715e,#51d9b3))}
body{margin:0;color:var(--ink);font:15px/1.5 var(--font-sans,system-ui);font-variant-numeric:tabular-nums}
main{width:min(100%,940px);margin:auto;padding-block:24px}
header,.legend,.grid{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
figure{margin:18px 0}figcaption{font-size:13px;font-weight:600}svg{display:block;width:100%;max-width:740px}
header{border-bottom:2px solid;padding-bottom:14px}
h1{font-size:clamp(30px,6vw,54px);line-height:1.1;letter-spacing:-.04em;margin:28px 0 8px}
h2{font-size:22px;letter-spacing:-.02em;margin:32px 0 4px}
small{font-size:13px;font-weight:450}.grid h2,h3,th{font-size:13px;margin:12px 0 4px}
p{margin:6px 0 16px;max-width:76ch;overflow-wrap:anywhere}
.legend{justify-content:start;font-size:13px;gap:20px}
.legend span:before{content:"";display:inline-block;width:11px;height:11px;margin-right:6px}
.grid>div{flex:1;min-width:215px}
.bar{display:flex;align-items:center;gap:6px;margin:4px 0;font-size:13px}
.bar i{display:block;height:10px;flex-shrink:1}
.bar{padding-right:65px;position:relative}
.bar i{max-width:100%}.bar b{position:absolute;right:0;font-weight:550}
.baseline,.legend span:first-child:before{background:var(--a)}
.skill,.legend span:last-child:before{background:var(--b)}
table{width:100%;border-collapse:collapse;margin:10px 0 22px;font-size:14px}
td,th{text-align:right;border-bottom:1px solid var(--rule);padding:8px 4px}
td:first-child,th:first-child{text-align:left;width:44%}
td:has(.bar){width:29%;padding-left:8px}table:has(.bar) td:first-child{width:28%}
.faults{display:flex;justify-content:end;gap:3px}.faults span{display:inline-flex;align-items:center;justify-content:center;min-width:16px;width:clamp(16px,3vw,26px);height:22px;font-weight:650;color:light-dark(white,#101d25)}.faults .miss{background:var(--rule);color:var(--ink)}.matrix td:first-child,.matrix th:first-child{width:30%;overflow-wrap:anywhere}
@media(max-width:440px){.faults{gap:1px}.faults span{min-width:12px;width:13px;font-size:10px;height:18px}}
a{color:inherit;text-underline-offset:3px}a:hover{color:var(--b)}
section{margin-top:30px;border-top:2px solid var(--rule)}
details{border-bottom:1px solid var(--rule);margin-top:8px}
summary{padding:10px 0;cursor:pointer;overflow-wrap:anywhere}
code,pre{font:12px/1.55 var(--font-mono,monospace);overflow-wrap:anywhere}
pre{overflow:auto;padding:12px;background:var(--code-background,light-dark(#f3f5f6,#182226))}
.review{white-space:pre-wrap}
.plus{color:var(--success,light-dark(#076448,#8bdfb5))}.minus{color:var(--destructive,light-dark(#a33127,#ffaca5))}
@media(min-width:950px){main{width:min(94%,940px)}}@media(max-width:550px){table{font-size:12px}th{font-size:11px}.bar{padding:0 0 16px;min-width:50px}.bar b{top:10px;font-size:11px}td:first-child,th:first-child{width:38%}}
`;
