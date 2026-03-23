
import React, { Suspense, lazy } from 'react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { CalculationResult } from './lib/types';

const FileUpload = lazy(async () => ({
  default: (await import('./components/FileUpload')).FileUpload,
}));

const Dashboard = lazy(async () => ({
  default: (await import('./components/Dashboard')).Dashboard,
}));

function App() {
  const [result, setResult] = useLocalStorage<CalculationResult | null>('freedom24-data', null);
  const handleReset = () => {
    localStorage.removeItem('freedom24-data');
    setResult(null);
  };

  return (
    <div className="bg-[#121212] w-screen h-screen text-white overflow-hidden">
      <Suspense fallback={<AppLoading />}>
        {result ? (
          <Dashboard data={result} onReset={handleReset} />
        ) : (
          <FileUpload onCalculationComplete={setResult} />
        )}
      </Suspense>
    </div>
  );
}

function AppLoading() {
  return (
    <div className="h-full flex items-center justify-center text-sm text-gray-500">
      Loading app...
    </div>
  );
}

export default App;
