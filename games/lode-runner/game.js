'use strict';

/* ================= constants (lodeRunner.def.js, logical = base/4) ================= */
const TW=10,TH=11,STRIP=5,BARH=11;
const COLS=28,ROWS=16,MAXX=27,MAXY=15;
const VW=COLS*TW,VH=ROWS*TH+STRIP+BARH;
const HUDY=ROWS*TH+STRIP;
const W2=TW/2,H2=TH/2,W4=TW/4,H4=TH/4;

const EMPTY_T=0,BLOCK_T=1,SOLID_T=2,LADDR_T=3,BAR_T=4,TRAP_T=5,HLADR_T=6,GOLD_T=7,RUNNER_T=8,GUARD_T=9;

const ACT_STOP=0,ACT_UP=1,ACT_DOWN=2,ACT_LEFT=3,ACT_RIGHT=4,ACT_DIG_LEFT=5,ACT_DIG_RIGHT=6,
      ACT_FALL=7,ACT_FALL_BAR=8,ACT_REBORN=9,ACT_IN_HOLE=10,ACT_CLIMB_OUT=11,ACT_DIGGING=12;

const STATE_OK_TO_MOVE=1,STATE_FALLING=2;

const RUNNER_SPEED=0.70,GUARD_SPEED=0.35,DIG_SPEED=0.68,FILL_SPEED=0.27;
const XMOVE=2.0,YMOVE=2.25;
const SCORE_GET_GOLD=250,SCORE_IN_HOLE=75,SCORE_GUARD_DEAD=75,SCORE_COMPLETE_LEVEL=1500;
const RUNNER_LIFE=5,RUNNER_MAX_LIFE=100,MAX_GUARD=6;
const TICK=1000/30;

const MOVE_POLICY=[[0,0,0],[0,1,1],[1,1,1],[1,2,1],[1,2,2],[2,2,2],[2,2,3],[2,3,3],[3,3,3],[3,3,4],[3,4,4],[4,4,4]];

const FSEQ=[];for(let i=0;i<46;i++)FSEQ.push(0);FSEQ.push(1,1,2,2,3);

/* ================= sprites ================= */
const CLR={W:'#ffffff',B:'#0da1ff',O:'#f25e00',K:'#000000',R:'#8b5a2b'};

function buildSprite(rows){
  const h=rows.length,w=rows[0].length;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const ch=rows[y][x];if(ch==='.')continue;
    g.fillStyle=CLR[ch]||'#ffffff';g.fillRect(x,y,1,1);
  }
  return c;
}

const SPR={};
for(const k in ART)SPR[k]=ART[k].map(buildSprite);

const RANIM={
  runRight:[[0,1,2],RUNNER_SPEED],
  runLeft:[[3,4,5],RUNNER_SPEED],
  runUpDn:[[6,7],RUNNER_SPEED],
  barRight:[[9,10,10,11,11],RUNNER_SPEED],
  barLeft:[[12,13,13,14,14],RUNNER_SPEED],
  digRight:[[15],-1],
  digLeft:[[16],-1],
  fallRight:[[8],-1],
  fallLeft:[[17],-1]
};
const GANIM={
  runRight:[[0,1,2],GUARD_SPEED],
  runLeft:[[3,4,5],GUARD_SPEED],
  runUpDn:[[6,7],GUARD_SPEED],
  barRight:[[11,12,12,13,13],GUARD_SPEED],
  barLeft:[[14,15,15,16,16],GUARD_SPEED],
  reborn:[[17,17,18],GUARD_SPEED],
  fallRight:[[8],-1],
  fallLeft:[[19],-1],
  shakeRight:[[8,8,8,8,8,8,8,8,8,8,8,8,8,9,10,9,10,8],GUARD_SPEED],
  shakeLeft:[[19,19,19,19,19,19,19,19,19,19,19,19,19,20,21,20,21,19],GUARD_SPEED]
};

function animFrame(e,anims){
  const a=anims[e.shape];if(!a)return 0;
  return a[0][Math.floor(e.f)%a[0].length];
}
function animAdvance(e,anims,onEnd){
  const a=anims[e.shape];if(!a||a[1]<0)return;
  e.f+=a[1];
  if(e.f>=a[0].length){e.f=0;if(onEnd)onEnd(e);}
}
function setShape(e,anims,name){
  if(e.shape===name)return;
  e.shape=name;e.f=0;
}

/* ================= canvas / scaling ================= */
const cv=document.getElementById('cv');
const ctx=cv.getContext('2d');
cv.width=VW;cv.height=VH;
ctx.imageSmoothingEnabled=false;
let scale=2;

function fitCanvas(){
  const ww=window.innerWidth,wh=window.innerHeight;
  let s=Math.min(ww/VW,wh/VH);
  scale=s;
  cv.style.width=Math.round(VW*scale)+'px';
  cv.style.height=Math.round(VH*scale)+'px';
}
window.addEventListener('resize',fitCanvas);

/* ================= sounds ================= */
const SND={};
const SOUNDS=['born','dead','dig','down','ending','fall','getGold','goldFinish','pass','trap','beep'];
for(const n of SOUNDS){
  const a=new Audio('assets/sound/'+n+'.ogg');
  a.preload='auto';a.volume=0.7;SND[n]=a;
}
let soundOn=true;
function soundPlay(name,loop){
  if(!soundOn)return;
  const a=SND[name];if(!a)return;
  try{a.currentTime=0;a.loop=!!loop;a.play().catch(()=>{});}catch(e){}
}
function soundStop(name){const a=SND[name];if(a){a.pause();a.currentTime=0;}}

/* ================= images ================= */
const IMG={};
for(const n of ['cover','over','help']){
  const im=new Image();im.src='assets/'+n+'.png';IMG[n]=im;
}

/* ================= level state ================= */
let M=[],dig=null,fills=[],guards=[],runner=null;
let goldCount=0,goldComplete=false,guardCount=0;
let score=0,lives=RUNNER_LIFE,level=1,maxLevel=150;
let moveOffset=0,moveId=0;
let gameState='title',stateT=0,changingLevel=0;
let customLevel=null,editGrid=null,brush='#';
let godMode=false;
let titleBlink=0;

function levelSource(n){
  if(customLevel!==null&&n===0)return customLevel;
  return LEVELS[((n-1)%LEVELS.length+LEVELS.length)%LEVELS.length];
}

function buildLevelMap(levelMap){
  M=[];
  for(let x=0;x<COLS;x++){M[x]=[];for(let y=0;y<ROWS;y++)M[x][y]={base:EMPTY_T,act:EMPTY_T,hidden:false};}
  guards=[];guardCount=0;goldCount=0;goldComplete=false;dig=null;fills=[];
  let start=null;
  let idx=0;
  for(let y=0;y<ROWS;y++){
    for(let x=0;x<COLS;x++){
      const id=levelMap.charAt(idx++);
      switch(id){
        default:
        case ' ':M[x][y].base=EMPTY_T;M[x][y].act=EMPTY_T;break;
        case '#':M[x][y].base=BLOCK_T;M[x][y].act=BLOCK_T;break;
        case '@':M[x][y].base=SOLID_T;M[x][y].act=SOLID_T;break;
        case 'H':M[x][y].base=LADDR_T;M[x][y].act=LADDR_T;break;
        case '-':M[x][y].base=BAR_T;M[x][y].act=BAR_T;break;
        case 'X':M[x][y].base=TRAP_T;M[x][y].act=TRAP_T;break;
        case 'S':M[x][y].base=HLADR_T;M[x][y].act=EMPTY_T;break;
        case '$':M[x][y].base=GOLD_T;M[x][y].act=EMPTY_T;goldCount++;break;
        case '0':
          if(guardCount>=MAX_GUARD){M[x][y].act=EMPTY_T;break;}
          M[x][y].act=GUARD_T;
          guards.push({x,y,xo:0,yo:0,shape:'runLeft',f:0,action:ACT_STOP,lastLeftRight:ACT_LEFT,hasGold:0,holePos:null});
          guardCount++;
          break;
        case '&':start={x,y};break;
      }
    }
  }
  if(goldCount<=0)goldComplete=true;
  if(!start){for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(M[x][y].act===EMPTY_T&&M[x][y+1]&&M[x][y+1].base!==EMPTY_T){start={x,y};y=ROWS;break;}}
  if(!start)start={x:1,y:14};
  runner={x:start.x,y:start.y,xo:0,yo:0,shape:'runRight',f:0,action:ACT_STOP,lastLeftRight:ACT_RIGHT,playing:true};
  M[start.x][start.y].act=RUNNER_T;
  moveOffset=0;moveId=0;
}

