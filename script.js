"use strict";

// ==========================================
// PRODUZ CERTO - BUSINESS PRO
// ==========================================

const STORAGE_KEY = "produzCertoBusinessV1";

const defaultData = {
  business: {
    name: "Meu negócio",
    segment: "Confeitaria e alimentação"
  },
  products: [],
  clients: [],
  suppliers: [],
  sales: [],
  expenses: [],
  movements: [],
  goal: 0
};

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return structuredClone(defaultData);

    const data = JSON.parse(saved);
    return {
      ...structuredClone(defaultData),
      ...data,
      business: {...defaultData.business, ...data.business},
      products: Array.isArray(data.products) ? data.products : [],
      clients: Array.isArray(data.clients) ? data.clients : [],
      suppliers: Array.isArray(data.suppliers) ? data.suppliers : [],
      sales: Array.isArray(data.sales) ? data.sales : [],
      expenses: Array.isArray(data.expenses) ? data.expenses : [],
      movements: Array.isArray(data.movements) ? data.movements : []
    };
  } catch {
    return structuredClone(defaultData);
  }
}

let db = loadData();
let chart = null;
let lastCalculation = null;

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    notify("Não foi possível salvar. Verifique o armazenamento.");
  }
}

function id() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function money(value) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function number(value) {
  return Number(value) || 0;
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function dateBR(value) {
  if (!value) return "-";
  const parts = value.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
}

function todayISO() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function notify(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

function empty(message = "Nenhum registro encontrado.") {
  return `<div class="empty">${safe(message)}</div>`;
}

function makeTable(headers, rows) {
  if (!rows.length) return empty();

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>${headers.map(h => `<th>${safe(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>${rows.join("")}</tbody>
      </table>
    </div>
  `;
}

function deleteButton(type, recordId) {
  return `<button class="action-btn delete-btn"
    onclick="removeRecord('${type}','${safe(recordId)}')">Excluir</button>`;
}

// ==========================================
// NAVEGAÇÃO
// ==========================================

const pageNames = {
  dashboard: "Visão geral",
  vendas: "Vendas",
  produtos: "Produtos e serviços",
  estoque: "Controle de estoque",
  clientes: "Clientes",
  fornecedores: "Fornecedores",
  despesas: "Despesas",
  financeiro: "Fluxo de caixa",
  calculadora: "Precificação inteligente",
  relatorios: "Relatórios",
  metas: "Metas financeiras",
  configuracoes: "Configurações"
};

function navigate(page) {
  if (!pageNames[page]) return;

  document.querySelectorAll(".page").forEach(el => {
    el.classList.toggle("active", el.id === page);
  });

  document.querySelectorAll(".nav-item").forEach(el => {
    el.classList.toggle("active", el.dataset.page === page);
  });

  document.getElementById("pageTitle").textContent = pageNames[page];

  document.getElementById("sidebar").classList.remove("open");

  if (page === "dashboard") renderChart();
  if (page === "metas") renderGoal();
  if (page === "relatorios") renderReport();
  if (page === "configuracoes") fillSettings();
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.page));
});

document.getElementById("menuToggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

document.getElementById("userButton").addEventListener("click", () => {
  navigate("configuracoes");
});

// ==========================================
// CÁLCULOS FINANCEIROS
// ==========================================

function getRevenue() {
  return db.sales.reduce((sum, sale) => sum + sale.total, 0);
}

function getCostOfSales() {
  return db.sales.reduce((sum, sale) => sum + sale.cost, 0);
}

function getExpenses() {
  return db.expenses.reduce((sum, expense) => sum + expense.value, 0);
}

function getProfit() {
  return getRevenue() - getCostOfSales() - getExpenses();
}

function getMonthlySales() {
  const month = todayISO().slice(0, 7);

  return db.sales
    .filter(sale => sale.date.startsWith(month))
    .reduce((sum, sale) => sum + sale.total, 0);
}

// ==========================================
// DASHBOARD
// ==========================================

function renderDashboard() {
  document.getElementById("dashRevenue").textContent = money(getRevenue());
  document.getElementById("dashExpenses").textContent = money(getExpenses());
  document.getElementById("dashProfit").textContent = money(getProfit());
  document.getElementById("dashProducts").textContent = db.products.length;

  document.getElementById("dashSales").textContent = db.sales.length;
  document.getElementById("dashClients").textContent = db.clients.length;
  document.getElementById("dashSuppliers").textContent = db.suppliers.length;

  const low = db.products.filter(p => p.stock <= p.minimum).length;
  document.getElementById("dashLowStock").textContent = low;

  const recent = [...db.sales].reverse().slice(0, 5);

  document.getElementById("recentSales").innerHTML = recent.length
    ? makeTable(
        ["Data", "Produto", "Quantidade", "Pagamento", "Total"],
        recent.map(s => `
          <tr>
            <td>${dateBR(s.date)}</td>
            <td>${safe(s.productName)}</td>
            <td>${s.quantity}</td>
            <td>${safe(s.payment)}</td>
            <td>${money(s.total)}</td>
          </tr>
        `)
      )
    : empty("Suas vendas aparecerão aqui.");

  renderChart();
}

function renderChart() {
  const canvas = document.getElementById("financeChart");
  if (!canvas || typeof Chart === "undefined") return;

  const labels = [];
  const income = [];
  const expenses = [];

  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);

    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    labels.push(d.toLocaleDateString("pt-BR", {month: "short"}));

    income.push(db.sales
      .filter(s => s.date.startsWith(key))
      .reduce((sum, s) => sum + s.total, 0));

    expenses.push(db.expenses
      .filter(e => e.date.startsWith(key))
      .reduce((sum, e) => sum + e.value, 0));
  }

  if (chart) chart.destroy();

  chart = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Faturamento",
          data: income,
          backgroundColor: "#d6b46a",
          borderRadius: 5
        },
        {
          label: "Despesas",
          data: expenses,
          backgroundColor: "#765d42",
          borderRadius: 5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {color: "#c7c1b5", font: {size: 10}}
        }
      },
      scales: {
        x: {
          ticks: {color: "#aaa"},
          grid: {display: false}
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: "#aaa",
            callback: value => "R$ " + value
          },
          grid: {color: "#34312a"}
        }
      }
    }
  });
}

