
(()=>{
const root=document.getElementById('pakai')
const paths=[
'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
'M4 3h16v17H4z M12 3v17 M9 11v2 M15 11v2 M6 20v2 M18 20v2',
'M10 5Q11 13 18 14Q11 15 10 22Q9 15 2 14Q9 13 10 5Z M18 2v7 M14.5 5.5h7',
'M3 7h5l2-3h4l2 3h5v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
'M6 3h12v18l-6-4-6 4z',
'M5 12h14m-6-6 6 6-6 6',
'M9 6a3 3 0 1 1 4 2.8Q12 9 12 11L2 18q-1 2 1 2h18q2 0 1-2l-10-7',
'M4 4h7m-7 0v7M4 5a9 9 0 1 1-1 11']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let lang=0,size=1,error=0,page=0,filter=-1,style=0,variant=0,anchor=-1,detail=-1,file='',draft='',type=0,notice
let data={items:[],looks:[]}
try{data=JSON.parse(localStorage.getItem('pakai-v1')||localStorage.getItem('fold-v1'))||data}catch{}
if(!data.version){data.looks.forEach(l=>l.ids=l.ids.map(i=>i>=9?i+16:i));data.version=2}
const t=(a,b)=>lang?b:a
const cats=()=>t(['Tops','Bottoms','Shoes','Outerwear','Extras'],['Baju','Bawahan','Kasut','Jaket','Aksesori'])
const names=()=>t(['Striped shirt','Wide-leg jeans','Retro sneakers','Cable knit','Tailored pants','Loafers','Biker jacket','Wine tote','Sunglasses'],['Kemeja berjalur','Jeans lebar','Sneakers','Baju rajut','Seluar formal','Loafer','Jaket kulit','Beg merah','Cermin mata'])
const styles=()=>t(['Casual','Work','Streetwear','Dinner'],['Santai','Kerja','Jalanan','Makan malam'])

const btn=(action,label,cls='')=>'<button type="button" class="'+cls+'" data-do="'+action+'">'+label+'</button>'
const photo=i=>{
 if(i>=25&&items()[i].src==='sample:2')return photo(2);const more=i>=9&&i<25,k=more?i-9:i,n=more?4:3
 const css=i>=25?'background-image:url('+items()[i].src+');background-size:cover;background-position:center':'background-position:'+k%n*100/(n-1)+'% '+Math.floor(k/n)*100/(n-1)+'%'
 return '<span class="photo '+(more?'more':'')+'" style="'+css+'"></span>'
}
const tile=i=>btn('item:'+i,photo(i)+'<i class="dot" style="background:'+getColor(i)+'"></i>'+safe(items()[i].name))
const tiles=ids=>'<div class="tiles">'+ids.map(tile).join('')+'</div>'
const chips=(key,arr,n,cls='chips')=>'<div class="'+cls+'">'+arr.map((a,i)=>btn(key+':'+i,a,n===i?'on':'')).join('')+'</div>'
// Palette slots correspond to top, bottom, shoes and accent.
const palettes=[
 ['Coastal','Pesisir','aec5df','385479','f0e6d6','702638'],
 ['Botanical','Botani','9fae8e','344630','36634b','c79962'],
 ['Rose milk','Mawar','bba4cb','efb8bc','ceb4dc','eeb5b4'],
 ['Citrus','Sitrus','f6da89','ede2ce','ae2729','db671c'],
 ['Cherry','Ceri','b71b24','242d4b','af2829','741726'],
 ['Latte','Kopi','e7d6b7','50372c','633929','c49464'],
 ['Twilight','Senja','ad92bd','232e49','201f23','ebadac'],
 ['Terracotta','Tanah','b21e22','e8ddcc','5d362b','de6c22']
]
const extra=()=>t(['Red tee','Lilac cardigan','Sage shirt','Butter blouse','Ivory trousers','Cargo pants','Rose skirt','Navy skirt','Red flats','Green sneakers','Lilac trainers','Ankle boots','Trench coat','Denim jacket','Orange bag','Pink tote'],['T merah','Kardigan ungu','Kemeja hijau','Blaus kuning','Seluar krim','Seluar kargo','Skirt merah jambu','Skirt biru','Kasut merah','Sneakers hijau','Sneakers ungu','But hitam','Kot panjang','Jaket denim','Beg jingga','Beg merah jambu'])
const colors='aec5df 48668a eae2d2 e6d4b8 51362b 62382a 222123 732334 492e22 b5161e b69dc6 98a88b f6db8a ede2cf 35412e eeb9bd 222e4d ab272c 315d46 ceb6dc 242122 c99d69 487399 db6518 edb4b3'.split(' ').map(x=>'#'+x)
const categories=[0,1,2,0,1,2,3,4,4,0,0,0,0,1,1,1,1,2,2,2,2,3,3,4,4]
const items=()=>names().concat(extra()).map((name,i)=>({name,type:categories[i],color:colors[i]})).concat(data.items)
const getColor=i=>items()[i].color||'#999999'
const base=i=>palettes[i].slice(2).map(c=>'#'+c)
let panel=0,palette=0,swatches=base(0),rule=0,weather=0,extras=1,shoe=0,uploadColor='#7890af',custom=false,compare=null,featured=false
page=0
const modes=()=>t(['Palette','Tonal','Contrast'],['Palet','Senada','Kontras'])
const climates=()=>t(['Mild','Hot','Cool','Rain'],['Sederhana','Panas','Sejuk','Hujan'])
const rgb=h=>h.slice(1).match(/../g).map(s=>parseInt(s,16))
const hex=v=>'#'+v.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')
const mix=(c,b,f)=>hex(rgb(c).map((v,i)=>v*(1-f)+rgb(b)[i]*f))
const distance=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]))
function targets(){
 const c=swatches[0]
 if(rule===1)return [c,mix(c,'#000000',.52),mix(c,'#ffffff',.48),mix(c,'#000000',.32)]
 if(rule===2)return [c,'#252939','#ede5d7',hex(rgb(c).map(v=>255-v))]
 return swatches
}
function look(){
 if(example>=0)return looks[example].ids
 if(featured)return [0,1,2,preference===1?8:7]
 const inventory=items(),goals=targets()
 const preferred=[[0,1,2,9,18,22,7],[0,11,12,4,13,16,5,17,21,24],[9,14,1,18,19,22,8],[10,15,16,17,20,6,7]][style]
 let slots=[0,1,2]
 if(weather>1||(!weather&&direction===2)||inventory[anchor]?.type===3)slots.push(3)
 if(extras||inventory[anchor]?.type===4)slots.push(4)
 return slots.map((k,j)=>{
  if(inventory[anchor]?.type===k)return anchor
  const choices=[]
  inventory.forEach((item,i)=>{
   if(((mine?i<25:i>=25))||item.type!==k)return
   let weight=distance(item.color||'#999999',goals[k===3?1:Math.min(k,3)])-(preferred.includes(i)?[42,94,96,94][style]:0)
   weight-=planWeight(i,item)
   if(k===4&&preference){
    if(!allowed(i,item))return
    if(tagOf(i,item)===preference)weight-=550
   }
   if(weather===1&&[3,10,20].includes(i))return
   if(weather===2&&[3,10,4,1,20].includes(i))weight-=125
   if(weather===3&&[21,20,4].includes(i))weight-=520
   if(weather===1&&[9,12,15,8].includes(i))weight-=90
   if(k===2&&shoe&&i>=25&&!(shoe===1?/sneaker|trainer|sport|running/i:/loafer|boot|flat|heel|dress/i).test(item.name))return
   if(k===2&&shoe&&i<25&&!(shoe===1?[2,18,19]:[5,17,20]).includes(i))return
   choices.push({i,weight})
  })
  if(!choices.length)return -1
  choices.sort((a,b)=>a.weight-b.weight)
  const swap=choices.length>1&&variant>0&&(variant-1)%slots.length===j
  return choices[swap?1+Math.floor((variant-1)/slots.length)%(choices.length-1):0].i
 }).filter(i=>i>=0)
}
const paletteName=()=>custom?t('Custom','Pilihan sendiri'):palettes[palette][lang]
const strip=arr=>'<span class="strip">'+arr.map(c=>'<i style="background:'+c+'" title="'+c+'"></i>').join('')+'</span>'
const group=(name,control)=>'<label>'+name+'</label>'+control
const field=(id,label,c)=>'<label class="picker"><input type="color" id="'+id+'" value="'+c+'">'+label+'</label>'
function sideContent(tab){
 const presets='<div class="palettes">'+palettes.map((p,i)=>btn('palette:'+i,strip(base(i))+'<span>'+p[lang]+(palette===i&&!custom?' ✓':'')+'</span>',palette===i&&!custom?'chosen':'')).join('')+'</div>'
 const pickers='<div class="row">'+swatches.map((c,i)=>field('tone'+i,t(['Top','Bottom','Shoes','Accent'],['Baju','Bawah','Kasut','Aksen'])[i],c)).join('')+'</div>'
 const colorsTab=group(t('Color palettes','Palet warna'),presets)+group(t('Edit individual colors','Ubah warna'),pickers)+group(t('Color matching','Padanan warna'),chips('rule',modes(),rule,'switch'))+'<p>'+t(['Find the closest pieces for all four colors.','Use lighter and darker shades of the top color.','Pair the top with neutrals and an opposite accent.'][rule],['Cari item paling hampir bagi setiap warna.','Gunakan tona cerah dan gelap warna baju.','Gabungkan baju dengan warna neutral dan aksen bertentangan.'][rule])+'</p>'
 const styleTab=group(t('Weather simulation','Simulasi cuaca'),chips('weather',climates(),weather))+group(t('Footwear','Kasut'),chips('shoe',t(['Any','Sneakers','Dressy'],['Semua','Sneakers','Kemas']),shoe,'switch'))+group(t('Accessories','Aksesori'),chips('extras',t(['Off','On'],['Tanpa','Dengan']),extras,'switch'))+group(t('Keep one piece','Kekalkan satu item'),'<select id="pin"><option value="-1">'+t('No fixed item','Tiada item tetap')+'</option>'+items().map((x,i)=>(mine?i<25:i>=25)?'':'<option value="'+i+'" '+(anchor===i?'selected':'')+'>'+safe(x.name)+'</option>').join('')+'</select>')+'<p>'+t('A fixed item takes priority over the other filters.','Item tetap diutamakan berbanding penapis lain.')+'</p>'
 return tab?styleTab:colorsTab
}
const key=ids=>ids.join(',')
const saved=()=>data.looks.findIndex(l=>!l.buy?.length&&key(l.ids)===key(look())&&l.style===style)
let shop=-1,origin=0,mode=0,loading=false,remote=[],failure=false,requestId=0
let mine=data.mine||false
let preference=[1,2].includes(data.preference)?data.preference:0,tag=0
const prefNames=()=>t(['Unisex','Male','Female'],['Uniseks','Lelaki','Wanita'])
const tagOf=(i,item)=>i===8?1:[7,24].includes(i)?2:item.tag||0
const allowed=(i,item)=>!preference||!tagOf(i,item)||tagOf(i,item)===preference
function preferenceBar(){
 const lock=items()[anchor]?.type===4
 const note=lock?t('Your fixed accessory takes priority.','Aksesori tetap diutamakan.'):!extras?t('Accessories are off in Styling.','Aksesori dimatikan dalam Tetapan.'):!look().some(i=>items()[i].type===4)?t('No matching accessories in your wardrobe.','Tiada aksesori yang sepadan.'):''
 return '<div class="row pref"><b>'+t('Accessory style','Gaya aksesori')+'</b><div class="switch" role="group" aria-label="'+t('Accessory style','Gaya aksesori')+'">'+[1,2].map(i=>'<button type="button" data-do="pref:'+i+'" aria-pressed="'+(preference===i)+'" class="'+(preference===i?'on':'')+'">'+prefNames()[i]+'</button>').join('')+'</div></div>'+(note?'<div class="muted">'+note+'</div>':'')
}
const tagPicker=()=>'<div id="tagWrap" '+(type===4?'':'hidden')+'><label for="accTag">'+t('Accessory style','Gaya aksesori')+'</label><select id="accTag">'+prefNames().map((name,i)=>'<option value="'+i+'" '+(tag===i?'selected':'')+'>'+name+'</option>').join('')+'</select></div>'
const inventoryIds=()=>items().map((_,i)=>i).filter(i=>mine?i>=25:i<25)
const stock=()=>inventoryIds().map(i=>items()[i])
const paletteForCloset=()=>{
 const ids=inventoryIds()
 return targets().map((goal,k)=>{
  const candidates=ids.filter(i=>items()[i].type===[0,1,2,4][k]&&(k!==3||allowed(i,items()[i])))
  return candidates.length?getColor(candidates.sort((a,b)=>distance(getColor(a),goal)-distance(getColor(b),goal))[0]):null
 }).filter(Boolean)
}
const sourceSwitch=()=>chips('source',t(['Sample','My uploads only'],['Sampel','Muat naik saya']),+mine,'switch')
const catalog=[
 ['White crew-neck tee','T-shirt putih','UNIQLO',/white.*(tee|shirt)|t-shirt putih|baju putih/i,'Layer it under an open shirt for a simple base.','Pakai di bawah kemeja terbuka.'],
 ['Cognac leather belt','Tali pinggang kulit','Mango',/belt|tali pinggang/i,'Add definition at the waist with warm brown leather.','Tonjolkan pinggang dengan kulit coklat.'],
 ['Tan sandals','Sandal perang','ZALORA',/sandal/i,'Swap closed shoes for an airy pair on hot days.','Pilih sandal pada hari panas.'],
 ['Charcoal blazer','Blazer kelabu','H&M',/blazer/i,'Give a casual top a more structured silhouette.','Padankan dengan baju santai untuk gaya kemas.'],
 ['Woven straw tote','Beg anyaman','Mango',/straw|woven|anyaman/i,'Add a light woven texture to a warm-weather outfit.','Tambah tekstur anyaman untuk gaya musim panas.'],
 ['Gold hoop earrings','Anting gelung emas','ZALORA',/hoop|earring|anting/i,'Frame the face with a small touch of gold.','Serikan wajah dengan sentuhan emas.'],
 ['Burgundy silk scarf','Selendang sutera','Mango',/scarf|selendang/i,'Tie it around a bag handle for a wine-colored accent.','Ikat pada pemegang beg sebagai aksen merah.'],
 ['Oatmeal wool coat','Kot bulu krim','UNIQLO',/wool coat|kot bulu/i,'Layer a long neutral coat over your look on cold days.','Pakai kot panjang pada hari sejuk.'],
 ['Ivory baseball cap','Topi krim','H&M',/cap\b|topi/i,'Finish a relaxed outfit with a light neutral cap.','Lengkapkan gaya santai dengan topi cerah.']
]
function candidates(){
 const owns=stock()
 const order=[...(weather===1?[2,4]:weather===2?[7]:weather===3?[3]:[]),...[[0,1,2],[3,1,6],[8,0,4],[5,6,1]][style],0,1,2,3,4,5,6,7,8]
 const picks=preference===1?[1,8]:preference===2?[5,4]:[]
 return [...new Set([...picks,...order])].filter(i=>!(preference===1&&[4,5].includes(i))&&!owns.some(o=>catalog[i][3].test(o.name))&&
 (extras||[0,2,3,7].includes(i))&&!(weather===1&&i===7)&&!(weather===3&&i===2))
}
function options(){
 return candidates().map(i=>({id:i,name:catalog[i][lang],store:catalog[i][2],reason:catalog[i][4+lang]}))
}
const shopPic=i=>'<span class="photo product" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></span>'
function shopTeaser(){
 return '<div class="row heading"><h3>'+t('Shop the look','Beli gaya ini')+'</h3>'+btn('find',t('Find →','Cari →'),'link')+'</div><div class="tiles">'+options().slice(0,3).map(o=>btn('product:'+o.id,shopPic(o.id)+o.name)).join('')+'</div>'
}
function invalidate(){remote=[];loading=failure=false;requestId++}
function shopping(){
 const results=shop===98?[]:remote.length?remote:options()
 const picked=results.find(r=>r.id===shop)
 const search=q=>'<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q='+encodeURIComponent(q)+'">'
 const back=btn('return','← '+t('Back','Kembali'),'backshop')
 const more=results.filter(r=>r!==picked).map(o=>btn('product:'+o.id,shopPic(o.id)+'<span><b>'+safe(o.name)+'</b><br><small>'+safe(o.store)+' ↗</small></span>'+icon(5),'productrow')).join('')
 const findButton=online?btn('ask',loading?t('Finding pieces…','Mencari…'):t('Find with Gemini','Cari dengan Gemini'),'primary')+'<div class="muted">'+t('Sends wardrobe names, colors and preferences to Gemini. Photos stay on this device.','Nama, warna dan tetapan dihantar kepada Gemini. Foto kekal pada peranti.')+'</div>':''
 return (picked?'<div class="cover">'+shopPic(picked.id)+back+'</div><div class="sheet"><small>'+t('SHOP THE LOOK','BELI GAYA INI')+' · '+(remote.length?'Gemini':t('Preview','Pratonton'))+'</small><h2>'+safe(picked.name)+'</h2><p>'+safe(picked.reason)+'</p><div class="muted">'+t('Suggested store · Check availability','Cadangan kedai · Semak stok')+'</div>'+search(picked.store+' '+picked.name)+safe(picked.store)+' ↗</a>'+search(picked.name+' buy')+'<strong>Google · '+safe(picked.name)+' ↗</strong></a></div>':back+'<p>'+t('No more matches in this collection.','Tiada lagi padanan.')+'</p>')+
 '<div class="shopbody">'+findButton+(failure?'<p role="alert">'+t('Gemini unavailable. Showing local ideas.','Gemini tidak tersedia. Cadangan tempatan dipaparkan.')+'</p>':'')+'<h3 class="heading">'+t('More wardrobe ideas','Idea lain')+'</h3>'+more+'</div>'
}
function controls(){
 const tabs=chips('mode',t(['Outfit','Palette','Styling'],['Gaya','Palet','Tetapan']),mode,'switch')
 const paletteTab=sideContent(0),styleTab=sideContent(1)
 const ids=paletteForCloset()
 return tabs+(mode===2?preferenceBar():'')+(mode===1?'<div class="lookbox"><b>'+t('Closest wardrobe colors','Warna almari terdekat')+'</b>'+strip(ids)+'<small>'+inventoryIds().length+t(' pieces available',' item tersedia')+'</small></div>'+paletteTab:styleTab)+btn('generate',t('View outfit →','Lihat gaya →'),'primary')
}
// Occasion and style direction are separate inputs. The four broad styles
// remain available for filtering the Home and Sample collections.
let destination=2,direction=1,upgrade=0,showPlan=false
const occasions=()=>t(['Dinner','Class & Campus','Office & Pitch','Casual Day','Date Night','Festive & Open House','Active & Errands'],['Makan malam','Kelas & kampus','Pejabat & pembentangan','Hari santai','Janji temu','Perayaan & rumah terbuka','Aktif & urusan'])
const directions=()=>t(['Smart Casual','Minimalist','Streetwear','Classic Tailored','Modest Chic','Relaxed Comfort'],['Santai kemas','Minimalis','Gaya jalanan','Klasik formal','Sopan bergaya','Santai selesa'])
const broadStyle=()=>[3,0,1,0,3,3,0][destination]
const eventPicks=[
 [10,4,5,7,20,16],[0,1,2,22,18,23],[0,4,5,21,7],[11,1,2,8,13],[10,15,17,6,24],[12,16,17,24,11],[9,14,18,19,8]
]
const directionPicks=[
 [0,11,1,5,7,13],[3,13,2,8,11],[9,14,18,22,8],[0,4,5,21,7],[11,16,13,17,21,24],[3,1,2,19,23]
]
const tags=[
 /silk|satin|heel|loafer|knit|dress|evening/i,/jean|denim|shirt|sneaker|canvas|tote/i,/blazer|tailor|formal|oxford|loafer|trouser/i,/tee|jean|sneaker|linen/i,/skirt|satin|silk|heel|boot|pink/i,/embroider|batik|silk|blouse|kurung|satin/i,/sport|tee|cargo|trainer|sneaker|running|jogger/i,
 /shirt|loafer|chino|denim/i,/plain|white|ivory|black|cream/i,/hoodie|cargo|graphic|sneaker|denim/i,/tailor|trouser|loafer|blazer|oxford/i,/long|loose|midi|maxi|wide|tunic/i,/sweater|knit|tee|sneaker|relaxed|wide/i
]
function planWeight(i,item){
 const event=i<25?eventPicks[destination].includes(i):tags[destination].test(item.name)
 const taste=i<25?directionPicks[direction].includes(i):tags[7+direction].test(item.name)
 let points=(event?136:0)+(taste?155:0)
 if(direction===1&&item.color){const rgbValues=rgb(item.color);points-=Math.max(...rgbValues)-Math.min(...rgbValues)}
 if(direction===4&&i===15)points-=450
 if(destination===6&&item.type===2&&/boot|heel|loafer|flat|but hitam|kasut merah/i.test(item.name))points-=500
 return points
}
function upgradeId(){
 if(!upgrade)return -1
 const pool=candidates().filter(i=>!(i===2&&(shoe||destination===6))&&!(i===3&&weather===1))
 const choices=[[6,3,5],[8,0,1],[3,1,6],[0,4,2],[5,6,3],[6,5,4],[8,0,4]][destination]
 const tastes=[[1,3],[0,1],[8,0],[3,1],[6,7],[0,4]][direction]
 const sorted=[...(weather===2?[7]:[]),choices[0],...tastes,...choices,...pool]
 return sorted.find(i=>pool.includes(i))??-1
}
function chooseGroup(title,action,arr,current){
 return '<fieldset class="planGroup '+action+'"><legend>'+title+'</legend><div>'+arr.map((v,i)=>'<button type="button" data-do="'+action+':'+i+'" aria-pressed="'+(current===i)+'">'+v+'</button>').join('')+'</div></fieldset>'
}
function planner(){
 return '<div class="planForm">'+chooseGroup(t('Where are you going?','Ke mana anda pergi?'),'destination',occasions(),destination)+
 chooseGroup(t('Style direction','Pilihan gaya'),'direction',directions(),direction)+
 chooseGroup(t('Wardrobe options','Pilihan almari'),'upgrade',t(['My Closet Only','+ Upgrade Piece'],['Almari saya sahaja','+ Tambah item']),upgrade)+
 '<div class="planNote" aria-live="polite">'+(upgrade?t('Suggest one extra piece to complete your look.','Cadangkan satu item tambahan untuk gaya ini.'):t('Use only pieces in the selected wardrobe.','Gunakan item daripada almari yang dipilih sahaja.'))+'</div>'+
 btn('generate',icon(2)+t('Create my outfit','Cipta gaya saya'),'primary')+'</div>'
}
function planHeader(){
 return '<div class="row planTitle"><h2>Pakai AI</h2>'+btn('nav:1',labels()[+mine]+' · '+inventoryIds().length+' ›','link')+'</div>'
}
function builder(){
 const nav=chips('mode',t(['Outfit','Palette','Styling'],['Gaya','Palet','Tetapan']),mode,'switch')
 if(mode)return planHeader()+controls()
 if(!showPlan)return planHeader()+nav+planner()
 const ids=look(),inv=items(),missing=[0,1,2].filter(k=>!ids.some(i=>inv[i].type===k))
 const edit=btn('editPlan','← '+t('Edit preferences','Ubah pilihan'),'link')
 const title=planHeader()+nav+'<div class="row editRow">'+edit+btn('mode:2',climates()[weather]+' ↗','link')+'</div>'
 if(missing.length)return title+sourceSwitch()+'<p>'+t('Add or enable matching pieces for ','Tambah item yang sesuai untuk ')+missing.map(k=>cats()[k]).join(', ')+'</p>'+tiles(ids)+btn('nav:3',t('Upload clothes','Muat naik pakaian'),'primary')
 const pick=upgradeId(),buy=pick<0?[]:[pick],occasion=occasions()[destination],name=example>=0?titleOf(looks[example]):directions()[direction]
 const tip=t([
 'Roll the cuffs once and keep the hem neat.','Keep accessories simple so the colors stand out.','Let one oversized piece set the silhouette.','Match the belt to the shoes for a polished finish.','Choose a longer hem and check coverage while seated.','Leave a little room through the shoulders and waist.'
 ][direction],['Lipat lengan sekali untuk gaya kemas.','Pilih aksesori ringkas untuk menyerlahkan warna.','Pilih satu item bersaiz besar.','Padankan tali pinggang dengan kasut.','Pilih potongan labuh dan semak ketika duduk.','Pilih potongan selesa di bahu dan pinggang.'][direction])
 const o=outfit({ids,style,occasion,name,buy,tip,plan:true})
 if(pick>=0)o.why+=' '+catalog[pick][4+lang]
 const locked=anchor>=0?btn('clear',t('Fixed · ','Tetap · ')+safe(inv[anchor].name)+' ×','link'):''
 const previous=compare?'<div class="lookbox"><div class="row"><b>'+t('Before','Sebelum')+'</b>'+btn('compare','× '+t('Close','Tutup'),'link')+'</div><div class="mini">'+compare.map(photo).join('')+'</div>'+strip(compare.map(getColor))+'</div>':''
 const suggestion=!upgrade?'':pick<0?'<p>'+t('No suitable extra piece in this catalog.','Tiada item tambahan yang sesuai.')+'</p>':btn('product:'+pick,shopPic(pick)+'<span><small>'+t('Optional upgrade','Cadangan tambahan')+'</small><b>'+catalog[pick][lang]+'</b>'+catalog[pick][4+lang]+'</span>'+icon(5),'productrow planUpgrade')
 return title+previous+'<div class="lookbox planResult" aria-live="polite">'+locked+buildPreview(o)+'<div class="row"><small>'+o.status+'</small>'+keepLook(o,0)+'</div></div>'+suggestion+
 '<div class="row band">'+t('Target','Sasaran')+strip(targets())+'</div><div class="row band">'+t('Outfit','Gaya')+strip(ids.map(getColor))+'</div>'+
 btn('next',icon(7)+t('Try another combination','Cuba padanan lain'),'outline')+btn('compare',compare?t('Clear comparison','Padam perbandingan'):t('Compare looks','Bandingkan gaya'),'link')
}