/* ================= helpers ================= */
function guardAt(x,y){for(let i=0;i<guards.length;i++)if(guards[i].x===x&&guards[i].y===y)return i;return -1;}
function guardAlive(x,y){const i=guardAt(x,y);return i>=0&&guards[i].action!==ACT_REBORN;}
function getGuardId(x,y){return guardAt(x,y);}

function showHideLaddr(){
  let have=0;
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    if(M[x][y].base===HLADR_T){have=1;M[x][y].base=LADDR_T;M[x][y].act=LADDR_T;}
  }
  goldComplete=true;
  return have;
}
function removeGold(x,y){M[x][y].base=EMPTY_T;}
function addGold(x,y){M[x][y].base=GOLD_T;}
function decGold(){if(--goldCount<=0){showHideLaddr();}}
function drawScore(v){score+=v;if(score<0)score=0;}

/* ================= runner ================= */
function ok2Dig(nextMove){
  const x=runner.x,y=runner.y;let rc=0;
  if(nextMove===ACT_DIG_LEFT){
    if(y<MAXY&&x>0&&M[x-1][y+1].act===BLOCK_T&&M[x-1][y].act===EMPTY_T&&M[x-1][y].base!==GOLD_T)rc=1;
  }else{
    if(y<MAXY&&x<MAXX&&M[x+1][y+1].act===BLOCK_T&&M[x+1][y].act===EMPTY_T&&M[x+1][y].base!==GOLD_T)rc=1;
  }
  return rc;
}

function digHole(action){
  let x,y,side;
  if(action===ACT_DIG_LEFT){x=runner.x-1;y=runner.y;runner.shape='digLeft';runner.f=0;side='L';}
  else{x=runner.x+1;y=runner.y;runner.shape='digRight';runner.f=0;side='R';}
  soundPlay('dig',true);
  M[x][y+1].hidden=true;
  dig={x,y,side,f:0,action:ACT_DIGGING};
}

function isDigging(){
  let rc=0;
  if(dig&&dig.action===ACT_DIGGING){
    const x=dig.x,y=dig.y;
    const gi=guardAt(x,y);
    if(gi>=0){
      if(Math.floor(dig.f)<6&&guards[gi].yo>-H4){stopDigging();}
    }else{
      if(runner.shape==='digLeft'&&Math.floor(dig.f)>2){runner.shape='runLeft';runner.action=ACT_STOP;}
      if(runner.shape==='digRight'&&Math.floor(dig.f)>2){runner.shape='runRight';runner.action=ACT_STOP;}
      rc=1;
    }
  }
  return rc;
}

function stopDigging(){
  if(!dig)return;
  const x=dig.x,y=dig.y+1;
  dig=null;
  M[x][y].act=M[x][y].base;
  M[x][y].hidden=false;
  if(runner.shape==='digLeft'){runner.shape='runLeft';runner.action=ACT_STOP;}
  if(runner.shape==='digRight'){runner.shape='runRight';runner.action=ACT_STOP;}
  soundStop('dig');
}

function digComplete(){
  const x=dig.x,y=dig.y+1;
  M[x][y].act=EMPTY_T;
  dig=null;
  soundStop('dig');
  fillHole(x,y);
}

function stopLoopSounds(){soundStop('dig');soundStop('fall');}

function fillHole(x,y){fills.push({x,y,f:0});}

function fillComplete(fl){
  M[fl.x][fl.y].hidden=false;
  const i=fills.indexOf(fl);if(i>=0)fills.splice(i,1);
  switch(M[fl.x][fl.y].act){
    case RUNNER_T:
      setRunnerDead();
      break;
    case GUARD_T:{
      const id=getGuardId(fl.x,fl.y);
      if(id>=0&&guards[id].hasGold>0){decGold();guards[id].hasGold=0;}
      guardReborn(fl.x,fl.y);
      drawScore(SCORE_GUARD_DEAD);
      break;
    }
  }
  M[fl.x][fl.y].act=BLOCK_T;
}

function setRunnerDead(){if(!godMode&&gameState==='play')gameState='dead';}

function checkCollision(rx,ry){
  let x=-1,y=-1;
  if(ry>0&&M[rx][ry-1].act===GUARD_T){x=rx;y=ry-1;}
  else if(ry<MAXY&&M[rx][ry+1].act===GUARD_T){x=rx;y=ry+1;}
  else if(rx>0&&M[rx-1][ry].act===GUARD_T){x=rx-1;y=ry;}
  else if(rx<MAXX&&M[rx+1][ry].act===GUARD_T){x=rx+1;y=ry;}
  if(x>=0){
    const i=guardAt(x,y);
    if(i>=0&&guards[i].action!==ACT_REBORN){
      const dw=Math.abs(runner.x*TW+runner.xo-(guards[i].x*TW+guards[i].xo));
      const dh=Math.abs(runner.y*TH+runner.yo-(guards[i].y*TH+guards[i].yo));
      if(dw<=W4*3&&dh<=H4*3)setRunnerDead();
    }
  }
}

