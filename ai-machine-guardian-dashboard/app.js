const machines = {
  motor: { name: "Induction Motor 01", id: "MG-001", health: 96, vibration: 2.1, temperature: 48.2, current: 8.4, rpm: 1450, status: "Healthy", description: "No significant deviations detected in the latest sample." },
  pump: { name: "Centrifugal Pump 02", id: "MG-002", health: 91, vibration: 2.8, temperature: 51.6, current: 6.2, rpm: 2870, status: "Healthy", description: "Operating within the configured demonstration thresholds." },
  compressor: { name: "Air Compressor 03", id: "MG-003", health: 74, vibration: 5.7, temperature: 72.4, current: 12.8, rpm: 980, status: "Warning", description: "Elevated vibration and temperature require an inspection." }
};
let selected = "motor";
let chart;
let toastTimer;
const $ = (id) => document.getElementById(id);
const fmt = (n, digits=1) => Number(n).toFixed(digits);
function showToast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function currentTime() {
  $("clock").textContent = new Date().toLocaleTimeString([], {hour12:false});
}
function scoreStatus(score) {
  if (score >= 85) return "Healthy";
  if (score >= 60) return "Warning";
  return "Critical";
}
function updateSummary() {
  const values = Object.values(machines);
  $("healthy-count").innerHTML = values.filter(m => m.health >= 85).length.toString().padStart(2,"0") + '<span class="metric-total"> / 03</span>';
  $("alert-count").textContent = values.filter(m => m.health < 85).length.toString().padStart(2,"0");
  $("avg-health").innerHTML = Math.round(values.reduce((a,m)=>a+m.health,0)/values.length) + '<span class="metric-unit">/100</span>';
  document.querySelectorAll(".machine-row").forEach(row => {
    const m = machines[row.dataset.machine];
    const badge = row.querySelector(".status-badge");
    row.querySelector(".machine-health strong").textContent = m.health;
    badge.textContent = scoreStatus(m.health);
    badge.className = "status-badge " + (m.health >= 85 ? "healthy" : m.health >= 60 ? "warning" : "critical");
  });
}
function renderMachine() {
  const m = machines[selected];
  const status = scoreStatus(m.health);
  $("selected-machine").textContent = m.name;
  $("device-id").textContent = m.id;
  $("telemetry-machine").textContent = m.name;
  $("gauge-score").textContent = m.health;
  $("health-gauge").style.setProperty("--score",m.health);
  $("health-gauge").style.background = "conic-gradient(" + (status === "Healthy" ? "var(--green)" : status === "Warning" ? "var(--orange)" : "var(--red)") + " " + m.health + "%,#28384b 0)";
  $("health-status").textContent = status;
  $("health-status").className = "status-badge " + status.toLowerCase();
  $("health-title").textContent = status === "Healthy" ? "Good condition" : status === "Warning" ? "Attention recommended" : "Critical condition";
  $("health-description").textContent = m.description;
  $("vibration").innerHTML = fmt(m.vibration) + " <small>mm/s</small>";
  $("temperature").innerHTML = fmt(m.temperature) + " <small>°C</small>";
  $("current").innerHTML = fmt(m.current) + " <small>A</small>";
  $("rpm").innerHTML = Math.round(m.rpm).toLocaleString() + " <small>RPM</small>";
  $("vibration-state").textContent = m.vibration > 4.5 ? "Elevated reading" : "Normal range";
  $("temperature-state").textContent = m.temperature > 70 ? "Elevated reading" : "Normal range";
  $("current-state").textContent = m.current > 14 ? "Elevated reading" : "Normal range";
  ["vibration","temperature","current"].forEach(key => {
    const el = $(key+"-state");
    el.className = "sensor-state " + (el.textContent === "Normal range" ? "normal" : "elevated");
  });
  $("rpm-state").textContent = "Normal range";
  $("last-telemetry").textContent = "Just now";
  document.querySelectorAll(".machine-row").forEach(row => row.classList.toggle("selected",row.dataset.machine===selected));
  updateSummary();
  updateChart();
}
function buildChart() {
  const labels = Array.from({length:12},(_,i)=> (i*5)+" min");
  const base = machines[selected].vibration;
  const data = labels.map((_,i)=> +(base + Math.sin(i*.8)*.35 + (i%4)*.08).toFixed(2));
  const ctx = $("vibration-chart").getContext("2d");
  chart = new Chart(ctx,{
    type:"line",
    data:{labels,datasets:[{label:"Vibration",data,borderColor:"#45d6a0",backgroundColor:"rgba(69,214,160,.10)",borderWidth:2,fill:true,tension:.38,pointRadius:2,pointHoverRadius:4,pointBackgroundColor:"#45d6a0"}]},
    options:{responsive:true,maintainAspectRatio:false,interaction:{intersect:false,mode:"index"},plugins:{legend:{display:false},tooltip:{backgroundColor:"#17263a",borderColor:"#33465e",borderWidth:1,titleColor:"#e8eef7",bodyColor:"#9fb2c8",displayColors:false}},scales:{x:{grid:{display:false},ticks:{color:"#71839b",font:{family:"DM Mono",size:9},maxTicksLimit:7},border:{display:false}},y:{grid:{color:"rgba(116,139,166,.12)"},ticks:{color:"#71839b",font:{family:"DM Mono",size:9}},border:{display:false},beginAtZero:true}}}
  });
}
function updateChart() {
  if (!chart) return;
  const base = machines[selected].vibration;
  chart.data.datasets[0].data = chart.data.labels.map((_,i)=>+(base + Math.sin(i*.8)*.35 + (i%4)*.08).toFixed(2));
  chart.update("none");
}
function addEvent(message,machine,severity) {
  const body = $("event-rows");
  const row = document.createElement("tr");
  const now = new Date().toLocaleTimeString([], {hour12:false});
  const warning = severity !== "Info";
  row.innerHTML = '<td><span class="event-marker '+(warning?"warning-marker":"info-marker")+'">'+(warning?"!":"i")+'</span><span class="event-name"></span></td><td></td><td class="mono"></td><td><span class="severity '+(warning?"medium":"low")+'"></span></td><td><span class="'+(warning?"event-open":"event-closed")+'">'+(warning?"Open":"Normal")+'</span></td>';
  row.querySelector(".event-name").textContent = message;
  row.children[1].textContent = machine;
  row.children[2].textContent = now;
  row.querySelector(".severity").textContent = severity;
  body.prepend(row);
  while(body.children.length>6) body.removeChild(body.lastChild);
}
function simulate() {
  const m = machines[selected];
  const warningMode = selected === "compressor";
  m.vibration = +(warningMode ? 5.2 + Math.random()*1.2 : 1.8 + Math.random()*1.0).toFixed(1);
  m.temperature = +(warningMode ? 68 + Math.random()*9 : 44 + Math.random()*10).toFixed(1);
  m.current = +(warningMode ? 11 + Math.random()*3 : 7 + Math.random()*2).toFixed(1);
  m.rpm = Math.round((selected==="pump"?2800:selected==="compressor"?950:1450) + (Math.random()-.5)*70);
  m.health = warningMode ? Math.round(70 + Math.random()*8) : Math.round(91 + Math.random()*8);
  m.status = scoreStatus(m.health);
  m.description = warningMode ? "Elevated vibration is present in this simulated sample. Schedule a physical inspection." : "Simulated readings are within the demonstration operating range.";
  renderMachine();
  addEvent(warningMode?"Elevated vibration sample generated":"New telemetry sample received",m.name,warningMode?"Medium":"Info");
  showToast("New simulated sensor sample generated.");
}
document.querySelectorAll(".machine-row").forEach(row=>row.addEventListener("click",()=>{selected=row.dataset.machine;renderMachine();}));
$("simulate-btn").addEventListener("click",simulate);
$("refresh-btn").addEventListener("click",()=>{renderMachine();currentTime();showToast("Dashboard refreshed.");});
$("menu-toggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
document.querySelectorAll(".nav-link").forEach(link=>link.addEventListener("click",()=>$("sidebar").classList.remove("open")));
document.querySelectorAll(".range-btn").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".range-btn").forEach(b=>b.classList.remove("active"));
  btn.classList.add("active");
  const count = btn.dataset.range==="1H"?12:btn.dataset.range==="6H"?12:12;
  chart.data.labels = Array.from({length:count},(_,i)=>btn.dataset.range==="1H"?(i*5)+"m":btn.dataset.range==="6H"?(i*30)+"m":(i*2)+"h");
  updateChart();
  showToast("Chart range changed to "+btn.dataset.range+".");
}));
$("export-btn").addEventListener("click",()=>{
  const lines=[["Machine","Device ID","Health score","Vibration mm/s","Temperature C","Current A","RPM","Status"],...Object.values(machines).map(m=>[m.name,m.id,m.health,m.vibration,m.temperature,m.current,m.rpm,scoreStatus(m.health)])];
  const csv=lines.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="machine-guardian-report.csv";a.click();URL.revokeObjectURL(url);
  showToast("CSV report exported.");
});
$("clear-events").addEventListener("click",()=>{$("event-rows").innerHTML="";showToast("Event list cleared from this view.");});
$("view-all").addEventListener("click",()=>showToast("All 3 demo assets are shown."));
setInterval(currentTime,1000);
currentTime();
buildChart();
renderMachine();