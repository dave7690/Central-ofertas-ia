const SUPABASE_URL = "https://mjclnhhstyighjubqdaf.supabase.co";
const SUPABASE_KEY = "sb_publishable_e9zAdEESlq42eL-j0obNtg_B4QLWTYu";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
let offers = [];
const pages = ["dashboard","create","offers","catalog","approval","schedule","results"];
const titles = {
  dashboard:"Visão geral",
create:"Criar anúncio",
  offers:"Minhas ofertas",
  catalog:"Catálogo de produtos",
  approval:"Aprovar anúncios",
  schedule:"Programação",
  results:"Resultados"
};
function save() {
  render();
}
async function saveOfferToSupabase(offer) {
  const { error } = await supabaseClient
    .from("ofertas")
    .upsert({
      id_local: offer.id,
      titulo: offer.name,
      plataforma: offer.platform,
      link: offer.link,
      preco: offer.price === "" ? null : offer.price,
      comissao: offer.commission === "" ? null : offer.commission,
      imagem: offer.image || "",
      status: offer.status,
      created_at: offer.created
    }, {
      onConflict: "id_local"
    });

  if (error) {
    throw error;
  }
}

async function deleteOfferFromSupabase(id) {
  const { error } = await supabaseClient
    .from("ofertas")
    .delete()
    .eq("id_local", id);

  if (error) {
    throw error;
  }
}
async function loadOffersFromSupabase() {
  const { data, error } = await supabaseClient
    .from("ofertas")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    toast("Erro ao carregar ofertas.");
    return;
  }

  offers = data.map(o => ({
    id: o.id_local,
    name: o.titulo,
    platform: o.plataforma,
    link: o.link,
    price: o.preco,
    commission: o.comissao,
    image: o.imagem || "",
    status: o.status,
    created: o.created_at
  }));

  render();
}
function money(v){return v ? Number(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) : "Preço não informado";}
function statusClass(s){return s==="Aprovada"?"approved":s==="Rejeitada"?"rejected":"";}
function go(page){pages.forEach(p=>$("page-"+p).classList.toggle("active",p===page));document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("pageTitle").textContent=titles[page];$("sidebar").classList.remove("open");}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
$("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
function openDialog(){
  $("offerForm").reset();
  delete $("offerForm").dataset.editId;
  $("offerDialog").showModal();
}
["addTop","addOffer","firstAdd"].forEach(id=>$(id).addEventListener("click",openDialog));
["closeDialog","cancelDialog"].forEach(id=>$(id).addEventListener("click",()=>$("offerDialog").close()));
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600);}
$("productLink").addEventListener("input", () => {
  try {
    const host = new URL($("productLink").value.trim()).hostname.toLowerCase();

    if (host === "shopee.com.br" || host.endsWith(".shopee.com.br")) {
      $("productPlatform").value = "Shopee";
    } else if (
      host === "mercadolivre.com.br" ||
      host.endsWith(".mercadolivre.com.br") ||
      host === "meli.la"
    ) {
      $("productPlatform").value = "Mercado Livre";
    }
  } catch {
    // Aguarda um link válido.
  }
});
$("offerForm").addEventListener("submit",async e=>{e.preventDefault();const link=$("productLink").value.trim();if(!/^https?:\/\//i.test(link)){toast("Insira um link válido começando com http:// ou https://.");return;}const editId = Number(e.target.dataset.editId);
if(editId){
  const existing = offers.find(o=>o.id===editId);
  if(existing){
    Object.assign(existing,{
      name:$("productName").value.trim(),
      platform:$("productPlatform").value,
      link:link,
      price:$("productPrice").value,
     commission:$("productCommission").value,
image:$("productImage").value.trim(),
      status:"Pendente"
    });try {
  await saveOfferToSupabase(existing);
} catch (error) {
  console.error(error);
  toast("Erro ao atualizar oferta no Supabase.");
  await loadOffersFromSupabase();
  return;
}
    delete e.target.dataset.editId;
    e.target.reset();
    $("offerDialog").close();
    save();
    go("offers");
    toast("Oferta atualizada com sucesso.");
    return;
  }
}
const newOffer = {
  id: Date.now(),
  name: $("productName").value.trim(),
  platform: $("productPlatform").value,
  link: link,
  price: $("productPrice").value,
  commission: $("productCommission").value,
  image: $("productImage").value.trim(),
  status: "Pendente",
  created: new Date().toISOString()
};

try {
  await saveOfferToSupabase(newOffer);
} catch (error) {
  console.error(error);
  toast("Erro ao cadastrar oferta no Supabase.");
  return;
}

offers.unshift(newOffer);
e.target.reset();
$("offerDialog").close();
save();
go("offers");
toast("Oferta cadastrada e enviada para aprovação.");
});
function card(o,actions=true){return `<article class="offer-card"><div class="product-icon">${o.image && /^https:\/\//i.test(o.image) ? `<img src="${escapeHtml(o.image)}" alt="Produto" style="width:100%;height:100%;object-fit:cover;border-radius:12px;" referrerpolicy="no-referrer">` : (o.platform==="Shopee"?"🛍️":"🤝")}</div><div class="product-info"><h4>${escapeHtml(o.name)}</h4><div class="product-meta"><span>${escapeHtml(o.platform)}</span><span>•</span><span>${o.commission?escapeHtml(o.commission)+"% comissão estimada":"Comissão não informada"}</span></div><div class="product-price">${money(o.price)}</div></div><span class="status ${statusClass(o.status)}">${o.status}</span><div class="product-actions">${actions&&o.status==="Pendente"?`<button class="mini-btn approve" data-action="approve" data-id="${o.id}">✓ Aprovar</button><button class="mini-btn reject" data-action="reject" data-id="${o.id}">Rejeitar</button>`:""}<button class="mini-btn" data-action="copy" data-id="${o.id}">Copiar link</button><button class="mini-btn" data-action="delete" data-id="${o.id}">Excluir</button><button class="mini-btn" data-action="edit" data-id="${o.id}">Editar</button><button class="mini-btn" data-action="generate" data-id="${o.id}">Gerar anúncio</button><button class="mini-btn" data-action="prepare" data-id="${o.id}" style="background:#FF8C00;color:#fff;">Preparar anúncio</button><button class="mini-btn" data-action="whatsapp" data-id="${o.id}" style="background:#25D366;color:#fff;">Compartilhar no WhatsApp</button></div></article>`;}
function bindActions(){document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",async()=>{const o=offers.find(x=>x.id===Number(b.dataset.id));if(!o)return;
if(b.dataset.action==="prepare"){
  const legenda = [
    "\u{1F525} *CONFIRA ESTA OFERTA!*",
    "",
    "\u{1F6CD}\uFE0F "+o.name,
    "\u{1F4B0} "+money(o.price),
    "\u{1F4E6} Plataforma: "+o.platform,
    "",
    "\u{1F6D2} Confira o produto:",
    o.link,
    "",
    "Link de afiliado. Preço sujeito a alteração."
  ].join("\n");

  try {
    await navigator.clipboard.writeText(legenda);
  } catch {
    window.prompt("Copie a legenda:", legenda);
  }

  if(o.image && /^https:\/\//i.test(o.image)){
    try {
      const resposta = await fetch(o.image);
      if(!resposta.ok) throw new Error();
      const blob = await resposta.blob();
      if(!blob.type.startsWith("image/")) throw new Error();

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "produto."+blob.type.split("/")[1];
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),5000);

      toast("Imagem preparada! Cole a legenda no WhatsApp.");
    } catch {
      toast("Não foi possível baixar a imagem.");
    }
  } else {
    toast("Nenhuma imagem cadastrada.");
  }
  return;
}

