'use client';

import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-800 p-4 font-sans">
      <div className="text-center">
        <h1 className="text-6xl font-extrabold text-[#003178] mb-4">404</h1>
        <h2 className="text-2xl font-semibold mb-2">Página não encontrada</h2>
        <p className="text-slate-600 mb-6 max-w-sm mx-auto">
          Ocorreu um erro ou a página solicitada não pôde ser encontrada no sistema Gira Bebedouros.
        </p>
        <Link 
          href="/" 
          className="inline-block px-5 py-2.5 bg-[#003178] text-white font-medium rounded-lg hover:bg-[#00255c] transition-colors shadow-sm"
        >
          Voltar para o Início
        </Link>
      </div>
    </div>
  );
}
