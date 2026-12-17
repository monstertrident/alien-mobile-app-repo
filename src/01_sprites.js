// ===================== SPRITES =====================
function buildSprites(){
 const A=OUT_A,Hh=OUT_H;
 // ---------- ALIEN BROOD ----------
 defS('egg',A,[
  ['.BBB.','BBwBB','BBGBB','BGaGB','BBGBB','.BBB.'],
  ['.BBB.','BBwBB','BGaGB','BaAaB','BGaGB','.BBB.']]);
 defS('larva',A,[['..hh..','.MMMMy','m.....'],['.hh...','mMMMMy','......']]);
 defS('cocoon',A,[
  ['..pp..','.pMMp.','pMhMMp','pMMhMp','pMhMMp','.pMMp.','..pp..'],
  ['..pp..','.pMMp.','pMMhMp','pMhMMp','pMMhMp','.pMMp.','..pp..']]);
 defS('drone',A,[
  ['...BBB.','d.pBBBw','dppppBb','.ppppp.','p.p.p..'],
  ['...BBB.','d.pBBBw','dppppBb','.ppppp.','.p.p.p.']]);
 defS('drone_gorger',A,[
  ['.GaaGBB.','GaAaaBBw','GaaaapBb','.pppppp.','p.p.p.p.'],
  ['.GaaGBB.','GaAaaBBw','GaaaapBb','.pppppp.','.p.p.p.p']]);
 defS('drone_mender',A,[
  ['h..h...','M..MBB.','.dpBBBw','dppppBb','.ppppp.','p.p.p..'],
  ['H..H...','M..MBB.','.dpBBBw','dppppBb','.ppppp.','.p.p.p.']]);
 defS('skitter',A,[
  ['h..MM..','M.mMMMh','mmmmmmH','.mmmmb.','m.m..m.'],
  ['h..MM..','M.mMMMh','mmmmmmH','.mmmmb.','.m.mm..']]);
 defS('skitter_razor',A,[
  ['x...MM..w','M.mxMMMhw','mmmmmmmHw','.mmmmmbw.','m.m..m...'],
  ['x...MM...','M.mxMMMhw','mmmmmmmHw','.mmmmmbww','.m.mm.m..']]);
 defS('skitter_bloat',A,[
  ['h...MM..','M.mMMMh.','mGaAaaMH','GaAaaaGb','.GGGGmm.','m.m..m..'],
  ['h...MM..','M.mMMMh.','mGaAaaMH','GaAaaaGb','.GGGGmm.','.m.mm.m.']]);
 defS('spitter',A,[
  ['..ppPP.','...pPPq','...mMMa','.GaGMa.','GaAaGM.','mGaGMm.','.m..m..'],
  ['..ppPP.','...pPPq','...mMMa','.GaGMa.','GaAaGM.','mGaGMm.','..mm...']]);
 defS('spitter_lancer',A,[
  ['......w','.....w.','..ppPw.','...pPPq','...mMMa','.GaGMa.','GaAaGM.','mGaGMm.','.m..m..'],
  ['......w','.....w.','..ppPw.','...pPPq','...mMMa','.GaGMa.','GaAaGM.','mGaGMm.','..mm...']]);
 defS('spitter_mortar',A,[
  ['.d.d.pPP','.GaG.pPq','GaAaGMMa','GaaaGMa.','GaAaGM..','.GGGMm..','.m..m...'],
  ['.d.d.pPP','.GAG.pPq','GaAaGMMa','GaaaGMa.','GaAaGM..','.GGGMm..','..mm....']]);
 defS('brute',A,[
  ['....d.d....','...dpdPPq..','..pPPPPPPPq','.pPPPPPPPPw','dPPPPPPPPMb','d.MMMMMMMMh','dmmmmmmmmm.','..mm..mm...','.mm...mm...'],
  ['....d.d....','...dpdPPq..','..pPPPPPPPq','.pPPPPPPPPw','dPPPPPPPPMb','d.MMMMMMMMh','dmmmmmmmmm.','...mm..mm..','...mm...mm.']]);
 defS('brute_jugg',A,[
  ['.....d.d....','....dBdBBw..','..BwBBBBBBBw','.BBBwBBBBBBw','BBBBBBBBBBMb','bBBBBBBBBMh.','.MMMMMMMMMm.','.mmmmmmmmmm.','..mm...mm...','.mm....mm...'],
  ['.....d.d....','....dBdBBw..','..BwBBBBBBBw','.BBBwBBBBBBw','BBBBBBBBBBMb','bBBBBBBBBMh.','.MMMMMMMMMm.','.mmmmmmmmmm.','...mm...mm..','...mm....mm.']]);
 defS('brute_ravager',A,[
  ['.....w..w..','....dPwPw..','..pPPPPPPPq','.pPPPPPPPPx','dPPPPPPPPMx','d.MMMMMMMxx','dmmmmmmmmm.','..mm..mm...','.mm...mm...'],
  ['.....w..w..','....dPwPw..','..pPPPPPPPq','.pPPPPPPPPx','dPPPPPPPPMx','d.MMMMMMMxx','dmmmmmmmmm.','...mm..mm..','...mm...mm.']]);
 // queen: procedural per level
 for(let lv=1;lv<=6;lv++)defS('queen'+lv,A,[queenRows(lv,0),queenRows(lv,1)]);

 // ---------- HUMANS ----------
 defS('marine',Hh,[['.uu...','.uCC..','tWWsss','.TT...','.t.t..'],['.uu...','.uCC..','tWWsss','.TT...','t...t.']]);
 defS('flamer',Hh,[['.uu...','RuCC..','RWWssf','RTT...','.t.t..'],['.uu...','RuCC..','RWWssf','RTT...','t...t.']]);
 defS('sniper',Hh,[['.TT....','.TCC...','tTTsxss','.tt....','.t.t...'],['.TT....','.TCC...','tTTsxss','.tt....','t...t..']]);
 defS('medic',Hh,[['.WW...','.WCC..','tWkW..','.WW...','.t.t..'],['.WW...','.WCC..','tWkW..','.WW...','t...t.']]);
 defS('engineer',Hh,[['.ff...','.fCC..','tWWb..','.TT...','.t.t..'],['.ff...','.fCC..','tWWbb.','.TT...','t...t.']]);
 defS('raider',Hh,[['.uu...','cuCC..','cWWss.','cTT...','f.t...'],['.uu...','cuCC..','cWWss.','cTT...','R..t..']]);
 defS('mech',Hh,[
  ['..tTTTTt....','.tTuuuuTt...','.TuuCCCuTsss','stTuuuuTtss.','st.TTTTT....','...t...t....','..tt...tt...','..t.....t...','.tt.....tt..'],
  ['..tTTTTt....','.tTuuuuTt...','.TuuCCCuTsss','stTuuuuTtss.','st.TTTTT....','...t...t....','...tt.tt....','....t.t.....','...tt.tt....']]);
 defS('gunship',Hh,[
  ['....tTTTt....','..tTuuuuTTt..','CtTuCCuuuTTss','..tTTTTTTt...','....c...c....'],
  ['....tTTTt....','..tTuuuuTTt..','ktTuCCuuuTTss','..tTTTTTTt...','....C...C....']]);
 defS('dropship',Hh,[
  ['.......tTTTTt.......','.....tTuuuuuuTt.....','...tTuuuuuuuuuuTt...','..tTuWuuCCuuCCuuTt..','.tTuuuuuuuuuuuuuuTt.','tTTTTTTTTTTTTTTTTTTt','.ttsssssssssssssstt.','..t..............t..','.tt..............tt.'],
  ['.......tTTTTt.......','.....tTuuuuuuTt.....','...tTuuuuuuuuuuTt...','..tTuWuuCCuuCCuuTt..','.tTuuuuuuuuuuuuuuTt.','tTTTTTTTTTTTTTTTTTTt','.ttsssxxxxxxxxssstt.','..t..............t..','.tt..............tt.']]);
 defS('probe',Hh,[['.TTT.','TuuuT','TuxuT','TuuuT','.T.T.'],['.TTT.','TuuuT','TuXuT','TuuuT','.T.T.']]);
 defS('turret',Hh,[['...TTT...','..TuuuT..','.tTuCuTt.','tTTTTTTTt','ttsssssst','.t.....t.']]);
 defS('outpost',Hh,[
  ['.........C..........','.........t..........','.......tTTTt........','.....tTuuuuuTt......','...tTuuuuuuuuuTt....','.tTuuuuuuuuuuuuuTt..','tTuCCuuCCuuCCuuuTTt.','tTuuuuuuuuuuuuuuTTTt','tTuuuWWWuuuuuxuuTTTt','tTuuuWsWuuuuuuuuTTTt','tTuuuWsWuuuuuuuuTTTt','tttttttttttttttttttt'],
  ['.........x..........','.........t..........','.......tTTTt........','.....tTuuuuuTt......','...tTuuuuuuuuuTt....','.tTuuuuuuuuuuuuuTt..','tTuCCuuCCuuCCuuuTTt.','tTuuuuuuuuuuuuuuTTTt','tTuuuWWWuuuuuCuuTTTt','tTuuuWsWuuuuuuuuTTTt','tTuuuWsWuuuuuuuuTTTt','tttttttttttttttttttt']]);
 defS('pylon',Hh,[
  ['..kCk..','.CkWkC.','..kCk..','...T...','..tTt..','..tut..','..tTt..','..tut..','.tTuTt.','.tTuTt.','tTTuTTt','tTTTTTt','sssssss'],
  ['..CkC..','.kCWCk.','..CkC..','...T...','..tTt..','..tut..','..tTt..','..tut..','.tTuTt.','.tTuTt.','tTTuTTt','tTTTTTt','sssssss']]);
 defS('hq',Hh,[hqRows(0),hqRows(1)]);
 defS('mother',Hh,[motherRows(0),motherRows(1)]);

 // ---------- HIVE STRUCTURES (procedural) ----------
 defS('heart',A,[0,1,2,1].map(heartRows));
 defS('sac',A,[sacRows(0),sacRows(1)]);
 defS('pit',A,[pitRows(0),pitRows(1),pitRows(2)]);
 defS('tower',A,[towerRows(0),towerRows(1)]);
 defS('pool',A,[poolRows(0),poolRows(1),poolRows(2)]);
 defS('burrow',A,[burrowRows(0),burrowRows(1)]);
 defS('fungus0',A,[fungusRows(0,0),fungusRows(0,1)]);
 defS('fungus1',A,[fungusRows(1,0),fungusRows(1,1)]);
 defS('fungus2',A,[fungusRows(2,0),fungusRows(2,1)]);
 defS('fungusX',A,[['.b.b.','bb.bb']]);
 // ---------- ICONS ----------
 defS('i_bio',A,[['..aa..','.aAAa.','aAAaaG','aaaaaG','.GaaG.','..GG..']]);
 defS('i_dna',A,[['h...M','.hMM.','..H..','.MMh.','M...h','.MMh.','..H..']]);
 defS('i_sup',A,[['.BB.','BwBB','BBGB','BGaB','.BB.']]);
 defS('i_skull',Hh,[['.uuu.','uWWWu','WsWsW','.WWW.','.W.W.']]);
 defS('i_crown',A,[['y.y.y','yyyyy','yfyfy']]);
 // the brood crest (queen level): two hooked horns closing on a magenta eye; the aliens wear no crowns
 defS('i_crest',A,[['q...q','P...P','Pq.qP','.qhq.','..P..']]);
 // a VERTX rank star for the commander, upgrade and save lines (no gold crowns on anything alien)
 defS('i_rank',A,[['..u..','.uWu.','uWWWu','.WuW.','u...u']]);
 defS('i_lock',A,[['.bbb.','b...b','BBBBB','BBoBB','BBBBB']]);
 defS('carry',A,[['.a.','aAa']]);
 defS('flag',A,[['aaa.','aAaa','aaa.','b...','b...','b...']]);
}