// ==========================================
// PRODUTOS
// ==========================================

document.getElementById("productForm").addEventListener("submit", event => {
  event.preventDefault();

  const cost = number(document.getElementById("productCost").value);
  const price = number(document.getElementById("productPrice").value);
  const stock = Number(document.getElementById("productStock").value);
  const minimum = Number(document.getElementById("productMinimum").value);

  if (price < cost) {
    if (!confirm("O preço está abaixo do custo. Deseja cadastrar mesmo assim?")) return;
  }

  db.products.push({
    id: id(),
    name: document.getElementById("productName").value.trim(),
    category: document.getElementById("productCategory").value.trim() || "Geral",
    cost,
    price,
    stock,
    minimum
  });

  saveData();
  event.target.reset();
  document.getElementById("productStock").value = 0;
  document.getElementById("productMinimum").value = 0;

  renderAll();
  notify("Produto cadastrado com sucesso!");
});

function renderProducts() {
  document.getElementById("productsTable").innerHTML = makeTable(
    ["Produto", "Categoria", "Custo", "Preço", "Margem", "Estoque", "Ação"],
    db.products.map(p => {
      const margin = p.price > 0
        ? ((p.price - p.cost) / p.price * 100).toFixed(1)
        : "0.0";

      return `
        <tr>
          <td>${safe(p.name)}</td>
          <td>${safe(p.category)}</td>
          <td>${money(p.cost)}</td>
          <td>${money(p.price)}</td>
          <td>${margin}%</td>
          <td>${p.stock}</td>
          <td>${deleteButton("products", p.id)}</td>
        </tr>
      `;
    })
  );
}

