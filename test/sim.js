const part = process.argv[2]; // bez argumentu: wszystko; czas | dluga | augmenty
const G = require('../game.js'), A = require('assert');
const run = (mode, diff, bots) => { const g = G.create(mode, bots || [1,1,1,1], diff); let mx = 0; while (g.win < 0 && g.time < 700) { G.step(g, .05); if (Math.round(g.time*20)%3==0) mx = Math.max(mx, JSON.stringify(G.snapshot(g)).length); } return { g, mx }; };
let g = G.create(1, []);
A(!G.command(g,0,['u',5,0])); A(G.command(g,0,['u',0,0])); A.equal(Math.round(g.players[0].gold),80);
{const q=G.create(1,[]);q.players[0].gold=999;for(let i=0;i<4;i++)A.equal(G.command(q,0,['u',0,0]),true,'kolejka');A(!G.command(q,0,['u',0,0]),'pełna kolejka');for(let i=0;i<40;i++)G.step(q,.05);A.equal(q.players[0].sent,4);A.equal(q.players[0].combo[1],1)} for (const bad of [null,['u'],['u',99,0],['u','__proto__',0],['l',-1],['t',2],['x'],['u',0,1.5]]) A(!G.command(g,0,bad));
A(!G.command(g,7,['m'])); A(!G.command(g,0,['r']),'pełny zamek');
// pojedynki 1:1 za równe złoto
const duel=(a,na,b,nb)=>{const g=G.create(1,[]);for(const[p,t,n]of[[0,a,na],[1,b,nb]])for(let i=0;i<n;i++){g.players[p].gold=999;g.players[p].cd=0;G.command(g,p,['u',t,0])}while(g.time<60&&new Set(g.units.map(u=>u.side)).size>1)G.step(g,.05);return g.units[0]?.side};
A.equal(duel(2,2,3,1),0,'pikinierzy > rycerz'); A.equal(duel(1,5,5,1),0,'łucznicy > smok'); {const g=G.create(1,[]);for(let i=0;i<6;i++){g.players[0].gold=999;g.players[0].cd=0;G.command(g,0,['u',0,0])}g.players[1].gold=999;G.command(g,1,['u',5,0]);while(g.time<40)G.step(g,.05);A(g.players[1].kills>=3,'smok bije mieczników')} A.equal(duel(3,1,0,3),duel(3,1,0,3));
for (const m of part==="czas"||!part?[1,2]:[]) { const r=[...Array(60)].map(()=>run(m,1)); const t=r.map(x=>x.g.time).sort((a,b)=>a-b);
 console.log(m+'v'+m,'niebiescy wygrywają',r.filter(x=>x.g.win===0).length+'/60','czas min/med/max',t[0]|0,t[30]|0,t[59]|0,'snapshot max',Math.max(...r.map(x=>x.mx)));
 A(r.every(x=>x.g.win>=0)); }
{const r=run(1,1,[0,1]);console.log('bezczynny gracz przegrywa po',r.g.time|0);A.equal(r.g.win,1)}
{ // augmenty i comba
 const g=G.create(1,[]);while(!g.hold)G.step(g,.05);const p=g.players[0],t0=g.time;G.step(g,.05);A.equal(g.time,t0,'bitwa stoi');A(!G.command(g,0,['m']));A.equal(new Set(p.offer).size,3);A(!G.command(g,0,['a',99]));
 p.gold=999;A(G.command(g,0,['x']));const a=p.offer[0];A(G.command(g,0,['a',a]));A.deepEqual(p.aug,[a]);A(!G.command(g,0,['a',a]));for(let i=0;i<210;i++)G.step(g,.05);A.equal(g.hold,0);A.equal(g.players[1].aug.length,1,'automatyczny wybór');A(g.time>t0);p.aug=[];g.units=[];
 for(const[k,c]of G.COMBO.entries()){for(const t of c.seq){p.gold=999;p.cd=0;A(G.command(g,0,['u',t,0]))}A.deepEqual(p.combo,[k,k+1],c.name);g.units=[];p.hist=[]}
 for(const l of[0,1,0]){p.gold=999;p.cd=0;G.command(g,0,['u',0,l])}A.equal(p.combo[1],G.COMBO.length,'różne ścieżki to nie combo');
}
if(!part||part==="dluga"){const t=[...Array(30)].map(()=>{const g=G.create(1,[1,1],1,1);while(g.win<0)G.step(g,.05);return g.time}).sort((a,b)=>a-b);console.log('długa gra min/med/max',t[0]|0,t[15]|0,t[29]|0)}
if(!part||part==="augmenty"){const w=G.AUG.map(()=>[0,0]);for(let i=0;i<900;i++){const{g}=run(1,1);g.players.forEach(p=>p.aug.forEach(a=>{w[a][1]++;w[a][0]+=g.win===p.side}))}console.log('wygrane z augmentem:',w.map(([a,b],i)=>G.AUG[i][0]+' '+Math.round(100*a/b)+'%').join(', '))}
{const g=G.create(1,[]);g.max=[1e9,1e9];g.castle=[1e9,1e9];while(g.time<1500){G.step(g,.05);g.castle=[1e9,1e9];if(g.hold)g.hold=.01}A(g.players[0].aug.length>=15&&new Set(g.players[0].aug).size===g.players[0].aug.length,'augmenty bez powtórek do końca '+g.players[0].aug.length)}
{ // gorączka złota: po zastoju dochód x2, potem znowu zwykły
 const g=G.create(1,[]),p=g.players[0];g.round=99;const inc=()=>{const a=p.gold;G.step(g,.05);return p.gold-a};const base=inc();while(!(g.rush>0)&&g.time<200)G.step(g,.05);A(Math.abs(g.time-60)<1,'start '+g.time);A(Math.abs(inc()/base-2)<.01);for(let i=0;i<410;i++)G.step(g,.05);A(g.rush<=0);
}
for(const h of[0,1,2,3]){ // bohaterowie
 const g=G.create(1,[],1,0,[h,0]),[p,e]=g.players;g.round=99;p.gold=e.gold=500;G.command(g,0,['u',0,0]);G.command(g,1,['u',0,0]);G.command(g,1,['u',0,1]);while(g.time<8)G.step(g,.05);
 A(!G.command(g,0,['h',0]),'nienaładowany');p.charge=0;const eg=e.gold,pg=p.gold,foe=g.units.find(u=>u.side===1&&u.lane===0),oth=g.units.find(u=>u.side===1&&u.lane===1),me=g.units.find(u=>u.side===0),y=foe.y,hp=foe.hp;
 A(!G.command(g,0,['h',2]));A(G.command(g,0,['h',0]));A(!G.command(g,0,['h',0]));for(let i=0;i<40;i++)G.step(g,.05);
 if(h===0)A(foe.hp<hp-35&&oth.hp===oth.max);if(h===1)A(foe.y===y&&oth.y!==y);if(h===2)A(me.rage>0);if(h===3)A(p.gold-pg>80&&e.gold<eg);
}
{ // super
 let n=0;for(let i=0;i<20000;i++){const g=G.create(1,[]);g.time=20;G.step(g,.05);n+=g.players[0].offer.some(a=>a>=G.SUPER)}console.log('losowania z super',(n/200).toFixed(1)+'%');A(n/200>1.6&&n/200<3.3);
 for(const a of[19,20,21]){const g=G.create(1,[]);g.castle[0]=500;g.players[0].offer=[a,1,2];g.hold=5;A(G.command(g,0,['a',a]));A.deepEqual(g.news,[0,a,1]);if(a===19)A(g.players[0].gold>1000&&g.players[0].mine===G.MAXMINE);if(a===20)A(g.units[0].big);if(a===21)A(g.castle[0]===g.max[0]&&g.towers[0].lv===3&&g.towers[1].lv===3)}
}
{ // legendarne: rzadkie, a Trzęsienie ziemi czyści pole i nie zabija zamku samo
 let leg=0,all=0;for(let i=0;i<4000;i++){const g=G.create(1,[]);g.time=600;g.round=7;G.step(g,.05);all++;leg+=g.players[0].offer.some(a=>a>=G.LEGEND);A.equal(new Set(g.players[0].offer).size,3)}console.log('losowania z legendą w 8. rundzie',Math.round(100*leg/all)+'%');A(leg/all>.45&&leg/all<.68);
 const g=G.create(1,[]);g.players[1].gold=999;G.command(g,1,['u',0,0]);g.castle[1]=100;g.players[0].offer=[18,1,2];g.hold=5;G.command(g,0,['a',18]);G.step(g,.05);A.equal(g.castle[1],1);A(g.units.every(u=>u.side===0||u.hp<=0));
}
{ // epoki
 const g=G.create(1,[],1,0,[3,3],{ages:1}),[p,e]=g.players;g.round=99;A.equal(g.len,2);A.equal(p.era,0);A(!G.command(g,0,['e']),'brak złota');p.gold=9999;for(let i=0;i<2;i++)A(i<1?G.command(g,0,['m']):!G.command(g,0,['m']),'kopalnia czeka na epokę');
 A(!G.command(g,0,['r']));const h=g.max[0];g.castle[0]=1000;A(G.command(g,0,['z']));A.equal(g.max[0],h*1.25);A.equal(g.castle[0],1000+h*.25);
 for(let k=1;k<5;k++){A(G.command(g,0,['e']));A.equal(p.era,k);p.cd=0;p.gold=9999;A(G.command(g,0,['u',0,0]));const u=g.units.at(-1);A.equal(u.e,k);A(Math.abs(u.max-115*1.3**k)<.01);A.equal(G.snapshot(g).u.at(-8),k*6)}A(!G.command(g,0,['e']));A(G.command(g,0,['m']));
 for(let i=0;i<3;i++){p.gold=9999;A(G.command(g,0,['z']))}A(!G.command(g,0,['z']));A(G.command(g,0,['r']));A.equal(G.create(1,[]).players[0].era,2);A(!G.command(G.create(1,[]),0,['e']));
}
{ // boss
 const g=G.create(4,[0,0,0,0,1],1,0,[],{off:[0,1,1,1]});A.equal(g.players.length,5);const m=[...g.max];A(!G.command(g,1,['u',0,0]),'puste miejsce');while(!g.hold)G.step(g,.05);A.equal(g.players[1].offer.length,0);while(g.hold>0)G.step(g,.05);
 G.enter(g,1);A(g.max[0]>m[0]&&g.max[1]>m[1]&&!g.players[1].off);A(G.command(g,1,['u',0,0]));while(g.time<41)G.step(g,.05);A.equal(g.wave,1);A(g.units.some(u=>u.side===1&&u.star));
 const G2=JSON.parse(JSON.stringify(g));for(let i=0;i<40;i++)G.step(G2,.05);A(G2.time>g.time,'zapis i odczyt');
 g.units=[];g.players[0].gold=999;g.players[0].cd=0;G.command(g,0,['u',0,0]);g.units[0].y=8;g.units[0].hp=g.units[0].max=99999;g.castle[1]=g.max[1]*.801;while(!g.fury&&g.time<200)G.step(g,.05);A.equal(g.bells[1],1);A.equal(g.fury,1);
}
console.log('OK');
