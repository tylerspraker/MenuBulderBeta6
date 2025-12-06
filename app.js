// GitHub-ready: plain event wiring; Add Row works.
(function(){
  const $ = (q, c=document)=>c.querySelector(q);
  document.addEventListener("DOMContentLoaded", () => {
    const year = $("#year"); if(year) year.textContent = new Date().getFullYear();
    const tbody = $("#tbody");
    const addBtn = $("#addRow");
    const delBtn = $("#delRow");
    const toggleBtn = $("#toggleCategory");
    const buildBtn = $("#buildPreview");
    const ALLERGENS = window.COMMON_ALLERGENS || ["Dairy","Eggs","Fish","Shellfish","Tree Nuts","Peanuts","Wheat / Gluten","Soy","Sesame"];

    let selectedRow = null;

    function selectRow(tr){
      [...tbody.querySelectorAll("tr")].forEach(r=>r.classList.remove("selected"));
      tr.classList.add("selected");
      selectedRow = tr;
    }
    function applyCellState(td, state){
      td.dataset.state = state;
      td.textContent = state ? "X" : "";
      td.style.color = state==="black" ? "#111" : state==="red" ? "#8b1c1c" : state==="blue" ? "#1b59a8" : "";
      td.style.fontWeight = state ? "800" : "";
    }
    function cycleCell(td){
      const seq = ["", "black", "red", "blue"];
      const cur = td.dataset.state || "";
      const next = seq[(seq.indexOf(cur)+1)%seq.length];
      applyCellState(td, next);
    }
    function createRow(){
      const tr = document.createElement("tr");
      tr.addEventListener("click", ()=>selectRow(tr));
      const td0 = document.createElement("td");
      td0.className = "item";
      td0.contentEditable = true;
      td0.placeholder = "Item or Category (end with ':')";
      tr.appendChild(td0);
      for(let i=0;i<ALLERGENS.length;i++){
        const td = document.createElement("td");
        td.dataset.state = "";
        td.addEventListener("click", (e)=>{ e.stopPropagation(); cycleCell(td); });
        tr.appendChild(td);
      }
      return tr;
    }

    // seed a couple rows so selection works immediately
    for(let i=0;i<3;i++){ tbody.appendChild(createRow()); }

    addBtn.addEventListener("click", ()=>{ const r=createRow(); tbody.appendChild(r); selectRow(r); });
    delBtn.addEventListener("click", ()=>{ if(!selectedRow) return; selectedRow.remove(); selectedRow=null; });
    toggleBtn.addEventListener("click", ()=>{
      if(!selectedRow) return;
      const cell = selectedRow.children[0];
      const v = (cell.textContent||"").trim();
      if(!v) return;
      cell.textContent = /:\s*$/.test(v) ? v.replace(/:\s*$/, "") : (v + ":");
    });

    function reasonText(code){
      if(code==="modifiable") return "can be modified to avoid allergen";
      if(code==="cross") return "contains allergen because of cross contamination";
      if(code==="cannot") return "cannot be modified to avoid allergen";
      return null;
    }
    function exportData(){
      const header = ["Item / Category", ...ALLERGENS];
      const items=[];
      const rows=[...tbody.querySelectorAll("tr")];
      for(const tr of rows){
        const name=(tr.children[0].textContent||"").trim(); if(!name) continue;
        if(/:\s*$/.test(name)){ items.push({__category__:name.replace(/:\s*$/,"")}); continue; }
        let category="Uncategorized";
        for(let i=items.length-1;i>=0;i--){ if(items[i].__category__){ category=items[i].__category__; break; } }
        const allergenMap={};
        for(let c=1;c<header.length;c++){
          const key=header[c]; const td=tr.children[c]; const st=td.dataset.state||"";
          if(!st){ allergenMap[key]={present:false}; continue; }
          const reason= st==="red" ? "modifiable" : st==="blue" ? "cross" : "cannot";
          allergenMap[key]={present:true, reason};
        }
        items.push({category, item:name.replace(/\*+$/,"").trim(), allergens:allergenMap});
      }
      return { allergens: ALLERGENS, items: items.filter(x=>!x.__category__) };
    }
    function hasPresent(it,a){ return it.allergens?.[a]?.present===true; }
    function isFree(it,a){ return it.allergens?.[a]?.present===false; }

    function buildPreview(){
      const data = exportData();
      const root = $("#preview"); root.innerHTML="";
      const pills = document.createElement("div"); pills.style.display="flex"; pills.style.flexWrap="wrap"; pills.style.gap="8px";
      const selected=new Set();
      const clear=document.createElement("button"); clear.className="pill"; clear.textContent="Clear all"; clear.disabled=true; clear.style.opacity=".5"; clear.style.cursor="not-allowed";
      clear.addEventListener("click",()=>{selected.clear(); update();}); pills.appendChild(clear);
      for(const a of data.allergens){
        const b=document.createElement("button"); b.className="pill"; b.textContent=a;
        b.addEventListener("click",()=>{ if(selected.has(a)) selected.delete(a); else selected.add(a); update(); });
        pills.appendChild(b);
      }
      const mount=document.createElement("div"); mount.style.marginTop="8px"; root.appendChild(pills); root.appendChild(mount);

      function groupByCategory(items){
        const m=new Map(); for(const it of items){const k=it.category||"Uncategorized"; if(!m.has(k))m.set(k,[]); m.get(k).push(it); }
        for(const [k,arr] of m){ arr.sort((a,b)=>a.item.localeCompare(b.item)); }
        return [...m.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
      }
      function reasonLabel(code){ return code==="modifiable"?"can be modified to avoid allergen":code==="cross"?"contains allergen because of cross contamination":code==="cannot"?"cannot be modified to avoid allergen":null; }
      function update(){
        clear.disabled = selected.size===0;
        clear.style.opacity = selected.size===0?".5":"1";
        clear.style.cursor = selected.size===0?"not-allowed":"pointer";
        mount.innerHTML="";
        if(selected.size===0){
          const card=document.createElement("div"); card.className="card"; card.innerHTML="<p class='muted'>Pick allergen(s) to preview Contains vs Free.</p>";
          mount.appendChild(card); return;
        }
        const sel=[...selected];
        const contains = data.items.filter(x => sel.some(a => hasPresent(x,a)));
        const free = data.items.filter(x => sel.every(a => isFree(x,a)));

        const grid=document.createElement("div"); grid.className="grid";
        function list(title, list, badgeClass, withReasons){
          const sec=document.createElement("section"); sec.className="card"; const h2=document.createElement("h2"); h2.textContent=`${title} (${list.length})`; sec.appendChild(h2);
          for(const [cat,arr] of groupByCategory(list)){
            const h=document.createElement("div"); h.className="label"; h.textContent=cat; sec.appendChild(h);
            for(const it of arr){
              const chip=document.createElement("div"); chip.className="badge " + badgeClass; chip.textContent=it.item;
              if(withReasons){
                const set=new Set(); for(const a of sel){ const c=it.allergens?.[a]; if(c?.present===true){ const t=reasonLabel(c?.reason); if(t) set.add(t); } }
                if(set.size){ chip.appendChild(document.createTextNode(" * ")); const em=document.createElement("em"); em.textContent=[...set].join("; "); chip.appendChild(em); }
              }
              sec.appendChild(chip);
            }
          }
          grid.appendChild(sec);
        }
        list("Contains (any)", contains, "contain", true);
        list("Free of (all)", free, "free", false);
        mount.appendChild(grid);
      }
      update();
    }

    buildBtn.addEventListener("click", buildPreview);
  });
})();