function moveRunner(){
  let x=runner.x,xo=runner.xo,y=runner.y,yo=runner.yo;
  let curState,curToken,nextToken;
  curToken=M[x][y].base;
  nextToken=undefined;
  if(curToken===LADDR_T||(curToken===BAR_T&&yo===0)){
    curState=STATE_OK_TO_MOVE;
  }else if(yo<0){
    curState=STATE_FALLING;
  }else if(y<MAXY){
    nextToken=M[x][y+1].act;
    if(nextToken===EMPTY_T)curState=STATE_FALLING;
    else if(nextToken===BLOCK_T||nextToken===LADDR_T||nextToken===SOLID_T)curState=STATE_OK_TO_MOVE;
    else if(nextToken===GUARD_T)curState=STATE_OK_TO_MOVE;
    else curState=STATE_FALLING;
  }else{
    curState=STATE_OK_TO_MOVE;
  }

  if(curState===STATE_FALLING){
    const stay=(y>=MAXY||(nextToken=M[x][y+1].act)===BLOCK_T||nextToken===SOLID_T||nextToken===GUARD_T);
    runnerMoveStep(ACT_FALL,stay);
    return;
  }

  let moveStep=ACT_STOP,stay=1;
  switch(keyAction){
    case ACT_UP:
      stay=(y<=0||(nextToken=M[x][y-1].act)===BLOCK_T||nextToken===SOLID_T||nextToken===TRAP_T);
      if(y>0&&M[x][y].base!==LADDR_T&&yo<H4&&yo>0&&y<MAXY&&M[x][y+1].base===LADDR_T){
        stay=1;moveStep=ACT_UP;
      }else if(!(M[x][y].base!==LADDR_T&&(yo<=0||(y>=MAXY||M[x][y+1].base!==LADDR_T))||(yo<=0&&stay))){
        moveStep=ACT_UP;
      }
      break;
    case ACT_DOWN:
      stay=(y>=MAXY||(nextToken=M[x][y+1].act)===BLOCK_T||nextToken===SOLID_T);
      if(!(yo>=0&&stay))moveStep=ACT_DOWN;
      break;
    case ACT_LEFT:
      stay=(x<=0||(nextToken=M[x-1][y].act)===BLOCK_T||nextToken===SOLID_T||nextToken===TRAP_T);
      if(!(xo<=0&&stay))moveStep=ACT_LEFT;
      break;
    case ACT_RIGHT:
      stay=(x>=MAXX||M[x+1][y].act===BLOCK_T||M[x+1][y].act===SOLID_T||M[x+1][y].act===TRAP_T);
      if(!(xo>=0&&stay))moveStep=ACT_RIGHT;
      break;
    case ACT_DIG_LEFT:
    case ACT_DIG_RIGHT:
      if(ok2Dig(keyAction)){runnerMoveStep(keyAction,stay);digHole(keyAction);}
      else runnerMoveStep(ACT_STOP,stay);
      keyAction=ACT_STOP;
      return;
  }
  runnerMoveStep(moveStep,stay);
}

function runnerMoveStep(action,stayCurrPos){
  let x=runner.x,xo=runner.xo,y=runner.y,yo=runner.yo;
  let curToken,nextToken,centerX,centerY,newShape;
  const curShape=runner.shape;
  newShape=curShape;
  centerX=centerY=ACT_STOP;

  switch(action){
    case ACT_DIG_LEFT:case ACT_DIG_RIGHT:
      xo=0;yo=0;break;
    case ACT_UP:case ACT_DOWN:case ACT_FALL:
      if(xo>0)centerX=ACT_LEFT;else if(xo<0)centerX=ACT_RIGHT;break;
    case ACT_LEFT:case ACT_RIGHT:
      if(yo>0)centerY=ACT_UP;else if(yo<0)centerY=ACT_DOWN;break;
  }

  curToken=M[x][y].base;

  if(action===ACT_UP){
    yo-=YMOVE;
    if(stayCurrPos&&yo<0)yo=0;
    else if(yo<-H2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      y--;yo=TH+yo;
      if(M[x][y].act===GUARD_T&&guardAlive(x,y))setRunnerDead();
    }
    newShape='runUpDn';
  }
  if(centerY===ACT_UP){yo-=YMOVE;if(yo<0)yo=0;}

  if(action===ACT_DOWN||action===ACT_FALL){
    let holdOnBar=0;
    if(curToken===BAR_T){
      if(yo<0)holdOnBar=1;
      else if(action===ACT_DOWN&&y<MAXY&&M[x][y+1].act!==LADDR_T)action=ACT_FALL;
    }
    yo+=YMOVE;
    if(holdOnBar===1&&yo>=0){yo=0;action=ACT_FALL_BAR;}
    if(stayCurrPos&&yo>0)yo=0;
    else if(yo>H2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      y++;yo=yo-TH;
      if(M[x][y].act===GUARD_T&&guardAlive(x,y))setRunnerDead();
    }
    if(y<MAXY&&M[x][y+1].act===GUARD_T){
      const id=getGuardId(x,y+1);
      if(id>=0&&yo>guards[id].yo)yo=guards[id].yo;
    }
    if(action===ACT_DOWN)newShape='runUpDn';
    else{
      if(action===ACT_FALL_BAR)newShape=(runner.lastLeftRight===ACT_LEFT)?'barLeft':'barRight';
      else newShape=(runner.lastLeftRight===ACT_LEFT)?'fallLeft':'fallRight';
    }
  }
  if(centerY===ACT_DOWN){yo+=YMOVE;if(yo>0)yo=0;}

  if(action===ACT_LEFT){
    xo-=XMOVE;
    if(stayCurrPos&&xo<0)xo=0;
    else if(xo<-W2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      x--;xo=TW+xo;
      if(M[x][y].act===GUARD_T&&guardAlive(x,y))setRunnerDead();
    }
    newShape=(curToken===BAR_T)?'barLeft':'runLeft';
  }
  if(centerX===ACT_LEFT){xo-=XMOVE;if(xo<0)xo=0;}

  if(action===ACT_RIGHT){
    xo+=XMOVE;
    if(stayCurrPos&&xo>0)xo=0;
    else if(xo>W2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      x++;xo=xo-TW;
      if(M[x][y].act===GUARD_T&&guardAlive(x,y))setRunnerDead();
    }
    newShape=(curToken===BAR_T)?'barRight':'runRight';
  }
  if(centerX===ACT_RIGHT){xo+=XMOVE;if(xo>0)xo=0;}

  if(action===ACT_STOP){
    if(runner.action===ACT_FALL){soundStop('fall');soundPlay('down');}
    runner.action=ACT_STOP;
  }else{
    runner.x=x;runner.y=y;runner.xo=xo;runner.yo=yo;
    if(curShape!==newShape){setShape(runner,RANIM,newShape);runner.playing=true;}
    if(action!==runner.action){
      if(runner.action===ACT_FALL){soundStop('fall');soundPlay('down');}
      else if(action===ACT_FALL)soundPlay('fall',true);
    }
    if(action===ACT_LEFT||action===ACT_RIGHT)runner.lastLeftRight=action;
    runner.action=action;
  }
  M[x][y].act=RUNNER_T;

  if(M[x][y].base===GOLD_T&&
     ((!xo&&yo>=0&&yo<H4)||(!yo&&xo>=0&&xo<W4)||(y<MAXY&&M[x][y+1].base===LADDR_T&&yo<H4))){
    removeGold(x,y);
    soundPlay('getGold');
    decGold();
    drawScore(SCORE_GET_GOLD);
  }
  checkCollision(x,y);
}

/* ================= guards ================= */
function moveGuard(){
  if(!guardCount)return;
  if(++moveOffset>=3)moveOffset=0;
  let moves=MOVE_POLICY[Math.min(guardCount,MOVE_POLICY.length-1)][moveOffset];
  while(moves-->0){
    if(++moveId>=guardCount)moveId=0;
    const g=guards[moveId];
    if(g.action===ACT_IN_HOLE||g.action===ACT_REBORN)continue;
    guardMoveStep(moveId,bestMove(moveId));
    if(gameState!=='play')return;
  }
}

