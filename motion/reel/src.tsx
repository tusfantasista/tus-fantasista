import React, {useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill,Composition,Img,staticFile,random,registerRoot,useCurrentFrame,useDelayRender,useVideoConfig} from 'remotion';
import {renderer} from './film';

const photos = [
  'fantasista/terakado.webp',
  'archive/1966-1976/1107646942686761.webp',
  'festa60/founding-decade/1976-anniversary-dance-floor.webp',
  'archive/1977-1986/1107675889350533.webp',
  'archive/1987-1996/1107692222682233.webp',
  'archive/1987-1996/1107692106015578.webp',
  'archive/1997-2006/1107721079346014.webp',
  'archive/1997-2006/1107720266012762.webp',
  'archive/2017-2026/776513109355428.webp',
  'archive/2017-2026/2443249799144767.webp',
  'archive/2017-2026/festa-2025-group.webp',
];
const cuts = [
  {i:4,year:1987,cap:'夏合宿',title:'何度も、同じステップを。'},
  {i:7,year:2006,cap:'フォーメーション',title:'みんなで、一つの演技に。'},
  {i:9,year:2021,cap:'OBOG練習会',title:'卒業しても、一緒に踊る。'},
];
const clamp=(n:number)=>Math.min(1,Math.max(n,0));
const smooth=(a:number,b:number,t:number)=>{const n=clamp((t-a)/(b-a));return n*n*(3-2*n)};
const s=(n:number)=>Math.sin(n), c=(n:number)=>Math.cos(n);
type Camera = [number,number,number,number,number,number,number];
function Film({camera,blur=0,opacity=1}:{camera:Camera,blur?:number,opacity?:number}){
  const {width,height}=useVideoConfig();
  const {delayRender,continueRender,cancelRender}=useDelayRender();
  const ref=useRef<HTMLCanvasElement>(null);
  const [draw,setDraw]=useState<ReturnType<typeof renderer>>();
  const [loading]=useState(()=>delayRender('Loading approved archive photographs'));
  useLayoutEffect(()=>{
    let active=true;
    Promise.all(photos.map(async name=>{
      const img=new Image();img.src=staticFile(name);await img.decode();return img;
    })).then(imgs=>{
      if(!active)return;
      const paint=renderer(ref.current!,imgs);
      setDraw(()=>paint);
    }).catch(cancelRender);
    return ()=>{active=false};
  },[]);
  const ready=useRef(false);
  useLayoutEffect(()=>{
    if(draw){draw(...camera);if(!ready.current){ready.current=true;continueRender(loading)}}
  },[draw,camera]);
  return <canvas ref={ref} width={blur?Math.round(width/2):width} height={blur?Math.round(height/2):height}
    style={{position:'absolute',inset:0,width:'100%',height:'100%',opacity,filter:blur?'blur('+blur+'px) sepia(45%)':'none'}}/>;
}
const dust=Array.from({length:92},(_,i)=>[random('x'+i),random('y'+i),random('z'+i)]);
function Stage(){
  const frame=useCurrentFrame();
  const {width,height,fps}=useVideoConfig();
  const t=frame/fps;
  const vertical=height>width;
  const part=Math.floor(frame/72), shot=cuts[part];
  const local=(frame%72)/72;
  const arrive=smooth(0,.32,local),leave=smooth(.79,1,local);
  const body=smooth(1.15,2.65,t)*(1-smooth(9.25,10.7,t));
  const pos=vertical?shot.i-.36*(1-arrive)+.055*(local-.54)+.32*leave:
      1.02*smooth(1.45,3.03,t)+2.01*smooth(3.1,4.68,t)+4*smooth(4.67,7.45,t)+1.99*smooth(7.62,8.95,t)+1.98*smooth(8.97,10.5,t);
  const zoom=vertical?1.26+.062*local-.27*(1-arrive)-.18*leave:
    3.06-body*(1.27+.73*smooth(3.,5.6,t)*(1-smooth(6.48,8.83,t))) +.036*s(t*3)*body;
  const bend=vertical?.15+.48*(1-arrive+leave):body*(.65+.28*c(t));
  const roll=vertical? (.12*(1-arrive)-.034+.024*local+.095*leave)*(part===1?-1:1): body*(-.12*c(t*.9)+.092*s(t*1.8));
  const sceneTime=vertical? t+part*3 : t*1.23;
  const flare=vertical?1-arrive+.5*leave:smooth(1,2.4,t)*(1-smooth(2.41,3.4,t))+.7*smooth(8.95,9.6,t)*(1-smooth(9.7,10.35,t));
  const first=vertical?0:1-smooth(1,1.5,t)+smooth(10.5,10.91,t);
  const top=vertical?-.015:.045*body;
  const depth=vertical?1:body;
  return <AbsoluteFill style={{backgroundColor:'#050e1c',overflow:'hidden'}}>
    <Img src={staticFile('festa60/film-hero-backdrop-v1.webp')} style={{width:'100%',height:'100%',objectFit:'cover',opacity:.74}}/>
    <AbsoluteFill style={{background:'radial-gradient(ellipse at '+(48+32*s(t*.86))+'% 20%,#ffcb8355,transparent 56%),radial-gradient(ellipse at 42% 100%,#223e68ad,transparent 64%)'}}/>
    <Film blur={5} opacity={depth*(vertical?.21:.42)} camera={[sceneTime*.56,1.5+t*.43,.73,1,.32,.64,2]}/>
    <Film blur={7} opacity={depth*(vertical?.16:.39)} camera={[sceneTime*.73,7.5-t*.34,.74,1,-.21,-.88,3]}/>
    <Film camera={[sceneTime,pos,zoom,bend,roll,top,0]}/>
    <AbsoluteFill style={{mixBlendMode:'screen',opacity:depth}}>
      {dust.map(([x,y,z],i)=>{
        const size=1+2*z+13*Math.pow(z,16);
        return <div key={i} style={{position:'absolute',width:size,height:size,borderRadius:'50%',background:'#ffdf9e',opacity:(.27+.2*s(t*1.4+i))*(1-z*.6),filter:z>.73?'blur(3px)':undefined,left:(x+.022*s(t*.44+i))*width,top:((y+1-t*(.005+.016*z))%1)*height}}/>
      })}
      <AbsoluteFill style={{opacity:flare,background:'radial-gradient(ellipse at '+(-10+115*((t*.53)%1))+'% 31%, #fff8e6 0, #feca805e 7%, transparent 42%)'}}/>
    </AbsoluteFill>
    {vertical&&<AbsoluteFill style={{color:'#fff0cf',textAlign:'center',opacity:smooth(.01,.21,local)*(1-smooth(.87,1,local)),textShadow:'0 2px 12px #020918'}}>
      <div style={{position:'absolute',top:39-12*arrive,width:'100%',font:"94px/1.2 'Times New Roman'",letterSpacing:'-.037em',color:'#f5d39a'}}>{shot.year}</div>
      <div style={{position:'absolute',top:143,width:'100%',font:"600 28px 'Hiragino Mincho ProN',serif",letterSpacing:'.15em'}}>{shot.cap}</div>
      <div style={{position:'absolute',bottom:83+14*arrive,width:'100%',font:"600 36px 'Hiragino Mincho ProN',serif",letterSpacing:'.05em'}}>{shot.title}</div>
      <div style={{position:'absolute',left:'44%',bottom:57,width:'12%',height:1,background:'#e6bc72'}}/>
    </AbsoluteFill>}
    {!vertical&&<Img src={staticFile(photos[0])} style={{position:'absolute',width:'100%',height:'100%',objectFit:'cover',objectPosition:'center 10%',opacity:first}}/>}
  </AbsoluteFill>;
}
function Quickstep() {
  const frame = useCurrentFrame();
  const reveal = smooth(0, 11, frame);
  const split = smooth(62, 77, frame);
  const width = 510 - split * 210;
  return <AbsoluteFill style={{background:'#071221',color:'#ffefd2',fontFamily:'"Hiragino Mincho ProN", serif',textAlign:'center'}}>
    <Img src={staticFile("festa60/quickstep-2008.webp")} style={{position:"absolute",width:'120%',height:'120%',left:'-10%',top:'-10%',objectFit:'cover',filter:'blur(36px)',opacity:0.35}}/>
    <AbsoluteFill style={{opacity:reveal*(1-split)}}>
      <div style={{position:'absolute',top:44,width:'100%',font:'94px Times New Roman',color:'#f8d398'}}>2008</div>
      <div style={{position:'absolute',top:162,width:'100%',fontSize:26,fontWeight:600}}>冬の全日本戦　クイックステップ</div>
      <div style={{position:'absolute',top:659,width:'100%',fontSize:39,fontWeight:600}}>松本了・水島亜紗美組</div>
      <div style={{position:'absolute',top:741,width:'100%',fontSize:30,lineHeight:1.55,color:'#ffdf9f'}}>東京理科大学、全日本の<br/>モダン種目で初優勝</div>
    </AbsoluteFill>
    <Img src={staticFile("festa60/quickstep-2008.webp")} style={{position:'absolute',top:228+56*split,width,left:65-55*split,boxShadow:'0 0 0 1px #b19262,0 12px 32px #01061385',opacity:.4+reveal*.6}}/>
  </AbsoluteFill>;
}
registerRoot(()=> <>
 <Composition id="Quickstep" component={Quickstep} width={640} height={906} fps={24} durationInFrames={78}/>
 <Composition id="Alumni" component={Stage} width={1248} height={864} fps={24} durationInFrames={288}/>
 <Composition id="Interludes" component={Stage} width={640} height={906} fps={24} durationInFrames={216}/>
</>);
