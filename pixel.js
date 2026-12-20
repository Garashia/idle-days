/* A small original sprite sheet drawn on an integer grid. The same face
   is used on the growth screen and on the articulated figure. */
const Pixels=(()=>{
 const colors={k:'#17162f',p:'#30274f',b:'#4e4684',v:'#7a75af',w:'#fff5cf',W:'#ffffff',s:'#ffd0a0',r:'#f48982',
 o:'#ef8d32',y:'#ffca54',l:'#ffed94',B:'#8cc7f3',d:'#4087c6',M:'#55d9be',m:'#279889',P:'#fc99b6',R:'#c95274'};
 const tiles={
 face:[
 '...........kkk..........',
 '..........k...k.........',
 '......kkkkkkkkkkk.......',
 '.....kbbbppppppbbkk.....',
 '....kbbppbpppbbpppbk....',
 '...kbpppbbpppppppbbpk...',
 '..kbpppbpppbppbppppbpk..',
 '..kbpppbpppbpppppppppk..',
 '.kbpppbpppbpppppppypppk.',
 '.kpppppppppbppppylylypk.',
 '.kpppppppkppbpppplylppk.',
 'kppppppksskpbbppoypypppk',
 'kppbppksssskpppppssppppk',
 '.kpppkswwwssskppwwwskppk',
 '.kpppswwwwwwwwskwwwwppk.',
 '.kkppwwkkkwwwwwkkkwwppk.',
 '..kpswwwwwwwwwwwwwwwspk.',
 '..kkpsrrrwwwwwwwwrrrpk..',
 '...kkpwwwwwkkwwwwwppk...',
 '.....kksswwwwwwsskkp....',
 '.......kkksssskkk.......',
 '..........kkkk..........'
 ],
 moon:[
 '...............l...',
 '......wwy.....lll..',
 '....wwwy.......l...',
 '...wwyy............',
 '..wwyy.....l.......',
 '.wwyyy....lll...y..',
 '.wlyyy...lllll.....',
 '.wlyyy....lll......',
 '.wlyyyo....l.......',
 '.wlyyyo...........l',
 '.wlyyyyo.........ll',
 '..wlyyyyoo.....llly',
 '..wlyyyyyyllllllyy.',
 '...wlyyyyyyyyyyyo..',
 '....yyyyyyyyyyoo...',
 '......ooooooo......'
 ],
 sleep:[
 '...........WWWWW..',
 '..............W...',
 '.............W....',
 '......WWW...W.....',
 '........W..WWWWW..',
 '.......W..........',
 '......WWW.........',
 '...kkkkkkkkkkk....',
 '..kWWWWWWWWWWWkk..',
 '.kWBBBBBWWWWWBBk..',
 '.kWBWWWWWWWWWBBk..',
 '..kWWWWWWWWWWBk...',
 '..kWBWWWWWWWBBk...',
 '.kWBBBBBBBBBBdBk..',
 '.kBBddddddddddBk..',
 '..kkkBBBBBBBkkk...',
 '.....kkkkkkk......'
 ],
 dream:[
 '.............l....',
 '...........llwll..',
 '......W......l....',
 '....WWWWW.........',
 '...WWWWWWW..WWW...',
 '..WWWBBWWWWWWWWW..',
 '..WBWWWWWWWWWWWWB.',
 '.WWWWWWWWWWWWWWWB.',
 'WWWWWWWWWWWWWWWBB.',
 'BWWWWWWWWWWWWWBBd.',
 'dBBBBBBBBBBBBBBd..',
 '.dddddddddddddd...',
 '.......WWB........',
 '.......BBd........',
 '....WB............',
 '....Bd............'
 ],
 cat:[
 '..kk..........kk..',
 '.kowk........kwok.',
 '.koPokkwwwwkkPPok.',
 '.kPPllyywwwwwPPwk.',
 '.koyyoyywwwwwwwwk.',
 'koyyoyywwwwwwwwwwk',
 'koyyyywwwwwwwwwwwk',
 'kyywwwwwwwwwwwwwwk',
 'kwwkkkwwwwwwkkkwwk',
 'kwrrwwwwrrwwwwrrwk',
 'kswwwwkwkkwkwwwwsk',
 '.kswwwwwwwwwwwwsk.',
 '..kksswwwwwwsskk..',
 '....kkkkkkkkkk....'
 ],
 heart:[
 '.kkk..kkk.','krrrkkrrrk','krWWrrrrrk','krWrrrrrrk','krrrrrrrrk','.krrrrrrk.','..krrrrk..','...krrk...','....kk....'
 ],
 book:[
 '..ppp.......ppp..','.kwwwkk...kkwwwk.','kkswwwwkkkwwwwskk','kksyywwwkwwwyyskk','kkswwwwwkwwwwwskk','kksyywwwkwwwyyskk','kkswwwwwkwwwwwskk','kksyywwwkwwwyyskk','kkswwwwwkwwwwwskk','kkswwwwwkwwwwwskk','kksskkkkkkkyyywkk','kkoobbwwkwwbbbook','.kkkkkkkkkkkkkkk.'
 ],
 star:[
 '......kk......','.....klyk.....','.....klyk.....','....klloyk....','kkkklllyyykkkk','kwwwwlyyyyyyyk','.kwlyyyyyyyok.','..klyyyyyyok..','...kyyyyyok...','...kyyyyyok...','..klyykkyoak..','..kykk..kkok..','..kk......kk..'
 ],
 grave:[
 '.......lll.......','......l...l......','.......lll.......','.................','.....kkkkkkk.....','....kvBBBBBvk....','...kvBBBBBBBvk...','...kBBBpppBBBk...','...kBBBBpBBBBk...','...kBBpppppBBk...','...kBBBBpBBBBk...','...kBBBBpBBBBk...','...kBBBBBBBBBk...','...kBBBBBBBBBk...','..kvvvvvvvvvvvk..','.kkkkkkkkkkkkkkk.'
 ]};
 function sprite(c,name,x,y,w,h=w){
   const rows=tiles[name],width=Math.max(...rows.map(row=>row.length));
   c.save();c.translate(x,y);c.scale(w/width,h/rows.length);
   for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
     const color=colors[rows[j][i]];
     if(color){c.fillStyle=color;c.fillRect(i,j,1.01,1.01)}
   }
   c.restore()
 }
 function fill(node){
   const n=node.dataset.pix,rows=tiles[n];
   if(!rows)return;
   const w=Math.max(...rows.map(q=>q.length));
   node.width=w;node.height=rows.length;
   sprite(node.getContext('2d'),n,0,0,w,rows.length)
 }
 function all(root=document){root.querySelectorAll('canvas[data-pix]').forEach(fill)}
 return {sprite,all,fill}
})();