function guardMoveStep(id,action){
  const g=guards[id];
  let x=g.x,xo=g.xo,y=g.y,yo=g.yo;
  let curToken,nextToken,centerX,centerY,newShape,stayCurrPos;
  const curShape=g.shape;
  newShape=curShape;
  centerX=centerY=ACT_STOP;

  if(g.action===ACT_CLIMB_OUT&&action===ACT_STOP)g.action=ACT_STOP;

  if(action===ACT_UP||action===ACT_DOWN||action===ACT_FALL){
    if(action===ACT_UP){
      stayCurrPos=(y<=0||(nextToken=M[x][y-1].act)===BLOCK_T||nextToken===SOLID_T||nextToken===TRAP_T||nextToken===GUARD_T);
      if(yo<=0&&stayCurrPos)action=ACT_STOP;
    }else{
      stayCurrPos=(y>=MAXY||(nextToken=M[x][y+1].act)===BLOCK_T||nextToken===SOLID_T||nextToken===GUARD_T);
      if(action===ACT_FALL&&yo<0&&M[x][y].base===BLOCK_T){action=ACT_IN_HOLE;stayCurrPos=1;}
      else if(yo>=0&&stayCurrPos)action=ACT_STOP;
    }
    if(action!==ACT_STOP){
      if(xo>0)centerX=ACT_LEFT;else if(xo<0)centerX=ACT_RIGHT;
    }
  }else if(action===ACT_LEFT||action===ACT_RIGHT){
    if(action===ACT_LEFT){
      stayCurrPos=(x<=0||(nextToken=M[x-1][y].act)===BLOCK_T||nextToken===SOLID_T||nextToken===GUARD_T||M[x-1][y].base===TRAP_T);
      if(xo<=0&&stayCurrPos)action=ACT_STOP;
    }else{
      stayCurrPos=(x>=MAXX||(nextToken=M[x+1][y].act)===BLOCK_T||nextToken===SOLID_T||nextToken===GUARD_T||M[x+1][y].base===TRAP_T);
      if(xo>=0&&stayCurrPos)action=ACT_STOP;
    }
    if(action!==ACT_STOP){
      if(yo>0)centerY=ACT_UP;else if(yo<0)centerY=ACT_DOWN;
    }
  }

  curToken=M[x][y].base;

  if(action===ACT_UP){
    yo-=YMOVE;
    if(stayCurrPos&&yo<0)yo=0;
    else if(yo<-H2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      y--;yo=TH+yo;
      if(M[x][y].act===RUNNER_T)setRunnerDead();
    }
    if(yo<=0&&yo>-YMOVE)dropGold(id);
    newShape='runUpDn';
  }
  if(centerY===ACT_UP){yo-=YMOVE;if(yo<0)yo=0;}

  if(action===ACT_DOWN||action===ACT_FALL||action===ACT_IN_HOLE){
    let holdOnBar=0;
    if(curToken===BAR_T){
      if(yo<0)holdOnBar=1;
      else if(action===ACT_DOWN&&y<MAXY&&M[x][y+1].act!==LADDR_T)action=ACT_FALL;
    }
    yo+=YMOVE;
    if(holdOnBar===1&&yo>=0){yo=0;action=ACT_FALL_BAR;}
    if(stayCurrPos&&yo>0)yo=0;
    else if(yo>H2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      y++;yo=yo-TH;
      if(M[x][y].act===RUNNER_T)setRunnerDead();
    }
    if(action===ACT_DOWN&&yo>=0&&yo<YMOVE)dropGold(id);

    if(action===ACT_IN_HOLE){
      if(yo<0)action=ACT_FALL;
      else{
        if(g.hasGold>0){
          if(y>0&&M[x][y-1].base===EMPTY_T)addGold(x,y-1);
          else decGold();
        }
        g.hasGold=0;
        g.pendingClimb=true;
        soundPlay('trap');
        if(curShape==='fallRight')newShape='shakeRight';else newShape='shakeLeft';
        drawScore(SCORE_IN_HOLE);
      }
    }
    if(action===ACT_DOWN)newShape='runUpDn';
    else if(action===ACT_FALL_BAR)newShape=(g.lastLeftRight===ACT_LEFT)?'barLeft':'barRight';
    else if(action===ACT_FALL&&curShape!=='fallLeft'&&curShape!=='fallRight')newShape=(g.lastLeftRight===ACT_LEFT)?'fallLeft':'fallRight';
  }
  if(centerY===ACT_DOWN){yo+=YMOVE;if(yo>0)yo=0;}

  if(action===ACT_LEFT){
    xo-=XMOVE;
    if(stayCurrPos&&xo<0)xo=0;
    else if(xo<-W2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      x--;xo=TW+xo;
      if(M[x][y].act===RUNNER_T)setRunnerDead();
    }
    if(xo<=0&&xo>-XMOVE)dropGold(id);
    newShape=(curToken===BAR_T)?'barLeft':'runLeft';
  }
  if(centerX===ACT_LEFT){xo-=XMOVE;if(xo<0)xo=0;}

  if(action===ACT_RIGHT){
    xo+=XMOVE;
    if(stayCurrPos&&xo>0)xo=0;
    else if(xo>W2){
      if(curToken===BLOCK_T||curToken===HLADR_T)curToken=EMPTY_T;
      M[x][y].act=curToken;
      x++;xo=xo-TW;
      if(M[x][y].act===RUNNER_T)setRunnerDead();
    }
    if(xo>=0&&xo<XMOVE)dropGold(id);
    newShape=(curToken===BAR_T)?'barRight':'runRight';
  }
  if(centerX===ACT_RIGHT){xo+=XMOVE;if(xo>0)xo=0;}

  if(action===ACT_STOP){
    if(yo>0)yo=Math.max(0,yo-YMOVE);else if(yo<0)yo=Math.min(0,yo+YMOVE);
    if(xo>0)xo=Math.max(0,xo-XMOVE);else if(xo<0)xo=Math.min(0,xo+XMOVE);
    g.x=x;g.y=y;g.xo=xo;g.yo=yo;
    if(g.action!==ACT_STOP&&g.action!==ACT_CLIMB_OUT)g.action=ACT_STOP;
  }else{
    if(g.action===ACT_CLIMB_OUT)action=ACT_CLIMB_OUT;
    g.x=x;g.y=y;g.xo=xo;g.yo=yo;
    if(curShape!==newShape)setShape(g,GANIM,newShape);
    g.action=action;
    if(action===ACT_LEFT||action===ACT_RIGHT)g.lastLeftRight=action;
  }
  M[x][y].act=GUARD_T;

  if(M[x][y].base===GOLD_T&&g.hasGold===0&&
     ((!xo&&yo>=0&&yo<H4)||(!yo&&xo>=0&&xo<W4)||(y<MAXY&&M[x][y+1].base===LADDR_T&&yo<H4))){
    g.hasGold=((Math.random()*26)+14)|0;
    removeGold(x,y);
  }
}

function dropGold(id){
  const g=guards[id];
  if(g.hasGold>1)g.hasGold--;
  else if(g.hasGold===1){
    const x=g.x,y=g.y;
    let nextToken;
    if(M[x][y].base===EMPTY_T&&(y>=MAXY||((nextToken=M[x][y+1].base)===BLOCK_T||nextToken===SOLID_T||nextToken===LADDR_T))){
      addGold(x,y);g.hasGold=-1;
    }
  }else if(g.hasGold<0)g.hasGold++;
}

function climbOut(g){
  g.action=ACT_CLIMB_OUT;
  g.pendingClimb=false;
  setShape(g,GANIM,'runUpDn');
  g.holePos={x:g.x,y:g.y};
}