if(b.dataset.action==="whatsapp"){
  const imagem = o.image || "";
  const anuncio=[
  "\u{1F525} CONFIRA ESTA OFERTA!",
  "",
  "\u{1F6CD}\uFE0F "+o.name,
  "\u{1F4B0} "+money(o.price),
  "\u{1F4E6} Plataforma: "+o.platform,
  "",
  "\u{1F6D2} Confira o produto:",
  o.link,
  "",
  "Link de afiliado. Preço sujeito a alteração."
].join("\n");

  if(imagem && navigator.share && navigator.canShare){
  try{
    const resposta = await fetch(imagem);
    if(!resposta.ok) throw new Error("Imagem indisponível");

    const blob = await resposta.blob();
    if(!blob.type.startsWith("image/")){
      throw new Error("Arquivo inválido");
    }

    const arquivo = new File([blob], "produto."+blob.type.split("/")[1], {
      type: blob.type
    });

    const dados = {
      files: [arquivo],
      text: anuncio
    };

    if(navigator.canShare(dados)){
      try {
  await navigator.clipboard.writeText(anuncio);
} catch {
  window.prompt("Copie a legenda do anúncio:", anuncio);
}

await navigator.share({files: [arquivo]});
      return;
    }
  }catch(erro){
    if(erro.name === "AbortError") return;
  }
}

window.open(
  "https://api.whatsapp.com/send?text="+encodeURIComponent(anuncio),
  "_blank",
  "noopener,noreferrer"
);
  return;
}
  if(b.dataset.action==="generate"){
  const anuncio = [
    "🔥 CONFIRA ESTA OFERTA!",
    "",
    "🛍️ "+o.name,
    "💰 "+money(o.price),
    "📦 Plataforma: "+o.platform,
    "",
    "🛒 Confira o produto:",
    o.link,
    "",
    "Link de afiliado. Preço sujeito a alteração."
  ].join("\n");

 try {
  await navigator.clipboard.writeText(anuncio);
  toast("Anúncio copiado! Cole no WhatsApp.");
} catch {
  window.prompt("Copie seu anúncio:", anuncio);
}
  return;
}
if(b.dataset.action==="edit"){
  openDialog();
  $("offerForm").dataset.editId=o.id;
  $("productName").value=o.name;
  $("productPlatform").value=o.platform;
  $("productLink").value=o.link;
  $("productPrice").value=o.price;
  $("productCommission").value=o.commission;
$("productImage").value=o.image||"";
  return;
}
if(b.dataset.action==="delete"){
  if(confirm("Deseja realmente excluir esta oferta?")){
    try {
  await deleteOfferFromSupabase(o.id);
} catch (error) {
  console.error(error);
  toast("Erro ao excluir oferta no Supabase.");
  return;
}
    offers=offers.filter(x=>x.id!==o.id);
    save();
    toast("Oferta excluída com sucesso.");
  }
  return;
}if(b.dataset.action==="approve"){try {
  await saveOfferToSupabase({
    ...o,
    status: "Aprovada"
  });
  o.status = "Aprovada";
  save();
} catch (error) {
  console.error(error);
  toast("Erro ao aprovar oferta no Supabase.");
  return;
}();toast("Oferta aprovada. Ela pode ser programada.");}else if(b.dataset.action==="reject"){try {
  await saveOfferToSupabase({
    ...o,
    status: "Rejeitada"
  });
  o.status = "Rejeitada";
  save();
} catch (error) {
  console.error(error);
  toast("Erro ao rejeitar oferta no Supabase.");
  return;
}toast("Oferta rejeitada.");}else if(b.dataset.action==="copy"){try{await navigator.clipboard.writeText(o.link);toast("Link copiado.");}catch{toast("Não foi possível copiar automaticamente.");}}}));}
function render(){const pending=offers.filter(o=>o.status==="Pendente"),approved=offers.filter(o=>o.status==="Aprovada");$("statTotal").textContent=offers.length;$("statPending").textContent=pending.length;$("statApproved").textContent=approved.length;$("pendingNav").textContent=pending.length;$("approvalCount").textContent=pending.length+" aguardando";const count=Math.min(approved.length,20),pct=Math.round(count/20*100);$("goalCount").textContent=count;$("goalPercent").textContent=pct+"%";$("goalSidebar").textContent=count+" de 20 ofertas";$("goalProgress").style.width=pct+"%";$("goalProgressMain").style.width=pct+"%";
$("recentList").innerHTML=offers.length?offers.slice(0,4).map(o=>card(o,false)).join(""):`<span>🛒</span><b>Nenhuma oferta cadastrada</b><small>Adicione seu primeiro produto para começar.</small><button class="primary-btn" id="firstAddAgain">＋ Cadastrar primeira oferta</button>`;
if($("firstAddAgain"))$("firstAddAgain").addEventListener("click",openDialog);
const search=$("offerSearch")?.value.toLowerCase()||"",platform=$("platformFilter")?.value||"Todas",status=$("statusFilter")?.value||"Todos";
const filtered=offers.filter(o=>(o.name.toLowerCase().includes(search))&&(platform==="Todas"||o.platform===platform)&&(status==="Todos"||o.status===status));
$("offersList").innerHTML=filtered.length?filtered.map(o=>card(o)).join(""):`<div class="empty-state"><span>🔎</span><b>Nenhuma oferta por aqui</b><small>Cadastre um produto ou ajuste os filtros.</small></div>`;
$("approvalList").innerHTML=pending.length?pending.map(o=>card(o)).join(""):`<div class="empty-state"><span>🎉</span><b>Tudo em dia!</b><small>Não há anúncios aguardando aprovação.</small></div>`;
$("scheduledList").innerHTML=approved.length?approved.map(o=>card(o,false)).join(""):`<div class="empty-state"><span>🗓️</span><b>Nenhuma oferta aprovada</b><small>As ofertas aprovadas aparecerão aqui.</small></div>`;
bindActions();}
["offerSearch","platformFilter","statusFilter"].forEach(id=>$(id).addEventListener("input",render));
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
render();
// IMPORTADOR DE CATALOGO CSV
(() => {
  const fileInput = $("catalogFile");
  if (!fileInput) return;

  let catalog = [];

  function readCSV(text) {
    const rows = [];
    let row = [], field = "", quoted = false;

    for (let i = 0; i < text.length; i++) {
      const c = text[i];

      if (c === '"') {
        if (quoted && text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (c === "," && !quoted) {
        row.push(field);
        field = "";
      } else if (c === "\n" && !quoted) {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (c !== "\r" || quoted) {
        field += c;
      }
    }

    if (field || row.length) {
      row.push(field);
      rows.push(row);
    }

    const headers = rows.shift().map(h =>
      h.replace(/^\uFEFF/, "").trim()
    );

    if (!headers.includes("title") ||
        !headers.includes("price")) {
      throw new Error("CSV incompatível");
    }

    return rows
      .filter(r => r.length === headers.length)
      .map(r => Object.fromEntries(
        headers.map((h, i) => [h, r[i]])
      ));
  }

  function showCatalog() {
    const search = $("catalogSearch").value.toLowerCase();
    const max = Number($("catalogMaxPrice").value) || Infinity;
    const discount = Number($("catalogMinDiscount").value) || 0;

    const filtered = catalog.filter(p => {
      const price = Number(p.sale_price || p.price);

      return p.title.toLowerCase().includes(search)
        && Number.isFinite(price)
        && price <= max
        && Number(p.discount_percentage || 0) >= discount;
    });
    const sortMode = $("catalogSort")?.value || "discount";

filtered.sort((a, b) => {
  const priceA = Number(a.sale_price || a.price);
  const priceB = Number(b.sale_price || b.price);

  if (sortMode === "priceAsc") {
    return priceA - priceB;
  }

  if (sortMode === "priceDesc") {
    return priceB - priceA;
  }

  return Number(b.discount_percentage || 0)
       - Number(a.discount_percentage || 0);
});

    $("catalogCount").textContent =
      catalog.length + " produtos importados | " +
      filtered.length + " encontrados";

    const results = $("catalogResults");
    results.replaceChildren();

    filtered.slice(0, 50).forEach(p => {
      const item = document.createElement("article");
      item.className = "panel";

      const title = document.createElement("h3");
      title.textContent = p.title;

      const price = document.createElement("p");
      price.textContent =
        money(Number(p.sale_price || p.price));

      const info = document.createElement("p");
      info.textContent =
        "Desconto: " + (p.discount_percentage || 0) + "%";

     const addButton = document.createElement("button");
addButton.type = "button";
addButton.textContent = "+ Adicionar às minhas ofertas";
addButton.style.background = "#ff7900";
addButton.style.color = "#fff";
addButton.style.border = "none";
addButton.style.padding = "10px 16px";
addButton.style.borderRadius = "8px";
addButton.style.cursor = "pointer";

addButton.addEventListener("click", () => {
  openDialog();
  $("productName").value = p.title;
  $("productPlatform").value = "Shopee";
  $("productLink").value = "";
  if ($("productImage")) {
  $("productImage").value = p.image_link || "";
}
  $("productPrice").value = Number(p.sale_price || p.price);
});

const openButton = document.createElement("button");
openButton.type = "button";
openButton.textContent = "Abrir produto na Shopee";
openButton.style.background = "#ee4d2d";
openButton.style.color = "#fff";
openButton.style.border = "none";
openButton.style.padding = "10px 16px";
openButton.style.borderRadius = "8px";
openButton.style.cursor = "pointer";
openButton.style.marginLeft = "8px";

openButton.addEventListener("click", () => {
  try {
    const url = new URL(p.product_link);
    if (url.protocol !== "https:" ||
        url.hostname !== "shopee.com.br") {
      throw new Error("Link inválido");
    }
    window.open(url.href, "_blank", "noopener,noreferrer");
  } catch {
    toast("Endereço do produto indisponível.");
  }
});

const image = document.createElement("img");
image.alt = p.title;
image.loading = "lazy";
image.style.width = "160px";
image.style.height = "160px";
image.style.objectFit = "contain";
image.style.borderRadius = "10px";
image.style.marginBottom = "12px";

image.onerror = () => image.remove();

if (p.image_link) {
  image.src = p.image_link;
  item.append(image);
}

item.append(title, price, info, addButton, openButton);
      results.append(item);
    });

    if (filtered.length > 50) {
      const notice = document.createElement("p");
      notice.textContent =
        "Exibindo 50 produtos. Use os filtros para refinar.";
      results.append(notice);
    }
  }

function openCatalogDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("CentralOfertasDB", 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains("catalog")) {
        db.createObjectStore("catalog");
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}  
 async function saveCatalogDB(products) {
  const db = await openCatalogDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction("catalog", "readwrite");

    tx.oncomplete = () => {
      db.close();
      resolve();
    };

    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };

    tx.objectStore("catalog").put(products, "products");
  });
}
  async function loadCatalogDB() {
  const db = await openCatalogDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction("catalog", "readonly");
    const request = tx.objectStore("catalog").get("products");

    tx.oncomplete = () => {
      db.close();
      resolve(request.result || []);
    };

    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;

    $("catalogCount").textContent = "Importando catálogo...";

    try {
      catalog = readCSV(await file.text());
showCatalog();

try {
  await saveCatalogDB(catalog);
  toast("Catálogo importado e salvo!");
} catch (error) {
  console.error(error);
  toast("Catálogo importado, mas não foi salvo.");
}
    } catch {
      $("catalogCount").textContent = "Erro ao importar CSV.";
      toast("Verifique o arquivo selecionado.");
    }
  });

  [
    "catalogSearch",
    "catalogMaxPrice",
   "catalogMinDiscount",
"catalogSort"
  ].forEach(id => {
    $(id)?.addEventListener("input", showCatalog);
  });
loadCatalogDB()
  .then(products => {
    if (products.length && catalog.length === 0) {
      catalog = products;
      showCatalog();
      toast("Catálogo recuperado automaticamente!");
    }
  })
  .catch(error => {
    console.error(error);
  });
})();
$("processLinks")?.addEventListener("click", () => {
  const links = $("createLinks").value
    .split(/\r?\n/)
    .map(link => link.trim())
    .filter(Boolean);

  if (links.length === 0) {
    toast("Insira pelo menos um link.");
    return;
  }

  if (links.length > 20) {
    toast("Insira no máximo 20 links.");
    return;
  }

  const validos = links.every(link => {
    try {
      return new URL(link).protocol === "https:";
    } catch {
      return false;
    }
  });

  if (!validos) {
    toast("Verifique os links inseridos.");
    return;
  }

 $("processedOffers").innerHTML = links.map((link, i) => {
  const produto = null;
  return `
  <div class="card create-product" style="margin-top:20px;padding:24px;display:grid;gap:12px;background:#fff;border:1px solid #eee;border-radius:16px;">
    <h3>Produto ${i + 1}</h3>

    <label>Link do produto</label>
    <input type="url" value="${escapeHtml(link)}" readonly>

    <label>Nome do produto</label>
    <input type="text" placeholder="Nome do produto" value="${escapeHtml(produto?.title || "")}">

   <label>Preço original (R$) - Opcional</label>
    <input class="create-original" type="number" min="0.01" step="0.01" placeholder="Ex.: 199,90" value="${escapeHtml(Number(produto?.price) > Number(produto?.sale_price) && Number(produto?.sale_price) > 0 ? produto.price : "")}">

    <label>Preço atual (R$)</label>
   <input class="create-promo" type="number" min="0.01" step="0.01" placeholder="Ex.: 89,90" value="${escapeHtml(produto?.sale_price || produto?.price || "")}">
<div class="create-discount" style="padding:16px;background:#fff7ed;border-radius:12px;">
 Informe o preço atual. Caso exista promoção, informe também o preço original.
</div>   
    <label>URL da imagem</label>
   <input class="create-image-url" type="url" placeholder="Endereço da imagem" value="${escapeHtml(produto?.image_link || "")}">
    <img class="create-image-preview"
     alt="Imagem do produto"
     style="display:none;width:100%;max-width:300px;max-height:300px;object-fit:contain;border-radius:12px;margin:auto;">
    <button type="button" class="primary-btn create-generate">
  ✨ Gerar anúncio
</button>

<div class="create-preview"></div>
<button type="button" class="primary-btn create-copy">
  📋 Copiar anúncio
</button>
  </div>
`;
}).join("");
  $("processedOffers").querySelectorAll(".create-product").forEach(card => {
  card.querySelector(".create-promo").dispatchEvent(
    new Event("input", { bubbles: true })
  );

  card.querySelector(".create-image-url").dispatchEvent(
    new Event("change", { bubbles: true })
  );
});
});
$("processedOffers")?.addEventListener("input", (event) => {
  const card = event.target.closest(".create-product");
  if (!card) return;

  const original = Number(card.querySelector(".create-original").value);
  const promo = Number(card.querySelector(".create-promo").value);
  const resultado = card.querySelector(".create-discount");

  const moeda = valor => valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });

  if (!Number.isFinite(promo) || promo <= 0) {
    resultado.textContent = "Preço atual não informado ou inválido.";
    return;
  }

  if (!Number.isFinite(original) || original <= promo) {
    resultado.innerHTML = `
      <div>Preço atual:</div>
      <div style="font-size:26px;color:#16a34a;font-weight:bold;">
        ${moeda(promo)}
      </div>
      <div>Sem desconto informado.</div>
    `;
    return;
  }

  const economia = original - promo;
  const desconto = Math.floor((economia / original) * 100);

  resultado.innerHTML = `
    <div>De: <del>${moeda(original)}</del></div>
    <div style="font-size:26px;color:#16a34a;font-weight:bold;">
      Por: ${moeda(promo)}
    </div>
    <div style="font-size:20px;color:#f97316;font-weight:bold;">
      ${desconto}% OFF
    </div>
    <div>Economia de ${moeda(economia)}</div>
  `;
});
$("processedOffers")?.addEventListener("click", (event) => {
  const button = event.target.closest(".create-generate");
  if (!button) return;

  const card = button.closest(".create-product");
  if (!card) return;

  const nome = card.querySelector('input[type="text"]').value.trim();
  const link = card.querySelector('input[readonly]').value;
  const original = Number(card.querySelector(".create-original").value);
  const atual = Number(card.querySelector(".create-promo").value);
  const preview = card.querySelector(".create-preview");

  if (!nome || !Number.isFinite(atual) || atual <= 0) {
    toast("Informe o nome e o preço atual do produto.");
    return;
  }

  const moeda = valor => valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });

  let anuncio;

  if (Number.isFinite(original) && original > atual) {
    const economia = original - atual;
    const desconto = Math.floor((economia / original) * 100);

    anuncio = `🔥 OFERTA ESPECIAL

${nome}

De: ${moeda(original)}
Por: ${moeda(atual)}
🏷️ ${desconto}% OFF
💰 Economia de ${moeda(economia)}

🔗 Confira o produto:
${link}`;
  } else {
    anuncio = `🛍️ CONFIRA ESTE PRODUTO

${nome}

💰 Preço atual: ${moeda(atual)}

🔗 Confira o produto:
${link}`;
  }

  preview.style.whiteSpace = "pre-wrap";
  preview.style.padding = "16px";
  preview.style.background = "#fff7ed";
  preview.style.borderRadius = "12px";
  preview.textContent = anuncio;
});
$("processedOffers")?.addEventListener("click", async (event) => {
  const button = event.target.closest(".create-copy");
  if (!button) return;

  const card = button.closest(".create-product");
  if (!card) return;

  const anuncio = card.querySelector(".create-preview").textContent.trim();

  if (!anuncio) {
    toast("Gere o anúncio primeiro.");
    return;
  }

  try {
    await navigator.clipboard.writeText(anuncio);
    toast("Anúncio copiado com sucesso!");
  } catch {
    toast("Não foi possível copiar o anúncio.");
  }
});
$("processedOffers")?.addEventListener("change", (event) => {
  if (!event.target.matches(".create-image-url")) return;

  const card = event.target.closest(".create-product");
  if (!card) return;

  const imagem = card.querySelector(".create-image-preview");
  const url = event.target.value.trim();

  imagem.style.display = "none";
  imagem.removeAttribute("src");

  if (!url) return;

  try {
    const endereco = new URL(url);

    if (endereco.protocol !== "https:") {
      throw new Error("URL inválida");
    }

    imagem.onload = () => {
      imagem.style.display = "block";
    };

    imagem.onerror = () => {
      imagem.style.display = "none";
      toast("Não foi possível carregar a imagem.");
    };

    imagem.src = endereco.href;
  } catch {
    toast("Informe uma URL de imagem válida.");
  }
});
// Autenticação administrativa
const loginScreen = $("loginScreen");
const loginForm = $("loginForm");
const appShell = document.querySelector(".app-shell");


