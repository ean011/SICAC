import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#f57c00] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#e06e00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f57c00] whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isInstallable ? <Download className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
        <span>{isInstallable ? 'Instalar app' : 'Instalar en móvil'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="install-guide-title" className="text-lg font-bold text-slate-900">
                  Instalar en el celular
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Acceso directo en pantalla de inicio, conectado a tu hoja de Google Sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Cerrar ventana"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
                <li>1. Abre esta página en Safari desde tu iPhone o iPad.</li>
                <li>2. Toca el botón Compartir en la barra inferior.</li>
                <li>3. Selecciona Agregar a inicio y confirma con Agregar.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
                <li>1. Abre la aplicación en una pestaña independiente de Google Chrome.</li>
                <li>2. Toca el menú de tres puntos arriba a la derecha.</li>
                <li>3. Elige Instalar aplicación o Agregar a la pantalla principal.</li>
              </ol>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              {isInIframe && (
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#164e55] px-4 py-2 text-sm font-semibold text-[#164e55] hover:bg-slate-50"
                >
                  Abrir en pestaña nueva
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] rounded-lg bg-[#164e55] px-5 py-2 text-sm font-semibold text-white hover:bg-[#123f45] cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