// ==========================================
// VENDAS
// ==========================================

function updateSelects() {
  document.getElementById("saleProduct").innerHTML =
    '<option value="">Selecione</option>' +
    db.products.map(p => `
      <option value="${safe(p.id)}">${safe(p.name)} — ${money(p.price)}</option>
    `).join("");

  document.getElementById("stockProduct").innerHTML =
    db.products.map(p => `
      <option value="${safe(p.id)}">${safe(p.name)}</option>
    `).join("") || '<option value="">Cadastre produtos primeiro</option>';

  document.getElementById("saleClient").innerHTML =
    '<option value="">Cliente não identificado</option>' +
    db.clients.map(c => `
      <option value="${safe(c.id)}">${safe(c.name)}</option>
    `).join("");
}

document.getElementById("saleForm").addEventListener("submit", event => {
  event.preventDefault();

  const product = db.products.find(
    p => p.id === document.getElementById("saleProduct").value
  );

  const quantity = Number(document.getElementById("saleQuantity").value);

  if (!product || !Number.isInteger(quantity) || quantity <= 0) {
    notify("Selecione um produto e uma quantidade válida.");
    return;
  }

  if (product.stock < quantity) {
    notify("Estoque insuficiente para essa venda.");
    return;
  }

  const clientId = document.getElementById("saleClient").value;
  const client = db.clients.find(c => c.id === clientId);

  const sale = {
    id: id(),
    productId: product.id,
    productName: product.name,
    clientId: clientId,
    clientName: client ? client.name : "Não identificado",
    quantity,
    price: product.price,
    cost: product.cost * quantity,
    total: product.price * quantity,
    payment: document.getElementById("salePayment").value,
    date: todayISO()
  };

  db.sales.push(sale);
  product.stock -= quantity;

  db.movements.push({
    id: id(),
    productId: product.id,
    productName: product.name,
    type: "saida",
    quantity,
    date: todayISO(),
    reason: "Venda"
  });

  saveData();
  event.target.reset();
  document.getElementById("saleQuantity").value = 1;

  renderAll();
  notify("Venda registrada com sucesso!");
});

function renderSales() {
  document.getElementById("salesTable").innerHTML = makeTable(
    ["Data", "Produto", "Cliente", "Qtd.", "Pagamento", "Total", "Ação"],
    [...db.sales].reverse().map(s => `
      <tr>
        <td>${dateBR(s.date)}</td>
        <td>${safe(s.productName)}</td>
        <td>${safe(s.clientName)}</td>
        <td>${s.quantity}</td>
        <td>${safe(s.payment)}</td>
        <td>${money(s.total)}</td>
        <td>${deleteButton("sales", s.id)}</td>
      </tr>
    `)
  );
}

// ==========================================
// ESTOQUE
// ==========================================

document.getElementById("stockForm").addEventListener("submit", event => {
  event.preventDefault();

  const product = db.products.find(
    p => p.id === document.getElementById("stockProduct").value
  );

  const quantity = Number(document.getElementById("stockQuantity").value);
  const type = document.getElementById("stockType").value;

  if (!product || !Number.isInteger(quantity) || quantity <= 0) {
    notify("Informe um produto e uma quantidade válida.");
    return;
  }

  if (type === "saida" && quantity > product.stock) {
    notify("Não há estoque suficiente.");
    return;
  }

  product.stock += type === "entrada" ? quantity : -quantity;

  db.movements.push({
    id: id(),
    productId: product.id,
    productName: product.name,
    type,
    quantity,
    date: todayISO(),
    reason: "Movimentação manual"
  });

  saveData();
  event.target.reset();
  renderAll();
  notify("Estoque atualizado!");
});

