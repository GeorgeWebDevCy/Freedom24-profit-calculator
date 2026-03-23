import React, { useMemo, useState } from 'react';
import { X, Save } from 'lucide-react';
import { type StockPrice, buildYahooSymbolCandidates } from '../../lib/price-service';

interface SymbolOverridesModalProps {
    symbols: string[];
    overrides: Record<string, string>;
    livePrices: Map<string, StockPrice>;
    onSave: (overrides: Record<string, string>) => void;
    onClose: () => void;
}

export const SymbolOverridesModal: React.FC<SymbolOverridesModalProps> = ({
    symbols,
    overrides,
    livePrices,
    onSave,
    onClose,
}) => {
    const [draft, setDraft] = useState<Record<string, string>>(() =>
        Object.fromEntries(symbols.map((symbol) => [symbol, overrides[symbol] ?? ''])),
    );

    const sortedSymbols = useMemo(() => [...symbols].sort((a, b) => a.localeCompare(b)), [symbols]);

    const handleSave = () => {
        const next = Object.fromEntries(
            Object.entries(draft)
                .map(([symbol, value]) => [symbol, value.trim().toUpperCase()])
                .filter(([, value]) => value.length > 0),
        );

        onSave(next);
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-[#1a1a1a] border border-gray-700 rounded-lg max-w-4xl w-full max-h-[85vh] shadow-2xl flex flex-col">
                <div className="flex justify-between items-center p-6 border-b border-gray-700">
                    <div>
                        <h2 className="text-xl font-bold">Yahoo Symbol Overrides</h2>
                        <p className="text-sm text-gray-400 mt-1">
                            Use this when Freedom24 tickers do not match Yahoo Finance symbols.
                        </p>
                    </div>
                    <button onClick={onClose} className="text-gray-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400/60 rounded">
                        <X size={24} />
                    </button>
                </div>

                <div className="flex-1 overflow-auto p-6">
                    <div className="grid grid-cols-[1.1fr_1.2fr_1.2fr_1.5fr] gap-3 text-xs uppercase text-gray-500 border-b border-gray-800 pb-2 mb-3">
                        <div>Portfolio Symbol</div>
                        <div>Manual Yahoo Symbol</div>
                        <div>Status</div>
                        <div>Auto Tries</div>
                    </div>

                    <div className="space-y-3">
                        {sortedSymbols.map((symbol) => {
                            const live = livePrices.get(symbol);
                            const autoCandidates = buildYahooSymbolCandidates(symbol).slice(0, 4);

                            return (
                                <div key={symbol} className="grid grid-cols-[1.1fr_1.2fr_1.2fr_1.5fr] gap-3 items-start bg-gray-900 border border-gray-800 rounded-lg p-3">
                                    <div className="font-semibold text-blue-300">{symbol}</div>
                                    <input
                                        value={draft[symbol] ?? ''}
                                        onChange={(event) => setDraft((prev) => ({ ...prev, [symbol]: event.target.value.toUpperCase() }))}
                                        placeholder="Optional override"
                                        className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                                    />
                                    <div className="text-sm text-gray-300">
                                        {live ? (
                                            <>
                                                <div className="text-emerald-300">Live via {live.symbol}</div>
                                                <div className="text-xs text-gray-500">{live.source}</div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-amber-300">No live price yet</div>
                                                {overrides[symbol] && (
                                                    <div className="text-xs text-gray-500">Saved override: {overrides[symbol]}</div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    <div className="text-xs text-gray-500 break-words">
                                        {autoCandidates.length > 0 ? autoCandidates.join(', ') : 'No automatic Yahoo candidates'}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="flex justify-between items-center p-6 border-t border-gray-700">
                    <p className="text-xs text-gray-500">
                        Clear a field to remove its override. Saving will refresh the live-price cache.
                    </p>
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-gray-100 border border-gray-700 rounded-lg font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400/60"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium flex items-center gap-2"
                        >
                            <Save size={18} />
                            Save Overrides
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
