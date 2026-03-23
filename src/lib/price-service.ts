
/**
 * Stock Price Service
 * Fetches real-time stock prices using Yahoo Finance API
 * Uses a free, no-auth-required endpoint
 */

export interface StockPrice {
    symbol: string;
    price: number;
    currency: string;
    timestamp: Date;
    source: 'API' | 'CACHE' | 'FALLBACK';
}

export interface PriceCacheEntry {
    price: number;
    currency: string;
    timestamp: number;
}

const PRICE_CACHE_KEY = 'f24_stock_prices_cache';
const SYMBOL_OVERRIDE_KEY = 'f24_symbol_overrides';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const MARKET_PREFIXES = ['NASDAQ:', 'NYSE:', 'AMEX:', 'LSE:', 'XETRA:', 'FWB:', 'EURONEXT:'];
const STRIPPABLE_US_SUFFIXES = ['.US', '.N', '.O', '.OQ', '.UQ', '.UW', '.UN', '.UR'];

function unique<T>(values: T[]): T[] {
    return Array.from(new Set(values));
}

function getStorage(): Storage | null {
    if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
    }

    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
        return (globalThis as typeof globalThis & { localStorage?: Storage }).localStorage ?? null;
    }

    return null;
}

function looksLikeIsin(value: string): boolean {
    return /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(value);
}

function normalizeOverride(value: string): string {
    return value.trim().toUpperCase();
}