function aside(){
 return '<h1>PAKAI</h1><p>'+t('Style what you own. Try a new palette or find a missing piece.','Gayakan pakaian anda. Cuba palet baharu atau cari item yang tiada.')+'</p>'+group(t('Try Pakai AI','Cuba Pakai AI'),chips('mode',t(['Outfit','Palette','Styling'],['Gaya','Palet','Tetapan']),page===2&&shop<0?mode:-1,'switch'))+group(t('Language','Bahasa'),chips('lang',['English','Bahasa Melayu'],lang,'switch'))+group(t('Phone size','Saiz telefon'),chips('size',t(['Small','Normal','Large'],['Kecil','Biasa','Besar']),size,'switch'))+btn('surprise',icon(7)+t('Surprise me','Cuba gaya rawak'),'primary')+btn('find',t('Shop the look · Find →','Beli gaya ini · Cari →'),'outline')+btn('reset',t('Reset preview','Tetap semula'),'link')
}

// Local examples, each made from a top, bottom, shoes and an accessory.
data.samples??=[]
let grid=false,selected=-1,fromCloset=false,genre=-1,offset=0,example=-1
let hint='',pickedColor='',classified=false,scrollY=0,scrollX=0
const looks=Array.from({length:100},(_,id)=>{
 const s=id%4,n=Math.floor(id/4),a=n%5,b=Math.floor(n/5)
 const top=[[0,9,11,12,3],[11,0,12,10,3],[9,0,10,11,12],[10,12,3,11,0]][s][a]
 const bottom=[[1,13,14,15,16],[4,16,13,1,15],[14,1,13,16,4],[16,15,4,13,1]][s][b]
 const shoes=[[2,18,19,17,5],[5,17,20,2,5],[18,19,2,20,18],[17,20,5,17,20]][s][(a+b)%5]
 const accent=[7,8,23,24][(a+b*2+s)%4]
 const ids=[top,bottom,shoes,...(s===2?[22]:s===3?[6]:[]),accent]
 return {id,ids,style:s}
})
const titleOf=o=>o.platform?(lang?o.ms:o.en):t([['Sunday stroll','Coffee run','Market morning','Easy weekend','City break'],['Studio hours','Desk to dinner','Creative office','Client lunch','Friday meeting'],['Side streets','After class','City layers','Gallery walk','Downtown'],['Late supper','Date night','Evening plans','Rooftop dinner','After dark']][o.style][Math.floor(o.id/4)%5],styles()[o.style])+' · '+String(o.id+1).padStart(2,'0')
const isSample=i=>data.samples.includes(i)
function sampleHome(){
 
 const list=looks.slice(offset,100).concat(looks.slice(0,offset)).filter(o=>!grid||genre<0||o.style===genre)
 if(grid)return modelSwitch()+btn('closeGrid','← '+t('Home','Utama'),'link')+'<h2>'+t('Sample outfits','Contoh gaya')+' · '+list.length+'</h2>'+chips('genre',[t('All','Semua'),...styles()],genre+1)+'<div class="sampleGrid">'+list.map(sampleCard).join('')+'</div>'
 return '<div class="row heading"><h3>'+t('Sample','Sampel')+'</h3><div class="row">'+btn('shuffleSamples',icon(7)+'<span class="sr">'+t('Shuffle','Rawak')+'</span>','shuffle')+btn('allSamples',t('See all 100 →','Lihat semua 100 →'),'link')+'</div></div><div class="rail">'+list.map(sampleCard).join('')+'</div>'
}
function sampleWardrobe(){
 
 if(detail>=0)return originalWardrobe()
 const ids=inventoryIds().reverse().filter(i=>filter<0||items()[i].type===filter)
 const saved=data.samples.map(i=>looks[i])
 return '<div class="row"><h2>'+t('My wardrobe','Almari saya')+'</h2>'+btn('nav:3',t('+ Add','+ Tambah'),'link')+'</div>'+sourceSwitch()+
 (mine?'':'<div class="row heading"><h3>'+t('Saved samples','Sampel disimpan')+' · '+saved.length+'</h3>'+btn('allSamples',t('Browse →','Teroka →'),'link')+'</div>'+(saved.length?'<div class="sampleGrid">'+saved.map(sampleCard).join('')+'</div>':'<p>'+t('Bookmark a look on Home to keep it here.','Tandakan gaya di Utama untuk menyimpannya di sini.')+'</p>')+'<h3 class="heading">'+t('Sample pieces','Item sampel')+'</h3>')+
 chips('category',[t('All','Semua'),...cats()],filter+1)+(ids.length?tiles(ids):btn('nav:3',t('Add clothes →','Tambah pakaian →'),'outline'))
}
function demoClassify(){
 if(!file)return toast(t('Choose a photo first.','Pilih foto dahulu.'))
 const label=hint.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim()
 type=[/shirt|tee|blouse|top|sweater|baju|kemeja/i,/pant|skirt|jean|short|trouser|seluar/i,/shoe|boot|sneaker|loafer|heel|flat|kasut/i,/jacket|coat|blazer|jaket/i,/bag|belt|watch|cap|scarf|glasses|beg|aksesori/i].findIndex(r=>r.test(label))
 draft=type<0?t('Everyday top','Baju harian'):label.slice(0,45)
 if(type<0)type=0
 uploadColor=pickedColor||'#7890af';tag=0;classified=true
}
function classifyBox(){
 return '<div class="classify"><div class="row"><b>'+icon(2)+' Gemini</b><small>'+t('Demo only','Demo sahaja')+'</small></div><p>'+t('Uses the filename and center color. Unknown items default to a top. Check the fields below.','Guna nama fail dan warna tengah. Item tidak dikenali dianggap baju. Semak butiran.')+'</p>'+(!file?btn('testPhoto',t('Try a sample photo','Cuba foto sampel'),'outline'):'')+btn('classify',classified?t('Classify again','Kelaskan lagi'):t('Classify photo','Kelaskan foto'),'outline')+(classified?'<small role="status">'+t('Suggested category · ','Cadangan kategori · ')+cats()[type]+'</small>':'')+'</div>'
}