function bestMove(id){
  const g=guards[id];
  let x=g.x,xo=g.xo,y=g.y,yo=g.yo;
  let curToken=M[x][y].base,nextBelow,nextMove;
  let checkSameLevelOnly=0;

  if(g.action===ACT_CLIMB_OUT){
    if(g.y===g.holePos.y)return ACT_UP;
    checkSameLevelOnly=1;
    if(g.x!==g.holePos.x)g.action=ACT_LEFT;
  }

  if(!checkSameLevelOnly){
    if(curToken===LADDR_T||(curToken===BAR_T&&yo===0)){/*no fall*/}
    else if(yo<0)return ACT_FALL;
    else if(y<MAXY){
      nextBelow=M[x][y+1].act;
      if(nextBelow===EMPTY_T||nextBelow===RUNNER_T)return ACT_FALL;
      else if(nextBelow===BLOCK_T||nextBelow===SOLID_T||nextBelow===GUARD_T||nextBelow===LADDR_T){/*no fall*/}
      else return ACT_FALL;
    }
  }

  const rx=runner.x,ry=runner.y;
  if(y===ry&&runner.action!==ACT_FALL){
    let cx=x;
    while(cx!==rx){
      let nb=(y<MAXY)?M[cx][y+1].base:SOLID_T;
      let ct=M[cx][y].base;
      if(ct===LADDR_T||ct===BAR_T||nb===SOLID_T||nb===LADDR_T||nb===BLOCK_T||
         (y<MAXY&&M[cx][y+1].act===GUARD_T)||nb===BAR_T||nb===GOLD_T){
        if(cx<rx)cx++;else if(cx>rx)cx--;
      }else break;
    }
    if(cx===rx){
      if(g.x<rx)nextMove=ACT_RIGHT;
      else if(g.x>rx)nextMove=ACT_LEFT;
      else nextMove=(g.xo<runner.xo)?ACT_RIGHT:ACT_LEFT;
      return nextMove;
    }
  }
  return scanFloor(id);
}

let bestPath,bestRating,curRating,leftEnd,rightEnd,startX,startY;

function rowClear(x,y){
  const rx=runner.x;
  let cx=x;
  while(cx!==rx){
    let nb=(y<MAXY)?M[cx][y+1].base:SOLID_T;
    let ct=M[cx][y].base;
    if(ct===LADDR_T||ct===BAR_T||nb===SOLID_T||nb===LADDR_T||nb===BLOCK_T||nb===BAR_T||nb===GOLD_T||(y<MAXY&&M[cx][y+1].act===GUARD_T)){
      if(cx<rx)cx++;else if(cx>rx)cx--;
    }else return false;
  }
  return true;
}

function scanFloor(id){
  let x,y,curToken,nextBelow,curPath;
  x=startX=guards[id].x;
  y=startY=guards[id].y;
  bestRating=255;curRating=255;bestPath=ACT_STOP;

  while(x>0){
    curToken=M[x-1][y].act;
    if(curToken===BLOCK_T||curToken===SOLID_T)break;
    if(curToken===LADDR_T||curToken===BAR_T||y>=MAXY||
       y<MAXY&&((nextBelow=M[x-1][y+1].base)===BLOCK_T||nextBelow===SOLID_T||nextBelow===LADDR_T))--x;
    else{--x;break;}
  }
  leftEnd=x;
  x=startX;
  while(x<MAXX){
    curToken=M[x+1][y].act;
    if(curToken===BLOCK_T||curToken===SOLID_T)break;
    if(curToken===LADDR_T||curToken===BAR_T||y>=MAXY||
       y<MAXY&&((nextBelow=M[x+1][y+1].base)===BLOCK_T||nextBelow===SOLID_T||nextBelow===LADDR_T))++x;
    else{++x;break;}
  }
  rightEnd=x;

  x=startX;
  if(y<MAXY&&(nextBelow=M[x][y+1].base)!==BLOCK_T&&nextBelow!==SOLID_T)scanDown(x,ACT_DOWN);
  if(M[x][y].base===LADDR_T)scanUp(x,ACT_UP);

  curPath=ACT_LEFT;x=leftEnd;
  while(true){
    if(x===startX){
      if(curPath===ACT_LEFT&&rightEnd!==startX){curPath=ACT_RIGHT;x=rightEnd;}
      else break;
    }
    if(y<MAXY&&(nextBelow=M[x][y+1].base)!==BLOCK_T&&nextBelow!==SOLID_T)scanDown(x,curPath);
    if(M[x][y].base===LADDR_T)scanUp(x,curPath);
    if(curPath===ACT_LEFT)x++;else x--;
  }
  return bestPath;
}

function scanDown(x,curPath){
  let y,nextBelow;
  const rx=runner.x,ry=runner.y;
  y=startY;
  while(y<MAXY&&(nextBelow=M[x][y+1].base)!==BLOCK_T&&nextBelow!==SOLID_T){
    if(M[x][y].base!==EMPTY_T&&M[x][y].base!==HLADR_T){
      if(x>0){
        if((nextBelow=M[x-1][y+1].base)===BLOCK_T||nextBelow===LADDR_T||nextBelow===SOLID_T||M[x-1][y].base===BAR_T){
          if(y>=ry)break;
        }
      }
      if(x<MAXX){
        if((nextBelow=M[x+1][y+1].base)===BLOCK_T||nextBelow===LADDR_T||nextBelow===SOLID_T||M[x+1][y].base===BAR_T){
          if(y>=ry)break;
        }
      }
    }
    ++y;
  }
  if(y>startY&&!(y===ry&&!rowClear(x,y))){
    if(y===ry)curRating=Math.abs(startX-x);
    else if(y>ry)curRating=y-ry+200;
    else curRating=ry-y+100;
    if(curRating<bestRating){bestRating=curRating;bestPath=curPath;}
  }
}

function scanUp(x,curPath){
  let y,nextBelow;
  const rx=runner.x,ry=runner.y;
  y=startY;
  while(y>0&&M[x][y].base===LADDR_T){
    --y;
    if(x>0){
      if((nextBelow=M[x-1][y+1].base)===BLOCK_T||nextBelow===SOLID_T||nextBelow===LADDR_T||M[x-1][y].base===BAR_T){
        if(y<=ry)break;
      }
    }
    if(x<MAXX){
      if((nextBelow=M[x+1][y+1].base)===BLOCK_T||nextBelow===SOLID_T||nextBelow===LADDR_T||M[x+1][y].base===BAR_T){
        if(y<=ry)break;
      }
    }
  }
  if(y<startY&&!(y===ry&&!rowClear(x,y))){
    if(y===ry)curRating=Math.abs(startX-x);
    else if(y>ry)curRating=y-ry+200;
    else curRating=ry-y+100;
    if(curRating<bestRating){bestRating=curRating;bestPath=curPath;}
  }
}

function guardReborn(x,y){
  const id=guardAt(x,y);if(id<0)return;
  let bornY=1;
  let bornX=(Math.random()*COLS)|0;
  const rndStart=bornX;
  let guardLoop=0;
  while(M[bornX][bornY]===undefined||M[bornX][bornY].act!==EMPTY_T){
    bornX=(Math.random()*COLS)|0;
    if(bornX===rndStart)bornY++;
    if(bornY>MAXY||++guardLoop>5000){bornY=1;break;}
  }
  M[bornX][bornY].act=GUARD_T;
  const g=guards[id];
  g.x=bornX;g.y=bornY;g.xo=0;g.yo=0;
  setShape(g,GANIM,'reborn');
  g.pendingReborn=true;
  g.action=ACT_REBORN;
  g.hasGold=0;
  soundPlay('born');
}

function rebornComplete(g){
  if(M[g.x][g.y].act===RUNNER_T)setRunnerDead();
  M[g.x][g.y].act=GUARD_T;
  g.pendingReborn=false;
  g.action=ACT_FALL;
  setShape(g,GANIM,'fallRight');
  soundPlay('down');
}

/* ================= game flow ================= */
function newLevel(){
  buildLevelMap(levelSource(level));
  stopLoopSounds();
  paused=false;helpOn=false;
  gameState='newlevel';stateT=0;
}
function startLevel(){
  gameState='play';
}