export function buildYahooSymbolCandidates(input: string): string[] {
    const raw = input.trim().toUpperCase();
    if (!raw || looksLikeIsin(raw)) return [];

    const candidates: string[] = [];
    const add = (value: string) => {
        const normalized = value.trim().toUpperCase();
        if (normalized) {
            candidates.push(normalized);
        }
    };

    add(raw);

    const compact = raw.replace(/\s+/g, '');
    add(compact);

    for (const prefix of MARKET_PREFIXES) {
        if (compact.startsWith(prefix)) {
            add(compact.slice(prefix.length));
        }
    }

    const firstToken = raw.split(/\s+/)[0];
    add(firstToken);

    const slashNormalized = compact.replace(/\//g, '-').replace(/_/g, '-');
    add(slashNormalized);

    for (const suffix of STRIPPABLE_US_SUFFIXES) {
        if (compact.endsWith(suffix)) {
            add(compact.slice(0, -suffix.length));
            add(compact.slice(0, -suffix.length).replace(/\//g, '-'));
        }
    }

    if (compact.includes(':')) {
        const tail = compact.split(':').pop();
        if (tail) {
            add(tail);
            add(tail.replace(/\//g, '-'));
        }
    }

    return unique(candidates);
}

export function getSymbolOverrides(): Record<string, string> {
    const storage = getStorage();
    if (!storage) return {};

    try {
        const raw = storage.getItem(SYMBOL_OVERRIDE_KEY);
        if (!raw) return {};

        const parsed = JSON.parse(raw) as Record<string, string>;
        return Object.fromEntries(
            Object.entries(parsed).map(([key, value]) => [key.toUpperCase(), normalizeOverride(value)]).filter(([, value]) => !!value),
        );
    } catch (error) {
        console.error('Failed to parse symbol overrides:', error);
        return {};
    }
}

function saveSymbolOverrides(overrides: Record<string, string>): void {
    const storage = getStorage();
    if (!storage) return;

    try {
        storage.setItem(SYMBOL_OVERRIDE_KEY, JSON.stringify(overrides));
    } catch (error) {
        console.error('Failed to save symbol overrides:', error);
    }
}

export function getSymbolOverride(symbol: string): string | null {
    const normalizedSymbol = symbol.trim().toUpperCase();
    return getSymbolOverrides()[normalizedSymbol] ?? null;
}

export function setSymbolOverride(symbol: string, overrideSymbol: string): void {
    const normalizedSymbol = symbol.trim().toUpperCase();
    const normalizedOverride = normalizeOverride(overrideSymbol);
    const overrides = getSymbolOverrides();

    if (!normalizedSymbol) return;

    if (!normalizedOverride) {
        delete overrides[normalizedSymbol];
    } else {
        overrides[normalizedSymbol] = normalizedOverride;
    }

    saveSymbolOverrides(overrides);
}

export function removeSymbolOverride(symbol: string): void {
    const overrides = getSymbolOverrides();
    const normalizedSymbol = symbol.trim().toUpperCase();
    delete overrides[normalizedSymbol];
    saveSymbolOverrides(overrides);
}

export function resolvePriceLookupInput(symbol: string, overrides: Record<string, string> = getSymbolOverrides()): string {
    const normalizedSymbol = symbol.trim().toUpperCase();
    return overrides[normalizedSymbol] ?? normalizedSymbol;
}

/**
 * Fetch stock price from Yahoo Finance API
 * Using a free proxy endpoint that doesn't require authentication
 */
async function fetchSinglePrice(symbol: string): Promise<StockPrice | null> {
    const lookupInput = resolvePriceLookupInput(symbol);
    const candidates = buildYahooSymbolCandidates(lookupInput);
    if (candidates.length === 0) {
        console.warn(`Skipping live lookup for ${symbol}: no Yahoo-compatible candidate`);
        return null;
    }

    for (const candidate of candidates) {
        try {
            // Using Yahoo Finance query API (free, no auth required)
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(candidate)}?interval=1d&range=1d`;

            const response = await fetch(url);

            if (!response.ok) {
                console.warn(`Failed to fetch price for ${symbol} via ${candidate}: ${response.status}`);
                continue;
            }

            const data = await response.json();

            // Extract price from response
            const result = data?.chart?.result?.[0];
            if (!result) {
                console.warn(`No data found for ${symbol} via ${candidate}`);
                continue;
            }

            const meta = result.meta;
            const price = meta?.regularMarketPrice;
            const currency = meta?.currency || 'USD';

            if (typeof price !== 'number' || !isFinite(price)) {
                console.warn(`Invalid price for ${symbol} via ${candidate}:`, price);
                continue;
            }

            return {
                symbol: candidate,
                price,
                currency,
                timestamp: new Date(),
                source: candidate === symbol.toUpperCase() ? 'API' : 'FALLBACK'
            };
        } catch (error) {
            console.error(`Error fetching price for ${symbol} via ${candidate}:`, error);
        }
    }

    return null;
}

/**
 * Fetch prices for multiple stocks with rate limiting
 */
export async function fetchStockPrices(symbols: string[]): Promise<Map<string, StockPrice>> {
    const results = new Map<string, StockPrice>();
    const cache = getPriceCache();

    // Filter out symbols we have fresh cache for
    const symbolsToFetch: string[] = [];
    const now = Date.now();

    for (const symbol of symbols) {
        const cached = cache.get(symbol);
        if (cached && (now - cached.timestamp) < CACHE_DURATION_MS) {
            // Use cached price
            results.set(symbol, {
                symbol,
                price: cached.price,
                currency: cached.currency,
                timestamp: new Date(cached.timestamp),
                source: 'CACHE'
            });
        } else {
            symbolsToFetch.push(symbol);
        }
    }

    // Fetch prices with delay to avoid rate limiting
    for (let i = 0; i < symbolsToFetch.length; i++) {
        const symbol = symbolsToFetch[i];

        // Add delay between requests (100ms)
        if (i > 0) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        const price = await fetchSinglePrice(symbol);
        if (price) {
            results.set(symbol, price);

            // Update cache
            cache.set(symbol, {
                price: price.price,
                currency: price.currency,
                timestamp: price.timestamp.getTime()
            });
        }
    }

    // Save updated cache
    savePriceCache(cache);

    return results;
}

/**
 * Get cached prices from localStorage
 */
function getPriceCache(): Map<string, PriceCacheEntry> {
    const storage = getStorage();
    if (!storage) return new Map();

    try {
        const cached = storage.getItem(PRICE_CACHE_KEY);
        if (!cached) return new Map();

        const data = JSON.parse(cached);
        return new Map(Object.entries(data));
    } catch (error) {
        console.error('Failed to parse price cache:', error);
        return new Map();
    }
}

/**
 * Save price cache to localStorage
 */
function savePriceCache(cache: Map<string, PriceCacheEntry>): void {
    const storage = getStorage();
    if (!storage) return;

    try {
        const data = Object.fromEntries(cache);
        storage.setItem(PRICE_CACHE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error('Failed to save price cache:', error);
    }
}

/**
 * Clear price cache
 */
export function clearPriceCache(): void {
    const storage = getStorage();
    storage?.removeItem(PRICE_CACHE_KEY);
}

/**
 * Get cache age for a symbol (in milliseconds)
 */
export function getCacheAge(symbol: string): number | null {
    const cache = getPriceCache();
    const entry = cache.get(symbol);
    if (!entry) return null;

    return Date.now() - entry.timestamp;
}
