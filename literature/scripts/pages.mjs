import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const get=name=>read('web/'+name,'utf8');
const out='pages/';
mkdirSync(out,{recursive:true});
const login=`<div id="login">
<header><div class="wrap top"><div class="brand"><svg viewBox="0 0 36 36" aria-hidden="true"><path stroke="currentColor" stroke-width="4.3" d="M18 0v36M0 18h36M2.41 9l31.18 18M2.41 27L33.59 9M9 2.41l18 31.18M9 33.59L27 2.41"/></svg>ИСКРА</div>
<div class="spacer"></div><a class="muted" href="https://github.com/meshcheryakovaa/iskra_spark">О проекте ↗</a></div></header>
<main class="wrap"><div class="empty"><div id="illustration"></div>
<h1>Научная библиотека</h1>
<p id="message" role="status">Добавляйте работы через ChatGPT, ищите по аннотациям<br class="desk"> и анализируйте публикации по темам, журналам и годам.</p>
<button id="start" class="primary">Войти через ChatGPT →</button>
<p class="muted">Доступ для владельца библиотеки · Сеанс на один час</p>
<a class="muted" href="https://iskra-spark-library.alexanderrichard00.chatgpt.site/">Открыть закрытую версию</a>
<noscript>Для работы библиотеки включите JavaScript.</noscript>
</div></main></div>`;
const html=get('index.html').replace('/style.css','./style.css').replace('/app.js','./app.js')
 .replace('<head>',`<head><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; connect-src https://chzdsaqvzptfbdwgxrqv.supabase.co; base-uri 'none'; form-action 'none'; object-src 'none'">`)
 .replace('<body>','<body>'+login+'<div id="private" hidden>').replace('</body>','</div></body>')
 .replace('MCP</small></button>','MCP</small></button><button id="logout" class="clear">Выйти</button>');
const code=get('app.js').replace(/async function api\(data\)\{[\s\S]*?\n\}/,'');
if(code.includes("fetch('/api'")||!html.includes('id="logout"'))throw Error("Check Pages adapter");
write(out+'index.html',html);
write(out+'style.css',get('style.css')+'\n#login .empty{min-height:65vh}#login .art{margin-bottom:26px}#login p{max-width:560px}#login .top{padding-bottom:10px}#login .muted{margin-bottom:8px}#login .primary{padding:0 24px}#logout{min-height:30px}@media(max-width:720px){.top{gap:6px;flex-wrap:wrap;height:auto;padding:10px 0}.top .brand{font-size:17px}.top .brand svg{width:24px}.top>button{padding:0 5px;font-size:13px}.top small,#dot{display:none}nav{order:5;width:100%;height:44px;justify-content:center}}');
write(out+'app.js','function startLibrary(api){\n'+code+'\n}\n'+get('pages.js'));
write(out+'.nojekyll','\n');
