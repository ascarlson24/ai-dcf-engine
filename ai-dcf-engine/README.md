# AI-Powered DCF Valuation Engine

An interactive discounted cash flow (DCF) valuation tool that uses the Anthropic Claude API to generate 5-year financial projections from user-defined assumptions, then renders the results as a professional finance dashboard.

Built as a portfolio project demonstrating the intersection of **financial modeling**, **AI prompt engineering**, and **frontend development**.

## What It Does

1. **You input assumptions** — company name, revenue, growth rate, margins, WACC, terminal growth rate, shares outstanding, and net debt
2. **Claude generates the model** — a structured prompt forces the API to produce a complete DCF projection as strict JSON: revenue → EBITDA → EBIT → NOPAT → FCF, plus terminal value and sensitivity matrix
3. **The dashboard renders results** — three views:
   - **Projections Table** — full 5-year P&L-to-FCF waterfall
   - **Sensitivity Matrix** — implied share price across WACC ±2pp and terminal growth ±1pp
   - **Charts** — revenue projection, FCF bars, and EBITDA vs. FCF margin progression

## Financial Methodology

- **Model type:** Unlevered free cash flow to firm (FCFF)
- **Forecast period:** 5 years with decaying revenue growth (-1.5pp/yr) and expanding margins (+0.5pp/yr)
- **Terminal value:** Gordon Growth Model — `TV = FCF₅ × (1+g) / (WACC - g)`
- **Discounting:** Midpoint convention
- **Bridge to equity:** Enterprise Value − Net Debt = Equity Value → ÷ Shares = Price/Share
- **Sensitivity:** 5×5 matrix varying WACC and terminal growth simultaneously

## Prompt Engineering Approach

The core technical challenge is getting an LLM to produce **financially consistent, structured numerical output** — not prose. The prompt:

- Specifies exact JSON schema with all required fields
- Embeds the financial logic directly (D&A = 60% of CapEx, NWC = 1% of Δrevenue)
- Forces declining growth and expanding margins to simulate a maturing business
- Requests the sensitivity matrix dimensions and centering explicitly
- Prohibits any non-JSON output (no markdown, no explanation)

This eliminates hallucinated numbers and ensures every run produces a parseable, internally consistent model.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite |
| Charts | Recharts |
| AI Backend | Anthropic Claude API (Sonnet) |
| Styling | Inline CSS, dark theme, monospace data typography |

## Run Locally

```bash
git clone https://github.com/YOUR_USERNAME/ai-dcf-engine.git
cd ai-dcf-engine
npm install
npm run dev
```

> **Note:** The Claude API call runs client-side. When running in Claude.ai artifacts, authentication is handled automatically. To run standalone, you would need to proxy API calls through a backend to attach your Anthropic API key.

## Project Structure

```
ai-dcf-engine/
├── index.html            # Entry point with font imports
├── package.json
├── vite.config.js
├── .gitignore
├── README.md
└── src/
    ├── main.jsx          # React mount
    └── DCFEngine.jsx     # Full application (single-file)
```

## Skills Demonstrated

- **Corporate finance** — DCF valuation, WACC, terminal value, sensitivity analysis
- **AI/prompt engineering** — Structured output generation, schema enforcement, financial logic embedding
- **Frontend development** — React, data visualization, responsive dashboard design
- **Systems thinking** — End-to-end pipeline from domain expertise → AI orchestration → user interface

## Author

Alex Carlson — BBA Finance & BBA Business Technology, University of Miami Herbert Business School

---

*Built with [Claude](https://claude.ai) by Anthropic*