function renderStock() {
  document.getElementById("stockTable").innerHTML = makeTable(
    ["Produto", "Quantidade", "Estoque mínimo", "Situação"],
    db.products.map(p => {
      const low = p.stock <= p.minimum;

      return `
        <tr>
          <td>${safe(p.name)}</td>
          <td>${p.stock}</td>
          <td>${p.minimum}</td>
          <td><span class="badge ${low ? "low" : ""}">
            ${low ? "Estoque baixo" : "Normal"}
          </span></td>
        </tr>
      `;
    })
  );
}

// ==========================================
// CLIENTES
// ==========================================

document.getElementById("clientForm").addEventListener("submit", event => {
  event.preventDefault();

  db.clients.push({
    id: id(),
    name: document.getElementById("clientName").value.trim(),
    phone: document.getElementById("clientPhone").value.trim(),
    email: document.getElementById("clientEmail").value.trim()
  });

  saveData();
  event.target.reset();
  renderAll();
  notify("Cliente cadastrado!");
});

function renderClients() {
  document.getElementById("clientsTable").innerHTML = makeTable(
    ["Nome", "Telefone", "E-mail", "Ação"],
    db.clients.map(c => `
      <tr>
        <td>${safe(c.name)}</td>
        <td>${safe(c.phone || "-")}</td>
        <td>${safe(c.email || "-")}</td>
        <td>${deleteButton("clients", c.id)}</td>
      </tr>
    `)
  );
}

// ==========================================
// FORNECEDORES
// ==========================================

document.getElementById("supplierForm").addEventListener("submit", event => {
  event.preventDefault();

  db.suppliers.push({
    id: id(),
    name: document.getElementById("supplierName").value.trim(),
    phone: document.getElementById("supplierPhone").value.trim(),
    product: document.getElementById("supplierProduct").value.trim()
  });

  saveData();
  event.target.reset();
  renderAll();
  notify("Fornecedor cadastrado!");
});

function renderSuppliers() {
  document.getElementById("suppliersTable").innerHTML = makeTable(
    ["Empresa", "Telefone", "Produto fornecido", "Ação"],
    db.suppliers.map(s => `
      <tr>
        <td>${safe(s.name)}</td>
        <td>${safe(s.phone || "-")}</td>
        <td>${safe(s.product || "-")}</td>
        <td>${deleteButton("suppliers", s.id)}</td>
      </tr>
    `)
  );
}

// ==========================================
// DESPESAS
// ==========================================

document.getElementById("expenseForm").addEventListener("submit", event => {
  event.preventDefault();

  const value = Number(document.getElementById("expenseValue").value);

  if (!Number.isFinite(value) || value <= 0) {
    notify("Informe um valor válido.");
    return;
  }

  db.expenses.push({
    id: id(),
    description: document.getElementById("expenseDescription").value.trim(),
    category: document.getElementById("expenseCategory").value,
    value,
    date: document.getElementById("expenseDate").value
  });

  saveData();
  event.target.reset();
  document.getElementById("expenseDate").value = todayISO();
  renderAll();
  notify("Despesa registrada!");
});

function renderExpenses() {
  document.getElementById("expensesTable").innerHTML = makeTable(
    ["Data", "Descrição", "Categoria", "Valor", "Ação"],
    [...db.expenses].reverse().map(e => `
      <tr>
        <td>${dateBR(e.date)}</td>
        <td>${safe(e.description)}</td>
        <td>${safe(e.category)}</td>
        <td>${money(e.value)}</td>
        <td>${deleteButton("expenses", e.id)}</td>
      </tr>
    `)
  );
}

// ==========================================
// FLUXO DE CAIXA
// ==========================================