function levelFinish(){
  stopLoopSounds();
  soundPlay('pass');
  drawScore(SCORE_COMPLETE_LEVEL);
  if(lives>0&&lives<RUNNER_MAX_LIFE&&customLevel===null)lives++;
  gameState='finish';stateT=0;
}

function nextLevel(){
  if(customLevel===null)level++;
  newLevel();
}

/* ================= tick ================= */
let keyAction=ACT_STOP;

function tick(){
  titleBlink++;
  if(gameState==='title'){stateT++;return;}
  if(gameState==='newlevel'){
    stateT++;
    if(stateT>=50)startLevel();
    return;
  }
  if(gameState==='finish'){
    stateT++;
    if(stateT>=90)nextLevel();
    return;
  }
  if(gameState==='dead'){
    stateT++;
    if(stateT===1){soundStop('fall');soundStop('dig');soundPlay('dead');}
    if(stateT>=30){
      lives--;
      if(lives<=0){gameState='over';stateT=0;}
      else newLevel();
    }
    return;
  }
  if(gameState==='over'){stateT++;return;}
  if(gameState==='edit')return;
  if(gameState!=='play')return;

  if(goldComplete&&runner.y===0&&runner.yo===0){levelFinish();return;}

  if(dig){
    dig.f+=DIG_SPEED;
    if(Math.floor(dig.f)>=8)digComplete();
  }
  for(let i=fills.length-1;i>=0;i--){
    const fl=fills[i];
    fl.f+=FILL_SPEED;
    if(Math.floor(fl.f)>=FSEQ.length)fillComplete(fl);
  }

  if(!isDigging())moveRunner();
  if(gameState==='play')moveGuard();

  animAdvance(runner,RANIM,null);
  for(const g of guards){
    animAdvance(g,GANIM,(e)=>{
      if(e.pendingReborn)rebornComplete(e);
      else if(e.pendingClimb)climbOut(e);
    });
  }
}

/* ================= rendering ================= */
function drawTile(sp,x,y){if(sp)ctx.drawImage(sp,x*TW,y*TH);}

function drawMap(){
  for(let x=0;x<COLS;x++)for(let y=0;y<ROWS;y++){
    const c=M[x][y];
    switch(c.base){
      case BLOCK_T:case TRAP_T:
        if(c.base===TRAP_T||!c.hidden)drawTile(SPR.brick[0],x,y);
        break;
      case SOLID_T:drawTile(SPR.solid[0],x,y);break;
      case LADDR_T:drawTile(SPR.ladder[0],x,y);break;
      case HLADR_T:if(goldComplete)drawTile(SPR.ladder[0],x,y);break;
      case BAR_T:drawTile(SPR.rope[0],x,y);break;
      case GOLD_T:drawTile(SPR.gold[0],x,y);break;
    }
  }
}

function drawGround(){
  for(let x=0;x<COLS;x++)ctx.drawImage(SPR.ground[0],x*TW,ROWS*TH);
}

function drawEntity(e,frames,anims){
  const f=animFrame(e,anims);
  ctx.drawImage(frames[f],e.x*TW+e.xo,e.y*TH+e.yo);
}

function glyphFrame(ch,number){
  const c=ch.charCodeAt(0);
  if(c>=48&&c<=57)return number?(c-48):(50+c-48);
  if(c>=65&&c<=90)return 10+c-65;
  if(c===46)return 36;
  if(c===60)return 37;
  if(c===62)return 38;
  if(c===45)return 39;
  if(c===64)return 40;
  if(c===35)return 41;
  return 43;
}
function drawText(x,y,str,number){
  for(let i=0;i<str.length;i++){
    const ch=str[i].toUpperCase();
    if(ch===' ')continue;
    ctx.drawImage(SPR.font[glyphFrame(ch,number)],(x+i)*TW,y);
  }
}
function drawTextCentered(str,y,number,sc,adj){
  const gw=TW*sc,gh=TH*sc;
  const px=Math.round((VW-str.length*gw)/2)+(adj||0);
  for(let i=0;i<str.length;i++){
    const ch=str[i].toUpperCase();
    if(ch===' ')continue;
    ctx.drawImage(SPR.font[glyphFrame(ch,number)],px+i*gw,y,gw,gh);
  }
  return {px,py:y,w:Math.round(str.length*gw),h:Math.round(gh)};
}

function drawHUD(){
  drawText(0,HUDY,'SCORE',false);
  drawText(5,HUDY,('000000'+score).slice(-7),true);
  drawText(13,HUDY,'MEN',false);
  drawText(16,HUDY,('00'+lives).slice(-3),true);
  drawText(20,HUDY,'LEVEL',false);
  drawText(25,HUDY,('00'+(customLevel!==null?'EDT':level)).slice(-3),false);
}

function drawCircleMask(r){
  const cx=VW/2,cy=(VH-BARH)/2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,0,VW,VH-BARH);
  ctx.arc(cx,cy,Math.max(0,r),0,Math.PI*2,true);
  ctx.fillStyle='#000000';
  ctx.fill('evenodd');
  ctx.restore();
}

function drawDigAndFill(){
  if(dig){
    const idx=Math.min(Math.floor(dig.f),7);
    const sp=(dig.side==='L'?SPR.holeDigL:SPR.holeDigR)[idx];
    ctx.drawImage(sp,dig.x*TW,dig.y*TH);
  }
  for(const fl of fills){
    const idx=Math.min(Math.floor(fl.f),FSEQ.length-1);
    ctx.drawImage(SPR.holeFill[FSEQ[idx]],fl.x*TW,fl.y*TH);
  }
}

function drawPlayScene(){
  ctx.fillStyle='#000000';ctx.fillRect(0,0,VW,VH);
  drawMap();
  drawDigAndFill();
  drawGround();
  for(const g of guards)drawEntity(g,SPR.guard,GANIM);
  if(gameState!=='dead')drawEntity(runner,SPR.runner,RANIM);
  drawHUD();
}

function render(){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#000000';ctx.fillRect(0,0,VW,VH);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.imageSmoothingEnabled=false;

  if(gameState==='title'){
    if(IMG.cover.complete&&IMG.cover.naturalWidth)ctx.drawImage(IMG.cover,0,0,VW,VH);
    else{ctx.fillStyle='#000000';ctx.fillRect(0,0,VW,VH);}
    if((titleBlink>>4)%2===0&&!helpOn){
      drawTextCentered('ENTER PLAY L R LEVEL H HELP E EDIT',63,true,0.8,0);
      drawTextCentered('A START X EDIT BACK HELP PAD LEVEL',106,true,0.8,0);
    }
    drawText(1,15*TH,'LEVEL '+level,true);
    if(helpOn)drawHelp();
    return;
  }
  if(gameState==='over'){
    drawPlayScene();
    if(IMG.over.complete&&IMG.over.naturalWidth){
      ctx.drawImage(IMG.over,(VW-89)/2|0,90);
    }else drawText(11,8*TH,'GAME OVER',true);
    drawText(10,10*TH,'SCORE '+score,true);
    if((titleBlink>>4)%2===0)drawTextCentered('ENTER OR A START',13*TH,true,0.8,0);
    drawTextCentered('ESC OR BACK TITLE',14*TH,true,0.8,0);
    return;
  }
  if(gameState==='edit'){if(!editGrid)newEdit();renderEdit();return;}

  drawPlayScene();

  if(gameState==='newlevel'){
    const t=stateT;
    if(t<25)drawCircleMask(VW*(25-t)/25);
    else if(t<50)drawCircleMask(VW*(t-25)/25);
  }
  if(gameState==='finish'){
    const t=stateT;
    if(t<30)drawCircleMask(VW*t/30);
  }
  if(gameState==='play'&&paused&&!helpOn){
    ctx.fillStyle='rgba(0,0,0,0.6)';ctx.fillRect(0,0,VW,VH-BARH);
    drawTextCentered('PAUSE',70,true,2,0);
    drawTextCentered('P OR START - CONTINUE',100,true,0.8,0);
  }
  if(helpOn)drawHelp();
}