function queenRows(lv,fr){
 const w=13+lv*3,h=10+lv*2,P=new Painter(w,h);
 const acx=w*.33,acy=h*.56,arx=w*.31,ary=h*.31;
 const tx=w*.62;
 for(let i=0;i<3;i++){const sx=tx-2+i*2.2,ex=sx-2+i*1.5+(fr?(i%2?1.5:-1.5):0);P.line(sx,h*.6,ex,h-1,'p');P.px(ex,h-1,'d')}
 P.ell(acx,acy,arx,ary,['m','M','h','H'],.2,lv);
 for(let sx=Math.floor(acx-arx+3);sx<acx+arx-1;sx+=3)for(let y=0;y<h;y++){const g=P.get(sx,y);if(g==='M'||g==='h')P.px(sx,y,'m')}
 if(lv>=2)for(let i=0;i<lv;i++)P.px(acx-arx*.5+i*2.2,acy+ary*.45,(i+fr)%2?'a':'A');
 P.ell(tx,h*.5,w*.13+.5,h*.25,['d','p','P','q'],.1);
 const hx=w*.79,hy=h*.38;
 // the crest: a fan of ribbed plates spread back over the thorax (rank shows in its size), then the long dome and the jaws
 const ns=3+(lv>>1),pvx=hx-1,pvy=hy-1,cl=w*.3+lv*.3;for(let i=0;i<ns;i++){const a=Math.PI*(1.02+.42*i/(ns-1)),ex=pvx+Math.cos(a)*cl,ey=Math.max(0,pvy+Math.sin(a)*cl*.8);
  for(let k=0;k<3;k++)P.line(pvx,pvy+k*.6,ex+k*.4,ey+k*.7,'d');P.line(pvx,pvy,ex,ey,lv>=6?'B':'p');P.px(ex,ey,lv>=6?'w':'P')}
 P.ell(hx,hy,w*.12+1,h*.12+.6,['d','p','P','q'],0);P.px(hx+w*.12+1,hy+1,'B');P.px(hx+w*.12,hy+1,'w');P.px(hx+w*.12-1,hy+1,'B')
 return P.rows();
}
function heartRows(fr){const P=new Painter(26,20);
 P.ell(13,14,12.5,5.6,['v','V','z','Z'],.5,3);
 for(const k of[-9,-5,5,9]){P.line(13+k,12,13+k*1.2,5+Math.abs(k)/3,'B');P.px(13+k*1.2,4+Math.abs(k)/3,'w')}
 P.ell(13,11,8,5.5,['m','M','M','h'],.4,7);
 const r=3.1+fr*.55;P.ell(13,9.5,r,r*.9,['M','h','H','H'],0);P.px(12,8,'W');
 for(let i=0;i<6;i++)P.px(4+i*3.5,15+(i%2),'Z');
 return P.rows()}
