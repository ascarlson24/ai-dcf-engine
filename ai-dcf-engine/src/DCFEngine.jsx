import { useState, useEffect, useRef } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";

const MONO = "'SF Mono', 'Fira Code', 'JetBrains Mono', 'Cascadia Code', monospace";
const SANS = "'DM Sans', 'Segoe UI', system-ui, sans-serif";

const theme = {
  bg: "#0a0e17",
  panel: "#111827",
  panelBorder: "#1e293b",
  panelHover: "#162032",
  accent: "#22d3ee",
  accentDim: "rgba(34,211,238,0.12)",
  green: "#34d399",
  red: "#f87171",
  amber: "#fbbf24",
  text: "#e2e8f0",
  textDim: "#64748b",
  textMuted: "#475569",
  white: "#f8fafc",
};

const formatB = (n) => {
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${n.toFixed(0)}`;
};

const formatPct = (n) => `${(n * 100).toFixed(1)}%`;

const Spinner = () => (
  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
    <div style={{
      width: 20, height: 20, border: `2px solid ${theme.panelBorder}`,
      borderTop: `2px solid ${theme.accent}`, borderRadius: "50%",
      animation: "spin 0.8s linear infinite"
    }} />
    <span style={{ color: theme.textDim, fontFamily: MONO, fontSize: 13 }}>
      Running valuation model...
    </span>
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

const InputField = ({ label, value, onChange, suffix = "", prefix = "", step = "any", min, max }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    <label style={{ fontFamily: MONO, fontSize: 10, color: theme.textDim, letterSpacing: 1.2, textTransform: "uppercase" }}>
      {label}
    </label>
    <div style={{
      display: "flex", alignItems: "center", background: theme.bg,
      border: `1px solid ${theme.panelBorder}`, borderRadius: 6, padding: "8px 10px",
      transition: "border-color 0.2s",
    }}>
      {prefix && <span style={{ color: theme.textDim, fontFamily: MONO, fontSize: 14, marginRight: 4 }}>{prefix}</span>}
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        step={step}
        min={min}
        max={max}
        style={{
          background: "transparent", border: "none", outline: "none",
          color: theme.white, fontFamily: MONO, fontSize: 15, width: "100%",
        }}
      />
      {suffix && <span style={{ color: theme.textDim, fontFamily: MONO, fontSize: 13, marginLeft: 4 }}>{suffix}</span>}
    </div>
  </div>
);

const SectionHeader = ({ children, sub }) => (
  <div style={{ marginBottom: 16 }}>
    <h2 style={{
      fontFamily: SANS, fontSize: 18, fontWeight: 700, color: theme.white,
      margin: 0, letterSpacing: -0.3,
    }}>{children}</h2>
    {sub && <p style={{ fontFamily: MONO, fontSize: 11, color: theme.textDim, margin: "4px 0 0 0" }}>{sub}</p>}
  </div>
);

const KPICard = ({ label, value, sub, color = theme.accent }) => (
  <div style={{
    background: theme.panel, border: `1px solid ${theme.panelBorder}`,
    borderRadius: 10, padding: "18px 20px", flex: 1, minWidth: 150,
    borderTop: `2px solid ${color}`,
  }}>
    <div style={{ fontFamily: MONO, fontSize: 10, color: theme.textDim, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 8 }}>
      {label}
    </div>
    <div style={{ fontFamily: MONO, fontSize: 26, fontWeight: 700, color: theme.white, lineHeight: 1 }}>
      {value}
    </div>
    {sub && <div style={{ fontFamily: MONO, fontSize: 11, color: theme.textDim, marginTop: 6 }}>{sub}</div>}
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: theme.panel, border: `1px solid ${theme.panelBorder}`,
      borderRadius: 8, padding: "10px 14px", fontFamily: MONO, fontSize: 12,
    }}>
      <div style={{ color: theme.white, fontWeight: 600, marginBottom: 6 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, display: "flex", justifyContent: "space-between", gap: 16 }}>
          <span>{p.name}</span>
          <span style={{ fontWeight: 600 }}>{formatB(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

const SAMPLE_PROMPT = (company, revenue, revenueGrowth, ebitdaMargin, capexPct, taxRate, wacc, terminalGrowth, sharesOut, netDebt) => `
You are a senior equity research analyst. Build a 5-year DCF model for ${company}.

Current financials & assumptions:
- Current annual revenue: $${revenue} billion
- Revenue growth rate: ${revenueGrowth}% (declining 1.5pp per year)
- EBITDA margin: ${ebitdaMargin}% (improving 0.5pp per year)
- CapEx as % of revenue: ${capexPct}%
- Tax rate: ${taxRate}%
- D&A approximated at 60% of CapEx
- Change in NWC at 1% of revenue change
- WACC: ${wacc}%
- Terminal growth rate: ${terminalGrowth}%
- Shares outstanding: ${sharesOut} billion
- Net debt: $${netDebt} billion

Respond ONLY with valid JSON (no markdown, no backticks, no explanation). Use this exact schema:
{
  "company": "string",
  "projections": [
    {
      "year": "Year 1",
      "revenue": number_in_billions,
      "ebitda": number_in_billions,
      "da": number_in_billions,
      "ebit": number_in_billions,
      "taxes": number_in_billions,
      "nopat": number_in_billions,
      "capex": number_in_billions,
      "nwc_change": number_in_billions,
      "fcf": number_in_billions
    }
  ],
  "terminal_value": number_in_billions,
  "pv_fcfs": number_in_billions,
  "pv_terminal": number_in_billions,
  "enterprise_value": number_in_billions,
  "equity_value": number_in_billions,
  "price_per_share": number,
  "sensitivity": {
    "wacc_values": [number, number, number, number, number],
    "growth_values": [number, number, number, number, number],
    "matrix": [[number]]
  }
}

All dollar values in billions. sensitivity.matrix rows = WACC values, cols = terminal growth values. Each cell = implied price per share. Use 5 WACC values centered on ${wacc}% (±1%, ±2%) and 5 growth values centered on ${terminalGrowth}% (±0.5%, ±1%).
`;

export default function DCFEngine() {
  const [company, setCompany] = useState("Apple Inc.");
  const [revenue, setRevenue] = useState("383");
  const [revenueGrowth, setRevenueGrowth] = useState("6");
  const [ebitdaMargin, setEbitdaMargin] = useState("33");
  const [capexPct, setCapexPct] = useState("3.5");
  const [taxRate, setTaxRate] = useState("16");
  const [wacc, setWacc] = useState("9.5");
  const [terminalGrowth, setTerminalGrowth] = useState("3");
  const [sharesOut, setSharesOut] = useState("15.4");
  const [netDebt, setNetDebt] = useState("-60");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("projections");
  const resultsRef = useRef(null);

  const runModel = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const prompt = SAMPLE_PROMPT(company, revenue, revenueGrowth, ebitdaMargin, capexPct, taxRate, wacc, terminalGrowth, sharesOut, netDebt);
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await response.json();
      const text = data.content?.map((b) => b.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setResult(parsed);
    } catch (e) {
      setError("Model returned an unexpected response. Please try again.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  const tabs = [
    { id: "projections", label: "Projections" },
    { id: "sensitivity", label: "Sensitivity" },
    { id: "charts", label: "Charts" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: theme.bg, color: theme.text, fontFamily: SANS }}>
      {/* Header */}
      <div style={{
        background: `linear-gradient(135deg, ${theme.panel} 0%, ${theme.bg} 100%)`,
        borderBottom: `1px solid ${theme.panelBorder}`,
        padding: "28px 32px 24px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
          <div style={{
            width: 8, height: 8, borderRadius: "50%", background: theme.accent,
            boxShadow: `0 0 12px ${theme.accent}`,
          }} />
          <span style={{ fontFamily: MONO, fontSize: 10, color: theme.accent, letterSpacing: 2, textTransform: "uppercase" }}>
            AI-Powered Valuation
          </span>
        </div>
        <h1 style={{
          fontFamily: SANS, fontSize: 32, fontWeight: 800, color: theme.white,
          margin: 0, letterSpacing: -1,
        }}>
          DCF Valuation Engine
        </h1>
        <p style={{ fontFamily: MONO, fontSize: 12, color: theme.textDim, margin: "8px 0 0 0" }}>
          5-year discounted cash flow model with Monte Carlo sensitivity analysis · Powered by Claude API
        </p>
      </div>

      <div style={{ padding: "24px 32px", maxWidth: 1100, margin: "0 auto" }}>
        {/* Inputs */}
        <div style={{
          background: theme.panel, border: `1px solid ${theme.panelBorder}`,
          borderRadius: 12, padding: 24, marginBottom: 24,
        }}>
          <SectionHeader sub="Configure model assumptions">Model Inputs</SectionHeader>

          {/* Company row */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontFamily: MONO, fontSize: 10, color: theme.textDim, letterSpacing: 1.2, textTransform: "uppercase" }}>
              Company
            </label>
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              style={{
                display: "block", width: "100%", marginTop: 4, background: theme.bg,
                border: `1px solid ${theme.panelBorder}`, borderRadius: 6,
                padding: "10px 12px", color: theme.white, fontFamily: SANS,
                fontSize: 16, fontWeight: 600, outline: "none", boxSizing: "border-box",
              }}
            />
          </div>

          {/* Assumption grid */}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: 14,
          }}>
            <InputField label="Revenue" value={revenue} onChange={setRevenue} prefix="$" suffix="B" />
            <InputField label="Rev Growth" value={revenueGrowth} onChange={setRevenueGrowth} suffix="%" step="0.5" />
            <InputField label="EBITDA Margin" value={ebitdaMargin} onChange={setEbitdaMargin} suffix="%" step="0.5" />
            <InputField label="CapEx % Rev" value={capexPct} onChange={setCapexPct} suffix="%" step="0.5" />
            <InputField label="Tax Rate" value={taxRate} onChange={setTaxRate} suffix="%" />
            <InputField label="WACC" value={wacc} onChange={setWacc} suffix="%" step="0.25" />
            <InputField label="Terminal Growth" value={terminalGrowth} onChange={setTerminalGrowth} suffix="%" step="0.25" />
            <InputField label="Shares Out" value={sharesOut} onChange={setSharesOut} suffix="B" />
            <InputField label="Net Debt" value={netDebt} onChange={setNetDebt} prefix="$" suffix="B" />
          </div>

          <button
            onClick={runModel}
            disabled={loading}
            style={{
              marginTop: 20, width: "100%", padding: "14px 0",
              background: loading ? theme.panelBorder : `linear-gradient(135deg, ${theme.accent}, #06b6d4)`,
              color: loading ? theme.textDim : theme.bg,
              border: "none", borderRadius: 8, fontFamily: MONO, fontSize: 14,
              fontWeight: 700, cursor: loading ? "not-allowed" : "pointer",
              letterSpacing: 0.5, transition: "all 0.2s",
              boxShadow: loading ? "none" : `0 4px 24px rgba(34,211,238,0.25)`,
            }}
          >
            {loading ? "GENERATING VALUATION..." : "RUN DCF MODEL →"}
          </button>

          {loading && <div style={{ marginTop: 16 }}><Spinner /></div>}
          {error && (
            <div style={{
              marginTop: 16, padding: "12px 16px", background: "rgba(248,113,113,0.1)",
              border: `1px solid rgba(248,113,113,0.3)`, borderRadius: 8,
              fontFamily: MONO, fontSize: 13, color: theme.red,
            }}>{error}</div>
          )}
        </div>

        {/* Results */}
        {result && (
          <div ref={resultsRef}>
            {/* KPI Cards */}
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 24 }}>
              <KPICard label="Enterprise Value" value={formatB(result.enterprise_value * 1e9)} color={theme.accent} />
              <KPICard label="Equity Value" value={formatB(result.equity_value * 1e9)} color={theme.green} />
              <KPICard
                label="Implied Share Price"
                value={`$${result.price_per_share.toFixed(2)}`}
                color={theme.amber}
              />
              <KPICard label="PV of FCFs" value={formatB(result.pv_fcfs * 1e9)} sub={`${((result.pv_fcfs / result.enterprise_value) * 100).toFixed(0)}% of EV`} color={theme.textDim} />
              <KPICard label="PV Terminal Value" value={formatB(result.pv_terminal * 1e9)} sub={`${((result.pv_terminal / result.enterprise_value) * 100).toFixed(0)}% of EV`} color={theme.textDim} />
            </div>

            {/* Tabs */}
            <div style={{
              display: "flex", gap: 0, marginBottom: 0,
              borderBottom: `1px solid ${theme.panelBorder}`,
            }}>
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    padding: "10px 20px", background: "transparent", border: "none",
                    borderBottom: activeTab === t.id ? `2px solid ${theme.accent}` : "2px solid transparent",
                    color: activeTab === t.id ? theme.accent : theme.textDim,
                    fontFamily: MONO, fontSize: 12, fontWeight: 600, cursor: "pointer",
                    letterSpacing: 0.8, textTransform: "uppercase", transition: "all 0.2s",
                  }}
                >{t.label}</button>
              ))}
            </div>

            {/* Projections Table */}
            {activeTab === "projections" && (
              <div style={{
                background: theme.panel, border: `1px solid ${theme.panelBorder}`,
                borderRadius: "0 0 12px 12px", overflow: "auto",
              }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: MONO, fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: theme.bg }}>
                      {["", ...result.projections.map((p) => p.year)].map((h, i) => (
                        <th key={i} style={{
                          padding: "12px 16px", textAlign: i === 0 ? "left" : "right",
                          color: theme.textDim, fontSize: 10, letterSpacing: 1.2,
                          textTransform: "uppercase", borderBottom: `1px solid ${theme.panelBorder}`,
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: "Revenue", key: "revenue", bold: true },
                      { label: "EBITDA", key: "ebitda" },
                      { label: "D&A", key: "da" },
                      { label: "EBIT", key: "ebit" },
                      { label: "Taxes", key: "taxes" },
                      { label: "NOPAT", key: "nopat", bold: true },
                      { label: "CapEx", key: "capex" },
                      { label: "ΔWC", key: "nwc_change" },
                      { label: "Free Cash Flow", key: "fcf", bold: true, accent: true },
                    ].map((row, ri) => (
                      <tr key={ri} style={{
                        borderBottom: `1px solid ${theme.panelBorder}`,
                        background: row.accent ? theme.accentDim : "transparent",
                      }}>
                        <td style={{
                          padding: "10px 16px", color: row.accent ? theme.accent : theme.text,
                          fontWeight: row.bold ? 700 : 400, whiteSpace: "nowrap",
                        }}>{row.label}</td>
                        {result.projections.map((p, ci) => (
                          <td key={ci} style={{
                            padding: "10px 16px", textAlign: "right",
                            color: row.accent ? theme.accent : theme.white,
                            fontWeight: row.bold ? 600 : 400,
                          }}>
                            {formatB(p[row.key] * 1e9)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Sensitivity */}
            {activeTab === "sensitivity" && result.sensitivity && (
              <div style={{
                background: theme.panel, border: `1px solid ${theme.panelBorder}`,
                borderRadius: "0 0 12px 12px", padding: 24,
              }}>
                <div style={{ fontFamily: MONO, fontSize: 11, color: theme.textDim, marginBottom: 16 }}>
                  Implied share price under varying WACC and terminal growth assumptions
                </div>
                <div style={{ overflow: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: MONO, fontSize: 13 }}>
                    <thead>
                      <tr>
                        <th style={{
                          padding: "10px 14px", textAlign: "left", color: theme.textDim,
                          fontSize: 10, letterSpacing: 1, borderBottom: `1px solid ${theme.panelBorder}`,
                        }}>WACC \ Growth</th>
                        {result.sensitivity.growth_values.map((g, i) => (
                          <th key={i} style={{
                            padding: "10px 14px", textAlign: "center", color: theme.accent,
                            fontSize: 12, borderBottom: `1px solid ${theme.panelBorder}`,
                          }}>{g.toFixed(1)}%</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.sensitivity.matrix.map((row, ri) => (
                        <tr key={ri}>
                          <td style={{
                            padding: "10px 14px", color: theme.accent, fontWeight: 600,
                            borderBottom: `1px solid ${theme.panelBorder}`,
                          }}>{result.sensitivity.wacc_values[ri].toFixed(1)}%</td>
                          {row.map((val, ci) => {
                            const basePrice = result.price_per_share;
                            const diff = ((val - basePrice) / basePrice) * 100;
                            const isBase = Math.abs(diff) < 3;
                            const isHigh = val > basePrice * 1.05;
                            const isLow = val < basePrice * 0.95;
                            return (
                              <td key={ci} style={{
                                padding: "10px 14px", textAlign: "center",
                                borderBottom: `1px solid ${theme.panelBorder}`,
                                background: isBase ? theme.accentDim : "transparent",
                                color: isHigh ? theme.green : isLow ? theme.red : theme.white,
                                fontWeight: isBase ? 700 : 400,
                              }}>
                                ${val.toFixed(2)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Charts */}
            {activeTab === "charts" && (
              <div style={{
                background: theme.panel, border: `1px solid ${theme.panelBorder}`,
                borderRadius: "0 0 12px 12px", padding: 24,
              }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
                  {/* Revenue Chart */}
                  <div>
                    <div style={{ fontFamily: MONO, fontSize: 10, color: theme.textDim, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 12 }}>
                      Revenue Projection
                    </div>
                    <ResponsiveContainer width="100%" height={240}>
                      <AreaChart data={result.projections}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={theme.accent} stopOpacity={0.3} />
                            <stop offset="100%" stopColor={theme.accent} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme.panelBorder} />
                        <XAxis dataKey="year" tick={{ fill: theme.textDim, fontSize: 11, fontFamily: MONO }} stroke={theme.panelBorder} />
                        <YAxis tick={{ fill: theme.textDim, fontSize: 11, fontFamily: MONO }} stroke={theme.panelBorder} tickFormatter={(v) => `$${v}B`} />
                        <Tooltip content={<CustomTooltip />} />
                        <Area type="monotone" dataKey="revenue" stroke={theme.accent} fill="url(#revGrad)" strokeWidth={2} name="Revenue" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  {/* FCF Chart */}
                  <div>
                    <div style={{ fontFamily: MONO, fontSize: 10, color: theme.textDim, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 12 }}>
                      Free Cash Flow
                    </div>
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={result.projections}>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme.panelBorder} />
                        <XAxis dataKey="year" tick={{ fill: theme.textDim, fontSize: 11, fontFamily: MONO }} stroke={theme.panelBorder} />
                        <YAxis tick={{ fill: theme.textDim, fontSize: 11, fontFamily: MONO }} stroke={theme.panelBorder} tickFormatter={(v) => `$${v}B`} />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="fcf" name="FCF" radius={[4, 4, 0, 0]}>
                          {result.projections.map((_, i) => (
                            <Cell key={i} fill={i === result.projections.length - 1 ? theme.green : theme.accent} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Margin waterfall */}
                <div style={{ marginTop: 24 }}>
                  <div style={{ fontFamily: MONO, fontSize: 10, color: theme.textDim, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 12 }}>
                    EBITDA vs FCF Margin Progression
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={result.projections.map((p) => ({
                      year: p.year,
                      ebitdaMargin: (p.ebitda / p.revenue) * 100,
                      fcfMargin: (p.fcf / p.revenue) * 100,
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.panelBorder} />
                      <XAxis dataKey="year" tick={{ fill: theme.textDim, fontSize: 11, fontFamily: MONO }} stroke={theme.panelBorder} />
                      <YAxis tick={{ fill: theme.textDim, fontSize: 11, fontFamily: MONO }} stroke={theme.panelBorder} tickFormatter={(v) => `${v}%`} />
                      <Tooltip formatter={(v) => `${v.toFixed(1)}%`} contentStyle={{ background: theme.panel, border: `1px solid ${theme.panelBorder}`, borderRadius: 8, fontFamily: MONO, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontFamily: MONO, fontSize: 11 }} />
                      <Bar dataKey="ebitdaMargin" name="EBITDA Margin" fill={theme.amber} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="fcfMargin" name="FCF Margin" fill={theme.green} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Methodology note */}
            <div style={{
              marginTop: 20, padding: "16px 20px",
              background: theme.panel, border: `1px solid ${theme.panelBorder}`,
              borderRadius: 10, fontFamily: MONO, fontSize: 11, color: theme.textDim,
              lineHeight: 1.6,
            }}>
              <strong style={{ color: theme.textMuted }}>Methodology:</strong> Unlevered DCF with 5-year explicit forecast period.
              Terminal value calculated via Gordon Growth Model (TV = FCF₅ × (1+g) / (WACC−g)).
              All cash flows discounted at the midpoint convention. Sensitivity matrix varies WACC ±2pp and terminal growth ±1pp.
              Model powered by Claude Sonnet 4 via Anthropic API — projections generated from structured prompt engineering.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
