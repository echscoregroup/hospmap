/* ECHS MAP change finder - core logic (runs in the browser and in node for testing).
   (c) 2026 Cdr V K Santhanam (Retd). Original work. No copying, editing or reuse without written permission. */
(function(root){
function LayoutError(m){this.message=m;this.name='LayoutError'}
LayoutError.prototype=Object.create(Error.prototype);
function norm(s){return String(s==null?'':s).toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim()}
function digits(v){var out={};if(v==null)return out;var s=String(v);var m=s.match(/\d[\d\- ]{5,}\d/g)||[];
 m.forEach(function(t){var d=t.replace(/\D/g,'');if(d.length>=6)out[d]=1});
 if(typeof v==='number')out[String(Math.trunc(v))]=1;return out}
function emails(v){var s=String(v==null?'':v).trim().replace(/Copy$/,'');var m=s.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g)||[];var o={};m.forEach(function(e){o[e.toLowerCase()]=1});return o}
function keys(o){return Object.keys(o).sort()}
function sameSet(a,b){var x=keys(a),y=keys(b);return x.length===y.length&&x.every(function(k,i){return k===y[i]})}
function isserial(v){return v!=null&&/^\d+\s*[A-Za-z]{0,2}$/.test(String(v).trim())}
function clean(rows){return rows.map(function(r){r=r.map(function(x){return (x===''||x===undefined)?null:x});while(r.length<12)r.push(null);return r})}
function isDate(v){return v instanceof Date}
function inferCols(data,known){
 var width=Math.max.apply(null,data.map(function(r){return r.length})),st={},i;
 for(i=1;i<width;i++){var vals=data.map(function(r){return r[i]}).filter(function(v){return v!=null});
  if(!vals.length)continue;var txt=vals.map(String),n=txt.length,u={};txt.forEach(function(t){u[t]=1});
  st[i]={avg:txt.reduce(function(a,t){return a+t.length},0)/n,
   date:vals.filter(function(v){return isDate(v)||/^\d{1,4}[-\/.]\d{1,2}[-\/.]\d{1,4}/.test(String(v).trim())}).length/n,
   cont:txt.filter(function(t){return t.indexOf('@')>=0||t.replace(/\D/g,'').length>=8}).length/n,
   uniq:Object.keys(u).length/n,
   adr:txt.filter(function(t){return /\d{3,}|,/.test(t)}).length/n}}
 var col={};for(var k in known)col[k]=known[k];
 function used(i){return Object.keys(col).some(function(k){return col[k]===i})}
 var free=Object.keys(st).map(Number).filter(function(i){return !used(i)&&st[i].date<0.5});
 if(col.contact===undefined){var c=free.filter(function(i){return st[i].cont>0.5});if(c.length)col.contact=c.reduce(function(a,b){return st[b].cont>st[a].cont?b:a})}
 free=free.filter(function(i){return !used(i)&&st[i].cont<=0.5&&st[i].uniq>0.7});
 if(col.addr===undefined&&free.length){var b=free.reduce(function(a,x){var ka=Math.round(st[a].adr*10),kx=Math.round(st[x].adr*10);return (kx>ka||(kx===ka&&st[x].avg>st[a].avg))?x:a});
  if(st[b].adr>=0.3||st[b].avg>=20)col.addr=b}
 free=free.filter(function(i){return !used(i)});
 if(col.name===undefined&&free.length)col.name=free.reduce(function(a,x){return st[x].avg<st[a].avg?x:a});
 return col}
function loadEH(rowsIn,notes){
 var rows=clean(rowsIn),col={},i,r;
 for(var ri=0;ri<rows.length;ri++){r=rows[ri];
  if(r[0]!=null&&String(r[0]).trim().toLowerCase().replace(/[ .]/g,'')==='srno'){
   r.forEach(function(h,i){h=String(h==null?'':h).toUpperCase();
    if(h.indexOf('NAME')>=0&&col.name===undefined)col.name=i;
    else if((h.indexOf('ADDRESS')>=0||h.indexOf('LOCATION')>=0)&&col.addr===undefined)col.addr=i;
    else if((h.indexOf('CONTACT')>=0||h.indexOf('EMAIL')>=0||h.indexOf('PHONE')>=0||h.indexOf('MOBILE')>=0)&&col.contact===undefined)col.contact=i});break}}
 var data=rows.filter(function(r){return r[0]!=null&&isserial(r[0])});
 if(!data.length)throw new LayoutError('Hospital list: no numbered hospital rows were found. This does not look like the ECHS hospital list, or its layout is very different.');
 if(Object.keys(col).length<3){var got=inferCols(data,col);
  [['name','Name'],['addr','Address'],['contact','Contact']].forEach(function(p){if(col[p[0]]===undefined&&got[p[0]]!==undefined)notes.push('Hospital list: the heading for '+p[1]+' was not recognised. I used column '+(got[p[0]]+1)+', worked out from what it holds.')});
  col=got;var miss=['name','addr','contact'].filter(function(k){return col[k]===undefined});
  if(miss.length)throw new LayoutError('Hospital list: I could not work out the column(s): '+miss.join(', ')+'. Please check the file.')}
 var out=[],town=null,cur=null;
 rows.forEach(function(r){
  if(r[0]==null){if(cur){if(r[col.addr]!=null)cur.addr+=' '+String(r[col.addr]).trim();if(r[col.contact]!=null)cur.shown+=' '+String(r[col.contact]).trim()}return}
  if(isserial(r[0])){
   if(r[col.name]!=null){cur={town:town,name:String(r[col.name]).trim(),addr:String(r[col.addr]==null?'':r[col.addr]).trim(),shown:String(r[col.contact]==null?'':r[col.contact]),serial:String(r[0]).trim()};out.push(cur)}
   else{cur=null;notes.push('Hospital list: serial '+String(r[0]).trim()+' has no hospital name. Its address and phone were ignored, so it counts as removed.')}}
  else if([1,2,3,4,5].every(function(i){return r[i]==null})&&String(r[0]).toLowerCase().indexOf('empaneled')<0&&['srno','back'].indexOf(String(r[0]).trim().toLowerCase().replace(/\./g,''))<0){town=String(r[0]).trim();cur=null}});
 out.forEach(function(h){h.phone=digits(h.shown);h.email=emails(h.shown)});
 var last=null;data.forEach(function(r){last=String(r[0]).trim()});
 return {list:out,lastSerial:last}}
function loadPC(rowsIn,notes){
 var rows=clean(rowsIn),out=[],col=null;
 rows.forEach(function(r){
  if(r[0]==null){if(col&&r.slice(1,8).some(function(x){return x!=null}))notes.push('Polyclinic list: a row has details (phone or address) but no polyclinic name. It was ignored, so it counts as removed.');return}
  if(String(r[0]).trim().toUpperCase()==='POLYCLINIC NAME'){col={};r.forEach(function(h,i){h=String(h==null?'':h).toUpperCase();
   if(h.indexOf('TELE')>=0)col.tele=i;else if(h.indexOf('MOBILE')>=0)col.mob=i;else if(h.indexOf('EMAIL')>=0)col.mail=i;else if(h.indexOf('ADDRESS')>=0)col.addr=i});return}
  if(!col)return;
  if(col.addr===undefined||(col.mob===undefined&&col.tele===undefined))throw new LayoutError('Polyclinic list: the heading row does not have the expected columns (Address, Mobile). Please check the file.');
  var g=function(k){return col[k]===undefined?null:r[col[k]]};
  out.push({town:'',name:String(r[0]).trim(),addr:String(g('addr')==null?'':g('addr')).trim(),phone:digits(g('mob')),email:emails(g('mail')),shown:String(g('mob')!=null?g('mob'):(g('tele')!=null?g('tele'):''))})});
 if(!col)throw new LayoutError('Polyclinic list: no heading row "POLYCLINIC NAME" was found. This does not look like the ECHS polyclinic list.');
 return {list:out,lastSerial:null}}
function kind(rowsIn){var rows=clean(rowsIn);
 for(var i=0;i<rows.length;i++){var a=rows[i][0];if(a==null)continue;a=String(a).trim();
  if(a.toUpperCase()==='POLYCLINIC NAME')return 'pc';if(a.toLowerCase().replace(/[ .]/g,'')==='srno')return 'eh'}
 return null}
function join(a){return keys(a).join(', ')||'-'}
function compare(old,nw){
 var ch=[],used=nw.map(function(){return false}),left=[],byName={};
 nw.forEach(function(n,j){var k=norm(n.name);(byName[k]=byName[k]||[]).push(j)});
 old.forEach(function(o){
  var c=(byName[norm(o.name)]||[]).filter(function(j){return !used[j]});
  if(c.length>1){var s=c.filter(function(j){return norm(nw[j].addr)===norm(o.addr)});
   if(s.length)c=s;else{var t=c.filter(function(j){return norm(nw[j].town)===norm(o.town)});if(t.length)c=t}}
  if(!c.length){left.push(o);return}
  var n=nw[c[0]];used[c[0]]=true;
  if(norm(o.addr)!==norm(n.addr))ch.push({c:'ADDRESS CHANGED',name:n.name,town:n.town,o:o.addr,n:n.addr});
  if(!sameSet(o.phone,n.phone))ch.push({c:'PHONE CHANGED',name:n.name,town:n.town,o:join(o.phone),n:join(n.phone)});
  if(!sameSet(o.email,n.email))ch.push({c:'EMAIL CHANGED',name:n.name,town:n.town,o:join(o.email),n:join(n.email)})});
 var still=[];
 left.forEach(function(o){var hit=-1;
  for(var j=0;j<nw.length;j++){if(used[j])continue;if(o.addr&&norm(nw[j].addr)===norm(o.addr)&&sameSet(nw[j].phone,o.phone)){hit=j;break}}
  if(hit<0)still.push(o);else{used[hit]=true;ch.push({c:'RENAMED',name:nw[hit].name,town:nw[hit].town,o:o.name,n:nw[hit].name})}});
 still.forEach(function(o){ch.push({c:'REMOVED',name:o.name,town:o.town,o:o.addr,n:'not on the ECHS list now'})});
 nw.forEach(function(n,j){if(!used[j])ch.push({c:'NEW',name:n.name,town:n.town,o:'not in our earlier list',n:n.addr})});
 return ch}
function check(kindName,old,nw,lastSerial,typedCount){
 var stops=[];
 if(old.length>=10&&nw.length<0.7*old.length)stops.push('The new '+kindName+' list has far fewer entries ('+nw.length+') than our earlier one ('+old.length+'). The copy may be incomplete, or the layout has changed.');
 return stops}
root.ECHSCORE={LayoutError:LayoutError,norm:norm,loadEH:loadEH,loadPC:loadPC,compare:compare,kind:kind,check:check};
if(typeof module!=='undefined')module.exports=root.ECHSCORE;
})(typeof window!=='undefined'?window:globalThis);