function sacRows(fr){const P=new Painter(16,14);
 P.ell(8,11,7.5,3,['v','V','z','z'],.4,1);
 P.ell(4.5,8,3.6,4,['m','M','h','H'],.2,2);P.ell(11.5,8,3.6,4,['m','M','h','H'],.2,3);P.ell(8,5,3.3,3.6,['m','M','h','H'],.2,4);
 P.px(4,9,fr?'A':'a');P.px(12,9,fr?'a':'A');P.px(8,6,fr?'A':'a');return P.rows()}
function pitRows(fr){const P=new Painter(16,11);
 P.ell(8,6,7.5,4.6,['v','V','z','Z'],.4,5);P.ell(8,6.4,5.3,2.8,['g','G','a','A'],.3,fr*7);
 const bub=[[5,6],[9,7],[11,5],[7,5]];const b=bub[fr];P.px(b[0],b[1],'A');P.px(bub[(fr+2)%4][0],bub[(fr+2)%4][1],'w');
 for(const x of[2,5,11,14])P.px(x,2,'B');return P.rows()}
function towerRows(fr){const P=new Painter(11,18);
 P.ell(5.5,15.5,5,2.4,['v','V','z','z'],.3,9);
 P.line(5,15,5,7,'p');P.line(6,15,6,8,'P');P.line(4,14,4,10,'d');
 P.px(3,11,'B');P.px(2,10,'w');P.px(8,12,'B');P.px(9,11,'w');
 P.ell(5.5,5,4,4,['g','G','a','A'],.2,fr*3);if(fr){P.px(5,4,'W');P.px(4,3,'A')}
 P.px(1,4,'B');P.px(10,4,'B');P.px(5,0,'w');return P.rows()}