/* ================= help ================= */
let helpOn=false;
function drawHelp(){
  ctx.fillStyle='rgba(0,0,0,0.88)';ctx.fillRect(0,0,VW,VH);
  if(IMG.help.complete&&IMG.help.naturalWidth){
    ctx.drawImage(IMG.help,(VW-190)/2|0,(VH-175)/2|0);
  }
  drawTextCentered('H ENTER ESC OR A BACK CLOSE',HUDY,true,0.8,0);
}

/* ================= editor ================= */
function newEdit(){
  editGrid=[];
  for(let y=0;y<ROWS;y++)editGrid.push(new Array(COLS).fill(' '));
  for(let x=0;x<COLS;x++){editGrid[MAXY][x]='#';}
  editGrid[MAXY][0]='@';editGrid[MAXY][COLS-1]='@';
  editGrid[14][1]='&';
  editGrid[1][13]='S';
}
function renderEdit(){
  ctx.fillStyle='#000000';ctx.fillRect(0,0,VW,VH);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    const ch=editGrid[y][x];
    switch(ch){
      case '#':drawTile(SPR.brick[0],x,y);break;
      case '@':drawTile(SPR.solid[0],x,y);break;
      case 'H':drawTile(SPR.ladder[0],x,y);break;
      case '-':drawTile(SPR.rope[0],x,y);break;
      case 'X':drawTile(SPR.brick[0],x,y);break;
      case 'S':drawTile(SPR.ladder[0],x,y);ctx.fillStyle='rgba(255,255,255,0.35)';ctx.fillRect(x*TW,y*TH,TW,TH);break;
      case '$':drawTile(SPR.gold[0],x,y);break;
      case '0':ctx.drawImage(SPR.guard[0],x*TW,y*TH);break;
      case '&':ctx.drawImage(SPR.runner[0],x*TW,y*TH);break;
    }
  }
  drawGround();
  ctx.strokeStyle='#0da1ff';
  ctx.strokeRect(editX*TW+0.5,editY*TH+0.5,TW-1,TH-1);
  /* подсказки — на тёмной плашке, иначе синие буквы тонут в кирпичах;
     когда курсор в нижних рядах, плашку прячем, чтобы не закрывать карту */
  if(editY<13){
    ctx.fillStyle='rgba(0,0,0,0.86)';ctx.fillRect(0,152,VW,VH-152);
    drawTextCentered('1BRICK 2SOLID 3LADR 4ROPE',154,true,0.8,0);
    drawTextCentered('5GOLD 6TRAP 7HIDE 8GRD 9RUN 0DEL',163,true,0.8,0);
    drawTextCentered('ENTER A PLAY  E BACK EXIT  S X SAVE',172,true,0.8,0);
    drawTextCentered('C Y NEW  LB RB BRUSH  A PAINT',181,true,0.8,0);
  }
}
let editX=1,editY=14;
function editPaint(x,y){
  if(x<0||x>=COLS||y<0||y>=ROWS)return;
  editY=y;editX=x;
  if(brush==='0'||brush==='&'){
    for(let yy=0;yy<ROWS;yy++)for(let xx=0;xx<COLS;xx++)
      if(editGrid[yy][xx]===brush)editGrid[yy][xx]=' ';
  }
  editGrid[y][x]=brush;
}
function editToMap(){return editGrid.map(r=>r.join('')).join('');}
function saveEdit(){try{localStorage.setItem('lode.edit',editToMap());}catch(err){}}
function loadEdit(){
  try{
    const s=localStorage.getItem('lode.edit');
    if(s&&s.length===COLS*ROWS){editGrid=[];for(let y=0;y<ROWS;y++)editGrid.push(s.slice(y*COLS,(y+1)*COLS).split(''));}
  }catch(e){}
}

/* ================= input ================= */
const dirStack=[];
let digPending=0;
let facing=ACT_RIGHT;

function pushDir(a){if(dirStack[dirStack.length-1]!==a)dirStack.push(a);}
function removeDir(a){const i=dirStack.lastIndexOf(a);if(i>=0)dirStack.splice(i,1);}

window.addEventListener('keydown',e=>{
  const k=e.key;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(k))e.preventDefault();

  if(gameState==='title'){
    if(helpOn){
      if(k==='h'||k==='H'||k==='Enter'||k==='Escape')helpOn=false;
      return;
    }
    if(k==='Enter'){customLevel=null;newLevel();}
    else if(k==='ArrowRight'&&level<maxLevel)level++;
    else if(k==='ArrowLeft'&&level>1)level--;
    else if(k==='h'||k==='H')helpOn=true;
    else if(k==='e'||k==='E'){if(!editGrid)newEdit();loadEdit();gameState='edit';}
    return;
  }
  if(gameState==='over'){
    if(k==='Enter'){lives=RUNNER_LIFE;score=0;customLevel=null;newLevel();}
    if(k==='Escape'){gameState='title';stateT=0;}
    return;
  }
  if(gameState==='edit'){
    helpOn=false;
    if(k==='Escape'||(k==='e'||k==='E')){gameState='title';stateT=0;return;}
    if(k==='Enter'){customLevel=editToMap();level=0;newLevel();return;}
    if(k==='s'||k==='S'){saveEdit();return;}
    if(k==='c'||k==='C'){newEdit();return;}
    if(k==='ArrowLeft'){editX=Math.max(0,editX-1);return;}
    if(k==='ArrowRight'){editX=Math.min(COLS-1,editX+1);return;}
    if(k==='ArrowUp'){editY=Math.max(0,editY-1);return;}
    if(k==='ArrowDown'){editY=Math.min(ROWS-1,editY+1);return;}
    const map2={'1':'#','2':'@','3':'H','4':'-','5':'$','6':'X','7':'S','8':'0','9':'&','0':' '};
    if(map2[k]){editGrid[editY][editX]=map2[k];brush=map2[k];return;}
    return;
  }
  if(gameState==='play'){
    if(helpOn){
      if(k==='h'||k==='H'||k==='Enter'||k==='Escape')helpOn=false;
      return;
    }
    switch(k){
      case 'ArrowLeft':case 'j':case 'J':facing=ACT_LEFT;pushDir(ACT_LEFT);break;
      case 'ArrowRight':case 'l':case 'L':facing=ACT_RIGHT;pushDir(ACT_RIGHT);break;
      case 'ArrowUp':case 'i':case 'I':case 'k':case 'K':pushDir(ACT_UP);break;
      case 'ArrowDown':case 'm':case 'M':if(e.shiftKey)soundOn=!soundOn;else pushDir(ACT_DOWN);break;
      case ' ':case 'Spacebar':digPending=(facing===ACT_LEFT)?ACT_DIG_LEFT:ACT_DIG_RIGHT;break;
      case 'z':case 'Z':case 'u':case 'U':facing=ACT_LEFT;digPending=ACT_DIG_LEFT;break;
      case 'x':case 'X':case 'o':case 'O':facing=ACT_RIGHT;digPending=ACT_DIG_RIGHT;break;
      case 'h':case 'H':helpOn=!helpOn;break;
      case 'p':case 'P':
        paused=!paused;
        if(paused)stopLoopSounds();
        else{if(dig)soundPlay('dig',true);if(runner.action===ACT_FALL)soundPlay('fall',true);}
        break;
      case 'f':case 'F':toggleFullscreen();break;
      case 'r':case 'R':newLevel();break;
      case 'g':case 'G':godMode=!godMode;break;
      case 'e':case 'E':if(!editGrid)newEdit();gameState='edit';break;
    }
    return;
  }
  if(k==='f'||k==='F')toggleFullscreen();
});

