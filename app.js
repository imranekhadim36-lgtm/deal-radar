const STORAGE_KEY = "deal-radar-v1";
const $ = (s) => document.querySelector(s);
let deals = loadDeals();
let activeFilter = "Toutes";

function loadDeals(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(deals));render()}
function euro(n){return new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(n||0)}
function margin(d){return Number(d.resale)-Number(d.price)-Number(d.fees||0)}
function score(d){const m=margin(d);return Number(d.price)>0?m/Number(d.price):0}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
  const q=$("#search").value.trim().toLowerCase();
  const list=deals.filter(d=>(activeFilter==="Toutes"||d.category===activeFilter)&&[d.title,d.brand,d.category,d.notes].join(" ").toLowerCase().includes(q));
  const sort=$("#sort").value;
  list.sort((a,b)=>sort==="price"?a.price-b.price:sort==="recent"?b.created-a.created:sort==="margin"?margin(b)-margin(a):score(b)-score(a));
  $("#count").textContent=deals.length;
  $("#potential").textContent=euro(deals.reduce((sum,d)=>sum+Math.max(0,margin(d)),0));
  $("#dealList").innerHTML=list.map(d=>{
    const m=margin(d), ratio=score(d);
    const tag=Number(d.price)>30?"HORS BUDGET":m>0&&ratio>=.7?"PÉPITE":m>0?"À ÉTUDIER":"MARGE NÉGATIVE";
    const cls=tag==="PÉPITE"?"":tag==="À ÉTUDIER"?"mid":"low";
    return `<article class="deal">
      <div class="deal-top"><div><h3>${escapeHtml(d.title)}</h3><div class="brandline">${escapeHtml(d.brand||"Marque non précisée")} · ${escapeHtml(d.category)}</div></div><span class="tag ${cls}">${tag}</span></div>
      <div class="deal-prices">
        <div class="pricebox"><small>Achat</small><strong>${euro(d.price)}</strong></div>
        <div class="pricebox"><small>Revente estimée</small><strong>${euro(d.resale)}</strong></div>
        <div class="pricebox"><small>Marge estimée</small><strong class="${m>0?"profit":""}">${euro(m)}</strong></div>
      </div>
      <div class="deal-meta"><span>${escapeHtml(d.condition)}</span><span>Frais : ${euro(d.fees)}</span></div>
      ${d.notes?`<p class="deal-notes">${escapeHtml(d.notes)}</p>`:""}
      <div class="deal-actions">${d.url?`<a href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer">Ouvrir l'annonce ↗</a>`:"<span class='brandline'>Aucun lien ajouté</span>"}<button class="delete" data-delete="${d.id}">Supprimer</button></div>
    </article>`;
  }).join("");
  $("#empty").hidden=list.length>0;
  $("#dealList").hidden=list.length===0;
}
function openDialog(){$("#formError").textContent="";$("#dealDialog").showModal()}
$("#openForm").addEventListener("click",openDialog);
$("#emptyAdd").addEventListener("click",openDialog);
$("#closeForm").addEventListener("click",()=>$("#dealDialog").close());
$("#cancelForm").addEventListener("click",()=>$("#dealDialog").close());
$("#search").addEventListener("input",render);
$("#sort").addEventListener("change",render);
$("#filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;activeFilter=b.dataset.filter;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("active",x===b));render()});
$("#dealList").addEventListener("click",e=>{const b=e.target.closest("[data-delete]");if(!b)return;deals=deals.filter(d=>d.id!==b.dataset.delete);save()});
$("#dealForm").addEventListener("submit",e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  const d=Object.fromEntries(f.entries());
  d.price=Number(d.price);d.resale=Number(d.resale);d.fees=Number(d.fees||0);
  if(!d.title.trim()||!Number.isFinite(d.price)||d.price<0||d.price>30||!Number.isFinite(d.resale)||d.resale<0||d.fees<0){$("#formError").textContent="Vérifie les champs : le prix d'achat doit être compris entre 0 et 30 €.";return}
  if(d.url){try{const u=new URL(d.url);if(!["http:","https:"].includes(u.protocol))throw 0}catch{$("#formError").textContent="Le lien doit être une adresse web valide.";return}}
  d.id=crypto.randomUUID?crypto.randomUUID():String(Date.now());d.created=Date.now();
  deals.unshift(d);save();e.currentTarget.reset();$("#dealDialog").close();
});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
render();
