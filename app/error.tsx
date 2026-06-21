'use client';

import React, { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Captured App Error:', error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-800 p-4 font-sans">
      <div className="text-center max-w-md">
        <h2 className="text-3xl font-bold text-red-600 mb-2">Ops! Algo deu errado</h2>
        <p className="text-sm text-slate-600 mb-6">
          Ocorreu um erro ao carregar esta página. Por favor, tente recarregar ou contate o administrador.
        </p>
        <button
          onClick={() => reset()}
          className="px-5 py-2.5 bg-[#003178] text-white font-medium rounded-lg hover:bg-[#00255c] transition-colors shadow-sm"
        >
          Tentar Novamente
        </button>
      </div>
    </div>
  );
}
