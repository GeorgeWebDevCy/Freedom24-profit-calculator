# Freedom24 Profit Calculator Roadmap

## Free Improvements

- Keep Excel import as the primary workflow and preserve the original trade ledger in app state.
- Normalize multi-currency performance metrics into the selected display currency.
- Keep market prices on the free Yahoo Finance fallback and label them clearly in the UI.
- Limit alerts to the free features that are actually implemented: price thresholds and percentage change.
- Use the real imported trade history for tax-lot calculations instead of reconstructing trades from realized P/L.

## Broker-Connected Later

- Add an optional Freedom24/Tradernet connector for broker reports, holdings, and cash movement.
- Move authenticated broker requests into Electron main/preload rather than the renderer.
- Store credentials in the OS keychain instead of localStorage.
- Add websocket-based price and portfolio updates when account/API access is available.
- Add an instrument mapping layer for ISIN, Freedom24 symbols, and market-data symbols.

## Nice Next Steps

- Persist historical portfolio snapshots in SQLite for equity curve and drawdown views.
- Add reconciliation screens for imported positions vs calculated lots.
- Expand tests around alerts, export formatting, and tax calculations.