function renderFinance() {
  const revenue = getRevenue();
  const costs = getCostOfSales();
  const expenses = getExpenses();

  document.getElementById("financeIncome").textContent = money(revenue);
  document.getElementById("financeExpenses").textContent = money(costs + expenses);
  document.getElementById("financeBalance").textContent =
    money(revenue - costs - expenses);

  const entries = [
    ...db.sales.map(s => ({
      date: s.date,
      description: "Venda: " + s.productName,
      type: "Entrada",
      value: s.total
    })),
    ...db.expenses.map(e => ({
      date: e.date,
      description: e.description,
      type: "Despesa",
      value: -e.value
    }))
  ].sort((a, b) => b.date.localeCompare(a.date));

  document.getElementById("cashTable").innerHTML = makeTable(
    ["Data", "Descrição", "Tipo", "Valor"],
    entries.map(e => `
      <tr>
        <td>${dateBR(e.date)}</td>
        <td>${safe(e.description)}</td>
        <td>${e.type}</td>
        <td>${money(e.value)}</td>
      </tr>
    `)
  );
}

// ==========================================
// CALCULADORA DE PRECIFICAÇÃO
// ==========================================

function calculatePrice() {
  const name = document.getElementById("calcName").value.trim();
  const materials = Number(document.getElementById("calcMaterials").value);
  const labor = Number(document.getElementById("calcLabor").value);
  const other = Number(document.getElementById("calcOther").value);
  const fee = Number(document.getElementById("calcFee").value);
  const margin = Number(document.getElementById("calcMargin").value);

  const values = [materials, labor, other, fee, margin];

  if (
    !name ||
    values.some(v => !Number.isFinite(v) || v < 0) ||
    fee >= 100 ||
    margin >= 100 ||
    materials + labor + other <= 0
  ) {
    notify("Preencha os campos corretamente.");
    return;
  }

  const cost = materials + labor + other;
  const price = cost / (1 - (fee + margin) / 100);
  const profit = price - cost - price * fee / 100;

  lastCalculation = {name, cost, price, profit};

  document.getElementById("calcResult").innerHTML = `
    <strong>RESULTADO DA PRECIFICAÇÃO</strong><br>
    Produto: ${safe(name)}<br>
    Custo total: ${money(cost)}<br>
    Preço recomendado: ${money(price)}<br>
    Taxas estimadas: ${money(price * fee / 100)}<br>
    Lucro estimado: ${money(profit)}<br>
    Margem sobre o preço: ${margin.toFixed(1)}%
    <br><br>
    <button class="gold-button" onclick="saveCalculatedProduct()">
      Cadastrar este produto
    </button>
  `;
}

function saveCalculatedProduct() {
  if (!lastCalculation) return;

  db.products.push({
    id: id(),
    name: lastCalculation.name,
    category: "Calculadora",
    cost: lastCalculation.cost,
    price: lastCalculation.price,
    stock: 0,
    minimum: 0
  });

  saveData();
  renderAll();
  notify("Produto adicionado ao catálogo!");
  lastCalculation = null;
}

// ==========================================
// METAS
// ==========================================

function saveGoal() {
  const value = Number(document.getElementById("goalValue").value);

  if (!Number.isFinite(value) || value <= 0) {
    notify("Informe uma meta válida.");
    return;
  }

  db.goal = value;
  saveData();
  renderGoal();
  notify("Meta salva com sucesso!");
}

function renderGoal() {
  document.getElementById("goalValue").value = db.goal || "";

  const revenue = getMonthlySales();
  const percent = db.goal > 0 ? revenue / db.goal * 100 : 0;
  const capped = Math.min(percent, 100);

  document.getElementById("goalPercent").textContent =
    percent.toFixed(1) + "%";

  document.getElementById("goalProgress").style.width = capped + "%";

  document.getElementById("goalMessage").textContent = db.goal
    ? `Você faturou ${money(revenue)} de ${money(db.goal)} neste mês. Faltam ${money(Math.max(0, db.goal - revenue))} para alcançar a meta.`
    : "Defina sua meta para acompanhar seu crescimento.";
}

// ==========================================
// RELATÓRIOS
// ==========================================

