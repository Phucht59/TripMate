import { createRoot } from 'react-dom/client';
import { prepareGlassEngine } from './src/components/liquid-glass/engine';
import GlassLayer from './src/components/liquid-glass/glass-layer';
import { glassMaterials } from './src/components/tripmate/glassMaterial';
import '@fontsource-variable/inter';

const samples = ['Obsidian','Porcelain','Hội An','Tương phản','Nhiều lớp','Chuyển động'];
const modes = ['CSS', 'Mặc định', 'TripMate'];
const backgrounds = ['#101114','#faf8f5','#23272c','repeating-linear-gradient(115deg,#151920 0 16px,#fff 16px 32px)',
  'radial-gradient(at 70% 20%,#ffaa73,transparent 55%),linear-gradient(110deg,#33447d,#508b83)', '#26374c'];
function Lab() {
  return <><style>{`
    body{background:#181a1f;color:white;font:16px 'Inter Variable',sans-serif;margin:24px}
    main{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    section{border-radius:18px;position:relative;overflow:hidden;display:grid;place-items:center;height:145px;isolation:isolate}
    img{width:100%;height:100%;object-fit:cover;position:absolute}
    section span{position:absolute;top:10px;left:12px;font-size:12px;background:#111c;padding:4px 8px;color:white;border-radius:14px}
    b{display:flex;align-items:center;gap:30px;padding:16px 26px;position:relative;isolation:isolate;border-radius:32px;color:white;text-shadow:0 1px 3px #000}
    .css{background:#20283766;backdrop-filter:blur(12px);border:1px solid #fff3}
    .move{position:absolute;background:#ff6f4f;border-radius:50%;height:126px;width:126px;left:12%;animation:drift 2s ease-in-out infinite alternate}
    @keyframes drift{to{transform:translateX(140px)}}
    @media(prefers-reduced-motion:reduce){.move{animation:none}}
  `}</style><main>{modes.map(mode=><h3 key={mode}>{mode}</h3>)}
    {samples.flatMap((label,i)=>modes.map((mode,j)=><section key={label+mode} style={{background:backgrounds[i]}}>
      {i===2 && <img alt="" src="/assets/catalog/hoi-an-evening.webp"/>}
      {i===5 && <div className="move"/>}
      <span>{label}</span>
      <b className={j?'lens':'css'} style={i===1?{color:'#121721',textShadow:'none'}:{}}>
        {!!j && <GlassLayer {...(j===2?glassMaterials.dock:{})} backdrop="section" live={i===5 && !matchMedia('(prefers-reduced-motion:reduce)').matches}/>}
        <strong>Khám phá</strong> →
      </b>
    </section>))}
  </main></>;
}
if (import.meta.env.DEV) void prepareGlassEngine().then(ok => {
  if (ok) createRoot(document.getElementById('root')!).render(<Lab/>);
  else document.body.textContent='WebGL2 không khả dụng';
});
