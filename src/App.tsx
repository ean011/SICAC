import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  Fuel,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
} from 'lucide-react';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { generateAndroidApkZip } from './utils/androidProjectGenerator';

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxDwXlZkoWLXNFqHqRzz2XdxN_7449lq0E4To3NlSKO3bRH62U2Thn5cvoaWBwElngueQ/exec';

const STORAGE_KEY_URL = 'combustible_apps_script_url';

type ActiveTab = 'live' | 'apk' | 'guide';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('live');
  const [webAppUrl, setWebAppUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_URL) || DEFAULT_APPS_SCRIPT_URL;
    } catch {
      return DEFAULT_APPS_SCRIPT_URL;
    }
  });

  const [appName, setAppName] = useState('Control de Combustible');
  const [packageId, setPackageId] = useState('com.empresa.combustible');
  const [primaryColor, setPrimaryColor] = useState('#164e55');
  const [accentColor, setAccentColor] = useState('#f57c00');

  const [iframeKey, setIframeKey] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [cachedZipFile, setCachedZipFile] = useState<File | null>(null);
  const [zipDownloaded, setZipDownloaded] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_URL, webAppUrl);
    } catch {
      // Ignore storage quota errors
    }
  }, [webAppUrl]);

  useEffect(() => {
    let cancelled = false;
    const trimmedUrl = webAppUrl.trim();
    if (!trimmedUrl.startsWith('https://')) {
      setCachedZipFile(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const blob = await generateAndroidApkZip({
          appName,
          packageId,
          webAppUrl: trimmedUrl,
          primaryColor,
          accentColor,
        });
        if (!cancelled) {
          setCachedZipFile(
            new File([blob], 'control-combustible-apk.zip', {
              type: 'application/zip',
            })
          );
        }
      } catch {
        if (!cancelled) {
          setCachedZipFile(null);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [appName, packageId, webAppUrl, primaryColor, accentColor]);

  const isValidUrl = /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(
    webAppUrl.trim()
  );

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(webAppUrl.trim());
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const canShareZip =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    cachedZipFile !== null &&
    navigator.canShare({ files: [cachedZipFile] });

  const handleShareApkZip = () => {
    setZipError(null);
    if (!cachedZipFile) {
      setZipError('Espera un segundo mientras se prepara el archivo o usa Descargar.');
      return;
    }

    navigator
      .share({
        title: 'Proyecto APK - Control de Combustible',
        files: [cachedZipFile],
      })
      .then(() => {
        setZipDownloaded(true);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setZipError('No se pudo abrir el menú para compartir en este dispositivo. Usa el botón de descarga.');
      });
  };

  const handleDownloadApkProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setZipError(null);
    setZipDownloaded(false);

    const trimmedUrl = webAppUrl.trim();
    if (!trimmedUrl.startsWith('https://')) {
      setZipError('Ingresa una URL válida que comience con https://');
      return;
    }

    try {
      const blob =
        cachedZipFile ??
        (await generateAndroidApkZip({
          appName,
          packageId,
          webAppUrl: trimmedUrl,
          primaryColor,
          accentColor,
        }));

      const headerBytes = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
      if (headerBytes[0] !== 0x50 || headerBytes[1] !== 0x4b) {
        setZipError('El paquete generado no es válido. Recarga la página e intenta de nuevo.');
        return;
      }

      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = 'control-combustible-apk.zip';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      setZipDownloaded(true);
    } catch {
      setZipError('No se pudo generar la descarga del archivo ZIP en este navegador.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#eef1f3] text-slate-900">
      {/* Top Bar Contract: 3 zones (Brand — Nav Links — Primary CTA) */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-6">
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('live');
          }}
          className="text-base md:text-lg font-bold tracking-tight text-[#164e55] whitespace-nowrap shrink-0"
        >
          Control de Combustible
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeTab === 'live'
                ? 'border-[#164e55] text-[#164e55] font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            App en vivo
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('apk')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeTab === 'apk'
                ? 'border-[#164e55] text-[#164e55] font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Generar APK
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeTab === 'guide'
                ? 'border-[#164e55] text-[#164e55] font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Guía de uso
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-8">
        {activeTab === 'live' && (
          <div className="mx-auto max-w-7xl px-3 py-3 md:px-8 md:py-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
              {/* Live Apps Script Embedded Container */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      Sistema conectado a Google Sheets
                    </p>
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      script.google.com · Ejecución en tiempo real
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIframeKey((k) => k + 1)}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      title="Recargar aplicación"
                      aria-label="Recargar aplicación"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      title="Copiar enlace"
                      aria-label="Copiar enlace de Apps Script"
                    >
                      {copiedUrl ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <a
                      href={webAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Abrir directo</span>
                    </a>
                  </div>
                </div>

                <div className="relative h-[calc(100dvh-190px)] min-h-[540px] w-full bg-[#eef1f3] md:h-[740px]">
                  <iframe
                    key={iframeKey}
                    src={webAppUrl}
                    title="Control de Combustible — Google Apps Script"
                    className="h-full w-full border-0"
                    allow="publickey-credentials-get *; clipboard-write; geolocation"
                  />
                </div>
              </section>

              {/* Desktop Action Side Panel */}
              <aside className="hidden lg:flex flex-col gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-bold text-slate-900">
                    Lleva tu script a Android
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Tu aplicación sigue conectada directamente a tu hoja de cálculo de Google Sheets. Elige cómo quieres distribuirla al equipo en campo:
                  </p>

                  <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        01. Proyecto APK para Android
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Descarga el proyecto listo con WebView nativo y compilación automática en GitHub Actions para obtener el archivo <span className="font-mono text-slate-800">.apk</span> sin instalar Android Studio.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('apk')}
                        className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#164e55] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123f45] cursor-pointer"
                      >
                        <FileArchive className="h-4 w-4" />
                        <span>Configurar y descargar APK</span>
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="text-sm font-semibold text-slate-900">
                        02. Instalación rápida como PWA
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Desde Chrome en Android puedes instalar esta misma ventana como app en la pantalla de inicio en menos de 10 segundos.
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {activeTab === 'apk' && (
          <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
            <div className="mb-8 max-w-2xl">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                Generador de proyecto APK Android
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 md:text-base">
                Empaqueta tu Web App de Google Apps Script en una aplicación Android nativa manteniendo 100% intacta la conexión con tu hoja de Google Sheets y el acceso guardado en el dispositivo.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch">
              {/* APK Config Form */}
              <form
                onSubmit={handleDownloadApkProject}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="apk-app-name"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Nombre de la aplicación
                    </label>
                    <input
                      id="apk-app-name"
                      type="text"
                      required
                      value={appName}
                      onChange={(e) => setAppName(e.target.value)}
                      placeholder="Control de Combustible"
                      className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#164e55] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="apk-package-id"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      ID de paquete Android
                    </label>
                    <input
                      id="apk-package-id"
                      type="text"
                      required
                      value={packageId}
                      onChange={(e) => setPackageId(e.target.value)}
                      placeholder="com.empresa.combustible"
                      className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#164e55] focus:outline-none"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Identificador único en Android, en minúsculas y separado por puntos.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="apk-webapp-url"
                        className="block text-sm font-semibold text-slate-800"
                      >
                        URL de implementación (/exec) de Apps Script
                      </label>
                      {webAppUrl !== DEFAULT_APPS_SCRIPT_URL && (
                        <button
                          type="button"
                          onClick={() => setWebAppUrl(DEFAULT_APPS_SCRIPT_URL)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#164e55] hover:underline cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Restaurar original</span>
                        </button>
                      )}
                    </div>
                    <textarea
                      id="apk-webapp-url"
                      rows={3}
                      required
                      value={webAppUrl}
                      onChange={(e) => setWebAppUrl(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-[#164e55] focus:bg-white focus:outline-none"
                    />
                    {!isValidUrl && (
                      <p className="mt-1 text-xs text-amber-700">
                        Verifica que el enlace termine en /exec para que cargue la implementación publicada.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="apk-primary-color"
                        className="block text-sm font-semibold text-slate-800"
                      >
                        Color barra superior
                      </label>
                      <div className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-slate-300 px-3 py-1.5">
                        <input
                          id="apk-primary-color"
                          type="color"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-xs text-slate-700">
                          {primaryColor}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="apk-accent-color"
                        className="block text-sm font-semibold text-slate-800"
                      >
                        Color de acento
                      </label>
                      <div className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-slate-300 px-3 py-1.5">
                        <input
                          id="apk-accent-color"
                          type="color"
                          value={accentColor}
                          onChange={(e) => setAccentColor(e.target.value)}
                          className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-xs text-slate-700">
                          {accentColor}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  {zipError && (
                    <p className="mb-3 text-sm font-medium text-red-700">
                      {zipError}
                    </p>
                  )}

                  {zipDownloaded && (
                    <p className="mb-3 text-sm font-medium text-emerald-700">
                      Archivo control-combustible-apk.zip descargado. Sigue los pasos de compilación para obtener tu .apk.
                    </p>
                  )}

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <button
                      type="submit"
                      className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#164e55] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#123f45] cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      <span>Descargar proyecto APK (.zip)</span>
                    </button>
                    {canShareZip && (
                      <button
                        type="button"
                        onClick={handleShareApkZip}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>Enviar ZIP</span>
                      </button>
                    )}
                  </div>
                </div>
              </form>

              {/* Build Instructions */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="space-y-6">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      01. Compilar el .apk gratis sin Android Studio
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      El archivo ZIP incluye un flujo automático de GitHub Actions que genera el <span className="font-mono text-slate-800">.apk</span> en la nube en unos 3 minutos:
                    </p>
                    <ol className="mt-3 space-y-2 text-sm text-slate-700">
                      <li>1. Descomprime el ZIP descargado.</li>
                      <li>2. Crea un repositorio en GitHub (puede ser privado) y sube todos los archivos, incluida la carpeta <span className="font-mono text-xs">.github</span>.</li>
                      <li>3. Abre la pestaña <strong className="font-semibold">Actions</strong> en GitHub y ejecuta <strong className="font-semibold">Compilar APK Android</strong>.</li>
                      <li>4. Al finalizar, descarga el artefacto y obtendrás <span className="font-mono text-xs">app-debug.apk</span> listo para instalar en cualquier Android.</li>
                    </ol>
                  </div>

                  <div className="border-t border-slate-100 pt-5">
                    <h2 className="text-base font-bold text-slate-900">
                      02. Compilar en tu computadora
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      Si ya tienes Android Studio instalado, abre la carpeta descomprimida y ve a <strong className="font-semibold">Build → Build APK(s)</strong>.
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-5">
                    <h2 className="text-base font-bold text-slate-900">
                      03. Alternativa inmediata sin compilar
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      Usa el botón <strong className="font-semibold">Instalar en móvil</strong> en la barra superior para instalar esta aplicación directamente desde Chrome en Android con ícono propio y pantalla completa.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'guide' && (
          <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-10">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              Detalles técnicos y compatibilidad
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 md:text-base">
              Todo lo que incluye el proyecto Android y la PWA para que tu sistema de combustible siga operando sin cambios en tu hoja de cálculo.
            </p>

            <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="p-6">
                <h2 className="text-base font-bold text-slate-900">
                  Conexión directa con Google Sheets
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Tanto la vista en vivo como el APK generado cargan exactamente tu URL <span className="font-mono text-xs">/exec</span>. Todas las llamadas <span className="font-mono text-xs">google.script.run</span> continúan leyendo y escribiendo en las mismas pestañas de tu Google Sheets, respetando tus validaciones por DNI y autorizaciones.
                </p>
              </div>

              <div className="p-6">
                <h2 className="text-base font-bold text-slate-900">
                  Acceso rápido y almacenamiento local en Android
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  El archivo <span className="font-mono text-xs">MainActivity.kt</span> del APK activa JavaScript, <span className="font-mono text-xs">domStorageEnabled</span> y cookies de terceros para <span className="font-mono text-xs">script.googleusercontent.com</span>, permitiendo que tu pantalla guarde el vínculo rápido del dispositivo correctamente.
                </p>
              </div>

              <div className="p-6">
                <h2 className="text-base font-bold text-slate-900">
                  Cómo actualizar la app sin reinstalar el APK
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Cuando hagas mejoras en tu código de Apps Script, actualiza tu implementación existente (en lugar de crear una URL nueva) usando <strong>Implementar → Administrar implementaciones</strong>. Los teléfonos con el APK instalado verán la nueva versión automáticamente al abrirla.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (<= 15% total sticky height with top bar) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-3 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <button
          type="button"
          onClick={() => setActiveTab('live')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'live' ? 'text-[#164e55] font-semibold' : 'text-slate-500'
          }`}
        >
          <Fuel className="h-5 w-5" />
          <span>App en vivo</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('apk')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'apk' ? 'text-[#164e55] font-semibold' : 'text-slate-500'
          }`}
        >
          <Smartphone className="h-5 w-5" />
          <span>Exportar APK</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('guide')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'guide' ? 'text-[#164e55] font-semibold' : 'text-slate-500'
          }`}
        >
          <HelpCircle className="h-5 w-5" />
          <span>Guía</span>
        </button>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
