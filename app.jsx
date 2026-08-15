import React, { useState, useCallback, useEffect } from "react";
import ReactDOM from "react-dom/client";
import { Plus, Trash2, Package, ClipboardList, Layers, Calculator, Wallet } from "lucide-react";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}
function brl(n) {
  const v = Number(n);
  if (Number.isNaN(v)) return "R$ 0,00";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function EmptyState({ text }) {
  return (
    <div style={{ padding: "24px 12px", textAlign: "center", color: "#8A8478", fontSize: 13 }}>
      {text}
    </div>
  );
}

// As 4 abas compartilham o mesmo estado (data = graficaOp) e se
// referenciam por id: Insumos → usados na ficha de custo de um Produto
// (Preços e Custos) → Produto tem preço final → Pedidos puxam esse
// preço automaticamente ao adicionar um item.

const OP_SUBTABS = [
  { key: "insumos", label: "Insumos", icon: Package },
  { key: "custos", label: "Preços e Custos", icon: Calculator },
  { key: "produtos", label: "Produtos", icon: Layers },
  { key: "pedidos", label: "Pedidos", icon: ClipboardList },
  { key: "caixa", label: "Caixa", icon: Wallet },
];

function custoUnitario(insumo) {
  const qtd = Number(insumo.quantidadeAdquirida) || 0;
  const valor = Number(insumo.valorPago) || 0;
  if (qtd <= 0) return 0;
  return valor / qtd;
}

function GraficaOperacao({ data, onChange, color, onCriarPedido }) {
  const [sub, setSub] = useState("insumos");

  function update(key, value) {
    onChange({ ...data, [key]: value });
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 4, marginBottom: 18, overflowX: "auto" }}>
        {OP_SUBTABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setSub(t.key)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              border: `1.5px solid ${sub === t.key ? color : "#E0DACB"}`,
              background: sub === t.key ? `${color}18` : "#fff",
              color: sub === t.key ? color : "#8A8478",
              fontSize: 12,
              fontWeight: 700,
              padding: "6px 10px",
              borderRadius: 8,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {sub === "insumos" && (
        <InsumosTab
          items={data.insumos}
          onChangeInsumos={(l, gastoDelta = 0) =>
            onChange({ ...data, insumos: l, totalGastoInsumos: (Number(data.totalGastoInsumos) || 0) + gastoDelta })
          }
          color={color}
        />
      )}
      {sub === "custos" && (
        <CustosTab
          custos={data.custos}
          insumos={data.insumos}
          produtos={data.produtos}
          margemPadrao={data.margemPadrao ?? 50}
          onChangeMargemPadrao={(m) => update("margemPadrao", m)}
          onChangeCustos={(c) => update("custos", c)}
          onChangeProdutos={(p) => update("produtos", p)}
          color={color}
        />
      )}
      {sub === "produtos" && (
        <ProdutosTab items={data.produtos} onChange={(l) => update("produtos", l)} color={color} />
      )}
      {sub === "pedidos" && (
        <PedidosTab
          items={data.pedidos}
          produtos={data.produtos}
          onChange={(l) => update("pedidos", l)}
          color={color}
          onCriarPedido={onCriarPedido}
        />
      )}
      {sub === "caixa" && (
        <CaixaTab
          pedidos={data.pedidos}
          totalGastoInsumos={Number(data.totalGastoInsumos) || 0}
          caixaTutoria={data.caixaTutoria || []}
          onChangeCaixaTutoria={(l) => update("caixaTutoria", l)}
          color={color}
        />
      )}
    </div>
  );
}

// ---------------- Insumos ----------------

