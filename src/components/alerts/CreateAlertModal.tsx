import React, { useState } from 'react';
import { PriceAlert } from '../../lib/types';
import { X, Save, Target, TrendingUp } from 'lucide-react';

interface CreateAlertModalProps {
    alert: PriceAlert | null;
    initialValues?: Partial<PriceAlert> | null;
    symbols: string[];
    onSave: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'triggeredAt' | 'notificationSent'>) => void;
    onUpdate: (alertId: string, updates: Partial<PriceAlert>) => void;
    onClose: () => void;
}

type SupportedAlertType = 'price_above' | 'price_below' | 'percentage_change';

const buildCondition = (type: SupportedAlertType, threshold: number): PriceAlert['condition'] => {
    switch (type) {
        case 'price_above':
            return { operator: '>', value: threshold };
        case 'price_below':
            return { operator: '<', value: threshold };
        case 'percentage_change':
            return { operator: 'percentage', value: threshold };
    }
};

export const CreateAlertModal: React.FC<CreateAlertModalProps> = ({
    alert,
    initialValues,
    symbols,
    onSave,
    onUpdate,
    onClose
}) => {
    const seed = alert ?? initialValues ?? null;
    const initialType: SupportedAlertType = seed?.type === 'price_below' || seed?.type === 'percentage_change'
        ? seed.type
        : 'price_above';

    const [formData, setFormData] = useState({
        symbol: seed?.symbol || '',
        type: initialType,
        threshold: seed?.threshold || 0,
        currency: seed?.currency || 'USD',
        isActive: seed?.isActive ?? true,
        repeatSettings: seed?.repeatSettings,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const threshold = Math.abs(Number(formData.threshold) || 0);
        const normalized = {
            symbol: formData.symbol.trim().toUpperCase(),
            type: formData.type,
            threshold,
            currency: formData.currency,
            isActive: formData.isActive,
            condition: buildCondition(formData.type, threshold),
            repeatSettings: formData.repeatSettings?.enabled ? formData.repeatSettings : undefined,
        };

        if (alert) {
            onUpdate(alert.id, normalized);
        } else {
            onSave(normalized);
        }
    };

    const formatCurrency = (val: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 2
        }).format(val);
    };

    const getAlertTypeIcon = (type: SupportedAlertType) => {
        switch (type) {
            case 'price_above':
                return <TrendingUp className="text-green-400" size={20} />;
            case 'price_below':
                return <TrendingUp className="text-red-400 rotate-180" size={20} />;
            case 'percentage_change':
                return <Target className="text-blue-400" size={20} />;
        }
    };

    const repeatFrequency = formData.repeatSettings?.frequency ?? 'once';

    return (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-[#1a1a1a] border border-gray-700 rounded-lg max-w-md w-full shadow-2xl">
                <div className="flex justify-between items-center p-6 border-b border-gray-700">
                    <h2 className="text-xl font-bold">
                        {alert ? 'Edit Alert' : 'Create New Alert'}
                    </h2>
                    <button onClick={onClose} className="text-gray-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400/60 rounded">
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">
                            Symbol
                        </label>
                        <div className="relative">
                            <input
                                type="text"
                                value={formData.symbol}
                                onChange={(e) => setFormData((prev) => ({ ...prev, symbol: e.target.value.toUpperCase() }))}
                                placeholder="e.g., AAPL, GOOGL, TSLA"
                                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none text-lg"
                                required
                            />
                            {formData.symbol && (
                                <div className="absolute right-3 top-3.5">
                                    {getAlertTypeIcon(formData.type)}
                                </div>
                            )}
                        </div>
                        {symbols.length > 0 && (
                            <p className="text-xs text-gray-500 mt-2">
                                Available symbols: {symbols.slice(0, 8).join(', ')}{symbols.length > 8 ? '...' : ''}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">
                            Alert Type
                        </label>
                        <select
                            value={formData.type}
                            onChange={(e) => setFormData((prev) => ({
                                ...prev,
                                type: e.target.value as SupportedAlertType
                            }))}
                            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white focus:border-blue-500 outline-none"
                        >
                            <option value="price_above">Price Above Threshold</option>
                            <option value="price_below">Price Below Threshold</option>
                            <option value="percentage_change">Percentage Change</option>
                        </select>
                        <p className="text-xs text-gray-500 mt-2">
                            Free mode supports price threshold and percentage-change alerts.
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">
                            {formData.type === 'percentage_change' ? 'Percentage Change (%)' : 'Price Threshold ($)'}
                        </label>
                        <input
                            type="number"
                            value={formData.threshold}
                            onChange={(e) => setFormData((prev) => ({ ...prev, threshold: parseFloat(e.target.value) || 0 }))}
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-blue-500 outline-none"
                            required
                        />
                        {formData.type !== 'percentage_change' && formData.threshold > 0 && (
                            <div className="text-sm text-gray-500 mt-1">
                                Alert will trigger at {formatCurrency(formData.threshold)}
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="flex items-center gap-2 text-sm text-gray-400 mb-2">
                            <input
                                type="checkbox"
                                checked={formData.repeatSettings?.enabled || false}
                                onChange={(e) => setFormData((prev) => ({
                                    ...prev,
                                    repeatSettings: {
                                        ...prev.repeatSettings,
                                        enabled: e.target.checked,
                                        frequency: prev.repeatSettings?.frequency || 'once',
                                        maxTriggers: prev.repeatSettings?.maxTriggers
                                    }
                                }))}
                                className="w-4 h-4"
                            />
                            Enable repeat alerts
                        </label>
                        {formData.repeatSettings?.enabled && (
                            <div className="grid grid-cols-2 gap-4 ml-6">
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Frequency</label>
                                    <select
                                        value={repeatFrequency}
                                        onChange={(e) => setFormData((prev) => ({
                                            ...prev,
                                            repeatSettings: {
                                                ...prev.repeatSettings!,
                                                frequency: e.target.value as NonNullable<PriceAlert['repeatSettings']>['frequency']
                                            }
                                        }))}
                                        className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-white"
                                    >
                                        <option value="once">Once</option>
                                        <option value="daily">Daily</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="until_canceled">Until canceled</option>
                                    </select>
                                </div>
                                {repeatFrequency !== 'once' && (
                                    <div>
                                        <label className="block text-xs text-gray-500 mb-1">Max triggers</label>
                                        <input
                                            type="number"
                                            value={formData.repeatSettings?.maxTriggers || ''}
                                            onChange={(e) => setFormData((prev) => ({
                                                ...prev,
                                                repeatSettings: {
                                                    ...prev.repeatSettings!,
                                                    maxTriggers: parseInt(e.target.value, 10) || undefined
                                                }
                                            }))}
                                            placeholder="No limit"
                                            min="1"
                                            max="100"
                                            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-white"
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="flex items-center gap-2 text-sm text-gray-400">
                            <input
                                type="checkbox"
                                checked={formData.isActive}
                                onChange={(e) => setFormData((prev) => ({ ...prev, isActive: e.target.checked }))}
                                className="w-4 h-4"
                            />
                            Enable alert immediately
                        </label>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-700">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-gray-100 border border-gray-700 rounded-lg font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400/60"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium flex items-center gap-2"
                        >
                            <Save size={18} />
                            {alert ? 'Update Alert' : 'Create Alert'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