const online=false;function ask(){}
let section=-1,facet=-1,sortBy=0,sortOpen=false,personal=-1,focusItem=-1,feedY=0,resultY=0,railMemory=[]
const headings=()=>t(['My Wardrobe','My Outfit Suggestions','Popular Outfit','Shop the Look'],['Almari Saya','Cadangan Gaya Saya','Gaya Popular','Beli Gaya Ini'])
const reports=[
 'https://www.whowhatwear.com/fashion/celebrity-style/red-ballet-flats-trend-sofia-richie-grainge',
 'https://www.elle.com.au/fashion/fashion-news/wrong-shoe-theory-28926/',
 'https://www.whowhatwear.com/fashion/outfit-ideas/gen-z-outfit-ideas-spring-2026',
 'https://www.vogue.com/fashion-shows/spring-2025-ready-to-wear/jane-wade']
const trends=[
 ['Red flats & denim','Denim & kasut merah',0,[0,1,17,7],0],
 ['Skirt & sneakers','Skirt & sneakers',2,[10,16,18,24],1],
 ['Butter yellow','Kuning lembut',0,[12,15,2,24],2],
 ['Office siren','Gaya pejabat',1,[0,16,5,8],3],
 ['Leather after dark','Jaket kulit malam',3,[11,1,20,6,7],2],
 ['Tailored contrast','Kontras formal',1,[11,4,19,23],1],
 ['Red accent','Aksen merah',3,[10,1,17,6,7],0],
 ['Sporty pleats','Lipatan sporty',2,[9,15,2,8],1]
].map(([en,ms,style,ids,source],i)=>({id:100+i,en,ms,ids,style,source,platform:source%2?'TikTok':'Instagram'}))
looks.push(...trends)
const credit=o=>o.platform?'<p>'+t('PAKAI interpretation · ','Tafsiran PAKAI · ')+o.platform+'<br><a class="link" target="_blank" rel="noopener noreferrer" href="'+reports[o.source]+'">'+t('Trend coverage','Sumber trend')+' · '+['Who What Wear','ELLE','Who What Wear','Vogue'][o.source]+' ↗</a></p>':''
const labels=()=>t(['Sample wardrobe','My uploads'],['Almari sampel','Muat naik saya'])
function pieceStyles(i){
 if(i<25)return [[0,1],[0,2,3],[0,2],[0,1],[1,3],[1,3],[2,3],[0,1,3],[0,2],[0,2],[0,3],[0,1],[0,1,3],[0,1,3],[2],[0,2,3],[1,3],[0,1,3],[0,2],[0,2],[2,3],[1,3],[0,2],[0,2],[0,3]][i]
 const name=items()[i].name
 if(/formal|blazer|loafer|tailor|trouser|heel|office/i.test(name))return [1,3]
 if(/cargo|hoodie|sneaker|trainer|jean|tee|sport/i.test(name))return [0,2]
 if(/silk|satin|party|evening/i.test(name))return [3]
 return [0,1,2,3]
}
function ownLooks(){
 const ids=inventoryIds(),wardrobe=items(),groups=[0,1,2,3,4].map(k=>ids.filter(i=>wardrobe[i].type===k&&(k!==4||extras&&allowed(i,wardrobe[i]))))
 if(groups.slice(0,3).some(a=>!a.length))return []
 const rows=[],seen=new Set()
 for(let j=0;j<100;j++){
  const s=j%4,n=Math.floor(j/4)
  const parts=groups.map((a,k)=>{
   const match=a.filter(i=>pieceStyles(i).includes(s))
   const pool=match.length?match:a
   return pool[(Math.floor(n/[1,2,3,4,2][k])+s)%pool.length]
  })
  if(s!==2&&weather<2)parts[3]=undefined
  const pieces=parts.filter(Number.isInteger)
  if(seen.has(key(pieces)))continue
  seen.add(key(pieces))
  const styleScores=styles().map((_,k)=>pieces.reduce((sum,i)=>sum+Number(pieceStyles(i).includes(k)),0))
  const best=Math.max(...styleScores),style=styleScores[s]===best?s:styleScores.indexOf(best)
  rows.push({ids:pieces,style,id:rows.length,name:wardrobe[pieces[0]].name+' · '+String(rows.length+1).padStart(2,'0')})
 }
 return rows
}
function listing(k){
 if(k===0)return inventoryIds().map(i=>({id:i,name:items()[i].name,styles:pieceStyles(i)}))
 if(k===1)return ownLooks()
 if(k===2)return trends.map(o=>({...o,name:titleOf(o)}))
 return options().map(o=>({...o,styles:[[0,2],[0,1,3],[0],[1,3],[0],[1,3],[1,3],[0,1,3],[0,2]][o.id]}))
}
const heading=k=>'<div class="row heading"><h3>'+headings()[k]+'</h3>'+btn('browse:'+k,t('Find →','Cari →'),'link')+'</div>'
const empty=k=>'<div class="lookbox">'+(k===1?t('Add a top, bottoms and shoes to get a complete look.','Tambah baju, bawahan dan kasut untuk padanan lengkap.'):t('No matching items.','Tiada padanan.'))+(k<2?btn('nav:3',t('Add clothes','Tambah pakaian'),'outline'):'')+'</div>'
function cards(k,rows,rail=false){
 if(!rows.length)return empty(k)
 if(k===0)return '<div class="tiles">'+rows.map(o=>btn('inspect:'+o.id,photo(o.id)+safe(o.name))).join('')+'</div>'
 if(k===3)return rows.map(buyCard).join('')
 return '<div class="'+(rail?'rail':'sampleGrid')+'">'+rows.map(k===1?ownCard:sampleCard).join('')+'</div>'
}
function results(){
 const all=listing(section),match=(o,k)=>k<0||(o.styles||[o.style]).includes(k)
 const rows=all.filter(o=>match(o,facet))
 if(sortBy)rows.sort((a,b)=>(sortBy===1?1:-1)*a.name.localeCompare(b.name))
 const pills=[t('All','Semua'),...styles()].map((label,i)=>btn('facet:'+i,label+' <b>'+all.filter(o=>match(o,i-1)).length+'</b>',facet===i-1?'on':'')).join('')
 const counter=n=>n+(section===0||section===3?t(' items',' item'):t(' outfits',' gaya'))
 return '<div class="findHero hero">'+btn('homeBack','← '+t('Home','Utama'),'backshop')+'<h2>'+headings()[section]+'</h2>'+counter(all.length)+'</div><div class="row findTools"><div class="pills rail">'+pills+'</div>'+btn('sort','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 7h5m4 0h11M2 17h11m4 0h5"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg><span class="sr">'+t('Sort','Susun')+'</span>','sorter'+(sortBy||sortOpen?' on':''))+'</div>'+
 (sortOpen?chips('order',[t('Suggested','Cadangan'),'A–Z','Z–A'],sortBy,'switch'):'')+
 '<div class="muted totals" aria-live="polite">'+counter(rows.length)+' · '+(section<2?labels()[+mine]:section===2?t('Curated · TikTok & Instagram','Pilihan · TikTok & Instagram'):t('Shopping ideas','Idea membeli'))+'</div>'+
 (section<2?sourceSwitch():'')+(rows.length?cards(section,rows):all.length?btn('facet:0',t('Show all styles','Semua gaya'),'outline'):empty(section))
}
let slide=0,opened=-1,tabPop=0,reading=0,sheetY=0
const stories=[
 [[0,1,2,7],0,'Off-Duty Denim','Denim Santai','Smart Casual · Casual Day','Santai Kemas · Hujung Minggu','The fine stripes echo the blue denim. Light sneakers keep the wide legs feeling easy, and the wine tote gives the look a rich accent.','Jalur halus senada dengan denim biru. Sneakers cerah dan beg merah hati melengkapkan gaya ini.','Leave the shirt open over a white tee and roll the sleeves twice.','Pakai kemeja terbuka di atas baju putih dan lipat lengan dua kali.'],
 [[3,13,2,8],0,'Soft Knit & Sand','Rajutan Krim','Minimal · Weekend','Minimal · Hujung Minggu','Cream trousers pick up the warm tones of the knit. Dark sunglasses give this soft palette a clear focal point.','Seluar krim sepadan dengan tona hangat rajutan. Cermin mata gelap memberi kontras.','Tuck just the front edge of the sweater into the waistband.','Selitkan bahagian depan baju ke dalam seluar.'],
 [[11,4,5,8],1,'Sage & Espresso','Hijau & Kopi','Smart Casual · Campus','Santai Kemas · Kampus','A relaxed sage shirt softens the sharp crease of the trousers. Brown loafers carry the same tone down to the shoes.','Kemeja hijau lembut mengimbangi potongan seluar formal. Loafer coklat melengkapkan padanan.','Undo the top button and keep the hem just above the loafers.','Buka butang atas dan pastikan hujung seluar di atas kasut.'],
 [[12,16,17,24],3,'Golden Hour','Senja Emas','Modern Classic · Dinner','Klasik Moden · Makan Malam','Butter yellow brightens the dark navy skirt. A blush bag and red flats bring warmth to the outfit.','Kuning lembut menyerlahkan skirt biru gelap. Beg merah jambu dan kasut merah menambah seri.','Tuck in the blouse to show the skirt’s high waist.','Selitkan blaus untuk menonjolkan pinggang skirt.']
]
function recipes(){
 if(!mine&&extras)return stories.map(([ids,style,...words],i)=>({ids,style,pic:i,name:words[lang],occasion:words[2+lang],why:words[4+lang],tip:words[6+lang]}))
 return ownLooks().slice(0,4).map(o=>({...o,pic:-1,occasion:styles()[o.style],why:t('Start with ','Mulakan dengan ')+items()[o.ids[0]].name+t(' and pair it with ',' dan padankan dengan ')+items()[o.ids[1]].name+t('. Finish with ','. Lengkapkan dengan ')+items()[o.ids[2]].name+'.',tip:t('Keep the waistline visible with a small front tuck.','Selitkan bahagian depan baju untuk menonjolkan pinggang.')}))
}
function scene(o){
 const index=o.pic??stories.findIndex(([ids])=>ids[0]===o.ids[0]&&!o.ids.some(i=>items()[i].type===3))
 const sameModel=index>=0&&[2,1,1,2][index]===modelChoice()
 if(!sameModel)return '<span class="featureCrop">'+modelShot(o)+'</span>'
 return '<span class="featuredPhoto" aria-hidden="true" style="background-position:'+(index%2?99.55:.45)+'% '+(index>1?99.55:.45)+'%"></span>'
}
function highlight(list){
 if(!list.length)return '<div class="hero lead">'+btn('nav:3',t('Add clothes to get started →','Tambah pakaian →'))+'</div>'
 const i=slide%list.length,o=list[i]
 return '<div class="spot">'+btn('story:'+i,scene(o)+'<span class="label"><span><small>'+t('Today’s featured outfit','Gaya pilihan hari ini')+'</small><strong>'+safe(o.name)+'</strong><span class="muted">'+styles()[o.style]+'　·　'+o.ids.length+t(' wardrobe pieces',' item almari')+'</span></span><span class="circle">'+icon(5)+'</span></span>','featureLook')+'</div><div class="dots">'+list.map((r,j)=>btn('slide:'+j,'<i></i><span class="sr">'+safe(r.name)+'</span>',i===j?'here':'')).join('')+'</div>'
}
const storyCard=o=>lookCard(o)
function popularFeed(){
 const owned=inventoryIds(),inv=items()
 const rows=trends.map(o=>({...o,missing:o.ids.filter(i=>!owned.some(j=>i===j||(inv[i].type===inv[j].type&&inv[j].name.trim().toLowerCase()===inv[i].name.toLowerCase()))).length}))
 const yes=rows.filter(o=>!o.missing),no=rows.filter(o=>o.missing)
 const buys=options().slice(0,3)
 const switches=chips('popular',[t('You already have','Sudah ada')+' ('+yes.length+')',t('To complete & buy','Perlu dibeli')+' ('+(no.length+buys.length)+')'],tabPop,'switch')
 const list=(tabPop?no:yes).map(sampleCard).join('')
 return heading(2)+'<div class="muted">'+t('Looks inspired by TikTok and Instagram.','Gaya inspirasi TikTok dan Instagram.')+'</div>'+switches+'<div class="rail">'+(list||(!tabPop?empty(1):''))+(tabPop?buys.map(buyCard).join(''):'')+'</div>'
}
function shoppingFeed(){return '<div class="rail">'+options().slice(0,6).map(buyCard).join('')+'</div>'}
function recipeFeed(ids,inv){
 const list=recipes()
 const groups=cats().map((c,k)=>{const pool=ids.filter(i=>inv[i].type===k);return btn(pool.length?'filter:'+k:'nav:3',(pool.length?photo(pool[0]):'<span class="circle">+</span>')+c+'<br><small>'+pool.length+'</small>','cat')}).join('')
 return highlight(list)+'<div class="closetBox"><div class="row"><h3>'+t('My Wardrobe','Almari Saya')+'</h3>'+btn('browse:0',ids.length+t(' items ›',' item ›'),'link')+'</div><div class="row groups">'+groups+'</div><p>'+ (mine?t('Suggestions use only your uploaded pieces.','Cadangan berdasarkan muat naik anda.'):t('Your sample wardrobe pairs soft knits and denim with tailored pieces for work and weekends.','Almari sampel anda memadankan rajutan dan denim untuk kerja dan hujung minggu.'))+'</p>'+btn('mode:0',icon(2)+t('Style with Pakai AI','Gaya dengan Pakai AI'),'styleNow')+'</div>'+
 '<div class="row heading"><h2>'+t('My Possible Outfits','Padanan Saya')+'</h2>'+btn('browse:1',t('Explore →','Teroka →'),'link')+'</div><p>'+t('Ready to wear with pieces you already have.','Sedia dipakai dengan pakaian yang ada.')+'</p>'+modelSwitch()+(list.length?list.map(storyCard).join(''):empty(1))+popularFeed()+sampleHome()+heading(3)+'<p>'+t('New pieces to pair with your wardrobe.','Item baharu untuk melengkapkan gaya anda.')+'</p>'+shoppingFeed(list)
}