function renderReport() {
  document.getElementById("reportContent").innerHTML = `
    <div class="quick-stat"><span>Faturamento total</span><strong>${money(getRevenue())}</strong></div>
    <div class="quick-stat"><span>Custo dos produtos vendidos</span><strong>${money(getCostOfSales())}</strong></div>
    <div class="quick-stat"><span>Despesas operacionais</span><strong>${money(getExpenses())}</strong></div>
    <div class="quick-stat"><span>Lucro estimado</span><strong>${money(getProfit())}</strong></div>
    <div class="quick-stat"><span>Quantidade de vendas</span><strong>${db.sales.length}</strong></div>
    <div class="quick-stat"><span>Ticket médio</span><strong>${money(db.sales.length ? getRevenue() / db.sales.length : 0)}</strong></div>
    <div class="quick-stat"><span>Produtos cadastrados</span><strong>${db.products.length}</strong></div>
    <div class="quick-stat"><span>Clientes cadastrados</span><strong>${db.clients.length}</strong></div>
  `;
}

function exportReport() {
  const rows = [
    ["Data", "Descrição", "Tipo", "Valor"],
    ...db.sales.map(s => [s.date, s.productName, "Venda", s.total]),
    ...db.expenses.map(e => [e.date, e.description, "Despesa", -e.value])
  ];

  const csv = "\uFEFF" + rows.map(row =>
    row.map(value =>
      '"' + String(value).replace(/"/g, '""') + '"'
    ).join(";")
  ).join("\n");

  downloadFile(csv, "relatorio-produz-certo.csv", "text/csv;charset=utf-8");
  notify("Relatório exportado!");
}

// ==========================================
// CONFIGURAÇÕES
// ==========================================

function fillSettings() {
  document.getElementById("businessName").value = db.business.name;
  document.getElementById("businessSegment").value = db.business.segment;
}

document.getElementById("settingsForm").addEventListener("submit", event => {
  event.preventDefault();

  db.business.name = document.getElementById("businessName").value.trim();
  db.business.segment = document.getElementById("businessSegment").value;

  saveData();
  renderAll();
  notify("Configurações salvas!");
});

function backupData() {
  const content = JSON.stringify(db, null, 2);
  downloadFile(content, "backup-produz-certo.json", "application/json");
  notify("Backup preparado!");
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = filename;
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function clearData() {
  if (!confirm("Tem certeza? Todos os registros locais serão apagados. Faça um backup antes.")) return;

  db = structuredClone(defaultData);
  saveData();
  renderAll();
  fillSettings();
  notify("Dados locais apagados.");
}

// ==========================================
// EXCLUSÃO DE REGISTROS
// ==========================================

function removeRecord(type, recordId) {
  const allowed = [
    "products", "clients", "suppliers", "sales", "expenses"
  ];

  if (!allowed.includes(type)) return;

  if (!confirm("Deseja realmente excluir este registro?")) return;

  if (type === "sales") {
    const sale = db.sales.find(s => s.id === recordId);

    if (sale) {
      const product = db.products.find(p => p.id === sale.productId);

      // A exclusão de uma venda devolve os itens ao estoque.
      if (product) product.stock += sale.quantity;

      db.movements = db.movements.filter(m =>
        !(m.reason === "Venda" && m.productId === sale.productId &&
          m.date === sale.date)
      );
    }
  }

  db[type] = db[type].filter(item => item.id !== recordId);

  saveData();
  renderAll();
  notify("Registro excluído.");
}

// ==========================================
// ATUALIZAÇÃO GERAL
// ==========================================

function renderAll() {
  document.getElementById("profileName").textContent =
    db.business.name || "Meu negócio";

  renderDashboard();
  renderProducts();
  renderSales();
  renderStock();
  renderClients();
  renderSuppliers();
  renderExpenses();
  renderFinance();
  updateSelects();
  renderGoal();
  renderReport();
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================

function initialize() {
  document.getElementById("today").textContent =
    new Date().toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric"
    });

  document.getElementById("expenseDate").value = todayISO();

  fillSettings();
  renderAll();
}

initialize();