function InsumosTab({ items, onChangeInsumos, color }) {
  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState("");
  const [quantidadeAdquirida, setQuantidadeAdquirida] = useState("");
  const [valorPago, setValorPago] = useState("");
  const [minimo, setMinimo] = useState("");
  const [jaTinha, setJaTinha] = useState(false);
  const [compraAberta, setCompraAberta] = useState(null);
  const [compraQtd, setCompraQtd] = useState("");
  const [compraValor, setCompraValor] = useState("");
  const [compraJaTinha, setCompraJaTinha] = useState(false);

  function add() {
    if (!nome.trim()) return;
    const qtd = Number(quantidadeAdquirida) || 0;
    const valor = Number(valorPago) || 0;
    const novaLista = [
      ...items,
      {
        id: uid(),
        nome: nome.trim(),
        unidade: unidade.trim() || "un",
        quantidadeAdquirida: qtd,
        valorPago: valor,
        estoque: qtd,
        minimo: Number(minimo) || 0,
      },
    ];
    onChangeInsumos(novaLista, jaTinha ? 0 : valor);
    setNome("");
    setUnidade("");
    setQuantidadeAdquirida("");
    setValorPago("");
    setMinimo("");
    setJaTinha(false);
  }
  function remove(id) {
    onChangeInsumos(items.filter((i) => i.id !== id));
  }
  function ajustarEstoque(id, delta) {
    onChangeInsumos(items.map((i) => (i.id === id ? { ...i, estoque: Math.max(0, (Number(i.estoque) || 0) + delta) } : i)));
  }
  function registrarCompra(id) {
    const qtd = Number(compraQtd);
    const valor = Number(compraValor);
    if (!qtd || qtd <= 0 || valor < 0) return;
    const novaLista = items.map((i) =>
      i.id === id
        ? { ...i, quantidadeAdquirida: qtd, valorPago: valor, estoque: (Number(i.estoque) || 0) + qtd }
        : i
    );
    onChangeInsumos(novaLista, compraJaTinha ? 0 : valor);
    setCompraAberta(null);
    setCompraQtd("");
    setCompraValor("");
    setCompraJaTinha(false);
  }

  const baixos = items.filter((i) => (Number(i.estoque) || 0) <= (Number(i.minimo) || 0) && (Number(i.minimo) || 0) > 0);

  return (
    <div>
      <div style={{ fontSize: 12, color: "#8A8478", marginBottom: 14, lineHeight: 1.5 }}>
        O valor unitário é calculado automaticamente (valor pago ÷ quantidade adquirida) e é usado em "Preços e Custos" pra montar o custo dos produtos.
      </div>

      {baixos.length > 0 && (
        <div style={{ marginBottom: 14, padding: "10px 12px", background: "#FBE9E7", border: "1px solid #B23A2E", borderRadius: 8, fontSize: 12, color: "#7A2419" }}>
          <strong>Estoque baixo:</strong> {baixos.map((b) => b.nome).join(", ")}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState text="Nenhum insumo cadastrado ainda." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 12 }}>
          {items.map((i) => {
            const baixo = (Number(i.estoque) || 0) <= (Number(i.minimo) || 0) && (Number(i.minimo) || 0) > 0;
            const unit = custoUnitario(i);
            const compraOpen = compraAberta === i.id;
            return (
              <div key={i.id} style={{ padding: "8px 4px", borderBottom: "1px solid #EDE7D9" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14 }}>{i.nome}</div>
                    <div style={{ fontSize: 11, color: baixo ? "#B23A2E" : "#8A8478", marginTop: 2, fontWeight: baixo ? 700 : 400 }}>
                      {i.estoque} {i.unidade} em estoque {i.minimo > 0 ? `· mínimo ${i.minimo} ${i.unidade}` : ""}
                    </div>
                    <div style={{ fontSize: 12, color: "#3D392F", marginTop: 2, fontWeight: 700 }}>
                      {brl(unit)} <span style={{ fontWeight: 400, color: "#8A8478" }}>por {i.unidade}</span>
                    </div>
                  </div>
                  <button onClick={() => ajustarEstoque(i.id, -1)} style={stepBtnStyle}>
                    −
                  </button>
                  <button onClick={() => ajustarEstoque(i.id, 1)} style={stepBtnStyle}>
                    +
                  </button>
                  <button onClick={() => remove(i.id)} style={iconBtnStyle}>
                    <Trash2 size={15} color="#B23A2E" />
                  </button>
                </div>

                <button
                  onClick={() => setCompraAberta(compraOpen ? null : i.id)}
                  style={{ border: "none", background: "none", color: color, fontSize: 11, fontWeight: 700, cursor: "pointer", padding: "6px 0 0", textAlign: "left" }}
                >
                  {compraOpen ? "Cancelar" : "+ Registrar nova compra"}
                </button>

                {compraOpen && (
                  <div style={{ marginTop: 6, padding: 10, background: "#FFFDF8", border: "1px solid #E0DACB", borderRadius: 8 }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        placeholder={`Quantidade (${i.unidade})`}
                        type="number"
                        value={compraQtd}
                        onChange={(e) => setCompraQtd(e.target.value)}
                        style={inputStyle}
                      />
                      <input
                        placeholder="Valor pago (R$)"
                        type="number"
                        step="0.01"
                        value={compraValor}
                        onChange={(e) => setCompraValor(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    {compraQtd && compraValor && Number(compraQtd) > 0 && (
                      <div style={{ fontSize: 11, color: "#8A8478", marginTop: 6 }}>
                        Novo valor unitário: {brl(Number(compraValor) / Number(compraQtd))} por {i.unidade}
                      </div>
                    )}
                    <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 11, color: "#5B564C", cursor: "pointer" }}>
                      <input type="checkbox" checked={compraJaTinha} onChange={(e) => setCompraJaTinha(e.target.checked)} />
                      Já tinha esse insumo (não descontar do Caixa)
                    </label>
                    <button onClick={() => registrarCompra(i.id)} style={{ ...addBtnStyle(color), marginTop: 8 }}>
                      <Plus size={14} /> Confirmar compra
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 12, background: "#FFFDF8" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#5B564C", marginBottom: 6 }}>Novo insumo</div>
        <input placeholder="Nome (ex: papel couché 300g)" value={nome} onChange={(e) => setNome(e.target.value)} style={inputStyle} />
        <input placeholder="Unidade de compra (ex: folha, kg, un)" value={unidade} onChange={(e) => setUnidade(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input placeholder="Quantidade adquirida" type="number" value={quantidadeAdquirida} onChange={(e) => setQuantidadeAdquirida(e.target.value)} style={inputStyle} />
          <input placeholder="Valor total pago (R$)" type="number" step="0.01" value={valorPago} onChange={(e) => setValorPago(e.target.value)} style={inputStyle} />
        </div>
        {quantidadeAdquirida && valorPago && Number(quantidadeAdquirida) > 0 && (
          <div style={{ fontSize: 11, color: "#8A8478", marginTop: 6 }}>
            Valor unitário: {brl(Number(valorPago) / Number(quantidadeAdquirida))} por {unidade || "un"}
          </div>
        )}
        <input placeholder="Estoque mínimo (avisa quando chegar aqui)" type="number" value={minimo} onChange={(e) => setMinimo(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />
        <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 11, color: "#5B564C", cursor: "pointer" }}>
          <input type="checkbox" checked={jaTinha} onChange={(e) => setJaTinha(e.target.checked)} />
          Já tinha esse insumo em estoque (não descontar do Caixa)
        </label>
        <button onClick={add} style={{ ...addBtnStyle(color), marginTop: 10 }}>
          <Plus size={14} /> Adicionar insumo
        </button>
      </div>
    </div>
  );
}

// ---------------- Preços e Custos ----------------

function CustosTab({ custos, insumos, produtos, margemPadrao, onChangeMargemPadrao, onChangeCustos, onChangeProdutos, color }) {
  const [produtoId, setProdutoId] = useState(produtos[0]?.id || "");
  const [insumoSelecionado, setInsumoSelecionado] = useState(insumos[0]?.id || "");
  const [quantidadeUsada, setQuantidadeUsada] = useState("");

  const ficha = (produtoId && custos[produtoId]) || { itens: [], outrosCustos: 0, margemDesejada: null, precoVenda: null, precoManual: false };
  const produtoAtual = produtos.find((p) => p.id === produtoId);

  function salvarFicha(next) {
    onChangeCustos({ ...custos, [produtoId]: next });
  }

  function adicionarItem() {
    if (!insumoSelecionado || !quantidadeUsada || Number(quantidadeUsada) <= 0) return;
    const jaTem = ficha.itens.find((it) => it.insumoId === insumoSelecionado);
    const novosItens = jaTem
      ? ficha.itens.map((it) => (it.insumoId === insumoSelecionado ? { ...it, quantidade: Number(quantidadeUsada) } : it))
      : [...ficha.itens, { insumoId: insumoSelecionado, quantidade: Number(quantidadeUsada) }];
    salvarFicha({ ...ficha, itens: novosItens });
    setQuantidadeUsada("");
  }
  function removerItem(insumoId) {
    salvarFicha({ ...ficha, itens: ficha.itens.filter((it) => it.insumoId !== insumoId) });
  }
  function atualizarOutrosCustos(v) {
    salvarFicha({ ...ficha, outrosCustos: Number(v) || 0 });
  }
  function atualizarMargemDesejada(v) {
    salvarFicha({ ...ficha, margemDesejada: v === "" ? null : Number(v) });
  }
  function atualizarPrecoManual(v) {
    salvarFicha({ ...ficha, precoVenda: v === "" ? null : Number(v), precoManual: true });
  }
  function voltarParaSugestao() {
    salvarFicha({ ...ficha, precoVenda: null, precoManual: false });
  }

  function aplicarPrecoAoProduto(valor) {
    if (!produtoId) return;
    onChangeProdutos(produtos.map((p) => (p.id === produtoId ? { ...p, precoVenda: Number(valor) || 0 } : p)));
  }

  const linhasCusto = ficha.itens.map((it) => {
    const insumo = insumos.find((i) => i.id === it.insumoId);
    const valorUnit = insumo ? custoUnitario(insumo) : 0;
    return {
      ...it,
      nome: insumo ? insumo.nome : "(insumo removido)",
      unidade: insumo ? insumo.unidade : "",
      valorUnit,
      custo: valorUnit * it.quantidade,
    };
  });
  const custoInsumos = linhasCusto.reduce((s, l) => s + l.custo, 0);
  const custoTotal = custoInsumos + (Number(ficha.outrosCustos) || 0);

  const margemUsada = ficha.margemDesejada !== null && ficha.margemDesejada !== undefined ? ficha.margemDesejada : margemPadrao;
  const precoSugerido = custoTotal * (1 + margemUsada / 100);
  const usandoSugestao = !ficha.precoManual;
  const precoFinal = usandoSugestao ? precoSugerido : Number(ficha.precoVenda) || 0;
  const lucroReal = precoFinal - custoTotal;
  const margemReal = precoFinal > 0 ? (lucroReal / precoFinal) * 100 : 0;

  if (produtos.length === 0) {
    return <EmptyState text='Cadastre um produto na aba "Produtos" primeiro pra montar a ficha de custo dele aqui.' />;
  }

  return (
    <div>
      <div style={{ fontSize: 12, color: "#8A8478", marginBottom: 10, lineHeight: 1.5 }}>
        Monte o custo do produto a partir dos insumos usados. O sistema sugere um preço de venda pela margem — você decide se usa ou ajusta.
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: "8px 10px",
          background: "#F0EBDE",
          borderRadius: 8,
          marginBottom: 14,
        }}
      >
        <span style={{ fontSize: 12, color: "#5B564C" }}>Margem padrão para sugestão</span>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <input
            type="number"
            step="1"
            value={margemPadrao}
            onChange={(e) => onChangeMargemPadrao(Number(e.target.value) || 0)}
            style={{ ...inputStyle, width: 64, padding: "5px 8px" }}
          />
          <span style={{ fontSize: 12, color: "#5B564C" }}>%</span>
        </div>
      </div>

      <select value={produtoId} onChange={(e) => setProdutoId(e.target.value)} style={{ ...inputStyle, marginBottom: 14, fontWeight: 700 }}>
        {produtos.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>

      <div style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "#8A8478", marginBottom: 8, fontFamily: "ui-monospace, monospace" }}>
        Insumos usados
      </div>

      {linhasCusto.length === 0 ? (
        <EmptyState text="Nenhum insumo adicionado a este produto ainda." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 10 }}>
          {linhasCusto.map((l) => (
            <div key={l.insumoId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 4px", borderBottom: "1px solid #EDE7D9" }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13 }}>{l.nome}</div>
                <div style={{ fontSize: 11, color: "#8A8478" }}>
                  {l.quantidade} {l.unidade} × {brl(l.valorUnit)}
                </div>
              </div>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{brl(l.custo)}</span>
              <button onClick={() => removerItem(l.insumoId)} style={iconBtnStyle}>
                <Trash2 size={14} color="#B23A2E" />
              </button>
            </div>
          ))}
        </div>
      )}

      {insumos.length === 0 ? (
        <div style={{ fontSize: 12, color: "#8A8478", marginBottom: 14 }}>Cadastre insumos na aba "Insumos" pra poder usá-los aqui.</div>
      ) : (
        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          <select value={insumoSelecionado} onChange={(e) => setInsumoSelecionado(e.target.value)} style={{ ...inputStyle, flex: 2 }}>
            {insumos.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
          <input
            placeholder="Qtd usada"
            type="number"
            value={quantidadeUsada}
            onChange={(e) => setQuantidadeUsada(e.target.value)}
            style={{ ...inputStyle, flex: 1 }}
          />
          <button onClick={adicionarItem} style={{ ...addBtnStyle(color), padding: "8px 10px" }}>
            <Plus size={14} />
          </button>
        </div>
      )}

      <div style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 14, background: "#FFFDF8" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
          <span style={{ color: "#5B564C" }}>Custo dos insumos</span>
          <span>{brl(custoInsumos)}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, marginBottom: 8, gap: 8 }}>
          <span style={{ color: "#5B564C" }}>Outros custos (opcional)</span>
          <input
            type="number"
            step="0.01"
            value={ficha.outrosCustos || ""}
            onChange={(e) => atualizarOutrosCustos(e.target.value)}
            style={{ ...inputStyle, width: 100 }}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700, paddingTop: 8, borderTop: "1px solid #E0DACB" }}>
          <span>Custo total</span>
          <span>{brl(custoTotal)}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, marginTop: 14, gap: 8 }}>
          <span style={{ color: "#5B564C" }}>
            Margem desejada
            <span style={{ display: "block", fontSize: 10, color: "#8A8478" }}>
              {ficha.margemDesejada === null || ficha.margemDesejada === undefined ? "usando a padrão" : "definida pra este produto"}
            </span>
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <input
              type="number"
              step="1"
              placeholder={String(margemPadrao)}
              value={ficha.margemDesejada ?? ""}
              onChange={(e) => atualizarMargemDesejada(e.target.value)}
              style={{ ...inputStyle, width: 64, padding: "5px 8px" }}
            />
            <span style={{ fontSize: 12, color: "#5B564C" }}>%</span>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 12, color: "#5B564C" }}>
          <span>Preço de venda sugerido</span>
          <span style={{ fontWeight: 700, color: "#3D392F" }}>{brl(precoSugerido)}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, marginTop: 10, gap: 8 }}>
          <span style={{ color: "#5B564C", fontWeight: 700 }}>Preço de venda final</span>
          <input
            type="number"
            step="0.01"
            value={usandoSugestao ? precoSugerido.toFixed(2) : ficha.precoVenda ?? ""}
            onChange={(e) => atualizarPrecoManual(e.target.value)}
            style={{ ...inputStyle, width: 100, fontWeight: 700, borderColor: usandoSugestao ? "#E0DACB" : color }}
          />
        </div>
        {!usandoSugestao && (
          <button
            onClick={voltarParaSugestao}
            style={{ border: "none", background: "none", color, fontSize: 11, fontWeight: 700, cursor: "pointer", padding: "4px 0 0", textAlign: "right", display: "block", marginLeft: "auto" }}
          >
            usar sugestão ({brl(precoSugerido)})
          </button>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginTop: 14, paddingTop: 10, borderTop: "1px solid #E0DACB" }}>
          <span>Lucro real</span>
          <span style={{ fontWeight: 700, color: lucroReal >= 0 ? "#6B8F71" : "#B23A2E" }}>{brl(lucroReal)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginTop: 4 }}>
          <span>Margem real</span>
          <span style={{ fontWeight: 700, color: lucroReal >= 0 ? "#6B8F71" : "#B23A2E" }}>{margemReal.toFixed(1)}%</span>
        </div>

        <button onClick={() => aplicarPrecoAoProduto(precoFinal)} style={{ ...addBtnStyle(color), marginTop: 14, width: "100%", justifyContent: "center" }}>
          Usar {brl(precoFinal)} como preço final do produto
        </button>
        {produtoAtual && Number(produtoAtual.precoVenda) === precoFinal && precoFinal > 0 && (
          <div style={{ fontSize: 11, color: "#6B8F71", marginTop: 6, textAlign: "center" }}>
            Este é o preço atual cadastrado em "Produtos".
          </div>
        )}
      </div>
    </div>
  );
}