function home(){
 if(grid)return sampleHome()
 if(focusItem>=0)return btn('dismiss','← '+headings()[0],'link')+'<div class="lookbox">'+photo(focusItem)+'<h2>'+safe(items()[focusItem].name)+'</h2>'+btn('wearItem',t('Style this piece','Gayakan item ini'),'primary')+'</div>'
 if(personal>=0){
  const o=ownLooks()[personal]
  if(o)return btn('dismiss','← '+headings()[1],'link')+'<div class="lookbox"><small>'+labels()[+mine]+' · '+styles()[o.style]+'</small><h2>'+safe(o.name)+'</h2>'+tiles(o.ids)+btn('keep:'+personal,icon(4)+(data.looks.some(l=>key(l.ids)===key(o.ids)&&l.style===o.style)?t('Saved · Remove','Disimpan · Buang'):t('Save outfit','Simpan gaya')),'primary')+'</div>'
 }
 if(section>=0)return results()
 const ids=inventoryIds(),inv=items()
 return recipeFeed(ids,inv)
}

function originalWardrobe(){
if(detail>=0)return btn('back','← '+t('My wardrobe','Almari saya'),'link')+'<div class="lookbox">'+photo(detail)+'<h2>'+safe(items()[detail].name)+'</h2>'+cats()[items()[detail].type]+btn('wear',icon(2)+t('Style this piece','Gayakan item ini'),'primary')+'</div>'
return '<div class="row"><h2>'+t('My wardrobe','Almari saya')+'</h2>'+btn('nav:3',t('+ Add','+ Tambah'),'link')+'</div>'+sourceSwitch()+chips('category',[t('All','Semua'),...cats()],filter+1)+tiles(inventoryIds().reverse().filter(i=>filter<0||items()[i].type===filter))
}
function upload(){
return '<h2>'+t('Add clothes','Tambah pakaian')+'</h2><p>'+t('Photograph one item against a plain background.','Ambil gambar satu item dengan latar kosong.')+'</p><div class="drop">'+(file.startsWith('sample:')?'<div style="width:165px">'+photo(2)+'</div>':file?'<img alt="Preview" src="'+file+'">':icon(3))+'</div><input hidden type="file" accept="image/*" capture="environment" id="camera"><input hidden type="file" accept="image/*" id="gallery">'+btn('camera',icon(3)+t('Take photo','Ambil gambar'),'primary')+btn('gallery',t('Choose from gallery','Pilih dari galeri'),'outline')+classifyBox()+'<label for="piece">'+t('Item name','Nama item')+'</label><input id="piece" maxlength="45" value="'+safe(draft)+'" placeholder="'+t('Blue shirt','Kemeja biru')+'"><label for="kind">'+t('Category','Kategori')+'</label><select id="kind">'+cats().map((c,i)=>'<option '+(type===i?'selected':'')+' value="'+i+'">'+c+'</option>').join('')+'</select>'+tagPicker()+field('uploadColor',t('Item color','Warna item'),uploadColor)+btn('add',t('Add to wardrobe','Tambah ke almari'),'primary')
}
// A shared presentation for wardrobe, sample, trend, shopping and saved looks.
let viewer=null,cardList=[],returnRails=[]
const modelChoice=()=>preference===1?1:2
const modelSwitch=()=>'<div class="row models"><b>'+t('Outfit model','Model pakaian')+'</b><div class="switch">'+[1,2].map(i=>btn('model:'+i,prefNames()[i],modelChoice()===i?'on':'')).join('')+'</div></div>'
function modelShot(o){
 const top=o.ids[0],jacket=o.ids.find(i=>items()[i].type===3)
 const shots=[0,3,11,12,9,10]
 let pic=shots.indexOf(top)
 if(pic<0){
  const closest=shots.slice().sort((a,b)=>distance(getColor(top),colors[a])-distance(getColor(top),colors[b]))[0]
  pic=shots.indexOf(closest)
 }
 if(jacket===22)pic=top===9?6:top===11?8:7
 if(jacket===6)pic=top===10?9:10
 if(jacket===21||o.buy?.includes(7))pic=11
 // Compute offsets from the center of each cell, allowing for narrow gutters.
 const position=(i,number,scale)=>100*((i+.5)*scale/number-.5)/(scale-1)
 const col=pic%4,row=Math.floor(pic/4)
 return '<div class="portrait '+(modelChoice()===1?'man':'woman')+'" role="img" aria-label="'+prefNames()[modelChoice()]+' · '+t('Full outfit','Gaya penuh')+'" style="--fx:'+position(col,4,4.064)+'%;--fy:'+position(row,3,3.048)+'%;--cx:'+position(col,4,4.926)+'%"></div>'
}
function outfit(raw){
 const o={...raw},inv=items(),ids=o.ids
 const [top,bottom,shoe]=ids.map(i=>inv[i].name)
 const layer=ids.find(i=>inv[i].type===3),extra=ids.find(i=>inv[i].type===4)
 const desc=t([
  'The '+top+' keeps the look relaxed. Pair it with '+bottom+' and finish with '+shoe+' for a day out.',
  'Tuck the '+top+' into the '+bottom+' for a clean waistline. The '+shoe+' keep the finish polished.',
  'Balance the shape of the '+bottom+' with a loose '+top+'. The '+shoe+' give the look a streetwear feel.',
  'Start with the '+top+' and '+bottom+'. The '+shoe+' give this evening outfit a distinct finish.'
 ][o.style],'Padankan '+top+' dengan '+bottom+' untuk gaya '+styles()[o.style].toLowerCase()+'. Lengkapkan dengan '+shoe+'.')
 o.name=o.name||titleOf(o)
 o.occasion=o.occasion||[styles()[o.style],o.platform].filter(Boolean).join(' · ')
 o.why=o.why||desc
 o.tip=o.tip||(layer!==undefined?t('Wear the '+inv[layer].name+' open to show the layers underneath.','Pakai '+inv[layer].name+' terbuka untuk menyerlahkan lapisan dalam.'):extra!==undefined?t('Let the '+inv[extra].name+' stand out by keeping the other accessories simple.','Jadikan '+inv[extra].name+' tumpuan dengan aksesori lain yang ringkas.'):t('Try a small front tuck to define the waist.','Selitkan sedikit bahagian depan baju.'))
 o.buy=o.buy||[]
 const owned=inventoryIds()
 o.missing=ids.filter(i=>!owned.some(j=>i===j||(inv[i].type===inv[j].type&&inv[i].name.trim().toLowerCase()===inv[j].name.trim().toLowerCase())))
 o.count=ids.length+o.buy.length
 o.status=o.missing.length+o.buy.length?t('To complete','Untuk dilengkapkan')+' · '+(ids.length-o.missing.length)+'/'+o.count:t('Ready in closet','Tersedia')+' · '+o.count+'/'+o.count
 return o
}
const sampleCard=o=>lookCard({...o,sample:o.id})
const ownCard=o=>lookCard(o)
const savedLook=o=>data.looks.findIndex(v=>v.style===o.style&&key(v.ids)===key(o.ids)&&key(v.buy||[])===key(o.buy||[]))
const keepLook=(o,id)=>{
 const kept=o.sample!=null?isSample(o.sample):savedLook(o)>=0
 return btn('store:'+id,icon(4)+(kept?t('Saved','Disimpan'):t('Save','Simpan')),kept?'storeLook on':'storeLook')
}
const picture=o=>'<div class="storyHero">'+modelShot(o)+'<div class="caption"><span>'+safe(o.occasion)+'</span><strong>'+safe(o.name)+'</strong></div></div>'
// The cover opens the full outfit. The circles below it open individual garments.
function outfitCover(o,action){
 const label=o.plan?o.occasion:o.platform|| (o.buy.length?t('Shop the Look','Beli gaya ini'):o.sample!=null?t('Sample outfit','Contoh gaya'):o.occasion.split(' · ')[0])
 const info=(o.plan?paletteName():styles()[o.style])+'　·　'+o.count+t(' pieces',' item')
 return '<div class="spot outfitCover">'+btn(action,scene(o)+'<span class="label"><span><small>'+safe(label)+'</small><strong>'+safe(o.name)+'</strong><span class="muted">'+info+'</span></span><span class="circle">'+icon(5)+'</span></span>','featureLook')+'</div>'
}
function outfitPieces(o,id){
 const inv=items(),labels=cats()
 const buckets=labels.map(()=>[])
 for(const i of o.ids)buckets[inv[i].type].push({image:photo(i),name:inv[i].name,action:o.missing.includes(i)?'read:'+id:'item:'+i})
 for(const i of o.buy)buckets[[0,4,2,3,4,4,4,3,4][i]].push({image:shopPic(i),name:catalog[i][lang],action:'product:'+i})
 return '<div class="outfitPieces">'+buckets.map((bucket,k)=>{
  if(!bucket.length)return ''
  const action=bucket.length>1?'read:'+id:bucket[0].action
  const label=safe(bucket.map(p=>p.name).join(', '))
  return '<button class="pieceCircle" type="button" title="'+label+'" aria-label="'+labels[k]+' · '+label+'" data-do="'+action+'">'+bucket[0].image+'<span>'+labels[k]+'</span><small>'+bucket.length+'</small></button>'
 }).join('')+'</div>'
}
function outfitPreview(o,id){
 return outfitCover(o,'read:'+id)+outfitPieces(o,id)
}
function buildPreview(o){
 const id=cardList.push(o)-1
 return '<div class="builtPreview">'+outfitPreview(o,id)+'</div>'
}
function lookCard(raw){
 const o=outfit(raw),id=cardList.push(o)-1
 return '<article class="recipe itemStory">'+outfitPreview(o,id)+'<div class="row foot"><small>'+o.status+'</small>'+keepLook(o,id)+'</div></article>'
}