function updateAuthScreen(session) {
  const adminId = "ef1a5e92-e2e1-4d93-be7a-5586a2b53802";
  const isAdmin = session?.user?.id === adminId;

  loginScreen.hidden = isAdmin;
  appShell.style.display = isAdmin ? "" : "none";
}

updateAuthScreen(null);

supabaseClient.auth.onAuthStateChange((event, session) => {
  updateAuthScreen(session);

  if (session && loginScreen.hidden) {
    if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
      setTimeout(() => {
        loadOffersFromSupabase();
      }, 0);
    }
  } else {
    offers = [];
    render();
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  $("loginMessage").textContent = "Entrando...";

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: $("loginEmail").value.trim(),
      password: $("loginPassword").value
    });

    if (error) {
      $("loginMessage").textContent = "Não foi possível entrar. Verifique seus dados.";
      return;
    }

    loginForm.reset();
    $("loginMessage").textContent = "";
  } catch {
    $("loginMessage").textContent = "Erro de conexão. Tente novamente.";
  }
});
// Encerramento da sessão administrativa
$("logoutBtn").addEventListener("click", async () => {
  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      toast("Não foi possível sair da conta.");
      return;
    }

    loginForm.reset();
    $("loginMessage").textContent = "";
    updateAuthScreen(null);
  } catch {
    toast("Erro ao encerrar a sessão.");
  }
});