window.addEventListener('keyup',e=>{
  const k=e.key;
  switch(k){
    case 'ArrowLeft':case 'j':case 'J':removeDir(ACT_LEFT);break;
    case 'ArrowRight':case 'l':case 'L':removeDir(ACT_RIGHT);break;
    case 'ArrowUp':case 'i':case 'I':case 'k':case 'K':removeDir(ACT_UP);break;
    case 'ArrowDown':case 'm':case 'M':removeDir(ACT_DOWN);break;
  }
});

let paused=false;
function currentKeyAction(){
  if(digPending){const a=digPending;digPending=0;return a;}
  return dirStack.length?dirStack[dirStack.length-1]:ACT_STOP;
}

/* ================= gamepad ================= */
const GP_DEAD=0.3;
let gpPrev={},gpConnected=false;

window.addEventListener('gamepadconnected',()=>{gpConnected=true;});
window.addEventListener('gamepaddisconnected',()=>{gpConnected=false;});

function gpPressed(gp,idx){return gp.buttons.length>idx&&gp.buttons[idx].pressed;}

function pollGamepad(){
  const pads=(navigator.getGamepads&&navigator.getGamepads())||[];
  let gp=null;
  for(const p of pads)if(p&&p.connected){gp=p;break;}
  if(!gp){gpConnected=false;gpPrev={};return;}
  gpConnected=true;
  if(!document.hasFocus()){
    // фокус на сайте (вне игры) — контроллер принадлежит сайту
    for(const a of [ACT_UP,ACT_DOWN,ACT_LEFT,ACT_RIGHT])removeDir(a);
    gpPrev={};
    return;
  }

  const prev=gpPrev,cur={};
  for(let i=0;i<16;i++)cur['b'+i]=gpPressed(gp,i);
  const ax=gp.axes||[];
  const a0=ax[0]||0,a1=ax[1]||0,a9=ax[9]||0,a10=ax[10]||0;
  cur.up=a1<-GP_DEAD||a10<-GP_DEAD||cur.b12;
  cur.down=a1>GP_DEAD||a10>GP_DEAD||cur.b13;
  cur.left=a0<-GP_DEAD||a9<-GP_DEAD||cur.b14;
  cur.right=a0>GP_DEAD||a9>GP_DEAD||cur.b15;
  cur.a=cur.b0;cur.b=cur.b1;cur.x=cur.b2;cur.y=cur.b3;
  cur.lb=cur.b4;cur.rb=cur.b5;cur.lt=cur.b6;cur.rt=cur.b7;
  cur.back=cur.b8;cur.start=cur.b9;
  const edge=n=>cur[n]&&!prev[n];
  const release=n=>!cur[n]&&prev[n];

  if(gameState==='title'){
    if(helpOn){
      if(edge('a')||edge('b')||edge('x')||edge('y')||edge('start')||edge('back'))helpOn=false;
    }else if(edge('start')||edge('a')){customLevel=null;newLevel();}
    else if(edge('right')&&level<maxLevel)level++;
    else if(edge('left')&&level>1)level--;
    else if(edge('back'))helpOn=true;
    else if(edge('x')){if(!editGrid)newEdit();loadEdit();gameState='edit';}
  }else if(gameState==='over'){
    // крестик (A/X) равносилен ENTER и START — перезапуск забега
    if(edge('start')||edge('a')||edge('x')){lives=RUNNER_LIFE;score=0;customLevel=null;newLevel();}
    else if(edge('back')){gameState='title';stateT=0;}
  }else if(gameState==='edit'){
    helpOn=false;
    if(edge('back')){gameState='title';stateT=0;}
    else if(edge('start')){customLevel=editToMap();level=0;newLevel();}
    else if(edge('x')){saveEdit();}
    else if(edge('y')){newEdit();}
    else if(edge('up'))editY=Math.max(0,editY-1);
    else if(edge('down'))editY=Math.min(ROWS-1,editY+1);
    else if(edge('left'))editX=Math.max(0,editX-1);
    else if(edge('right'))editX=Math.min(COLS-1,editX+1);
    else if(edge('a'))editPaint(editX,editY);
    else if(edge('lb')||edge('rb'))cycleBrush(edge('rb')?1:-1);
  }else if(gameState==='play'){
    if(helpOn){
      if(edge('back')||edge('a')||edge('b')||edge('start')||edge('x')||edge('y'))helpOn=false;
    }else{
      const dirs={up:ACT_UP,down:ACT_DOWN,left:ACT_LEFT,right:ACT_RIGHT};
      for(const n in dirs){
        if(cur[n]&&!prev[n]){
          if(n==='left')facing=ACT_LEFT;else if(n==='right')facing=ACT_RIGHT;
          pushDir(dirs[n]);
        }else if(release(n))removeDir(dirs[n]);
      }
      if(edge('a')||edge('b'))digPending=(facing===ACT_LEFT)?ACT_DIG_LEFT:ACT_DIG_RIGHT;
      else if(edge('lb')||edge('lt')){facing=ACT_LEFT;digPending=ACT_DIG_LEFT;}
      else if(edge('rb')||edge('rt')){facing=ACT_RIGHT;digPending=ACT_DIG_RIGHT;}
      else if(edge('back'))helpOn=true;
      else if(edge('y'))newLevel();
      else if(edge('start')){
        paused=!paused;
        if(paused)stopLoopSounds();
        else{if(dig)soundPlay('dig',true);if(runner.action===ACT_FALL)soundPlay('fall',true);}
      }
    }
  }
  gpPrev=cur;
}

const BRUSHES=['#','@','H','-','$','X','S','0','&',' '];
function cycleBrush(dir){
  let i=BRUSHES.indexOf(brush);
  if(i<0)i=0;
  brush=BRUSHES[(i+dir+BRUSHES.length)%BRUSHES.length];
}

/* mouse for editor */
cv.addEventListener('mousedown',e=>{if(gameState!=='edit')return;editMouse(e,true);});
cv.addEventListener('mousemove',e=>{if(gameState!=='edit'||!e.buttons)return;editMouse(e,false);});
function editMouse(e,push){
  const r=cv.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/scale/TW);
  const y=Math.floor((e.clientY-r.top)/scale/TH);
  editPaint(x,y);
}

function toggleFullscreen(){
  if(!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{});
  else document.exitFullscreen().catch(()=>{});
}

/* ================= main loop ================= */
let acc=0,last=0;
function loop(t){
  if(!last)last=t;
  let dt=t-last;last=t;
  if(dt>250)dt=250;
  acc+=dt;
  while(acc>=TICK){
    acc-=TICK;
    if(paused||(helpOn&&gameState==='play'))continue;
    keyAction=currentKeyAction();
    tick();
  }
  pollGamepad();
  fitCanvasIfNeeded();
  render();
  requestAnimationFrame(loop);
}

let lastW=0,lastH=0;
function fitCanvasIfNeeded(){
  if(window.innerWidth!==lastW||window.innerHeight!==lastH){lastW=window.innerWidth;lastH=window.innerHeight;fitCanvas();}
}

fitCanvas();
requestAnimationFrame(loop);