function detailView(o){
 const owned=o.ids.filter(i=>!o.missing.includes(i))
 const shopping=o.buy.map(i=>'<div>'+btn('product:'+i,shopPic(i)+catalog[i][lang]+' ↗')+'</div>').join('')
 return '<div class="veil" data-do="closeView"></div><div class="recipeSheet" role="dialog" aria-modal="true" aria-label="'+safe(o.name)+'"><div class="grip"></div>'+btn('closeView','×<span class="sr">'+t('Close','Tutup')+'</span>','cross')+'<div class="reading">'+picture(o)+modelSwitch()+'<small>'+t('Why this outfit works','Kenapa gaya ini sesuai')+'</small><p>'+safe(o.why)+'</p><p><b>'+t('Styling tip','Tip gaya')+'</b> · '+safe(o.tip)+'</p>'+credit(o)+'<div class="muted">'+t('Illustrative photo. Exact pieces are shown below.','Gambar ilustrasi. Item sebenar tertera di bawah.')+'</div>'+
 (owned.length?'<div class="row heading"><b>'+t('Pieces from your wardrobe','Item daripada almari')+'</b><small>'+owned.length+t(' items',' item')+'</small></div>'+tiles(owned):'')+
 (o.missing.length||shopping?'<div class="row heading"><b>'+t('To complete this look','Untuk melengkapkan gaya')+'</b><small>'+(o.missing.length+o.buy.length)+t(' items',' item')+'</small></div><div class="tiles">'+o.missing.map(i=>'<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=shop&q='+encodeURIComponent(items()[i].name)+'">'+photo(i)+safe(items()[i].name)+' ↗</a>').join('')+shopping+'</div>':'')+
 '<div class="row foot"><small>'+o.status+'</small>'+keepLook(o,-1)+'</div>'+(o.sample!=null?btn('trySample:'+o.sample,t('Try in Pakai AI →','Cuba dalam Pakai AI →'),'primary')+'<div class="muted">'+t('Saved samples appear in Wardrobe → Sample.','Sampel disimpan dalam Almari → Sampel.')+'</div>':'')+'</div></div>'
}
function buyCard(b,i){
 const base=recipes()[i%Math.max(1,recipes().length)]||stories.map(([ids,style])=>({ids,style}))[i%4]
 const replace=[0,4,2,3,4,4,4,3,4][b.id]
 const ids=base.ids.filter(j=>items()[j].type!==replace||replace===0||replace===2)
 return lookCard({ids,style:base.style,buy:[b.id],name:b.name,occasion:t('Shop the Look','Beli gaya ini')+' · '+styles()[base.style],why:b.reason,tip:t('Try the '+b.name+' with '+items()[ids[0]].name+' and '+items()[ids[1]].name+'.','Cuba '+b.name+' dengan '+items()[ids[0]].name+' dan '+items()[ids[1]].name+'.')})
}
function collection(){
 return '<h2>'+t('Saved outfits','Gaya disimpan')+'</h2>'+modelSwitch()+(data.looks.length?data.looks.map(l=>lookCard({...l,name:l.name||styles()[l.style]})).join(''):btn('nav:2',t('Open Pakai AI','Buka Pakai AI'),'primary'))
}