// ---------------- Produtos ----------------

function ProdutosTab({ items, onChange, color }) {
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState("");
  const [precoVenda, setPrecoVenda] = useState("");
  const [passos, setPassos] = useState("");
  const [aberto, setAberto] = useState(null);

  function add() {
    if (!nome.trim()) return;
    const listaPassos = passos
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);
    onChange([
      ...items,
      { id: uid(), nome: nome.trim(), categoria: categoria.trim(), precoVenda: Number(precoVenda) || 0, passos: listaPassos },
    ]);
    setNome("");
    setCategoria("");
    setPrecoVenda("");
    setPassos("");
  }
  function remove(id) {
    onChange(items.filter((i) => i.id !== id));
  }
  function editarPreco(id, valor) {
    onChange(items.map((i) => (i.id === id ? { ...i, precoVenda: Number(valor) || 0 } : i)));
  }

  return (
    <div>
      {items.length === 0 ? (
        <EmptyState text="Nenhum produto cadastrado ainda." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          {items.map((p) => {
            const isAberto = aberto === p.id;
            return (
              <div key={p.id} style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 12, background: "#fff" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <button
                    onClick={() => setAberto(isAberto ? null : p.id)}
                    style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", cursor: "pointer", padding: 0, flex: 1, textAlign: "left" }}
                  >
                    {isAberto ? <ChevronUp size={15} color="#8A8478" /> : <ChevronDown size={15} color="#8A8478" />}
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{p.nome}</div>
                      <div style={{ fontSize: 11, color: "#8A8478" }}>{p.categoria ? `${p.categoria} · ` : ""}{brl(p.precoVenda)}</div>
                    </div>
                  </button>
                  <button onClick={() => remove(p.id)} style={iconBtnStyle}>
                    <Trash2 size={15} color="#B23A2E" />
                  </button>
                </div>
                {isAberto && (
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #EDE7D9" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                      <span style={{ fontSize: 12, color: "#5B564C" }}>Preço final de venda</span>
                      <input
                        type="number"
                        step="0.01"
                        defaultValue={p.precoVenda || ""}
                        onBlur={(e) => editarPreco(p.id, e.target.value)}
                        style={{ ...inputStyle, width: 100 }}
                      />
                    </div>
                    {p.passos.length === 0 ? (
                      <div style={{ fontSize: 12, color: "#8A8478" }}>Sem passo a passo salvo.</div>
                    ) : (
                      <ol style={{ margin: 0, paddingLeft: 18 }}>
                        {p.passos.map((s, idx) => (
                          <li key={idx} style={{ fontSize: 13, color: "#3D392F", marginBottom: 5 }}>
                            {s}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 12, background: "#FFFDF8" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#5B564C", marginBottom: 6 }}>Novo produto</div>
        <input placeholder="Nome do produto" value={nome} onChange={(e) => setNome(e.target.value)} style={inputStyle} />
        <input placeholder="Categoria (opcional, ex: Apostilas)" value={categoria} onChange={(e) => setCategoria(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />
        <input
          placeholder="Preço de venda (R$) — ou defina depois em Preços e Custos"
          type="number"
          step="0.01"
          value={precoVenda}
          onChange={(e) => setPrecoVenda(e.target.value)}
          style={{ ...inputStyle, marginTop: 8 }}
        />
        <textarea
          placeholder={"Passo a passo — um passo por linha\nex:\nCortar papel no tamanho X\nDobrar ao meio\nColar as bordas"}
          value={passos}
          onChange={(e) => setPassos(e.target.value)}
          rows={4}
          style={{ ...inputStyle, marginTop: 8, resize: "vertical" }}
        />
        <button onClick={add} style={{ ...addBtnStyle(color), marginTop: 10 }}>
          <Plus size={14} /> Adicionar produto
        </button>
      </div>
    </div>
  );
}

// ---------------- Pedidos ----------------

const STATUS_PEDIDO = [
  { key: "recebido", label: "Recebido", color: "#B7AF9E" },
  { key: "produzindo", label: "Em produção", color: "#3B6EA5" },
  { key: "produzido", label: "Produzido", color: "#6B8F71" },
  { key: "entregue", label: "Entregue", color: "#8A8478" },
];

const STATUS_PAGAMENTO = [
  { key: "a_receber", label: "A receber", color: "#C98A2C" },
  { key: "pago", label: "Pago", color: "#6B8F71" },
];

function PedidosTab({ items, produtos, onChange, color, onCriarPedido }) {
  const [cliente, setCliente] = useState("");
  const [prazo, setPrazo] = useState("");
  const [itensNovoPedido, setItensNovoPedido] = useState([]);
  const [produtoSelecionado, setProdutoSelecionado] = useState(produtos[0]?.id || "");
  const [quantidadeSelecionada, setQuantidadeSelecionada] = useState("1");

  function totalDoPedido(pedido) {
    return pedido.itens.reduce((s, it) => s + it.quantidade * it.valorUnitario, 0);
  }

  function adicionarItemAoNovoPedido() {
    const produto = produtos.find((p) => p.id === produtoSelecionado);
    const qtd = Number(quantidadeSelecionada);
    if (!produto || !qtd || qtd <= 0) return;
    setItensNovoPedido([
      ...itensNovoPedido.filter((it) => it.produtoId !== produto.id),
      { produtoId: produto.id, nome: produto.nome, quantidade: qtd, valorUnitario: Number(produto.precoVenda) || 0 },
    ]);
    setQuantidadeSelecionada("1");
  }
  function removerItemDoNovoPedido(produtoId) {
    setItensNovoPedido(itensNovoPedido.filter((it) => it.produtoId !== produtoId));
  }
  function criarPedido() {
    if (!cliente.trim() || itensNovoPedido.length === 0) return;
    onCriarPedido({ cliente, prazo, itens: itensNovoPedido });
    setCliente("");
    setPrazo("");
    setItensNovoPedido([]);
  }
  function remove(id) {
    onChange(items.filter((i) => i.id !== id));
  }
  function setStatus(id, status) {
    onChange(items.map((i) => (i.id === id ? { ...i, status } : i)));
  }
  function setPagamento(id, pagamento) {
    onChange(items.map((i) => (i.id === id ? { ...i, pagamento } : i)));
  }
  function removerItemDePedido(pedidoId, produtoId) {
    onChange(
      items.map((p) => (p.id === pedidoId ? { ...p, itens: p.itens.filter((it) => it.produtoId !== produtoId) } : p))
    );
  }

  const ordenados = items.slice().sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999"));
  const totalNovoPedido = itensNovoPedido.reduce((s, it) => s + it.quantidade * it.valorUnitario, 0);

  return (
    <div>
      {produtos.length === 0 && (
        <div style={{ marginBottom: 14, padding: "10px 12px", background: "#FFF6E5", border: "1px solid #C98A2C", borderRadius: 8, fontSize: 12, color: "#7A5A19" }}>
          Cadastre produtos na aba "Produtos" primeiro pra poder montar pedidos.
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState text="Nenhum pedido cadastrado ainda." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          {ordenados.map((p) => (
            <div key={p.id} style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 12, background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{p.cliente}</div>
                  <div style={{ fontSize: 11, color: "#8A8478", marginTop: 2 }}>
                    {p.prazo ? `Prazo: ${new Date(p.prazo + "T00:00:00").toLocaleDateString("pt-BR")}` : "Sem prazo definido"}
                  </div>
                </div>
                <button onClick={() => remove(p.id)} style={iconBtnStyle}>
                  <Trash2 size={15} color="#B23A2E" />
                </button>
              </div>

              <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #EDE7D9" }}>
                {p.itens.map((it) => (
                  <div key={it.produtoId} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "3px 0" }}>
                    <span style={{ flex: 1 }}>
                      {it.quantidade} × {it.nome}
                    </span>
                    <span style={{ fontWeight: 700 }}>{brl(it.quantidade * it.valorUnitario)}</span>
                    <button onClick={() => removerItemDePedido(p.id, it.produtoId)} style={{ ...iconBtnStyle, padding: 2 }}>
                      <Trash2 size={12} color="#B23A2E" />
                    </button>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700, marginTop: 6, paddingTop: 6, borderTop: "1px solid #EDE7D9" }}>
                  <span>Total do pedido</span>
                  <span>{brl(totalDoPedido(p))}</span>
                </div>
              </div>

              <div style={{ fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", color: "#8A8478", marginTop: 10, fontFamily: "ui-monospace, monospace" }}>
                Produção
              </div>
              <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                {STATUS_PEDIDO.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setStatus(p.id, s.key)}
                    style={{
                      border: `1.5px solid ${p.status === s.key ? s.color : "#E0DACB"}`,
                      background: p.status === s.key ? `${s.color}18` : "#fff",
                      color: p.status === s.key ? s.color : "#8A8478",
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "4px 9px",
                      borderRadius: 6,
                      cursor: "pointer",
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div style={{ fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", color: "#8A8478", marginTop: 10, fontFamily: "ui-monospace, monospace" }}>
                Pagamento
              </div>
              <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                {STATUS_PAGAMENTO.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setPagamento(p.id, s.key)}
                    style={{
                      border: `1.5px solid ${(p.pagamento || "a_receber") === s.key ? s.color : "#E0DACB"}`,
                      background: (p.pagamento || "a_receber") === s.key ? `${s.color}18` : "#fff",
                      color: (p.pagamento || "a_receber") === s.key ? s.color : "#8A8478",
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "4px 9px",
                      borderRadius: 6,
                      cursor: "pointer",
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              {(p.pagamento || "a_receber") === "pago" ? (
                <div style={{ fontSize: 11, color: "#6B8F71", marginTop: 6 }}>✓ Somado ao Caixa da Gráfica</div>
              ) : (
                <div style={{ fontSize: 11, color: "#8A8478", marginTop: 6 }}>Só entra no Caixa quando marcado como Pago</div>
              )}

              <div style={{ fontSize: 11, color: "#6B8F71", fontWeight: 700, marginTop: 8 }}>
                ✓ Tarefas de produção na Rotina da Gráfica
              </div>
            </div>
          ))}
        </div>
      )}

      {produtos.length > 0 && (
        <div style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 12, background: "#FFFDF8" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#5B564C", marginBottom: 6 }}>Novo pedido</div>
          <input placeholder="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} style={inputStyle} />
          <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />

          {itensNovoPedido.length > 0 && (
            <div style={{ marginTop: 10 }}>
              {itensNovoPedido.map((it) => (
                <div key={it.produtoId} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "3px 0" }}>
                  <span style={{ flex: 1 }}>
                    {it.quantidade} × {it.nome}
                  </span>
                  <span style={{ fontWeight: 700 }}>{brl(it.quantidade * it.valorUnitario)}</span>
                  <button onClick={() => removerItemDoNovoPedido(it.produtoId)} style={{ ...iconBtnStyle, padding: 2 }}>
                    <Trash2 size={12} color="#B23A2E" />
                  </button>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, marginTop: 4, paddingTop: 4, borderTop: "1px solid #EDE7D9" }}>
                <span>Total</span>
                <span>{brl(totalNovoPedido)}</span>
              </div>
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <select value={produtoSelecionado} onChange={(e) => setProdutoSelecionado(e.target.value)} style={{ ...inputStyle, flex: 2 }}>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} — {brl(p.precoVenda)}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={quantidadeSelecionada}
              onChange={(e) => setQuantidadeSelecionada(e.target.value)}
              style={{ ...inputStyle, flex: 1 }}
            />
            <button onClick={adicionarItemAoNovoPedido} style={{ ...addBtnStyle(color), padding: "8px 10px" }}>
              <Plus size={14} />
            </button>
          </div>

          <button onClick={criarPedido} style={{ ...addBtnStyle(color), marginTop: 10, width: "100%", justifyContent: "center" }}>
            Criar pedido
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------- Caixa ----------------
// Dois caixas independentes: Tutoria (só entradas, lançadas à mão) e Gráfica
// (entradas = soma dos pedidos, saídas = total gasto em insumos). Não se
// misturam nos dados — só somam na visão consolidada do topo.

function CaixaTab({ pedidos, totalGastoInsumos, caixaTutoria, onChangeCaixaTutoria, color }) {
  const [valorMensalidade, setValorMensalidade] = useState("");
  const [dataMensalidade, setDataMensalidade] = useState("");

  function totalPedido(p) {
    return p.itens.reduce((s, it) => s + it.quantidade * it.valorUnitario, 0);
  }

  const entradasGrafica = pedidos.filter((p) => p.pagamento === "pago").reduce((s, p) => s + totalPedido(p), 0);
  const saldoGrafica = entradasGrafica - totalGastoInsumos;
  const totalTutoria = caixaTutoria.reduce((s, l) => s + (Number(l.valor) || 0), 0);
  const totalGeral = saldoGrafica + totalTutoria;

  function registrarMensalidade() {
    const valor = Number(valorMensalidade);
    if (!valor || valor <= 0) return;
    onChangeCaixaTutoria([...caixaTutoria, { id: uid(), data: dataMensalidade, valor }]);
    setValorMensalidade("");
    setDataMensalidade("");
  }
  function removerMensalidade(id) {
    onChangeCaixaTutoria(caixaTutoria.filter((l) => l.id !== id));
  }

  return (
    <div>
      {/* Visão consolidada */}
      <div style={{ border: "1.5px dashed #B7AF9E", borderRadius: 12, padding: 14, marginBottom: 20, background: "#FFFDF8" }}>
        <div style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "#8A8478", marginBottom: 10, fontFamily: "ui-monospace, monospace" }}>
          Visão consolidada
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
          <span>Gráfica — saldo atual</span>
          <span style={{ fontWeight: 700, color: saldoGrafica >= 0 ? "#3D392F" : "#B23A2E" }}>{brl(saldoGrafica)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 10 }}>
          <span>Tutoria — total de mensalidades</span>
          <span style={{ fontWeight: 700 }}>{brl(totalTutoria)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, paddingTop: 10, borderTop: "1px solid #E0DACB" }}>
          <span>Total dos dois caixas</span>
          <span>{brl(totalGeral)}</span>
        </div>
      </div>

      {/* Caixa da Gráfica */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "#8A8478", marginBottom: 8, fontFamily: "ui-monospace, monospace" }}>
          Caixa da Gráfica
        </div>
        <div style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 14, background: "#fff" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
            <span style={{ color: "#5B564C" }}>Entradas (pedidos pagos)</span>
            <span>{brl(entradasGrafica)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}>
            <span style={{ color: "#5B564C" }}>Saídas (insumos comprados)</span>
            <span style={{ color: "#B23A2E" }}>− {brl(totalGastoInsumos)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, paddingTop: 8, borderTop: "1px solid #E0DACB" }}>
            <span>Saldo</span>
            <span style={{ color: saldoGrafica >= 0 ? "#6B8F71" : "#B23A2E" }}>{brl(saldoGrafica)}</span>
          </div>
        </div>
        <div style={{ fontSize: 11, color: "#8A8478", marginTop: 6, lineHeight: 1.5 }}>
          Entradas somam os pedidos marcados como "Pago" em Pedidos. Saídas vêm automaticamente das compras de insumos registradas em "Insumos" (exceto as marcadas como estoque que você já tinha).
        </div>
      </div>

      {/* Caixa da Tutoria */}
      <div>
        <div style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "#8A8478", marginBottom: 8, fontFamily: "ui-monospace, monospace" }}>
          Caixa da Tutoria
        </div>

        {caixaTutoria.length === 0 ? (
          <EmptyState text="Nenhuma mensalidade registrada ainda." />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 12 }}>
            {caixaTutoria
              .slice()
              .sort((a, b) => (b.data || "").localeCompare(a.data || ""))
              .map((l) => (
                <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 4px", borderBottom: "1px solid #EDE7D9" }}>
                  <span style={{ flex: 1, fontSize: 13, color: "#5B564C" }}>
                    {l.data ? new Date(l.data + "T00:00:00").toLocaleDateString("pt-BR") : "Sem data"}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{brl(l.valor)}</span>
                  <button onClick={() => removerMensalidade(l.id)} style={iconBtnStyle}>
                    <Trash2 size={14} color="#B23A2E" />
                  </button>
                </div>
              ))}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, marginTop: 6, paddingTop: 8, borderTop: "1px solid #E0DACB" }}>
              <span>Total acumulado</span>
              <span>{brl(totalTutoria)}</span>
            </div>
          </div>
        )}

        <div style={{ border: "1px solid #E0DACB", borderRadius: 10, padding: 12, background: "#FFFDF8" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#5B564C", marginBottom: 6 }}>Registrar mensalidade recebida</div>
          <div style={{ display: "flex", gap: 8 }}>
            <input type="date" value={dataMensalidade} onChange={(e) => setDataMensalidade(e.target.value)} style={inputStyle} />
            <input
              placeholder="Valor (R$)"
              type="number"
              step="0.01"
              value={valorMensalidade}
              onChange={(e) => setValorMensalidade(e.target.value)}
              style={inputStyle}
            />
          </div>
          <button onClick={registrarMensalidade} style={{ ...addBtnStyle(color), marginTop: 10 }}>
            <Plus size={14} /> Registrar mensalidade
          </button>
        </div>
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  border: "1px solid #E0DACB",
  borderRadius: 7,
  padding: "8px 10px",
  fontSize: 13,
  background: "#fff",
  color: "#23262B",
};

const iconBtnStyle = {
  border: "none",
  background: "transparent",
  cursor: "pointer",
  padding: 6,
  display: "flex",
};

const stepBtnStyle = {
  width: 26,
  height: 26,
  minWidth: 26,
  border: "1px solid #E0DACB",
  borderRadius: 6,
  background: "#fff",
  color: "#5B564C",
  fontSize: 15,
  fontWeight: 700,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

function addBtnStyle(color) {
  return {
    display: "flex",
    alignItems: "center",
    gap: 6,
    border: "none",
    background: color,
    color: "#fff",
    fontSize: 13,
    fontWeight: 700,
    padding: "8px 14px",
    borderRadius: 8,
    cursor: "pointer",
  };
}

const emptyGraficaOp = () => ({
  insumos: [],
  produtos: [],
  pedidos: [],
  custos: {},
  margemPadrao: 50,
  totalGastoInsumos: 0,
  caixaTutoria: [],
});

function GraficaApp() {
  const [data, setData] = useState(emptyGraficaOp());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await window.storage.get("grafica-operacao", false);
        if (!cancelled && r && r.value) {
          setData({ ...emptyGraficaOp(), ...JSON.parse(r.value) });
        }
      } catch (e) {
        if (!cancelled) setError("Não consegui carregar os dados salvos. Você pode continuar, mas nada será salvo.");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const onChange = useCallback(async (next) => {
    setData(next);
    try {
      await window.storage.set("grafica-operacao", JSON.stringify(next), false);
    } catch (e) {
      setError("Não consegui salvar essa alteração.");
    }
  }, []);

  if (!loaded) {
    return <div style={{ padding: 20, fontFamily: "-apple-system, sans-serif", color: "#8A8478" }}>Carregando…</div>;
  }

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "20px 16px 60px", fontFamily: "-apple-system, sans-serif", color: "#23262B" }}>
      <h1 style={{ fontSize: 20, fontWeight: 800, marginBottom: 4, color: "#B23A2E" }}>Gráfica — Operação</h1>
      <p style={{ fontSize: 13, color: "#8A8478", marginBottom: 20 }}>Insumos, custos, produtos, pedidos e caixa.</p>
      {error && (
        <div style={{ marginBottom: 14, padding: "10px 12px", background: "#FFF6E5", border: "1px solid #B23A2E", borderRadius: 8, fontSize: 12, color: "#7A2E19" }}>
          {error}
        </div>
      )}
      <GraficaOperacao data={data} onChange={onChange} color="#B23A2E" onCriarPedido={() => {}} />
    </div>
  );
}

const rootEl = document.getElementById("root");
ReactDOM.createRoot(rootEl).render(<GraficaApp />);
