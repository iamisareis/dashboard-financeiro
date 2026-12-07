/* ============ CONFIGURAÇÃO ============ */
const API = "http://127.0.0.1:8000";
const NOMES_MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

/* ============ FUNÇÕES AUXILIARES ============ */
const moeda = n => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Evita que um texto digitado vire código HTML (segurança)
const proteger = texto => String(texto).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// "2026-12-07" vira "07/12/2026"
const formatarData = iso => iso.split("-").reverse().join("/");

/* ============ GRÁFICOS (Chart.js) ============ */
Chart.defaults.color = "#B4B9D0";
Chart.defaults.font.family = "Sora, system-ui, sans-serif";
const grade = { color: "rgba(183,161,255,.12)" };

const linha = new Chart(document.getElementById("graficoLinha"), {
  type: "line",
  data: { labels: [], datasets: [
    { label: "Receitas", data: [], borderColor: "#C7FF5E", backgroundColor: "rgba(199,255,94,.25)", fill: true, tension: .4 },
    { label: "Despesas", data: [], borderColor: "#C9B8FF", backgroundColor: "rgba(183,161,255,.28)", fill: true, tension: .4 }
  ]},
  options: { maintainAspectRatio: false, scales: { x: { grid: grade }, y: { grid: grade } } }
});

const rosca = new Chart(document.getElementById("graficoRosca"), {
  type: "doughnut",
  data: { labels: [], datasets: [{
    data: [], borderWidth: 0,
    backgroundColor: ["#9B7BFF","#C7FF5E","#6F4DFF","#A8F03C","#D6C9FF","#E8FF9E","#5B3FE0"]
  }]},
  options: { maintainAspectRatio: false, cutout: "68%", plugins: { legend: { position: "bottom", labels: { boxWidth: 10 } } } }
});

/* ============ DADOS VINDOS DA API ============ */
let meses = [], receitasMes = [], despesasMes = [];

async function carregar() {
  try {
    const resposta = await fetch(`${API}/lancamentos`);
    if (!resposta.ok) throw new Error("Resposta " + resposta.status);
    montarPainel(await resposta.json());
  } catch (erro) {
    console.error(erro);
    document.getElementById("lista").innerHTML =
      "<p>Não foi possível carregar os dados. A API está ligada?</p>";
  }
}

function montarPainel(lancamentos) {
  // 1) Os últimos 12 meses, do mais antigo ao mais recente
  const hoje = new Date();
  const chaves = [];
  meses = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    chaves.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    meses.push(NOMES_MESES[d.getMonth()]);
  }

  // 2) Soma receitas e despesas de cada mês
  const rec = Object.fromEntries(chaves.map(c => [c, 0]));
  const desp = Object.fromEntries(chaves.map(c => [c, 0]));
  const mesAtual = chaves[11];
  const porCategoria = {};

  lancamentos.forEach(l => {
    const chave = l.data.slice(0, 7);          // "2026-12"
    if (!(chave in rec)) return;                // fora dos 12 meses
    if (l.tipo === "receita") rec[chave] += l.valor;
    else desp[chave] += l.valor;
    if (l.tipo === "despesa" && chave === mesAtual) {
      porCategoria[l.categoria] = (porCategoria[l.categoria] || 0) + l.valor;
    }
  });

  receitasMes = chaves.map(c => rec[c]);
  despesasMes = chaves.map(c => desp[c]);

  // 3) Cards do mês atual
  document.getElementById("totalReceitas").textContent = moeda(rec[mesAtual]);
  document.getElementById("totalDespesas").textContent = moeda(desp[mesAtual]);
  document.getElementById("saldo").textContent = moeda(rec[mesAtual] - desp[mesAtual]);

  // 4) Rosca: despesas por categoria no mês atual
  rosca.data.labels = Object.keys(porCategoria);
  rosca.data.datasets[0].data = Object.values(porCategoria);
  rosca.update();

  // 5) Últimos lançamentos (a API já manda do mais novo para o mais antigo)
  document.getElementById("lista").innerHTML = lancamentos.slice(0, 5).map(l => `
    <div class="item">
      <div>${proteger(l.descricao)}<span>${proteger(l.categoria)} · ${formatarData(l.data)}</span></div>
      <div class="${l.tipo === "receita" ? "entrada" : "saida"}">${l.tipo === "receita" ? "+" : "−"} ${moeda(l.valor)}</div>
    </div>`).join("") || "<p>Nenhum lançamento ainda.</p>";

  // 6) Gráfico de linha, com o período escolhido
  const ativo = document.querySelector("#periodos button.ativo");
  mostrarPeriodo(Number(ativo.dataset.meses));
}

// Mostra só os últimos N meses no gráfico de linha
function mostrarPeriodo(n) {
  linha.data.labels = meses.slice(12 - n);
  linha.data.datasets[0].data = receitasMes.slice(12 - n);
  linha.data.datasets[1].data = despesasMes.slice(12 - n);
  linha.update();
}

document.getElementById("periodos").addEventListener("click", e => {
  const botao = e.target.closest("button");
  if (!botao) return;
  document.querySelectorAll("#periodos button").forEach(b => b.classList.remove("ativo"));
  botao.classList.add("ativo");
  if (meses.length) mostrarPeriodo(Number(botao.dataset.meses));
});

/* ============ MENU DESLIZANTE ============ */
const menu = document.getElementById("menu");
const conteudo = document.getElementById("conteudo");
document.getElementById("btnMenu").addEventListener("click", () => {
  if (window.innerWidth <= 900) {
    menu.classList.toggle("aberto-mobile");
  } else {
    menu.classList.toggle("fechado");
    conteudo.classList.toggle("expandido");
  }
});

carregar();