function render(){
cardList=[];const tabs=t(['Home','Wardrobe','Pakai AI','Upload','Saved'],['Utama','Almari','Pakai AI','Muat naik','Disimpan'])
root.innerHTML='<div class="stage"><aside>'+aside()+'</aside>'+
'<div class="phone" style="width:min(100%,'+[340,382,422][size]+'px);height:'+[712,806,866][size]+'px"><div class="status row"><span>9:41</span><span>▂▄▆█　▰</span></div><header class="row"><b>'+icon(6)+'P<em>A</em>KAI</b><span>'+t('Your closet, your style','Almari anda, gaya anda')+'</span>'+btn('lang:'+(1-lang),lang?'BM':'EN')+'</header><main>'+(shop>=0?shopping():[home,sampleWardrobe,builder,upload,collection][page]())+'</main><nav>'+tabs.map((s,i)=>btn('nav:'+i,icon(i)+s,i===page?'active':'')).join('')+'</nav>'+(viewer?detailView(viewer):'')+'<div role="status" hidden class="toast"></div></div></div>'
}
function toast(s){let el=root.querySelector('.toast');el.textContent=s;el.hidden=false;clearTimeout(notice);notice=setTimeout(()=>el.hidden=true,3000)}
function persist(){try{localStorage.setItem('pakai-v1',JSON.stringify(data))}catch{toast(t('Storage unavailable or full. Changes last this session only.','Storan penuh atau tidak tersedia. Perubahan untuk sesi ini sahaja.'))}}
let swipeX
root.ontouchstart=e=>{swipeX=e.target.closest('.spot:not(.outfitCover)')?e.touches[0].clientX:null}
root.ontouchend=e=>{if(swipeX===null||swipeX===undefined)return
 const dx=e.changedTouches[0].clientX-swipeX,len=recipes().length
 if(Math.abs(dx)>45&&len){slide=(slide+(dx<0?1:-1)+len)%len;render()}
 swipeX=null}