function poolRows(fr){const P=new Painter(20,12);
 P.ell(10,6.5,9.5,5,['b','B','B','w'],.4,2);P.ell(10,6.6,7.4,3.4,['m','M','h','H'],.2,fr*5);
 for(let i=0;i<5;i++){const x=7+i*1.5,y=6.5+Math.sin((i+fr*1.3)*1.6)*1.6;P.px(x,y,'W');P.px(x,13-y,'H')}
 return P.rows()}
function burrowRows(fr){const P=new Painter(12,9);
 P.ell(6,5,5.6,3.6,['v','V','z','Z'],.3,4);P.ell(6,5,3.4,2,['o','o','d','d'],0);
 for(const t of[[3,4],[9,4],[4,6],[8,6],[6,3]])P.px(t[0],t[1],'w');if(fr)P.px(6,5,'h');return P.rows()}
function fungusRows(sz,fr){const P=new Painter(9,8);const glow=fr?'A':'a';
 const caps=sz===2?[[2.5,3,2.4],[6.5,2.5,2.2],[4.5,5.5,2]]:sz===1?[[3,3.5,2.3],[6,4.5,2]]:[[4.5,4.5,2]];
 for(const c of caps){P.line(c[0],c[1]+1,c[0],7,'b');}
 for(const c of caps){P.ell(c[0],c[1],c[2],c[2]*.8,['g','G','a',glow],.2,c[0]|0);P.px(c[0]-.5,c[1]-1,'A')}
 return P.rows()}
function motherRows(fr){const w=124,h=42,P=new Painter(w,h);
 P.ell(62,25,61,12,['s','t','T','u'],.15,1);
 P.ell(62,17,40,9,['s','t','T','u'],.15,2);
 P.ell(62,10,14,6,['t','T','u','W'],.1,3);
 for(let x=10;x<w-10;x+=4)P.px(x,25,(x/4+fr)%3?'C':'k');
 for(let x=30;x<w-30;x+=5)P.px(x,17,'C');
 for(const ex of[14,34,90,110]){P.ell(ex,33,4,2.5,['r','R','f','f'],0);if(fr)P.px(ex,34,'W')}
 P.ell(62,30,7,5,['c','C','k','W'],0);
 for(let i=0;i<8;i++){P.line(20+i*12,20,24+i*12,30,'s')}
 P.px(62,4,'x');P.line(62,5,62,8,'u');
 return P.rows()}