root.onwheel=e=>{
 const rail=e.target.closest('.rail')
 if(!rail||!e.deltaY||e.deltaX||e.ctrlKey)return
 if((e.deltaY<0&&rail.scrollLeft>0)||(e.deltaY>0&&rail.scrollLeft+rail.clientWidth<rail.scrollWidth-1)){e.preventDefault();rail.scrollLeft+=e.deltaY}
}
root.onclick=e=>{
const b=e.target.closest('[data-do]');if(!b)return
const [action,value]=b.dataset.do.split(':'),n=Number(value)
let changed=false
const oldRead=root.querySelector('.reading')?.scrollTop||0
if(!['read','story','store','model','closeView'].includes(action))viewer=null
const main=root.querySelector('main'),rail=root.querySelector('.rail')
let y=main.scrollTop,x=rail?.scrollLeft||0
const railOffsets=Array.from(root.querySelectorAll('.rail'),el=>el.scrollLeft)
if(['nav','reset','mode','feature','surprise','filter','trySample','item','allSamples'].includes(action)){section=personal=focusItem=-1}
if(['openSample','inspect','own','product'].includes(action)&&shop<0){resultY=y;railMemory=railOffsets}
if(action==='source'){personal=focusItem=-1;facet=-1}
if(action==='find'){section=3;personal=focusItem=selected=facet=-1;grid=false;sortOpen=false;sortBy=page=0;feedY=y}
if(['style','weather','shoe','extras','next','rule','palette','surprise','source','feature','clear','wear','pref','compare','reset'].includes(action))example=-1
if(['nav','source','mode','item','feature','reset','filter','surprise'].includes(action)){selected=-1;grid=false}
if(action==='item'&&mine!==(n>=25)){mine=data.mine=n>=25;anchor=-1;example=-1;featured=false;compare=null;changed=true}
if(!['product','ask','size','return','find'].includes(action)){shop=-1;invalidate()}
switch(action){
case 'destination':destination=n;style=broadStyle();compare=null;activate();break
case 'direction':direction=n;style=broadStyle();compare=null;activate();break
case 'upgrade':upgrade=n;break
case 'generate':mode=0;showPlan=true;style=example>=0?looks[example].style:broadStyle();break
case 'editPlan':showPlan=false;mode=0;break
case 'slide':slide=n;break
case 'story':case 'read':viewer=action==='read'?cardList[n]:outfit(recipes()[n]);sheetY=y;returnRails=railOffsets;break
case 'closeView':viewer=null;break
case 'popular':tabPop=n;break
case 'model':preference=data.preference=n;changed=true;break
case 'store':{
 const o=n<0?viewer:cardList[n]
 if(o.sample!=null){if(isSample(o.sample))data.samples=data.samples.filter(i=>i!==o.sample);else data.samples.unshift(o.sample)}
 else{const i=savedLook(o);if(i<0)data.looks.unshift({name:o.name,ids:o.ids,style:o.style,buy:o.buy,why:o.why,tip:o.tip});else data.looks.splice(i,1)}
 changed=true;break
}
case 'browse':section=n;feedY=y;facet=-1;sortBy=0;sortOpen=false;break
case 'homeBack':section=-1;break
case 'facet':facet=n-1;break
case 'sort':sortOpen=!sortOpen;break
case 'order':sortBy=n;sortOpen=false;break
case 'inspect':focusItem=n;break
case 'wearItem':showPlan=true;style=broadStyle();anchor=focusItem;focusItem=section=example=-1;mode=0;activate();break
case 'own':personal=n;break
case 'dismiss':personal=focusItem=-1;break
case 'keep':{
 const o=ownLooks()[n],index=data.looks.findIndex(l=>key(l.ids)===key(o.ids)&&l.style===o.style)
 if(index<0)data.looks.unshift({ids:o.ids,style:o.style});else data.looks.splice(index,1)
 changed=true;break
}
case 'allSamples':feedY=page===0?y:0;page=0;selected=genre=-1;grid=true;break
case 'closeGrid':grid=false;break
case 'genre':genre=n-1;break
case 'shuffleSamples':offset=(offset+17)%100;break
case 'testPhoto':file='sample:2';hint='Retro_sneakers.jpg';pickedColor=colors[2];demoClassify();break
case 'openSample':scrollY=y;scrollX=x;selected=n;fromCloset=page===1;break
case 'closeSample':selected=-1;break
case 'bookmark':if(isSample(n))data.samples=data.samples.filter(i=>i!==n);else data.samples.unshift(n);changed=true;break
case 'trySample':showPlan=true;upgrade=0;destination=[3,2,1,0][looks[n].style];example=n;mine=data.mine=false;selected=-1;grid=featured=false;anchor=-1;style=looks[n].style;mode=variant=weather=shoe=0;extras=1;page=2;compare=null;changed=true;break
case 'classify':if(!file)return demoClassify();demoClassify();break
case 'pref':preference=preference===n?0:n;data.preference=preference;changed=true;break
case 'ask':return ask()
case 'find':shop=-1;break
case 'product':if(shop<0)origin=page;shop=action==='product'?n:remote[0]?.id??options()[0]?.id??99;break
case 'return':shop=-1;page=origin;break
case 'mode':mode=n;page=2;if(!n)showPlan=false;break
case 'source':mine=!!n;data.mine=mine;changed=true;featured=false;compare=null;anchor=detail=filter=-1;variant=0;break
case 'nav':showPlan=false;mode=0;page=n;detail=filter=-1;break
case 'lang':lang=n;break
case 'size':size=n;break
case 'error':error=n;page=2;break
case 'retry':error=0;break
case 'reset':showPlan=false;destination=2;direction=1;upgrade=0;slide=tabPop=0;classified=false;hint=pickedColor='';tag=preference=data.preference=0;changed=true;mode=0;lang=page=error=variant=style=type=panel=palette=rule=weather=shoe=0;extras=size=1;detail=anchor=filter=-1;draft=file='';swatches=base(0);custom=featured=false;compare=null;uploadColor='#7890af';style=broadStyle();palette=3;swatches=base(3);rule=2;break
case 'feature':mode=0;page=2;anchor=-1;style=variant=weather=shoe=palette=rule=error=0;swatches=base(0);custom=false;extras=1;featured=true;compare=null;break
case 'panel':panel=n;if(n!==2)page=2;break
case 'palette':palette=n;swatches=base(n);custom=false;break
case 'rule':rule=n;break
case 'weather':weather=n;break
case 'shoe':shoe=n;break
case 'extras':extras=n;break
case 'surprise':showPlan=true;mode=0;direction=Math.floor(Math.random()*6);destination=Math.floor(Math.random()*7);palette=(palette+1+Math.floor(Math.random()*7))%8;swatches=base(palette);custom=false;style=broadStyle();break
case 'compare':page=2;error=0;if(compare)compare=null;else{compare=look();featured=false;nextLook()}break
case 'filter':filter=n;detail=-1;page=1;break
case 'category':filter=n-1;break
case 'item':detail=n;page=1;break
case 'back':detail=-1;break
case 'wear':showPlan=true;style=broadStyle();mode=0;anchor=detail;page=2;variant=0;break
case 'clear':anchor=-1;break
case 'style':style=n;variant=0;break
case 'next':featured=false;nextLook();break
case 'save':if(saved()<0)data.looks.unshift({style,ids:look()});else data.looks.splice(saved(),1);changed=true;break
case 'remove':data.looks.splice(n,1);changed=true;break
case 'camera':case 'gallery':return root.querySelector('#'+action).click()
case 'add':
if(!file||!draft.trim())return toast(t('Choose a photo and name your item.','Pilih gambar dan namakan item.'))
mine=data.mine=true;classified=false;example=anchor=-1;featured=false;compare=null;data.items.push({name:draft.trim(),type,src:file,color:uploadColor,tag:type===4?tag:0});file=draft='';tag=type=0;page=1;detail=filter=-1;changed=true;break
}
if(['style','wear','clear','palette','rule','weather','extras','shoe','surprise'].includes(action))activate()
render()
if(['destination','direction','upgrade','weather','shoe','extras','pref','palette','rule','store'].includes(action))root.querySelector('main').scrollTop=y
if(['bookmark','closeSample','classify','shuffleSamples'].includes(action)){
 root.querySelector('main').scrollTop=action==='closeSample'?scrollY:y
 const newRail=root.querySelector('.rail')
 if(newRail)newRail.scrollLeft=action==='shuffleSamples'?0:action==='closeSample'?scrollX:x
}
if(['facet','sort','order','bookmark','keep'].includes(action)){
 root.querySelectorAll('.rail').forEach((el,i)=>el.scrollLeft=railOffsets[i]||0)
 if(['bookmark','keep'].includes(action))root.querySelector('main').scrollTop=y
}
if(action==='homeBack'||action==='closeGrid')root.querySelector('main').scrollTop=feedY
if(action==='shuffleSamples')root.querySelectorAll('.rail').forEach((el,i)=>el.scrollLeft=i===1?0:railOffsets[i]||0)
if(['return','dismiss'].includes(action))root.querySelector('main').scrollTop=resultY
if(['return','dismiss','closeSample'].includes(action))root.querySelectorAll('.rail').forEach((el,i)=>el.scrollLeft=railMemory[i]||0)
if(['story','read','model','store','closeView','popular'].includes(action)){
 root.querySelector('main').scrollTop=action==='closeView'?sheetY:y
 root.querySelectorAll('.rail').forEach((el,i)=>el.scrollLeft=(action==='closeView'?returnRails:railOffsets)[i]||0)
 if(viewer&&['store','model'].includes(action))root.querySelector('.reading').scrollTop=oldRead
}
if(changed)persist();remember()
}
function activate(){example=-1;invalidate();featured=false;variant=error=0;page=2}
function nextLook(){
 const previous=key(look())
 for(let i=0;i<15;i++){variant=(variant+1)%15;if(key(look())!==previous)break}
}
root.oninput=e=>{if(e.target.id==='piece')draft=e.target.value;if(e.target.id==='kind')type=Number(e.target.value)}
root.onchange=async e=>{
const {id,value}=e.target
if(id==='kind'){type=Number(value);root.querySelector('#tagWrap').hidden=type!==4;return}if(id==='accTag'){tag=Number(value);return}if(id==='pin'){anchor=Number(value);activate();render();remember();return}
if(id==='uploadColor'){uploadColor=value;return}
if(id.startsWith('tone')){swatches[Number(id.at(-1))]=value;custom=true;if(id!=='tone0')rule=0;activate();render();remember();return}
const f=e.target.files?.[0];if(!f)return
try{
const img=await createImageBitmap(f),canvas=document.createElement('canvas'),scale=Math.min(1,720/Math.max(img.width,img.height))
canvas.width=img.width*scale;canvas.height=img.height*scale;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
const ctx=canvas.getContext('2d'),cx=Math.floor(canvas.width*.4),cy=Math.floor(canvas.height*.4)
const px=ctx.getImageData(cx,cy,Math.max(1,Math.floor(canvas.width*.2)),Math.max(1,Math.floor(canvas.height*.2))).data
const sum=[0,0,0]
for(let i=0;i<px.length;i+=4)for(let j=0;j<3;j++)sum[j]+=px[i+j]
pickedColor=hex(sum.map(v=>v*4/px.length));hint=f.name;classified=false
file=canvas.toDataURL('image/jpeg',.78);render()
}catch{toast(t('Try a JPG or PNG photo.','Cuba gambar JPG atau PNG.'))}
}
style=broadStyle();palette=3;swatches=base(3);rule=2;
function remember(){}
render()
})()
